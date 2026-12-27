"""Exercise real locks and the loopback HTTP contract without recording credentials."""
import contextlib
import copy
import json
import threading
from datetime import datetime, timedelta, timezone
from http.client import HTTPConnection
from pathlib import Path

import psycopg as pg
from r2b.check import api, base, reject
from r2d.check import grant, issue, join, op, pair
from r3a.check import ALL,seed
from .backend import cluster

out=Path('dist/r3b1')
out.mkdir(parents=True,exist_ok=True)


def log(case,**values):
    line=json.dumps(dict(case=case,**values))
    print(line)
    with (out/'pg.jsonl').open('a') as stream:
        print(line,file=stream)


def request(b,t):
    return dict(snapshot=True,epoch=b.context(t,'')['epoch'])


def locks(f,a):
    b=f.bff
    for first in (True,False):
        t=join(b,b.login('','ha'),issue(b,a))
        info=request(b,t)
        command=op(id=grant(b,a))
        seen,removed,edge=pair(f,lambda c,_:c.pantry(t,info),lambda c,_:c.family(a,'remove',command),first)
        assert bool(seen)==first and removed
        reject(lambda:b.pantry(t,info))
        log('lock',read_first=first,edge=edge)
    current=join(b,b.login('','ha'),issue(b,a,'viewer'))
    reject(lambda:b.pantry(current,info))
    assert b.pantry(current,request(b,current))['returned']==0
    log('old grant and role change denied')


def reads(f,a):
    b=f.bff
    sid,_,day=seed(f,a)
    page=b.pantry(a,ALL)
    client=copy.copy(b)

    @contextlib.contextmanager
    def guarded():
        with f.connect() as c:
            yield c
            assert c.execute("""SELECT coalesce(sum(n_tup_ins+n_tup_upd+n_tup_del),0)
                                 FROM pg_stat_xact_user_tables""").fetchone()==(0,)
    client.connect=guarded
    for who in ('mai','lan','minh','an'):
        t=b.login('',who)
        info=request(b,t)
        reject(lambda:b.pantry(t,request(b,a)))
        x=client.pantry(t,info)
        assert set(x)==set('issued_at duration_ms day total_household returned has_more items epoch'.split())
        assert x['duration_ms']==300000 and x['day']==day and x['epoch']==info['epoch']
        assert datetime.fromisoformat(x['issued_at']).astimezone(timezone(timedelta(hours=7))).date().isoformat()==day
        if who=='an':
            assert not x['items'] and not x['returned'] and not x['total_household'] and not x['has_more']
        else:
            assert x['total_household']==120 and x['returned']==len(x['items'])==100 and x['has_more']
            assert x['items']==[{k:v for k,v in row.items() if k not in ('food_id','priority')} for row in page['items']]
            assert all(row['first_serial']!=sid for row in x['items'])
            assert sum(row['name']=='Cá trùng' for row in x['items'])==10
        log('projection',total=x['total_household'],returned=x['returned'],writes=0)
    for seconds in (12,-1):
        f.db.execute("UPDATE household.sessions SET expires=clock_timestamp()+%s*interval '1 second' WHERE digest=%s",
                     (seconds,api.digest(t)))
        if seconds<0:
            reject(lambda:b.pantry(t,info))
        else:
            ms=client.pantry(t,info)['duration_ms']
            assert 0<ms<=seconds*1000
            log('residual',duration_ms=ms,writes=0)
    for role in ('df_web','df_a','df_b','bind_server'):
        with (f.connect() if role=='bind_server' else base.login(role)) as c:
            c.autocommit=True
            q='SELECT pantry.temporary_page(NULL)'
            if role=='bind_server':
                reject(lambda:c.execute(q))
                base.denied(lambda:c.execute('SELECT expires FROM household.sessions'),pg.errors.InsufficientPrivilege)
            else:
                base.denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
    log('denied direct access and expired session')


def http(b):
    with api.server(b) as app:
        threading.Thread(target=app.serve_forever,daemon=True).start()
        origin='http://127.0.0.1:'+str(app.server_port)
        def call(path,body=None,**extra):
            h={'Origin':origin,'Content-Type':'application/json',**extra}
            with contextlib.closing(HTTPConnection(*app.server_address,timeout=5)) as c:
                c.request('GET' if body is None else 'POST','/'+path,json.dumps(body) if body is not None else None,h)
                r=c.getresponse()
                assert r.getheader('Cache-Control')=='no-store' and not r.getheader('Access-Control-Allow-Origin')
                return r.status,json.loads(r.read()),r.getheader('Set-Cookie','').split(';')[0]
        try:
            _,x,k=call('bootstrap')
            _,x,k=call('login',dict(persona='mai'),Cookie=k,**{'X-CSRF':x['csrf']})
            h={'Cookie':k,'X-CSRF':x['csrf']}
            info=dict(snapshot=True,epoch=call('context',dict(serial=''),**h)[1]['epoch'])
            status,data,cookie=call('pantry',info,**h)
            assert status==200 and data['returned']==100 and not cookie
            for bad in [dict(info,query='x'),dict(info,actor=1),dict(info,serial=''),dict(info,snapshot=1),
                        dict(info,snapshot=False),dict(info,epoch=None),dict(snapshot=True),dict(info,epoch='0'*64)]:
                assert call('pantry',bad,**h)[0]==400
            for headers in [{},dict(h,Origin='https://foreign.invalid'),dict(h,**{'X-CSRF':'bad'})]:
                assert call('pantry',info,**headers)[0]==400
            assert call('logout',{},**h)[0]==200 and call('pantry',info,**h)[0]==401
            log('HTTP scoped, no-store, 11 rejected, logout denied')
        finally:
            app.shutdown()


if __name__=='__main__':
    with cluster() as f:
        owner=f.bff.login('','mai')
        locks(f,owner)
        reads(f,owner)
        http(f.bff)
