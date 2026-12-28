"""Synthetic HTTPS issuer and database. Never part of web or SQL."""
import base64
import hashlib
import json
import secrets
import socket
import ssl
import subprocess
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
from uuid import uuid4

import jwt
import psycopg
import uvicorn
from cryptography.hazmat.primitives.asymmetric import rsa
from p0a.migrate import apply
from r2a.service import Issuer
from dist.p0a.web.app import App

OUT=Path('dist/p0a')
LOG=Path('dist/proof')
LOG.mkdir(exist_ok=True,parents=True)


def random():
    return secrets.token_hex(32)


class Provider:
    def __init__(self,db):
        self.private=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        self.jwk=dict(jwt.algorithms.RSAAlgorithm.to_jwk(self.private.public_key(),as_dict=True),
                      kid='local-1',alg='RS256',use='sig')
        self.db=db
        self.codes={}
        self.people=[str(uuid4()) for _ in range(7)]
        self.who=0
        self.online=True
        self.last=None
        self.opens=0

    def ready(self):
        return self.online

    def claims(self,index):
        now=int(time.time())
        return dict(iss=self.origin,sub=self.people[index],aud='authenticated',
                    session_id=str(uuid4()),exp=now+600,iat=now,nbf=now,
                    email='same@example.invalid',user_metadata={'actor':100,'role':'owner'})

    def sign(self,claims,key=None,kid='local-1'):
        return jwt.encode(claims,key or self.private,algorithm='RS256',headers={'kid':kid})

    def issue(self,params):
        assert params['redirect_uri']==self.callback and params['code_challenge_method']=='S256'
        code=random()
        self.codes[code]=(params['code_challenge'],self.who)
        self.opens+=1
        return code

    def exchange(self,code,verifier,redirect):
        challenge,person=self.codes.pop(code)
        if redirect!=self.callback or challenge!=base64.urlsafe_b64encode(
                hashlib.sha256(verifier.encode()).digest()).decode().rstrip('='):
            raise ValueError('binding')
        claims=self.claims(person)
        self.last=claims['session_id']
        self.db.execute("""INSERT INTO gate.provider_session(issuer,subject,sid,until_at)
          VALUES(%s,%s,%s,to_timestamp(%s))""",(self.origin,claims['sub'],self.last,claims['exp']))
        return self.sign(claims)

    async def __call__(self,scope,receive,send):
        assert scope['path']=='/authorize' and b'cookie' not in dict(scope['headers'])
        args={k:v[0] for k,v in parse_qs(scope['query_string'].decode()).items()}
        code=self.issue(args)
        url=self.callback+'?state='+args['state']+'&code='+code
        await send(dict(type='http.response.start',status=303,headers=[
            (b'location',url.encode()),(b'cache-control',b'no-store'),(b'referrer-policy',b'no-referrer')]))
        await send(dict(type='http.response.body',body=b''))


def listener():
    s=socket.socket()
    s.bind(('127.0.0.1',0))
    return s


@contextmanager
def serve(app,s,d):
    cfg=uvicorn.Config(app,ssl_certfile=d+'/cert',ssl_keyfile=d+'/key',access_log=False,
        log_level='critical',proxy_headers=False,server_header=False,lifespan='off',http='h11')
    server=uvicorn.Server(cfg)
    thread=threading.Thread(target=server.run,kwargs=dict(sockets=[s]),daemon=True)
    thread.start()
    for _ in range(100):
        if server.started: break
        time.sleep(.03)
    assert server.started
    try:
        yield server
    finally:
        server.should_exit=True
        thread.join(4)


class Fixture:
    def __init__(self,db,provider,root):
        self.db=db
        self.p=provider
        self.root=root
        provider.callback=root+'/auth/callback'
        self.keys={1:secrets.token_bytes(32),2:secrets.token_bytes(32)}
        self.cfg=dict(origin=root,issuer=provider.origin,kid='local-1',jwks={'keys':[provider.jwk]},
            dsns={r:self.dsn(r) for r in ('df_web','bind_server','gate_auth')},
            strip_keys=self.keys,manifest_sha256=hashlib.sha256((OUT/'web/manifest.json').read_bytes()).hexdigest(),
            **{k+'_v1':secrets.token_bytes(32) for k in ('csrf','retry','epoch','flow')})
        for i,label in enumerate(('Hoa','<b>Kiểm tra</b>','Vi','Ngọc','Khánh','Tắt')):
            db.execute('INSERT INTO gate.identity(issuer,subject,enabled,label) VALUES(%s,%s,%s,%s)',
                       (provider.origin,provider.people[i],i!=5,label))
        db.execute("""INSERT INTO household.home VALUES(81),(82);
           INSERT INTO household.history(actor,home,version,permission) VALUES
           (100,81,1,'owner'),(101,81,1,'editor'),(102,81,1,'viewer'),(103,82,1,'owner');
           INSERT INTO household.member SELECT actor,home,grant_id,version,true FROM household.history;
           INSERT INTO gate.contact VALUES(81,104);
           INSERT INTO df.issuer VALUES(25);
           INSERT INTO df.batch VALUES(87,25,'strip1');
           INSERT INTO df.authority VALUES('df_a',25,999,1,true)""")
        self.app=App(self.cfg,provider)

    def dsn(self,role):
        return psycopg.conninfo.make_conninfo(host='127.0.0.1',port=self.db.info.port,
                                              dbname=self.db.info.dbname,user=role)

    def sample(self,version=1):
        pairs=[]
        issuer=Issuer(lambda:psycopg.connect(self.dsn('df_a')),version,self.keys[version])
        issuer.issue(uuid4(),87,'strip1',deliver=lambda r,s:pairs.append((r.serial,s)))
        return pairs[0]

    def counts(self):
        return self.db.execute('SELECT (SELECT count(*) FROM household.receipt),'
           '(SELECT count(*) FROM paper.observation),(SELECT count(*) FROM paper.seal_receipt)').fetchone()

    async def __call__(self,scope,receive,send):
        await self.app(scope,receive,send)


@contextmanager
def fixture():
    with psycopg.connect(autocommit=True) as db, tempfile.TemporaryDirectory() as d:
        assert db.info.host=='127.0.0.1' and db.info.dbname=='postgres'
        assert db.execute("SHOW server_version_num").fetchone()[0].startswith('16')
        assert db.execute("SELECT count(*) FROM pg_roles WHERE rolname !~ '^pg_'").fetchone()==(1,)
        assert db.execute("SHOW data_directory").fetchone()[0]==__import__('os').environ['P0_EMPTY_CLUSTER']
        db.execute('CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN')
        checksum=(OUT/'001.sha256').read_text().strip()
        assert apply(db,OUT,checksum) and not apply(db,OUT,checksum)
        print('PG',db.info.server_version,'migration atomic, repeat no-op',checksum)
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',d+'/key',
            '-out',d+'/cert','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],
            check=True,stderr=subprocess.DEVNULL)
        s,t=listener(),listener()
        p=Provider(db)
        p.origin='https://localhost:'+str(t.getsockname()[1])
        f=Fixture(db,p,'https://127.0.0.1:'+str(s.getsockname()[1]))
        with serve(f,s,d),serve(p,t,d):
            yield f
