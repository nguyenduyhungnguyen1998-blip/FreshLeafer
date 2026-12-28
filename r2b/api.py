"""Loopback fixture only. The browser receives neither DB credentials nor verifier material."""
import hashlib
import hmac
import json
import re
import secrets
import unicodedata
from datetime import date,datetime
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from uuid import UUID
from zoneinfo import ZoneInfo

import psycopg
from psycopg.types.json import Jsonb
from r2a import service as codes

PEOPLE={'mai':1,'lan':2,'minh':3,'an':4,'bao':5}
FAIL='Chưa kích hoạt được. Kiểm tra mã trên giấy và mã dưới lớp che, rồi thử lại.'
AUTH='Hãy chọn lại tài khoản thử để tiếp tục.'


class Invalid(Exception):
    pass


def require(ok):
    if not ok:
        raise Invalid()


def exact(data,*keys):
    require(type(data) is dict and data.keys()==set(keys))


def unique(pairs):
    obj=dict(pairs)
    require(len(obj)==len(pairs))
    return obj


def hidden(value):
    require(type(value) is str and len(value)<=14 and value.isascii())
    normalized=value.upper().translate(str.maketrans('ILO','110'))
    alphabet='['+codes.ALPHABET+']'
    require(re.fullmatch(alphabet+'{12}|'+alphabet+r'{4}([ -])'+alphabet+r'{4}\1'+alphabet+'{4}',normalized))
    return normalized.replace('-','').replace(' ','')


def clean_food(fields):
    exact(fields,'name','bought','place','expiry','grams','shop','alias')
    out={}
    for k,v in fields.items():
        require(type(v) is str and len(v)<=64 and all(c.isprintable() for c in v))
        out[k]=unicodedata.normalize('NFC',v.strip())
    require(out['name'] and out['place'] in ('','cool','frozen','room','other'))
    require(re.fullmatch('[1-9][0-9]{0,5}|',out['grams']))
    for k in ('bought','expiry'):
        if out[k]:
            require(date.fromisoformat(out[k]).isoformat()==out[k])
    require(out['bought']<=datetime.now(ZoneInfo('Asia/Ho_Chi_Minh')).date().isoformat())
    require(not out['expiry'] or out['expiry']>=out['bought'])
    return out


def digest(cookie):
    return hashlib.sha256(cookie.encode('ascii')).digest()


class Backend:
    def __init__(self,connect,public,keys):
        self.connect=connect
        self.public=public
        self.keys=keys
        self.epoch_key=secrets.token_bytes(32)
        self.csrf_key=secrets.token_bytes(32)
        self.retry_key=secrets.token_bytes(32)

    def csrf(self,cookie):
        return hmac.digest(self.csrf_key,cookie.encode(),'sha256').hex()

    def login(self,previous,persona):
        require(type(persona) is str and persona in PEOPLE)
        cookie=secrets.token_hex(32)
        with self.connect() as c:
            c.execute('SELECT household.logout(%s)',(digest(previous),))
            c.execute('SELECT household.login_fixture(%s,%s)',(digest(cookie),PEOPLE[persona]))
        return cookie

    def logout(self,cookie):
        with self.connect() as c:
            c.execute('SELECT household.logout(%s)',(digest(cookie),))

    def context(self,cookie,sid):
        require(sid=='' or codes.canonical(sid))
        with self.connect() as c:
            token=digest(cookie)
            info=c.execute('SELECT household.context(%s,%s)',(token,sid)).fetchone()[0]
            # Only the BFF sees the live pointer. Never accept epoch as a credential.
            pointer=UUID(info.pop('_grant')).bytes+info.pop('_version').to_bytes(4,'big')
            info['epoch']=hmac.digest(self.epoch_key,b'DOPFRESH/context/v1\0'+token+pointer,'sha256').hex()
            return info

    def claim(self,cookie,data):
        exact(data,'serial','op','proof','food')
        sid=data['serial']
        require(codes.canonical(sid) and type(data['op']) is str and len(data['op'])==36)
        op=UUID(data['op'])
        require(op.version==4 and str(op)==data['op'])
        secret=hidden(data['proof'])
        fields=clean_food(data['food'])
        tok=digest(cookie)
        with self.connect() as c:
            version,expected,home=c.execute('SELECT * FROM household.challenge(%s,%s,%s)',
                                            (tok,op,sid)).fetchone()
            require(version in self.keys)
            proof=codes.mac(self.keys[version],version,sid,secret)
            require(hmac.compare_digest(proof,expected))
            canonical=json.dumps(['claim-v1',home,sid,fields,version],sort_keys=True,
                                 separators=(',',':')).encode('ascii')
            fp=hmac.digest(self.retry_key,canonical+b'\0'+proof,'sha256')
            item=c.execute('SELECT household.bind(%s,%s,%s,%s,%s,%s,%s)',
                           (tok,op,sid,version,proof,fp,Jsonb(fields))).fetchone()[0]
        return {'op':str(op),'foodId':str(item)}


def server(backend,static=None,host='127.0.0.1',tls=None):
    require(host=='127.0.0.1')
    assets=static or {}
    script_policy=(f"script-src 'self' 'sha256-{backend.script_hash}'; " if hasattr(backend,'script_hash') else '')

    scheme='https://' if tls else 'http://'
    secure='; Secure' if tls else ''

    class Handler(BaseHTTPRequestHandler):
        server_version='DOPFRESH'
        sys_version=''

        def setup(self):
            super().setup()
            self.connection.settimeout(8)

        def log_message(self,*args):
            pass

        def send_error(self,code,*args,**kwargs):
            self.reply(code,{'message':FAIL})

        def reply(self,status,obj,cookie=None):
            mime,body=obj if type(obj) is tuple else ('application/json',json.dumps(obj).encode())
            self.send_response(status)
            for key,value in [('Content-Type',mime),('Cache-Control','no-store'),
                              ('Referrer-Policy','no-referrer'),('X-Content-Type-Options','nosniff'),
                              ('Permissions-Policy','camera=(self), microphone=()'),
                              ('Content-Security-Policy',script_policy+"default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'")]:
                self.send_header(key,value)
            if cookie is not None:
                self.send_header('Set-Cookie',f'{cookie_name}={cookie}; Path=/; HttpOnly; SameSite=Strict'+secure+
                                 ('' if cookie else '; Max-Age=0'))
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            if self.command!='HEAD':
                self.wfile.write(body)

        def one(self,name):
            values=self.headers.get_all(name) or []
            require(len(values)==1)
            return values[0]

        def session(self):
            raw=self.headers.get_all('Cookie') or []
            values=re.findall(r'(?:^|;\s*)'+re.escape(cookie_name)+r'=([^;]*)',';'.join(raw))
            require(len(values)<=1)
            if not values:
                return ''
            require(re.fullmatch('[0-9a-f]{64}',values[0]))
            return values[0]

        def route(self):
            authority='127.0.0.1:'+str(self.server.server_port)
            require(self.one('Host')==authority and self.requestline.split()[1]==self.path)
            require(all(not k.lower().startswith(('x-actor','x-role','x-issuer','x-user',
                        'x-forwarded','x-household','authorization','forwarded')) for k in self.headers))
            if self.command=='GET':
                if 'Origin' in self.headers:
                    require(self.one('Origin')==scheme+authority)
                if self.path=='/bootstrap':
                    token=self.session() or secrets.token_hex(32)
                    return self.reply(200,{'csrf':backend.csrf(token)},token if not self.session() else None)
                if self.path.startswith(codes.PATH):
                    serial=codes.parse_qr(codes.ORIGIN+self.path)
                    if serial and self.headers.get('Sec-Fetch-Mode')=='navigate' and '/' in assets:
                        return self.reply(200,assets['/'])
                    return self.reply(200,{'message':codes.resolve(backend.public,serial)})
                return self.reply(200,assets[self.path]) if self.path in assets else self.send_error(404)

            require(self.one('Origin')==scheme+authority)
            cookie=self.session()
            require(cookie and hmac.compare_digest(self.one('X-CSRF'),backend.csrf(cookie)))
            require(self.one('Content-Type')=='application/json' and 'Transfer-Encoding' not in self.headers)
            length=self.one('Content-Length')
            require(re.fullmatch('[1-9][0-9]{0,3}',length) and int(length)<=2048)
            raw=self.rfile.read(int(length))
            require(len(raw)==int(length))
            data=json.loads(raw.decode('utf8'),object_pairs_hook=unique)
            if self.path.startswith('/family/') and hasattr(backend,'family'):
                try:
                    result,rotated=backend.family(cookie,self.path[8:],data)
                except (Invalid,ValueError,TypeError,psycopg.Error):
                    return self.reply(400,{'message':backend.family_error})
                return self.reply(200,result,rotated)
            if self.path=='/lookup':
                exact(data,'mode','value')
                require(data['mode'] in ('qr','manual'))
                parse=codes.parse_qr if data['mode']=='qr' else codes.manual
                serial=parse(data['value'])
                require(serial)
                return self.reply(200,{'serial':serial})
            if self.path=='/login':
                exact(data,'persona')
                token=backend.login(cookie,data['persona'])
                return self.reply(200,{'csrf':backend.csrf(token)},token)
            if self.path=='/logout':
                exact(data)
                backend.logout(cookie)
                # One unauthenticated nonce before all tabs bootstrap after logout.
                return self.reply(200,{},secrets.token_hex(32))
            if self.path=='/pantry' and hasattr(backend,'pantry'):
                try:
                    return self.reply(200,backend.pantry(cookie,data))
                except (psycopg.errors.NoDataFound,psycopg.errors.InsufficientPrivilege):
                    return self.reply(401,{'message':AUTH})
            if self.path=='/context':
                exact(data,'serial')
                try:
                    info=backend.context(cookie,data['serial'])
                except (psycopg.errors.NoDataFound,psycopg.errors.InsufficientPrivilege):
                    return self.reply(401,{'message':AUTH})
                return self.reply(200,info)
            if self.path=="/seal" and hasattr(backend,"seal"):
                return self.reply(200,backend.seal(cookie,data))
            if self.path=='/claim':
                return self.reply(200,backend.claim(cookie,data))
            raise Invalid()

        def do_GET(self):
            try:
                self.route()
            except (Invalid,ValueError,TypeError,UnicodeError,RecursionError,psycopg.Error):
                self.send_error(400)
        do_POST=do_GET

    class Local(ThreadingHTTPServer):
        def handle_error(self,*args):
            # No tracebacks with request material.
            pass
    app=Local((host,0),Handler)
    cookie_name=('__Host-' if tls else '')+f'dfb-{app.server_port}-{secrets.token_hex(8)}'
    if tls:
        # Keep TLS on the per-connection thread, after Handler.setup sets its timeout.
        # A preconnected idle socket must not block accept() for all browser tabs.
        app.socket=tls.wrap_socket(app.socket,server_side=True,do_handshake_on_connect=False)
    return app
