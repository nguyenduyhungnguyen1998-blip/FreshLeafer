"""Real database and HTTP tests. Never print request bodies or receipts."""
import contextlib
import copy
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from uuid import uuid4

import psycopg as pg
from r2b.check import base, payload, reject, api
from .backend import cluster, counts, BUILD


def data_for(b,token,sid):
    return dict(serial=sid,op=str(uuid4()),source='manual',hex='#9861b1',epoch=b.context(token,'')['epoch'])


def claimed(f):
    a=payload(f.sample())
    f.bff.claim(f.bff.login('','mai'),a)
    return a['serial']


def rights(f):
    assert f.db.execute("""SELECT count(*) FROM pg_class WHERE relnamespace='paper'::regnamespace
        AND relkind='r' AND relrowsecurity AND relforcerowsecurity""").fetchone()==(3,)
    for role in ('df_web','df_a','df_b','bind_server'):
        with (f.connect() if role=='bind_server' else base.login(role)) as c:
            c.autocommit=True
            queries=['SET ROLE bind_api','SET ROLE bind_owner']
            for table in ('observation','seal_receipt','seal_audit'):
                queries.extend(cmd.format('paper.'+table) for cmd in (
                    'SELECT * FROM {}','INSERT INTO {} DEFAULT VALUES','DELETE FROM {}',
                    'UPDATE {} SET actor=1','TRUNCATE {} CASCADE'))
            if role!='bind_server':
                queries+=['SELECT paper.summary(NULL,NULL)','SELECT paper.scope(NULL,NULL,NULL)',
                          'SELECT paper.seal(NULL,NULL,NULL,NULL,NULL,NULL,NULL)']
            for q in queries:
                base.denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
            print('DENY',role,len(queries))


def parallel(f):
    b=f.bff
    tokens=[b.login('',p) for p in ('mai','lan','an','bao')]
    for same in (False,True):
        sid=claimed(f)
        choices=[data_for(b,t,sid) for t in tokens]
        gate=threading.Barrier(20,timeout=25)
        before=counts(f)
        def run(n):
            i=0 if same else n%4
            with f.connect() as c:
                app=copy.copy(b)
                app.connect=lambda:c
                pid=c.info.backend_pid
                gate.wait()
                try:
                    return pid,app.seal(tokens[i],choices[i] if same else dict(choices[i],op=str(uuid4())))
                except (pg.errors.NoDataFound,pg.errors.UniqueViolation):
                    return pid,None
        with ThreadPoolExecutor(20) as pool:
            rows=list(pool.map(run,range(20)))
        wins=[v for _,v in rows if v]
        assert len(set(p for p,_ in rows))==20 and len(wins)==(20 if same else 1)
        assert all(x==wins[0] for x in wins)
        assert counts(f)==tuple(n+1 for n in before)
        print('20 independent PIDs', 'same op' if same else 'two homes distinct ops',len(wins),'successes, delta 1/1/1')


def race(f,replay,first):
    b=f.bff
    token=b.login('','lan')
    data=data_for(b,token,claimed(f))
    prior=b.seal(token,data) if replay else None
    before=counts(f)
    gate=threading.Barrier(2,timeout=10)
    edges=[]
    @contextlib.contextmanager
    def hold(c,leader,peer):
        with c:
            if not leader:
                gate.wait()
            yield c
            if leader:
                gate.wait()
                deadline=time.monotonic()+6
                while time.monotonic()<deadline:
                    if c.execute('SELECT pg_backend_pid()=ANY(pg_blocking_pids(%s))',(peer.info.backend_pid,)).fetchone()[0]:
                        edges.append((c.info.backend_pid,peer.info.backend_pid))
                        return
                    time.sleep(.01)
                raise AssertionError('expected blocker')
    with f.connect() as actor,pg.connect(dbname=base.database) as other:
        other.execute("SET LOCAL lock_timeout='9s'; SET LOCAL statement_timeout='12s'")
        app=copy.copy(b)
        app.connect=lambda:hold(actor,not first,other)
        def revoke():
            with hold(other,first,actor) as c:
                assert c.execute('UPDATE household.member SET enabled=false WHERE actor=2').rowcount==1
        with ThreadPoolExecutor(1) as pool:
            job=pool.submit(revoke)
            if first:
                base.denied(lambda:app.seal(token,data),pg.errors.NoDataFound)
            else:
                result=app.seal(token,data)
                assert not replay or prior==result
            job.result(timeout=16)
    reject(lambda:b.seal(token,data))
    delta=tuple(x-y for x,y in zip(counts(f),before))
    assert len(edges)==1 and delta==(int(not first and not replay),)*3
    print('LOCK','replay' if replay else 'seal','revoke first' if first else 'request first',edges,delta)
    f.db.execute('UPDATE household.member SET enabled=true WHERE actor=2')


def atomic(f):
    b=f.bff
    token=b.login('','mai')
    sid=claimed(f)
    data=data_for(b,token,sid)
    before=counts(f)
    original=f.counts()
    f.db.execute("""CREATE FUNCTION paper.inject() RETURNS trigger LANGUAGE plpgsql AS $$
                 BEGIN RAISE EXCEPTION 'test rollback'; END $$""")
    for table in ('observation','seal_receipt','seal_audit'):
        f.db.execute(f'CREATE TRIGGER crash AFTER INSERT ON paper.{table} FOR EACH ROW EXECUTE FUNCTION paper.inject()')
        base.denied(lambda:b.seal(token,data),pg.errors.RaiseException)
        f.db.execute(f'DROP TRIGGER crash ON paper.{table}')
        assert counts(f)==before
    reject(lambda:f.issuer.void(uuid4(),sid))
    for change in [dict(source='unknown'),dict(source=''),dict(hex=None),dict(hex='#666666'),
                   dict(hex='#abc'),dict(hex='#FFGG00',source='photo'),dict(serial=f.sample()[0]),
                   dict(epoch=''),dict(profile='strip1'),dict(roi=[]),dict(reader='B4')]:
        reject(lambda:b.seal(token,dict(data,**change)))
    for who in ('minh','an','bao'):
        t=b.login('',who)
        reject(lambda:b.seal(t,data_for(b,t,sid)))
    assert before==counts(f)
    ans=b.seal(token,data)
    assert ans==b.seal(token,dict(data,hex='#9861B1'))
    assert f.counts()==original
    for change in [dict(hex='#D66A86'),dict(source='photo'),dict(op=str(uuid4())),dict(serial=claimed(f))]:
        reject(lambda:b.seal(token,dict(data,**change)))
    assert f.db.execute('SELECT reader,profile FROM paper.observation WHERE serial=%s',(sid,)).fetchone()==(BUILD,'strip1')
    assert counts(f)==tuple(x+1 for x in before)
    print('PASS rollback after each of 3 inserts, void denied, profile, replay and mismatches')


def http(f):
    b=f.bff
    data=payload(f.sample())
    sid=data['serial']
    with api.server(b) as app:
        host='127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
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

        def login(who):
            _,v,nonce=call('/bootstrap')
            _,r,c=call('/login','POST',{'persona':who},(nonce,v['csrf']))
            return c,r['csrf']
        def info(t):
            return call('/context','POST',dict(serial=sid),t)[1]
        try:
            public=api.codes.PATH+sid
            initial=call(public)
            t=login('mai')
            assert call('/claim','POST',data,t)[0]==200
            assert call('/context','POST',dict(serial=''),t)[0]==200
            for invalid in (1,None,False,[],{},'FL-83480001',sid+'?',sid.lower(),'not-a-serial'):
                status,msg,_=call('/context','POST',dict(serial=invalid),t)
                assert status==400 and msg=={'message':api.FAIL}
            print('PASS context empty/canonical and 9 generic malformed/legacy denials')
            body=dict(serial=sid,source='photo',hex='#d66a86',op=str(uuid4()),epoch=info(t)['epoch'])
            def post(obj,session=t,extra=None):
                return call('/seal','POST',obj,session,extra)
            before=counts(f)
            assert call('/seal')[0]==404 and call('/seal','POST',body)[0]==400
            for extra in ({'X-CSRF':'bad'},{'X-Role':'owner'},{'Origin':'https://other.invalid'}):
                assert post(body,extra=extra)[0]==400
            for k in ('actor','role','image','name','hue','saved_at','grant_id','source_override'):
                assert post(dict(body,**{k:'x'}))[0]==400
            assert post({k:v for k,v in body.items() if k!='hex'})[0]==400
            assert counts(f)==before
            start=f.db.execute('SELECT clock_timestamp()').fetchone()[0]
            result=post(body)
            end=f.db.execute('SELECT clock_timestamp()').fetchone()[0]
            stored=f.db.execute('SELECT saved_at FROM paper.observation WHERE serial=%s',(sid,)).fetchone()[0]
            assert start<=stored<=end
            assert result[0]==200 and post(body)==result and call(public)==initial
            viewer=info(login('minh'))
            assert viewer['observation']==info(t)['observation']==info(login('lan'))['observation']
            from datetime import datetime
            assert datetime.fromisoformat(viewer['observation']['saved_at'])==stored
            f.db.execute('VACUUM FREEZE paper.observation')
            assert info(t)['observation']==viewer['observation']
            print('PASS insert timestamp bounded, replay, three members, VACUUM FREEZE, tracking',
                  f.db.execute('SHOW track_commit_timestamp').fetchone()[0])
            assert set(viewer['observation'])=={'hex','source','saved_at'} and viewer['observation']['hex']=='#D66A86'
            other=info(login('an'))
            assert other['food'] is None and 'observation' not in other
            f.db.execute('UPDATE household.member SET enabled=false WHERE actor=1')
            assert post(body)[0]==400
            f.db.execute("""WITH g AS (INSERT INTO household.history(actor,home,version,permission)
                         VALUES(1,1,2,'owner') RETURNING *)
                         UPDATE household.member m SET grant_id=g.grant_id,version=g.version,enabled=true
                         FROM g WHERE m.actor=g.actor""")
            t2=login('mai')
            assert post(body)[0]==400 and info(t2)['observation']==viewer['observation']
            assert post(dict(body,epoch=info(t2)['epoch']),t2)[0]==400
            assert call('/logout','POST',{},t2)[0]==200 and post(body,t2)[0]==400
            assert counts(f)==tuple(x+1 for x in before)
            print('PASS API strict keys, access, CSRF, logout, G1/G2, public unchanged, one summary')
        finally:
            app.shutdown()


if __name__=='__main__':
    with cluster() as f:
        rights(f)
        parallel(f)
        atomic(f)
        # Distinct papers remain independent, including all supported manual swatches.
        actor=f.bff.login("", "lan")
        before=counts(f)
        seen=set()
        for i in range(20):
            sid=claimed(f)
            body=data_for(f.bff,actor,sid)
            body["hex"]=("#9861B1","#D66A86","#E69446")[i%3]
            seen.add(f.bff.seal(actor,body)["observationId"])
            assert f.bff.context(actor,sid)["observation"]["hex"]==body["hex"]
        assert len(seen)==20 and counts(f)==tuple(n+20 for n in before)
        print("PASS 20 independent papers sealed and read back, delta 20/20/20")
        for replay in (False,True):
            for first in (False,True):
                race(f,replay,first)
        http(f)
        print('observations / receipts / audit',counts(f),BUILD)
