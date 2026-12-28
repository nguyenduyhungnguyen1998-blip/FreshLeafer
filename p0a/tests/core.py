"""Loopback-only acceptance. No credential or proof values in test output."""
import http.client
import json
import ssl
import threading
import re
from urllib.parse import parse_qs,urlsplit
from uuid import uuid4

import psycopg
from .harness import App,fixture,random
from dist.p0a.web.api import Invalid
from dist.p0a.web.app import FLOW,SESSION
from dist.p0a.web.auth import jwt


def op(**fields):
    return dict(op=str(uuid4()),**fields)


def payload(pair):
    return op(serial=pair[0],proof=pair[1],food=dict(name='Cá trùng',alias='Buổi tối',
              place='cool',grams='350',bought='',expiry='',shop=''))


def denied(fn):
    try:
        fn()
    except (Invalid,ValueError,TypeError,KeyError,psycopg.Error,jwt.InvalidTokenError):
        return
    raise AssertionError('unexpected permission')


class Client:
    def __init__(self,f):
        self.f=f
        self.jar={}
        self.csrf=self.call('/bootstrap')['csrf']

    def call(self,path,data=None,status=200,extra=None,raw=None):
        conn=http.client.HTTPSConnection('127.0.0.1',urlsplit(self.f.root).port,
              context=ssl._create_unverified_context(),timeout=8)
        headers={'Origin':self.f.root,'Cookie':'; '.join(k+'='+v for k,v in self.jar.items())}
        body=None
        if data is not None or raw is not None:
            headers.update({'Content-Type':'application/json','X-CSRF':self.csrf})
            body=raw if raw is not None else json.dumps(data).encode()
        headers.update(extra or {})
        conn.request('POST' if body else 'GET',path,body,headers)
        r=conn.getresponse()
        value=r.read()
        assert r.status==status,(path.split('?')[0][:15],r.status,status)
        assert r.getheader('cache-control')=='no-store' and not r.getheader('access-control-allow-origin')
        for k,v in r.getheaders():
            if k.lower()=='set-cookie':
                name,token=v.split(';')[0].split('=')
                assert 'HttpOnly' in v and 'Secure' in v and 'Domain=' not in v
                if token:self.jar[name]=token
                else:self.jar.pop(name,None)
        conn.close()
        result=json.loads(value)
        if 'csrf' in result:self.csrf=result['csrf']
        return result

    def start(self,who,serial='',invite=None):
        self.f.p.who=who
        url=self.call('/auth/start',dict(serial=serial,invite=invite))['authorize']
        args={k:v[0] for k,v in parse_qs(urlsplit(url).query).items()}
        return dict(state=args['state'],code=self.f.p.issue(args))

    def login(self,n,status=200):
        return self.call('/auth/finish',self.start(n),status)

    def context(self,sid='',status=200):
        return self.call('/context',dict(serial=sid),status)


def roles(f):
    db=f.db
    assert db.execute("""SELECT count(*) FROM pg_tables t JOIN pg_class c ON c.relname=t.tablename
      AND c.relnamespace=t.schemaname::regnamespace WHERE schemaname IN
      ('household','family','paper','gate','df','pantry') AND NOT(c.relrowsecurity AND c.relforcerowsecurity)""").fetchone()==(0,)
    for r in ('bind_server','gate_auth','df_web','anon','authenticated'):
        assert not db.execute("""SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
          WHERE n.nspname IN ('gate','df','household','family','paper','pantry') AND c.relkind='r'
          AND has_table_privilege(%s,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')""",(r,)).fetchall()
        if r in ('anon','authenticated'):
            assert not db.execute("""SELECT 1 FROM pg_proc WHERE pronamespace IN
             ('gate'::regnamespace,'household'::regnamespace,'family'::regnamespace,'paper'::regnamespace,
             'pantry'::regnamespace,'df'::regnamespace) AND has_function_privilege(%s,oid,'execute')""",(r,)).fetchall()
    with psycopg.connect(f.dsn('bind_server'),autocommit=True) as c:
        for sql in ('SELECT * FROM household.food','SELECT * FROM gate.identity','SET ROLE bind_api',
                    'SET ROLE gate_auth','SELECT family.sign_in(null,100)','SELECT household.login_fixture(null,100)',
                    'SELECT gate.exchange(null,null,null,null,null,null,null)','SELECT df.operate(null,null,null,null,null,null,null)'):
            denied(lambda:c.execute(sql))
    denied(lambda:App({},None))
    denied(lambda:App(dict(f.cfg,manifest_sha256='0'*64),f.p))
    denied(lambda:App(dict(f.cfg,dsns=dict(f.cfg['dsns'],bind_server=f.dsn('df_web'))),f.p))
    print('PASS isolated roles, forced RLS, grants, missing configuration and manifest drift')


def edge(f):
    a=Client(f)
    for path in ('/login','/seed','/issue','/rpc','/family/sign_in'):
        a.call(path,{},404)
    sid=f.sample()[0]
    valid=dict(mode='manual',value=sid)
    assert a.call('/lookup',valid)['serial']==sid
    for k in ('Host','Origin','X-Actor','X-Forwarded-Host','X-Forwarded-For','Forwarded','X-CSRF','Authorization'):
        a.call('/lookup',valid,400,extra={k:'invalid'})
    a.call('/bootstrap',status=400,extra={'Cookie':(SESSION+'='+random()+'; ')*2})
    a.call('/lookup',status=400,raw=('{"mode":"qr","mode":"manual","value":"'+sid+'"}').encode())
    a.call('/lookup',status=400,raw=b' '*2050+json.dumps(valid).encode())
    uri=f.root+'/r2/v1/'+sid
    for bad in (uri+'?',uri+'#frag',uri.replace('127.0.0.1','localhost'),uri+'/',uri+'?x=1'):
        a.call('/lookup',dict(mode='qr',value=bad),400)
    assert a.call('/lookup',dict(mode='qr',value=uri))['serial']==sid
    a.call('/auth/start',dict(serial='https://example.invalid',invite=None),400)
    print('PASS HTTPS allowlist, origin, headers, cookies, CSRF, body, exact D1')
    claims=f.p.claims(0)
    verify=f.app.core.verify
    verify(f.p.sign(claims))
    for k,v in [('iss',f.root),('aud','other'),('exp',1),('nbf',claims['exp']+1),('sub','not-uuid'),
                ('session_id','no'),('aud',['authenticated'])]:
        denied(lambda:verify(f.p.sign(dict(claims,**{k:v}))))
    denied(lambda:verify(f.p.sign(claims,kid='other')))
    badkey=__import__('cryptography.hazmat.primitives.asymmetric.rsa',fromlist=['']).generate_private_key(65537,2048)
    denied(lambda:verify(f.p.sign(claims,key=badkey)))
    denied(lambda:verify(jwt.encode(claims,random(),algorithm='HS256',headers={'kid':'local-1'})))
    x=a.start(0,sid)
    Client(f).call('/auth/finish',x,400)
    y=a.start(0,f.sample()[0])
    a.call('/auth/finish',dict(x,code=y['code']),400)
    a.call('/auth/finish',x,400)
    z=a.start(0,sid)
    f.db.execute("UPDATE gate.flow SET deadline=clock_timestamp()-interval '1 second'")
    a.call('/auth/finish',z,400)
    a.login(5,400)
    a.login(6,400)
    req=a.start(0,sid)
    assert a.call('/auth/finish',req)['destination']=='/r2/v1/'+sid
    a.call('/auth/finish',req,400)
    assert a.context()['actor']==100
    f.p.online=False
    a.context(status=401)
    f.p.online=True
    f.db.execute('UPDATE gate.provider_session SET revoked=true WHERE sid=%s',(f.p.last,))
    a.context(status=401)
    print('PASS signed JWT negatives, PKCE crossed codes, expiry, replay, disabled, unknown, live revocation')
    for group in ('auth','lookup','claim','invite'):
        assert f.app.core.spend(group,'synthetic',1)
        assert not App(f.cfg,f.p).core.spend(group,'synthetic',1)
    print('PASS database limits across application instances')


def lost(f,a,path,data):
    # Suppress the first response only after the business transaction has committed.
    original=f.app
    held=threading.Event()
    release=threading.Event()
    async def intercept(scope,receive,send):
        async def delay(event):
            if event['type']=='http.response.start' and event['status']==200:
                held.set()
                await __import__('asyncio').to_thread(release.wait,6)
                raise RuntimeError('test disconnect')
            await send(event)
        await original(scope,receive,delay)
    f.app=intercept
    def attempt():
        try:a.call(path,data)
        except (http.client.HTTPException,AssertionError,ConnectionError):return
    worker=threading.Thread(target=attempt)
    worker.start()
    try:
        assert held.wait(5)
        committed=f.counts()
        f.app=App(f.cfg,f.p)
        result=a.call(path,data)
        assert f.counts()==committed and result['op']==data['op']
    finally:
        release.set()
        worker.join(7)
    assert not worker.is_alive()
    return committed


def receipts(f):
    owner,editor,viewer,other=[Client(f) for _ in range(4)]
    for i,a in enumerate((owner,editor,viewer,other)):
        a.login(i)
        assert a.context()['actor']==100+i
    x=payload(f.sample(1))
    owner.call('/claim',dict(x,proof='0'*12),400)
    owner.call('/claim',dict(x,role='owner'),400)
    owner.call('/claim',dict(x,food=dict(x['food'],name=' ')),400)
    viewer.call('/claim',x,400)
    assert f.counts()==(0,0,0)
    assert lost(f,editor,'/claim',x)==(1,0,0)
    assert other.context(x['serial'])==other.context(f.sample()[0])
    print('PASS same email separate actors, foreign equals unbound, claim held ACK old key PG 0 -> 1 -> 1')
    for i in range(3):
        y=x if not i else payload(f.sample(2))
        if i:editor.call('/claim',y)
        serial=y['serial']
        obs=op(serial=serial,epoch=editor.context()['epoch'],source='manual',hex='#9861B1')
        viewer.call('/seal',dict(obs,epoch=viewer.context()['epoch']),400)
        if i<2:editor.call('/seal',obs)
        else:
            assert f.counts()==(3,2,2)
            assert lost(f,editor,'/seal',obs)==(3,3,3)
            editor.call('/seal',dict(obs,op=str(uuid4())),400)
        assert viewer.context(serial)['observation']['source']=='manual'
    print('PASS viewer denied writes, committed response held, second instance stable CSRF + epoch, seal PG 2 -> 3 -> 3')
    owner.call('/logout',{})
    owner.context(status=401)


def family(f):
    a,guest,wrong=[Client(f) for _ in range(3)]
    a.login(0)
    guest.login(4)
    wrong.login(3)
    roster=a.call('/family/roster',{})
    assert roster['contacts']==[104] and set(roster['labels'])=={'100','101','102','104'}
    a.call('/family/issue',op(person=103,role='editor'),400)
    a.call('/family/remove',op(id=roster['members'][0]['grant']),400)
    for mode in ('cancel','expire','join','rejoin'):
        item=a.call('/family/issue',op(person=104,role='editor'))
        inv=dict(invite=item['invite'])
        wrong.call('/family/preview',inv,400)
        if mode=='cancel':
            a.call('/family/cancel',op(id=item['id']))
        if mode=='expire':
            f.db.execute("UPDATE family.invitation SET expires=clock_timestamp()-interval '1 minute' WHERE id=%s",(item['id'],))
        if mode in ('cancel','expire'):
            guest.call('/family/preview',inv,400)
            continue
        assert guest.call('/family/preview',inv)['home']==81
        join=op(**inv)
        assert guest.call('/family/accept',join)['joined']
        assert guest.call('/family/accept',join)['joined']
        guest.call('/family/accept',op(**inv),400)
        assert guest.context()['role']=='editor'
        grant=next(m['grant'] for m in a.call('/family/roster',{})['members'] if m['person']==104)
        if mode=='join':
            a.call('/family/remove',op(id=grant))
            guest.context(status=401)
            old=guest
            guest=Client(f)
            guest.login(4)
    old.context(status=401)
    assert f.db.execute('SELECT version FROM household.member WHERE actor=104').fetchone()==(2,)
    print('PASS scoped contacts, last owner, recipient, cancel, expiry, explicit join, replay, revoke, rejoin')


if __name__=='__main__':
    import sys
    with fixture() as f:
        roles(f)
        globals()[sys.argv[1]](f)
