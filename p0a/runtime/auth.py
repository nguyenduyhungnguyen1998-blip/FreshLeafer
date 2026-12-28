"""Local adapter boundary. No provider discovery, default keys or fallback login."""
import base64
import hashlib
import hmac
import re
import secrets
from contextlib import contextmanager
from datetime import datetime,timezone
from urllib.parse import urlencode
from uuid import UUID

import jwt
import psycopg
from .api import require, exact, digest
from .business import Backend, verifier
from . import codes


def nonce():
    return secrets.token_hex(32)


def valid_hex(value):
    return type(value) is str and re.fullmatch('[a-f0-9]{64}',value)


class Core(Backend):
    def __init__(self, config, provider):
        self.origin=config['origin']
        self.issuer=config['issuer']
        # Hard block hosted use until proxy, provider and live-session gates pass.
        for url,host in ((self.origin,'127.0.0.1'),(self.issuer,'localhost')):
            require(re.fullmatch('https://'+re.escape(host)+r':[1-9][0-9]{0,4}',url))
            require(int(url.rsplit(':',1)[1])<=65535)
        require(self.origin!=self.issuer and provider and provider.ready() is True)
        self.provider=provider
        self.kid=config['kid']
        require(re.fullmatch('[A-Za-z0-9_-]{1,64}',self.kid))
        jwk,=config['jwks']['keys']
        require(jwk['kid']==self.kid and jwk['alg']=='RS256' and jwk['kty']=='RSA'
                and jwk.get('use')=='sig' and 'd' not in jwk)
        self.key=jwt.PyJWK.from_dict(jwk,algorithm='RS256').key
        require(self.key.key_size>=2048)
        self.keys=dict(config['strip_keys'])
        require(self.keys and all(type(v) is int and v>0 for v in self.keys))
        self.epoch_key,self.csrf_key,self.retry_key,self.flow_key=(
            config[k+'_v1'] for k in ('epoch','csrf','retry','flow'))
        keys=[self.epoch_key,self.csrf_key,self.retry_key,self.flow_key,*self.keys.values()]
        require(len(set(keys))==len(keys) and all(type(k) is bytes and len(k)==32 for k in keys))
        self.dsns=dict(config['dsns'])
        for role in ('bind_server','df_web','gate_auth'):
            with self.connection(role):
                pass

    @contextmanager
    def connection(self,role):
        require(role in ('bind_server','df_web','gate_auth'))
        params=psycopg.conninfo.conninfo_to_dict(self.dsns[role])
        require(params.get('user')==role and params.get('host')=='127.0.0.1'
                and not params.keys()-{'host','port','user','dbname','password'})
        with psycopg.connect(**params,hostaddr='127.0.0.1',connect_timeout=3,
                              options='-c search_path=pg_catalog -c statement_timeout=4000') as c:
            result=c.execute("""SELECT session_user,current_user,rolsuper,rolbypassrls,rolinherit,
             rolcreatedb,rolcreaterole,rolreplication,EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
             FROM pg_roles r WHERE r.rolname=session_user""").fetchone()
            require(result==(role,role,False,False,False,False,False,False,False))
            yield c

    def public(self):
        return self.connection('df_web')

    def connect(self):
        return self.connection('bind_server')

    def spend(self,group,identity,limit):
        scope=hmac.digest(self.flow_key,('limit/'+group+'/'+identity).encode(),'sha256')
        with self.connect() as c:
            count=c.execute('SELECT gate.spend(%s)',(scope,)).fetchone()[0]
        return count<=limit

    def verify(self,token):
        require(type(token) is str and len(token)<=8192)
        head=jwt.get_unverified_header(token)
        require(head.get('alg')=='RS256' and head.get('kid')==self.kid
                and set(head)<={'alg','kid','typ'})
        claims=jwt.decode(token,self.key,algorithms=['RS256'],issuer=self.issuer,
            audience='authenticated',options={'strict_aud':True,'require':
             ['iss','aud','exp','iat','nbf','sub','session_id']})
        require(all(type(claims[k]) is int for k in ('exp','iat','nbf')))
        require(claims['iat']<=claims['nbf']<claims['exp'])
        sub,sid=(UUID(claims[k]) for k in ('sub','session_id'))
        require(str(sub)==claims['sub'] and str(sid)==claims['session_id'] and sub.int and sid.int)
        return sub,sid,datetime.fromtimestamp(claims['exp'],timezone.utc)

    def pkce(self,state,browser):
        return hmac.digest(self.flow_key,('pkce/v1/'+state+browser).encode(),'sha256').hex()

    def start(self,cookie,data):
        exact(data,'serial','invite')
        serial=data['serial']
        require(serial=='' or codes.canonical(serial))
        dest=codes.PATH+serial if serial else '/'
        invitation=None
        if data['invite'] is not None:
            require(not serial)
            invitation=verifier(data['invite'])
        state,browser=nonce(),nonce()
        challenge=hashlib.sha256(self.pkce(state,browser).encode()).digest()
        args=dict(state=state,code_challenge=base64.urlsafe_b64encode(challenge).decode().rstrip('='),
                  code_challenge_method='S256',redirect_uri=self.origin+'/auth/callback',response_type='code')
        with self.connection('gate_auth') as c:
            c.execute('SELECT gate.begin_flow(%s,%s,%s,%s,%s)',
                      (digest(state),digest(browser),digest(cookie),dest,invitation))
        return self.issuer+'/authorize?'+urlencode(args),state,browser

    def finish(self,cookie,data,browser):
        exact(data,'state','code')
        state,code=data['state'],data['code']
        require(valid_hex(state) and valid_hex(browser) and valid_hex(code))
        with self.connection('gate_auth') as c:
            dest,inv=c.execute('SELECT * FROM gate.consume(%s,%s,%s)',
                               (digest(state),digest(browser),digest(cookie))).fetchone()
        require(dest=='/' or codes.parse_qr(self.origin+dest,self.origin))
        token=self.provider.exchange(code,self.pkce(state,browser),self.origin+'/auth/callback')
        sub,sid,expires=self.verify(token)
        fresh=nonce()
        ticket=nonce() if inv is not None else None
        with self.connection('gate_auth') as c:
            c.execute('SELECT gate.exchange(%s,%s,%s,%s,%s,%s,%s)',
                      (digest(fresh),self.issuer,sub,sid,expires,digest(ticket) if ticket else None,inv))
        self.logout(cookie)
        return fresh,dict(csrf=self.csrf(fresh),destination=dest,invitation='resume-'+ticket if ticket else None)

    def invitation(self,c,token,value):
        if type(value) is str and value.startswith('resume-'):
            require(valid_hex(value[7:]))
            mac=c.execute('SELECT gate.invitation(%s,%s)',(token,digest(value[7:]))).fetchone()[0]
            require(mac)
            return mac
        return verifier(value)
