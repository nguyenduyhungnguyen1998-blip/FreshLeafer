from datetime import datetime
from unittest.mock import patch
import contextlib
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
import json
import threading
import time
from uuid import uuid4

import psycopg as pg
from . import api
from .sandbox import base,cluster,service

FOOD=dict(name='Cá hồi mẫu',bought='2026-01-01',place='cool',expiry='',grams='300',shop='Chợ A',alias='Mẫu')
DENIAL=(pg.Error,api.Invalid,service.Denied)


def payload(pair):
    return dict(serial=pair[0],proof=pair[1],op=str(uuid4()),food=FOOD)


def reject(fn):
    try:
        fn()
    except DENIAL:
        return
    raise AssertionError('unexpected access')


def rights(f):
    db=f.db
    assert db.execute("""SELECT count(*) FROM pg_class WHERE relnamespace='household'::regnamespace
       AND relkind='r' AND relrowsecurity AND relforcerowsecurity""").fetchone()[0]==8
    assert db.execute("""SELECT count(*) FROM pg_proc p,lateral aclexplode(coalesce(proacl,acldefault('f',proowner))) x
       WHERE pronamespace='household'::regnamespace AND x.grantee=0""").fetchone()[0]==0
    for role in ['df_web','df_a','df_b','bind_server']:
        with (f.connect() if role=='bind_server' else base.login(role)) as c:
            c.autocommit=True
            assert c.execute("""SELECT current_user=session_user AND NOT rolsuper AND NOT rolbypassrls
                               FROM pg_roles WHERE rolname=session_user""").fetchone()[0]
            checks=['SET ROLE '+r for r in ['bind_owner','bind_api','df_owner','df_write','bind_server'] if r!=role]
            for t in ['home','member','sessions','history','food','binding','receipt','audit']:
                checks.extend(['SELECT * FROM household.'+t,'DELETE FROM household.'+t,
                               'INSERT INTO household.'+t+' DEFAULT VALUES','TRUNCATE household.'+t+' CASCADE'])
            checks+=['SELECT household.live(NULL)','UPDATE household.member SET enabled=true',
                     'UPDATE household.history SET version=version+1']
            if role!='bind_server':
                checks+=['SELECT household.login_fixture(NULL,1)','SELECT household.context(NULL,NULL)',
                         'SELECT household.challenge(NULL,NULL,NULL)','SELECT household.bind(NULL,NULL,NULL,NULL,NULL,NULL,NULL)']
            for q in checks:
                base.denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
            if role=='bind_server':
                c.execute("SET app.actor='1';SET app.role='owner'")
                reject(lambda:c.execute('SELECT household.context(%s,NULL)',(bytes(32),)))
                reject(lambda:c.execute('SELECT household.bind(NULL,NULL,NULL,true,NULL,NULL,NULL)'))
            print('SQL deny',role,len(checks),'PASS')


def concurrency(f):
    barrier=threading.Barrier(50,timeout=35)
    b=f.bff
    tokens=[b.login('',name) for name in ('mai','lan','an','bao')]
    for same in (False,True):
        start=f.counts()
        data=payload(f.sample())
        def attempt(n):
            with f.connect() as c:
                pid=c.info.backend_pid
                app=api.Backend(lambda:c,b.public,b.keys)
                app.retry_key=b.retry_key
                token=tokens[0 if same else n%4]
                barrier.wait()
                try:
                    r=app.claim(token,data if same else dict(data,op=str(uuid4())))
                    return pid,r['foodId']
                except (pg.errors.InsufficientPrivilege,pg.errors.UniqueViolation):
                    return pid,None
        with ThreadPoolExecutor(50) as pool:
            rows=list(pool.map(attempt,range(50)))
        wins=[v for p,v in rows if v]
        assert len({p for p,_ in rows})==50 and len(wins)==(50 if same else 1) and len(set(wins))==1
        assert f.counts()==tuple(x+1 for x in start)
        print('50 independent PIDs', 'same op' if same else 'two homes / four actors',
              'successes',len(wins),'food binding receipt audit delta 1 1 1 1')


def race(f,kind,other_first):
    b=f.bff
    db=f.db
    db.execute('UPDATE household.member SET enabled=true WHERE actor=2')
    token=b.login('','lan')
    data=payload(f.sample())
    if kind=='replay':
        prior=b.claim(token,data)
    before=f.counts()
    gate=threading.Barrier(2,timeout=10)
    observed=[]
    def observe(holder,waiter):
        deadline=time.monotonic()+6
        while time.monotonic()<deadline:
            if holder.execute('SELECT pg_backend_pid()=ANY(pg_blocking_pids(%s))',(waiter,)).fetchone()[0]:
                observed.append((holder.info.backend_pid,waiter))
                return
            time.sleep(.01)
        raise AssertionError('no lock edge')

    def submit(fn):
        try:
            return fn()
        except pg.Error as err:
            assert err.sqlstate in ('42501','P0002','23503'),err.sqlstate
            return None
        except service.Denied:
            return None

    with f.connect() as actor, (base.login('df_a') if kind=='void' else pg.connect(dbname=base.database)) as other:
        other.execute("SET LOCAL lock_timeout='9s'; SET LOCAL statement_timeout='12s'")
        @contextlib.contextmanager
        def hold(c,first,peer):
            with c:
                if not first:
                    gate.wait()
                yield c
                if first:
                    gate.wait()
                    observe(c,peer.info.backend_pid)
        def compete():
            if kind=='void':
                issuer=service.Issuer(lambda:hold(other,other_first,actor),2,f.keys[2])
                return issuer.void(uuid4(),data['serial'])
            with hold(other,other_first,actor) as c:
                assert c.execute('UPDATE household.member SET enabled=false WHERE actor=2').rowcount==1
            return True
        client=api.Backend(lambda:hold(actor,not other_first,other),b.public,b.keys)
        client.retry_key=b.retry_key
        with ThreadPoolExecutor(1) as pool:
            job=pool.submit(submit,compete)
            result=submit(lambda:client.claim(token,data))
            competitor=job.result(timeout=16)
    assert len(observed)==1 and bool(result)==(not other_first)
    assert bool(competitor)==(kind!='void' or other_first)
    if result and kind=='replay':
        assert result==prior
    if kind!='void' or other_first:
        reject(lambda:b.claim(token,data))
    else:
        assert b.claim(token,data)==result
        reject(lambda:f.issuer.void(uuid4(),data['serial']))
    delta=tuple(x-y for x,y in zip(f.counts(),before))
    assert delta==(int(bool(result) and kind!='replay'),)*4
    print('LOCK',kind,'competitor first' if other_first else 'claim first',observed[0],'delta',delta)
    db.execute('UPDATE household.member SET enabled=true WHERE actor=2')


def checks(f):
    rights(f)
    b=f.bff
    tokens=[b.login('',k) for k in api.PEOPLE]
    owner,editor,viewer,other,_=tokens
    reject(lambda:b.login('','outside'))
    reject(lambda:b.context('',''))
    data=payload(f.sample())
    sid=data['serial']
    public=lambda:service.resolve(b.public,sid)
    assert public()==service.ACTIVE
    reject(lambda:b.claim(viewer,data))
    reject(lambda:b.claim(owner,dict(data,proof='I'*11)))
    bad=dict(data,proof=('0' if data['proof'][0]!='0' else '1')+data['proof'][1:])
    reject(lambda:b.claim(owner,bad))
    reject(lambda:b.claim(owner,dict(data,serial=service.encode('0'*13))))
    reject(lambda:b.claim(owner,dict(data,actor=4)))
    assert f.counts()==(0,0,0,0)
    saved=b.claim(owner,data)
    grouped='-'.join(data['proof'][i:i+4] for i in range(0,12,4)).lower()
    assert saved==b.claim(owner,dict(data,proof=grouped)) and public()==service.ACTIVE
    for who,req in [(owner,bad),(owner,dict(data,food=dict(FOOD,grams='200'))),(other,data),(editor,data)]:
        reject(lambda:b.claim(who,req))
    assert b.context(viewer,sid)['food']==b.context(editor,sid)['food']==FOOD
    assert b.context(other,sid)['food'] is None
    assert f.counts()==(1,)*4 and set(saved)=={'op','foodId'}
    with f.connect() as c:
        reject(lambda:c.execute('SELECT household.bind(%s,%s,%s,%s,%s,%s,%s)',
               (api.digest(viewer),uuid4(),sid,2,bytes(32),bytes(32),'{}')))
    db=f.db
    for table in ['receipt','audit','binding','food']:
        assert data['proof'] not in repr(db.execute('SELECT * FROM household.'+table).fetchall())
    db.execute('UPDATE household.member SET enabled=false WHERE actor=1')
    reject(lambda:b.context(owner,sid))
    reject(lambda:b.claim(owner,data))
    db.execute("""WITH g AS (INSERT INTO household.history(actor,home,version,permission)
                VALUES(1,1,2,'owner') RETURNING *)
                UPDATE household.member m SET grant_id=g.grant_id,version=g.version,enabled=true
                FROM g WHERE m.actor=g.actor""")
    reject(lambda:b.context(owner,sid))
    g2=b.login('','mai')
    assert b.context(g2,sid)['food']==FOOD
    reject(lambda:b.claim(g2,data))
    db.execute("UPDATE household.sessions SET expires=clock_timestamp() WHERE digest=%s",(api.digest(g2),))
    reject(lambda:b.claim(g2,payload(f.sample())))
    reject(lambda:b.context(g2,sid))
    print('live auth, viewer, foreign household, proof, replay, G1/G2, expiry PASS')
    # An old-version fixture is issued before rotation, never by the live v2 issuer.
    old=[]
    old_issuer=service.Issuer(lambda:base.login('df_a'),1,f.keys[1])
    previous=old_issuer.issue(uuid4(),11,'strip1',deliver=lambda _,v:old.append(v))
    legacy=payload((previous.serial,old.pop()))
    del b.keys[1]
    reject(lambda:b.claim(editor,legacy))
    b.keys[1]=f.keys[1]
    b.claim(editor,legacy)
    assert b.claim(editor,legacy)
    db.execute("""CREATE FUNCTION household.abort_test() RETURNS trigger LANGUAGE plpgsql AS
                $$ BEGIN RAISE EXCEPTION 'fixture rollback'; END $$""")
    for table in ('food','binding','receipt','audit'):
        db.execute('CREATE TRIGGER abort AFTER INSERT ON household.'+table+
                   ' FOR EACH ROW EXECUTE FUNCTION household.abort_test()')
        before=f.counts()
        req=payload(f.sample())
        base.denied(lambda:b.claim(editor,req),pg.errors.RaiseException)
        assert f.counts()==before
        db.execute('DROP TRIGGER abort ON household.'+table)
        b.claim(editor,req)
    print('old key, missing key and four atomic rollback points PASS')
    concurrency(f)
    for kind in ('issue','replay','void'):
        for first in (True,False):
            race(f,kind,first)
    assert len(set(f.counts()))==1
    print('food binding receipt audit',f.counts())


def http_checks(f):
    b=f.bff
    reject(lambda:api.server(b,host='0.0.0.0'))
    # Include ambiguous positions in this disposable proof only. Never emit it.
    random_text=service.random_text
    with patch.object(service,'random_text',lambda n:'110'+random_text(9) if n==12 else random_text(n)):
        data=payload(f.sample())
    path=service.PATH+data['serial']
    with api.server(b) as app:
        host='127.0.0.1:'+str(app.server_port)
        thread=threading.Thread(target=app.serve_forever,daemon=True)
        thread.start()
        def call(url,method='GET',obj=None,session=None,extra=None):
            h={'Content-Type':'application/json','Origin':'http://'+host}
            if session:
                h.update({'Cookie':session[0],'X-CSRF':session[1]})
            if extra:
                h.update(extra)
            c=HTTPConnection(*app.server_address,timeout=6)
            try:
                c.request(method,url,obj if type(obj) is str else json.dumps(obj) if obj is not None else None,h)
                r=c.getresponse()
                assert r.getheader('Cache-Control')=='no-store' and r.getheader('Referrer-Policy')=='no-referrer'
                assert not r.getheader('Access-Control-Allow-Origin')
                raw=r.read()
                assert data['proof'].encode() not in raw
                cookie=r.getheader('Set-Cookie')
                if cookie:
                    assert 'HttpOnly' in cookie and 'SameSite=Strict' in cookie and 'Domain=' not in cookie
                return r.status,json.loads(raw),cookie.split(';')[0] if cookie else ''
            finally:
                c.close()

        try:
            _,info,nonce=call('/bootstrap')
            pre=(nonce,info['csrf'])
            assert call('/claim')[0]==404 and call('/logout')[0]==404
            assert call('/login','POST',{'persona':'mai'},pre,{'Origin':'https://other.invalid'})[0]==400
            code,info,cookie=call('/login','POST',{'persona':'mai'},pre)
            assert code==200 and nonce!=cookie
            session=(cookie,info['csrf'])
            assert call('/context','POST',{'serial':''},pre)[0]==401
            for h in ({'Origin':'null'},{'Host':'bad.invalid'},{'X-CSRF':'wrong'},
                      {'X-Role':'owner'},{'X-Actor':'mai'},{'X-Household':'2'},
                      {'Content-Type':'text/plain'}):
                assert call('/claim','POST',data,session,h)[0]==400
            for obj in (dict(data,verified=True),dict(data,food=dict(FOOD,grams=1)),
                        dict(data,food=dict(FOOD,expiry='2025-02-30')),dict(data,proof=None),
                        dict(data,op='wrong'),dict(data,serial=service.ORIGIN+path),
                        '{"op":"x","op":"y"}','x'*2049):
                assert call('/claim','POST',obj,session)[0]==400
            assert call('/claim?extra=1','POST',data,session)[0]==400
            before=call(path)
            assert before==(200,{'message':service.ACTIVE},'')
            assert call(path+'?x')[1]=={'message':service.UNKNOWN}
            assert b.context(cookie.split('=',1)[1],data['serial'])['food'] is None
            counts=f.counts()
            view=call('/context','POST',{'serial':''},session)[1]
            assert set(view)=={'actor','house','role','food','epoch'} and len(view['epoch'])==64
            assert view['epoch']==call('/context','POST',{'serial':data['serial']},session)[1]['epoch']
            assert call('/context','POST',{'serial':'','epoch':view['epoch']},session)[0]==400
            assert call('/claim','POST',dict(data,epoch=view['epoch']),session)[0]==400
            with patch.object(api,'datetime',wraps=datetime) as clock:
                for minute,valid in [('16:59:59',False),('17:00:00',True)]:
                    now=datetime.fromisoformat('2026-12-31T'+minute+'+00:00')
                    clock.now.side_effect=now.astimezone
                    fields=dict(FOOD,bought='2027-01-01',expiry='')
                    if valid:
                        assert api.clean_food(fields)==fields
                    else:
                        assert call('/claim','POST',dict(data,food=fields),session)[0]==400
                    fields['expiry']='2026-12-31'
                    assert call('/claim','POST',dict(data,food=fields),session)[0]==400
            assert f.counts()==counts
            print('VN midnight, future and inverted dates rejected without writes, epoch input denied PASS')
            mixed='ilO'+data['proof'][3:].lower()
            assert call('/claim','POST',dict(data,proof='U'+mixed[1:]),session)[0]==400
            assert f.counts()==counts
            first=call('/claim','POST',data,session)
            for sep in ('','-',' '):
                typed=sep.join(mixed[i:i+4] for i in range(0,12,4))
                assert call('/claim','POST',dict(data,proof=typed),session)==first
            print('HTTP proof case, grouping, I/L/O replay, U refused PASS')
            assert first[0]==200 and set(first[1])=={'op','foodId'}
            assert first==call('/claim','POST',data,session) and call(path)==before
            assert f.counts()==tuple(x+1 for x in counts)
            _,info,second=call('/login','POST',{'persona':'an'},session)
            assert second!=cookie
            assert call('/context','POST',{'serial':data['serial']},session)[0]==401
            current=(second,info['csrf'])
            assert call('/context','POST',{'serial':data['serial']},current)[1]['food'] is None
            invalid=call('/claim','POST',data,current)
            assert invalid==(400,{'message':api.FAIL},'')
            assert call('/claim','POST',dict(data,proof='1'*12),current)==invalid
            assert call('/logout','POST',{},current)[0]==200
            assert call('/claim','POST',data,current)==invalid
            assert call('/context','POST',{'serial':''},current)[0]==401
            print('HTTP loopback host Origin CSRF strict JSON fixation rotation GET no-store replay logout PASS')
        finally:
            app.shutdown()
            thread.join()


if __name__=='__main__':
    with cluster() as f:
        checks(f)
        http_checks(f)
