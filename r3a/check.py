"""Only the existing guarded, empty, disposable cluster. No response bodies in logs."""
import contextlib
import copy
import json
import subprocess
import threading
from datetime import timedelta
from http.client import HTTPConnection

import psycopg as pg
from r2b.check import api, base, payload, reject
from r2c.check import data_for
from r2c.backend import counts as seals
from r2d.check import counts, grant, issue, join, op, pair
from .backend import cluster

ALL=dict(query='',status='all',storage='all')


def rights(f):
    for role in ('df_web','df_a','df_b','bind_server'):
        with (f.connect() if role=='bind_server' else base.login(role)) as c:
            c.autocommit=True
            c.execute("SET app.actor='1'; SET app.home='1'; SET app.role='owner'")
            checks=['SET ROLE bind_api','SET ROLE bind_owner','SELECT * FROM household.food',
                    'SELECT * FROM paper.observation',"SELECT pantry.fold('a')"]
            if role!='bind_server':
                checks.append("SELECT pantry.list_items(NULL,'','all','all')")
            for q in checks:
                base.denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
            if role=='bind_server':
                reject(lambda:c.execute("SELECT pantry.list_items(NULL,'','all','all')"))
            print('DENY',role,len(checks),'and spoofed session rejected' if role=='bind_server' else '')


def races(f,a):
    b=f.bff
    for first in (True,False):
        t=join(b,b.login('','ha'),issue(b,a))
        remove=op(id=grant(b,a))
        seen,removed,edge=pair(f,lambda c,_:c.pantry(t,ALL),
                               lambda c,_:c.family(a,'remove',remove),first)
        assert bool(seen)==first and removed
        reject(lambda:b.pantry(t,ALL))
        print('LOCK read first',first,'blocking PIDs',edge)
    # Move the removed test actor by a new grant only. Prior sessions stay invalid.
    other=b.login('','an')
    current=join(b,b.login('','ha'),issue(b,other,'viewer'))
    reject(lambda:b.pantry(t,ALL))
    assert b.pantry(current,ALL)['total_household']==0
    request=payload(f.sample())
    for action in ('claim','seal'):
        if action=='seal':
            request=data_for(b,other,request['serial'])
        prior=b.pantry(current,ALL)
        with f.connect() as writer, f.connect() as reader:
            w,r=copy.copy(b),copy.copy(b)
            w.connect=lambda:contextlib.nullcontext(writer)
            r.connect=lambda:contextlib.nullcontext(reader)
            getattr(w,action)(other,request)
            pids=writer.info.backend_pid,reader.info.backend_pid
            assert pids[0]!=pids[1] and r.pantry(current,ALL)==prior
            writer.commit()
            after=r.pantry(current,ALL)
            assert after['total_household']==after['matched_total']==after['returned']==len(after['items'])==1
            saved=int(action=='seal')
            assert after['counts']==dict(label=0,storage=0,unread=1-saved,saved=saved)
            assert bool(after['items'][0]['observation'])==bool(saved)
            print('MVCC',action,'writer and reader PIDs',pids,'pre/post commit counts',after['counts'])
    assert b.pantry(a,ALL)['total_household']==0
    assert b.pantry(current,ALL)['items']==b.pantry(other,ALL)['items']


def seed(f,a):
    b=f.bff
    today=f.db.execute("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date").fetchone()[0]
    for i in range(120):
        req=payload(f.sample())
        name='Cá trùng' if i<10 else 'Túi '+str(i)
        food=dict(req['food'],name=name,bought='',alias='',grams='',shop='')
        if i<20:
            food['expiry']=(today-timedelta(days=i%2)).isoformat()
        if i<5 or 20<=i<40:
            food['place']='room' if i%2 else ''
        if i==119:
            food.update(name='Đậu phụ Huế',alias="Đĩa %_ O'Brien",place='frozen',grams='245',
                        expiry=(today+timedelta(days=1)).isoformat(),bought=today.isoformat())
        req['food']=food
        item=b.claim(a,req)
        if i==100:
            page=b.pantry(a,ALL)
            assert page['matched_total']==101 and page['returned']==100 and page['has_more']
        if i in (0,119):
            data=data_for(b,a,req['serial'])
            if i==119:
                data.update(source='photo',hex='#A871AB')
            b.seal(a,data)
    return req['serial'],item['foodId'],today.isoformat()


def verify(f,a,sid,item,day):
    b=f.bff
    def read(**kw):
        p=b.pantry(a,{**ALL,**kw})
        assert p['total_household']==120 and p['day']==day
        assert p['returned']==len(p['items'])==min(p['matched_total'],100)
        assert p['has_more']==(p['matched_total']>100)
        assert p['counts']==dict(label=20,storage=25,unread=118,saved=2)
        order=[(r['priority'],r['first_serial']) for r in p['items']]
        assert order==sorted(order)
        return p
    default=read()
    assert default['returned']==100 and default['matched_total']==120
    assert all(r['first_serial']!=sid for r in default['items'])
    assert read(query='   ')==default==read()
    for persona in ('lan','minh'):
        cookie=b.login('',persona)
        assert b.pantry(cookie,ALL)['items']==default['items']
    assert read(query='ca trung')['matched_total']==10
    for q in (' dau PHU hue ','đĩa','Dia','%','_',"'Bri",sid.lower()):
        assert [r['food_id'] for r in read(query=q)['items']]==[item]
    for q in ("' OR true --",sid[:-1],'không có'):
        assert read(query=q)['matched_total']==0
    assert read(status='label',storage='missing')['matched_total']==3
    assert read(status='storage',storage='room')['matched_total']==12
    assert read(status='unread')['matched_total']==118
    assert read(status='saved')['matched_total']==2
    assert read(status='saved',storage='frozen')['matched_total']==1
    rows=[r for k in ('missing','cool','room','other','frozen') for r in read(storage=k)['items']]
    assert len(rows)==len({r['food_id'] for r in rows})==120
    assert all(set(r)==set('food_id first_serial name alias place bought expiry grams shop priority observation'.split())
               and (r['observation'] is None or set(r['observation'])=={'source','hex','saved_at'}) for r in rows)
    target=read(query=sid)['items'][0]
    for r in rows:
        if r['observation']:
            assert r['observation']==b.context(a,r['first_serial'])['observation']
    assert target['grams']==245 and target['observation']==b.context(a,sid)['observation']
    assert target['observation']['source']=='photo' and target['observation']['hex']=='#A871AB'
    subprocess.run(['node','r3a/parity.mjs'],input=json.dumps(dict(default,items=rows)),text=True,check=True)
    print('PASS 101/120, same name x10, beyond 100, exact serial, accents, wildcard literals, role scope',default['counts'])

def guarded_reads(f,a):
    # Count writes inside each pantry transaction, including updates that preserve totals.
    client=copy.copy(f.bff)
    @contextlib.contextmanager
    def checked():
        with f.connect() as db:
            yield db
            assert db.execute("""SELECT coalesce(sum(n_tup_ins+n_tup_upd+n_tup_del),0)
                               FROM pg_stat_xact_user_tables""").fetchone()==(0,)
    client.connect=checked
    for status in ('all','label','storage','saved','unread'):
        client.pantry(a,dict(ALL,status=status))
    print('PASS 5 list transactions, zero inserts/updates/deletes')


def http(f,sid):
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
            owner=login('mai')
            viewer=login('minh')
            guest=login('tuan')
            away=login('ha')
            public='r2/v1/'+sid
            prior=call(public)
            assert prior[0]==200
            ctx=call('context',owner,{'serial':sid})[1]
            status,page,rotated=call('pantry',owner,ALL)
            assert status==200 and not rotated and page['epoch']==ctx['epoch']
            assert set(page)==set('day epoch total_household matched_total returned has_more counts items'.split())
            assert call('pantry',viewer,ALL)[1]['items']==page['items']
            assert call('pantry',away,ALL)[1]['total_household']==1
            assert call('pantry',away,dict(ALL,query=sid))[1]['matched_total']==0
            assert call('pantry',guest,ALL)[0]==401
            assert call('pantry',owner)[0]==404
            assert call('pantry?x=1',owner,ALL)[0]==400
            for extra in ({'Origin':'https://example.invalid'},{'X-CSRF':'bad'},{'X-Role':'owner'}):
                assert call('pantry',owner,ALL,extra)[0]==400
            for invalid in ([],{},dict(ALL,home=1),dict(ALL,actor=1),dict(ALL,status='bad'),
                            dict(ALL,storage='bad'),dict(ALL,query=None),dict(ALL,query='x'*97),
                            dict(ALL,query='a\nb'),dict(ALL,query=['%']),dict(ALL,status=True)):
                assert call('pantry',owner,invalid)[0]==400
            assert call('logout',owner,{})[0]==200 and call('pantry',owner,ALL)[0]==401
            assert call(public)==prior
            print('PASS HTTP POST epoch, no-store, CSRF, Origin, guest, logout, role, 11 malformed, public unchanged')
        finally:
            app.shutdown()


if __name__=='__main__':
    with cluster() as f:
        rights(f)
        a=f.bff.login('','mai')
        races(f,a)
        sid,item,day=seed(f,a)
        def totals():
            return f.counts()+seals(f)+counts(f)
        initial=totals()
        guarded_reads(f,a)
        verify(f,a,sid,item,day)
        http(f,sid)
        assert totals()==initial
        print('PASS unchanged business totals',initial)
