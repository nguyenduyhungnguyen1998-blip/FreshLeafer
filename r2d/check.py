"""No HTTP body, session, invitation or receipt is printed, including on failure."""
import contextlib
import copy
from concurrent.futures import ThreadPoolExecutor
import json
import threading
import time
import traceback
from http.client import HTTPConnection
from uuid import uuid4

import psycopg as pg
from r2b.check import payload, base, reject, api
from r2c.check import data_for
from r2c.backend import counts as color_counts
from .backend import cluster, FAIL, verifier


def op(**kw):
    return dict(op=str(uuid4()),**kw)


def issue(b,a,role='editor',person=6):
    return b.family(a,'issue',op(role=role,person=person))[0]


def join(b,t,i):
    return b.family(t,'accept',op(invite=i['invite']))[1]


def grant(b,a,n=6):
    return next(x['grant'] for x in b.family(a,'roster',{})[0]['members'] if x['person']==n)


def counts(f):
    return f.db.execute("""SELECT (SELECT count(*) FROM household.history),
       (SELECT count(*) FROM household.member WHERE enabled),
       (SELECT count(*) FROM family.invitation WHERE state='used'),
       (SELECT count(*) FROM family.receipt),(SELECT count(*) FROM family.audit)""").fetchone()


def rights(f):
    assert f.db.execute("""SELECT count(*) FROM pg_class WHERE relnamespace='family'::regnamespace
        AND relkind='r' AND relrowsecurity AND relforcerowsecurity""").fetchone()==(4,)
    assert f.db.execute("""SELECT count(*) FROM pg_proc p,LATERAL aclexplode(proacl) x
        WHERE pronamespace='family'::regnamespace AND x.grantee=0""").fetchone()==(0,)
    for role in ('df_web','df_a','df_b','bind_server'):
        with (f.connect() if role=='bind_server' else base.login(role)) as c:
            c.autocommit=True
            c.execute("SET app.actor='1'; SET app.role='owner'")
            queries=['SET ROLE bind_owner','SET ROLE bind_api']
            for table in ('visitor','invitation','receipt','audit'):
                queries.extend(cmd.format('family.'+table) for cmd in (
                    'SELECT * FROM {}','INSERT INTO {} DEFAULT VALUES','DELETE FROM {}',
                    'UPDATE {} SET '+('state=state' if table=='invitation' else 'actor=actor'),'TRUNCATE {} CASCADE'))
            if role!='bind_server':
                queries+=['SELECT family.'+name+'('+','.join(['NULL']*n)+')'
                          for name,n in [('roster',1),('preview',2),('sign_in',2),('sign_out',1),('guest',1),
                                         ('manage',7),('accept',4)]]
            for q in queries:
                base.denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
            if role=='bind_server':
                reject(lambda:c.execute("SELECT family.roster(NULL)"))
                reject(lambda:c.execute("SELECT family.accept(NULL,NULL,NULL,NULL)"))
            print('DENY',role,len(queries))


def parallel(f,a,other):
    b=f.bff
    for mode in ('same op','different ops','two homes'):
        people=[b.login('','ha') for _ in range(20)]
        first=issue(b,a)
        second=issue(b,other) if mode=='two homes' else first
        args=op(invite=first['invite'])
        gate=threading.Barrier(20,timeout=20)
        before=counts(f)
        def run(i):
            with f.connect() as c:
                app=copy.copy(b)
                app.connect=lambda:c
                pid=c.info.backend_pid
                data=args if mode=='same op' else op(invite=(first if i%2 else second)['invite'])
                gate.wait()
                try:
                    return pid,app.family(people[i],'accept',data)[1]
                except (pg.errors.NoDataFound,pg.errors.InsufficientPrivilege):
                    return pid,None
        with ThreadPoolExecutor(20) as pool:
            rows=list(pool.map(run,range(20)))
        wins=[t for _,t in rows if t]
        delta=tuple(x-y for x,y in zip(counts(f),before))
        assert len(set(pid for pid,_ in rows))==20 and len(wins)==1 and delta==(1,)*5
        owner=a if b.context(wins[0],'')['house']==1 else other
        if mode=='same op':
            assert b.family(wins[0],'accept',args)[1] is None
        b.family(owner,'remove',op(id=grant(b,owner)))
        if mode=='two homes':
            t=b.login('','ha')
            for inv in (first,second):
                reject(lambda:join(b,t,inv))
        print('20 backend PIDs',mode,'winner 1, history/live/used/receipt/audit delta',delta)


def pair(f,left,right,first):
    # Keep the leading request in its actual transaction until a lock edge is visible.
    start=threading.Barrier(2,timeout=10)
    edges=[]
    def attempt(c,peer,leader,action):
        @contextlib.contextmanager
        def hold():
            with c:
                if not leader:
                    start.wait()
                yield c
                if leader:
                    start.wait()
                    deadline=time.monotonic()+6
                    while time.monotonic()<deadline:
                        if c.execute('SELECT pg_backend_pid()=ANY(pg_blocking_pids(%s))',(peer,)).fetchone()[0]:
                            edges.append((c.info.backend_pid,peer))
                            return
                        time.sleep(.01)
                    raise AssertionError('no lock edge')
        client=copy.copy(f.bff)
        client.connect=hold
        try:
            return action(client,hold)
        except (pg.errors.InsufficientPrivilege,pg.errors.NoDataFound):
            return None
    with f.connect() as c, (pg.connect(dbname=base.database) if getattr(right,'admin',False) else f.connect()) as d:
        d.execute("SET LOCAL lock_timeout='9s';SET LOCAL statement_timeout='13s'")
        with ThreadPoolExecutor(1) as pool:
            future=pool.submit(attempt,d,c.info.backend_pid,not first,right)
            answer=attempt(c,d.info.backend_pid,first,left)
            competitor=future.result(timeout=15)
    assert len(edges)==1
    return answer,competitor,edges[0]


def accept_races(f,a):
    b=f.bff
    for kind in ('cancel','expiry','inviter'):
        for first in (False,True):
            t=b.login('','ha')
            i=issue(b,a)
            args=op(invite=i['invite'])
            before=counts(f)
            def right(client,hold):
                if kind=='cancel':
                    return client.family(a,'cancel',op(id=i['id']))
                with hold() as c:
                    if kind=='expiry':
                        c.execute("UPDATE family.invitation SET expires=clock_timestamp()-interval '1 s' WHERE id=%s",(i['id'],))
                    else:
                        c.execute('UPDATE household.member SET enabled=false WHERE actor=1')
                return True
            right.admin=kind!='cancel'
            result,competitor,edge=pair(f,lambda c,_:c.family(t,'accept',args)[1],right,first)
            assert bool(result)==first and bool(competitor)==(not first or kind!='cancel')
            delta=tuple(x-y for x,y in zip(counts(f),before))
            assert delta==(int(first),int(first)-int(kind=='inviter'),int(first))+(int(first or kind=='cancel'),)*2
            if kind=='inviter':
                if not first:
                    reject(lambda:b.family(t,'preview',dict(invite=i['invite'])))
                f.db.execute('UPDATE household.member SET enabled=true WHERE actor=1')
            if first:
                b.family(a,'remove',op(id=grant(b,a)))
            print('LOCK accept vs',kind,'accept first',first,edge,delta)


def member_races(f,a):
    b=f.bff
    for kind in ('claim','seal'):
        for replay in (False,True):
            for first in (False,True):
                t=join(b,b.login('','ha'),issue(b,a))
                item=payload(f.sample())
                if kind=='seal':
                    b.claim(t,item)
                    item=data_for(b,t,item['serial'])
                request=lambda c,_:getattr(c,kind)(t,item)
                prior=request(b,None) if replay else None
                remove=op(id=grant(b,a))
                measure=f.counts if kind=='claim' else lambda:color_counts(f)
                before=measure()
                result,removed,edge=pair(f,request,lambda c,_:c.family(a,'remove',remove),first)
                assert bool(result)==first and removed and (not replay or not result or result==prior)
                delta=tuple(x-y for x,y in zip(measure(),before))
                assert delta==(int(first and not replay),)*len(delta)
                reject(lambda:request(b,None))
                print('LOCK remove vs',kind,'replay',replay,'request first',first,edge,delta)


def rollback(f,a):
    b=f.bff
    t=b.login('','tuan')
    i=issue(b,a,person=7)
    accept=op(invite=i['invite'])
    db=f.db
    db.execute("""CREATE FUNCTION family.inject() RETURNS trigger LANGUAGE plpgsql AS $$
               BEGIN RAISE EXCEPTION 'deliberate rollback'; END $$""")
    def attempt(actor,path,body,tables):
        for target in tables+['family.receipt','family.audit']:
            before=counts(f)
            db.execute(f'CREATE TRIGGER halt AFTER INSERT OR UPDATE ON {target} FOR EACH ROW EXECUTE FUNCTION family.inject()')
            base.denied(lambda:b.family(actor,path,body),pg.errors.RaiseException)
            db.execute(f'DROP TRIGGER halt ON {target}')
            assert counts(f)==before
        print('ROLLBACK',path,len(tables)+2)
    request=op(person=7,role='editor')
    total=db.execute('SELECT count(*) FROM family.invitation').fetchone()
    attempt(a,'issue',request,['family.invitation'])
    assert db.execute('SELECT count(*) FROM family.invitation').fetchone()==total
    attempt(a,'cancel',op(id=i['id']),['family.invitation'])
    for n in range(2):
        attempt(t,'accept',accept,['family.invitation','household.history','household.member','family.visitor','household.sessions'])
        assert b.family(t,'preview',dict(invite=i['invite']))[0]['home']==1
        _,user=b.family(t,'accept',accept)
        remove=op(id=grant(b,a,7))
        attempt(a,'remove',remove,['household.member'])
        assert b.context(user,'')['role']=='editor'
        b.family(a,'remove',remove)
        if not n:
            i=issue(b,a,person=7)
            t=b.login('','tuan')
            accept=op(invite=i['invite'])


def authority(f,a,foreign):
    b=f.bff
    for t in (b.login('','lan'),b.login('','minh'),b.login('','ha')):
        reject(lambda:b.family(t,'roster',{}))
        reject(lambda:issue(b,t,person=7))
        reject(lambda:b.family(t,'remove',op(id=grant(b,a,2))))
    # Other households are exercised via real HTTP below.
    for target in (1,2,3):
        reject(lambda:issue(b,a,person=target))
    for target in (grant(b,a,1),grant(b,foreign,4),grant(b,foreign,5)):
        reject(lambda:b.family(a,'remove',op(id=target)))
    reject(lambda:issue(b,a,'owner'))
    t=b.login('','ha')
    request=op(person=6,role='editor')
    i=b.family(a,'issue',request)[0]
    assert 'invite' not in b.family(a,'issue',request)[0]
    reject(lambda:b.family(a,'issue',dict(request,role='viewer')))
    reject(lambda:b.family(foreign,'cancel',op(id=i['id'])))
    cancel=op(id=i['id'])
    assert b.family(a,'cancel',cancel)[0]['fresh'] and not b.family(a,'cancel',cancel)[0]['fresh']
    reject(lambda:join(b,t,i))
    reject(lambda:b.context(t,''))
    old=issue(b,a)
    args=op(invite=old['invite'])
    for session in (foreign,b.login('','tuan'),a):
        reject(lambda:b.family(session,'accept',args))
    item=payload(f.sample())
    sid=item['serial']
    public=api.codes.resolve(b.public,sid)
    reject(lambda:b.claim(t,item))
    reject(lambda:b.seal(t,dict(data_for(b,a,sid),epoch='')))
    _,u=b.family(t,'accept',args)
    reject(lambda:b.family(t,'accept',args))
    assert not b.family(u,'accept',args)[1]
    reject(lambda:join(b,u,old))
    b.claim(u,item)
    paper=data_for(b,u,sid)
    b.seal(u,paper)
    summary=b.context(u,sid)['observation']
    removal=op(id=grant(b,a))
    b.family(a,'remove',removal)
    reject(lambda:b.context(u,sid))
    reject(lambda:b.family(u,'accept',args))
    t=b.login('','ha')
    newer=issue(b,a)
    reject(lambda:b.family(t,'accept',dict(args,invite=newer['invite'])))
    v=join(b,t,newer)
    assert b.context(v,sid)['observation']==summary
    reject(lambda:b.family(v,'accept',args))
    reject(lambda:b.claim(v,item))
    reject(lambda:b.seal(v,dict(paper,epoch=b.context(v,'')['epoch'])))
    reject(lambda:b.family(a,'remove',op(id=removal['id'])))
    assert api.codes.resolve(b.public,sid)==public
    b.family(a,'remove',op(id=grant(b,a)))
    print('PASS pre-member, owner protection, wrong home, exact target, G1/G2 replay denied and public unchanged')

def privacy(f,call,login,a):
    from datetime import datetime,timedelta
    original=counts(f)
    assert original==(24,6,19,63,63)
    print('PASS original fixture totals',original)
    public='r2/v1/'+f.sample()[0]
    projection=call(public)
    assert projection[0]==200
    def send(person):
        request=op(person=person,role='viewer')
        now=lambda:f.db.execute('SELECT clock_timestamp()').fetchone()[0]
        start=now()
        status,value,cookie=call('family/issue',a,request)
        end=now()
        assert status==200 and not cookie and set(value)=={'id','expires','fresh','invite'}
        assert value['fresh'] and len(value['invite'])==64
        issued=datetime.fromisoformat(value['expires'])-timedelta(minutes=15)
        assert start<=issued<=end
        assert call('family/issue',a,request)==(200,dict(id=value['id'],fresh=False,expires=value['expires']),'')
        roster=call('family/roster',a,{})[1]
        assert set(roster)=={'members','open'}
        assert [i for i in roster['open'] if i['id']==value['id']]==[
            dict(id=value['id'],person=person,role='viewer',expires=value['expires'])]
        assert value['invite'] not in json.dumps(roster)
        return value
    def deny(session,value):
        before=counts(f)
        body=dict(invite=value['invite'])
        assert call('family/preview',session,body)==(400,{'message':FAIL},'')
        assert call('family/accept',session,op(**body))==(400,{'message':FAIL},'')
        assert counts(f)==before
    def cancel(value):
        request=op(id=value['id'])
        for fresh in (True,False):
            assert call('family/cancel',a,request)==(200,dict(id=value['id'],fresh=fresh,expires=value['expires'] if fresh else None),'')
    for target in (1,2,3,6):
        assert call('family/issue',a,op(person=target,role='editor'))[:2]==(400,{'message':FAIL})
    free,away,owner=map(send,(7,5,4))
    assert len({v['id'] for v in (free,away,owner)})==3
    assert len({v['invite'] for v in (free,away,owner)})==3
    print('PASS outside roster x3: HTTP 200, identical keys, 900s TTL, 64 chars, roster and metadata-only replay')
    other=login('an')
    deny(other,owner)
    deny(login('bao'),away)
    cancel(owner)
    cancel(free)
    guest=login('tuan')
    deny(guest,free)
    expired=send(7)
    f.db.execute("UPDATE family.invitation SET expires=clock_timestamp()-interval '1 s' WHERE id=%s",(expired['id'],))
    deny(guest,expired)
    rows=call('family/roster',other,{})[1]['members']
    ref=next(row['grant'] for row in rows if row['person']==5)
    assert call('family/remove',other,op(id=ref))[0]==200
    target=login('bao')
    deny(target,away)
    assert f.db.execute("SELECT state FROM family.invitation WHERE id=%s",(away['id'],)).fetchone()==('open',)
    fresh=send(5)
    body=dict(invite=fresh['invite'])
    assert call('family/preview',target,body)[1]['home']==1
    status,value,cookie=call('family/accept',target,op(**body))
    assert status==200 and value['joined']
    current=cookie,value['csrf']
    deny(current,fresh)
    assert call('context',current,dict(serial=''))[1]['role']=='viewer'
    assert call(public)==projection
    assert tuple(x-y for x,y in zip(counts(f),original))==(1,0,1,9,9)
    print('PASS cancelled/expired/used generic, prior link denied after removal, new link joins once, public unchanged, delta 1/0/1/9/9')


def http(f):
    b=f.bff
    with api.server(b) as app:
        host='127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        def call(path,session=None,obj=None,extra=None):
            h={'Content-Type':'application/json','Origin':'http://'+host}
            if session:
                h.update({'Cookie':session[0],'X-CSRF':session[1]})
            if extra:
                h.update(extra)
            c=HTTPConnection(*app.server_address,timeout=6)
            try:
                c.request('POST' if obj is not None else 'GET','/'+path,json.dumps(obj) if obj is not None else None,h)
                r=c.getresponse()
                assert r.getheader('Cache-Control')=='no-store' and r.getheader('Referrer-Policy')=='no-referrer'
                assert not r.getheader('Access-Control-Allow-Origin')
                raw=r.read()
                cookie=r.getheader('Set-Cookie')
                if cookie:
                    assert 'HttpOnly' in cookie and 'SameSite=Strict' in cookie and 'Domain=' not in cookie
                return r.status,json.loads(raw),cookie.split(';')[0] if cookie else ''
            finally:
                c.close()

        def login(person):
            _,info,nonce=call('bootstrap')
            code,r,c=call('login',(nonce,info['csrf']),dict(persona=person))
            assert code==200 and nonce!=c
            return c,r['csrf']
        try:
            a=login('mai')
            t=login('ha')
            assert call('context',t,dict(serial=''))[0]==401 and call('family/guest',t,{})[1]=={'guest':6}
            request=op(person=6,role='viewer')
            status,link,_=call('family/issue',a,request)
            assert status==200 and link['fresh'] and len(link['invite'])==64
            replay=call('family/issue',a,request)[1]
            assert set(replay)=={'id','fresh','expires'} and replay['id']==link['id'] and not replay['fresh']
            assert link['invite'] not in json.dumps(call('family/roster',a,{}))
            assert call('family/issue',a,dict(request,person=7))[0]==400
            body=dict(invite=link['invite'])
            args=op(**body)
            before=counts(f)
            assert call('family/accept',t)[0]==404
            for extra in ({'Origin':'https://else.invalid'},{'X-CSRF':'bad'},{'X-Actor':'6'},{'X-Role':'editor'}):
                assert call('family/accept',t,args,extra)[0]==400
            for key in ('role','actor','home','version'):
                assert call('family/accept',t,dict(args,**{key:1}))[0]==400
            for wrong in ('tuan','an','minh','lan'):
                x=login(wrong)
                assert call('family/preview',x,body)[:2]==(400,{'message':FAIL})
                assert call('family/accept',x,args)[:2]==(400,{'message':FAIL})
            assert call('family/preview',t,dict(invite='0'*64))[:2]==(400,{'message':FAIL})
            assert call('family/preview',t,body)[1]['role']=='viewer' and counts(f)==before
            status,res,rotated=call('family/accept',t,args)
            assert status==200 and rotated!=t[0] and res['joined'] and t[1]!=res['csrf']
            assert call('family/accept',t,args)[0]==400
            assert call('family/guest',t,{})[0]==400
            assert call('family/preview',(rotated,res['csrf']),body)[0]==400
            current=login('ha')  # recovery when the successful response never reached the browser
            assert call('context',current,dict(serial=''))[1]['role']=='viewer'
            assert call('family/accept',current,args)[1]['joined']
            assert call('family/accept',current,op(**body))[0]==400
            assert call('family/roster',current,{})[0]==400
            assert tuple(x-y for x,y in zip(counts(f),before))==(1,)*5
            assert call('logout',current,{})[0]==200
            assert call('family/accept',current,args)[0]==400
            privacy(f,call,login,a)
            print('PASS HTTP target-only preview, no GET mutation, CSRF, Origin, rotation, lost ACK, live replay, logout')
        finally:
            app.shutdown()


if __name__=='__main__':
    try:
        with cluster() as f:
            b=f.bff
            a=b.login('','mai')
            foreign=b.login('','an')
            rights(f)
            parallel(f,a,foreign)
            accept_races(f,a)
            member_races(f,a)
            rollback(f,a)
            authority(f,a,foreign)
            http(f)
            print('PASS totals history/live/used/receipt/audit',counts(f))
    except Exception as e:
        print(type(e).__name__,[(t.name,t.lineno) for t in traceback.extract_tb(e.__traceback__)])
        raise SystemExit(1) from None
