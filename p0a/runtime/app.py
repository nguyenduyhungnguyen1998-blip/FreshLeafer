"""Direct TLS ASGI only. Disable proxy middleware, access logs and external reloaders."""
import asyncio
import base64
import hashlib
import hmac
import json
from pathlib import Path
import re
from urllib.parse import parse_qsl

from . import api,codes
from .auth import Core,nonce,valid_hex

ROOT=Path(__file__).resolve().parent
SESSION='__Host-dopfresh'
FLOW='__Host-flow-'
CALLBACK='/auth/callback'
GROUP={'/auth/start':'auth','/auth/finish':'auth','/claim':'claim','/lookup':'lookup',
       '/family/issue':'invite','/family/preview':'invite','/family/accept':'invite'}
LIMIT={'auth':20,'claim':12,'lookup':60,'invite':20}


def cookies(raw):
    jar={}
    if raw:
        for part in raw.split(';'):
            name,sep,value=part.strip().partition('=')
            api.require(sep and name==name.strip() and name not in jar)
            api.require(name==SESSION or re.fullmatch(FLOW+'[a-f0-9]{64}',name))
            api.require(valid_hex(value))
            jar[name]=value
    return jar


def cookie(name,value):
    flags='Strict' if name==SESSION else 'Lax; Max-Age='+('180' if value else '0')
    return f'{name}={value}; Path=/; HttpOnly; Secure; SameSite={flags}'


def check(scope):
    api.require(scope['scheme']=='https' and not scope.get('root_path'))
    headers={}
    for k,v in scope['headers']:
        key=k.decode('ascii').lower()
        api.require(key not in headers and not key.startswith(('forwarded','x-forwarded','x-real-',
          'x-actor','x-role','x-issuer','x-user','x-house','x-client','authorization','transfer-encoding')))
        headers[key]=v.decode('latin1')
    path=scope['raw_path'].decode('ascii')
    api.require(path==scope['path'])
    query=scope['query_string']
    if path==CALLBACK:
        api.require(scope['method']=='GET' and len(query)<200 and headers.get('sec-fetch-mode')=='navigate')
        pairs=parse_qsl(query.decode('ascii'),strict_parsing=True,keep_blank_values=True)
        api.require(len(pairs)==2 and {k for k,v in pairs}=={'code','state'} and all(valid_hex(v) for k,v in pairs))
    else:
        api.require(not query)
    return path,headers


class App:
    def __init__(self,config,provider):
        manifest=(ROOT/'manifest.json').read_bytes()
        api.require(hashlib.sha256(manifest).hexdigest()==config['manifest_sha256'])
        files=json.loads(manifest)
        actual={str(p.relative_to(ROOT)) for p in ROOT.rglob('*') if p.is_file() and p.name!='manifest.json'}
        api.require(actual==set(files))
        for name,sha in files.items():
            p=ROOT/name
            api.require(not p.is_symlink() and hashlib.sha256(p.read_bytes()).hexdigest()==sha)
        routes=json.loads((ROOT/'paths.json').read_bytes())
        api.require(len(routes)==19)
        self.files={k:(mime,(ROOT/'static'/name).read_bytes()) for k,(name,mime) in routes.items()}
        inline=self.files['/'][1].split(b'<script>',1)[1].split(b'</script>',1)[0]
        pin=base64.b64encode(hashlib.sha256(inline).digest()).decode()
        self.csp=("default-src 'self'; script-src 'self' 'sha256-"+pin+"'; img-src 'self' blob:; "
                  "object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'")
        self.core=Core(config,provider)

    def route(self,scope,path,h,body):
        b=self.core
        api.require('https://'+h['host']==b.origin and h.get('origin',b.origin)==b.origin)
        jar=cookies(h.get('cookie',''))
        tok=jar.get(SESSION,'')
        if scope['method']=='GET':
            api.require(not body)
            if path=='/health':
                return 200,{'ok':True},[]
            if path=='/bootstrap':
                key=tok or nonce()
                return 200,{'csrf':b.csrf(key)},[] if tok else [cookie(SESSION,key)]
            if path==CALLBACK:
                return 200,self.files['/'],[]
            if path in self.files:
                return 200,self.files[path],[]
            serial=codes.parse_qr(b.origin+path,b.origin)
            if serial:
                if h.get('sec-fetch-mode')=='navigate':
                    return 200,self.files['/'],[]
                if not b.spend('lookup',scope['client'][0],LIMIT['lookup']):
                    return 429,{},[]
                return 200,{'message':codes.resolve(b.public,serial)},[]
            return 404,{},[]
        api.require(scope['method']=='POST' and h['origin']==b.origin and tok and
                    h['content-type']=='application/json' and h['content-length']==str(len(body))
                    and hmac.compare_digest(b.csrf(tok),h['x-csrf']))
        if path in GROUP:
            group=GROUP[path]
            if not b.spend(group,scope['client'][0],LIMIT[group]):
                return 429,{},[]
        data=json.loads(body.decode(),object_pairs_hook=api.unique)
        api.require(type(data) is dict)
        if path=='/lookup':
            api.exact(data,'mode','value')
            api.require(data['mode'] in ('manual','qr'))
            serial=codes.manual(data['value']) if data['mode']=='manual' else codes.parse_qr(data['value'],b.origin)
            api.require(serial)
            return 200,{'serial':serial},[]
        if path=='/logout':
            api.exact(data)
            b.logout(tok)
            return 200,{},[cookie(SESSION,nonce())]
        api.require(b.provider.ready() is True)
        if path=='/auth/start':
            url,state,binding=b.start(tok,data)
            return 200,{'authorize':url},[cookie(FLOW+state,binding)]
        if path=='/auth/finish':
            name=FLOW+data['state']
            key,result=b.finish(tok,data,jar[name])
            return 200,result,[cookie(SESSION,key),cookie(name,'')]
        if path=='/context':
            api.exact(data,'serial')
            return 200,b.context(tok,data['serial']),[]
        if path in ('/seal','/claim','/pantry'):
            return 200,getattr(b,path[1:])(tok,data),[]
        if path in {'/family/'+a for a in ('guest','roster','issue','cancel','remove','preview','accept')}:
            result,new=b.family(tok,path[8:],data)
            return 200,result,[cookie(SESSION,new)] if new else []
        return 404,{},[]

    async def __call__(self,scope,receive,send):
        if scope['type']!='http':
            raise RuntimeError('HTTP only')
        path=''
        try:
            path,h=check(scope)
            body=bytearray()
            async with asyncio.timeout(5):
                while True:
                    event=await receive()
                    api.require(event['type']=='http.request' and len(body)+len(event['body'])<=2048)
                    body.extend(event['body'])
                    if not event.get('more_body'): break
            status,value,headers=await asyncio.to_thread(self.route,scope,path,h,body)
        except Exception:
            status=401 if path in ('/context','/pantry') else 400
            value,headers={'message':'Không thể tiếp tục. Vui lòng kiểm tra lại.'},[]
        mime,data=value if type(value) is tuple else ('application/json',json.dumps(value).encode())
        fields=[('content-type',mime),('cache-control','no-store'),('referrer-policy','no-referrer'),
                ('x-content-type-options','nosniff'),('permissions-policy','camera=(self), microphone=()'),
                ('content-security-policy',self.csp),('content-length',str(len(data)))]
        fields.extend(('set-cookie',v) for v in headers)
        await send(dict(type='http.response.start',status=status,
                        headers=[(k.encode(),v.encode()) for k,v in fields]))
        await send(dict(type='http.response.body',body=data))
