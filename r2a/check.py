"""Run only against a fresh isolated PostgreSQL cluster. No label secrets are printed."""
import contextlib
import io
import json
import os
import secrets
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from http.server import HTTPServer
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import psycopg as pg
from psycopg import sql
import service as s

ROOT = Path(__file__).parent
roles = ('df_a','df_b','df_web')
passwords = {r:secrets.token_hex(28) for r in roles}
database = 'df_test_' + secrets.token_hex(6)
results = []


def expect(name, actual, expected):
    if actual != expected:
        raise AssertionError(name)
    results.append(name)
    print('PASS', name, 'expected=', expected, 'actual=', actual, flush=True)


def login(role):
    return pg.connect(dbname=database, user=role, password=passwords[role], connect_timeout=8)


def denied(fn, error=s.Denied):
    try:
        fn()
    except error:
        return True
    raise AssertionError('unexpected acceptance')


def counts(db):
    return tuple(db.execute('SELECT (SELECT count(*) FROM df.label),'
                            '(SELECT count(*) FROM df.receipt),(SELECT count(*) FROM df.audit)').fetchone())


def migration(db, step):
    with db.transaction():
        db.execute((ROOT/(step+'.sql')).read_text())
        if step=='up':
            for role in roles:
                db.execute(sql.SQL('ALTER ROLE {} PASSWORD {}').format(
                    sql.Identifier(role), sql.Literal(passwords[role])))


def permissions(db):
    expect('forced tables',db.execute("""SELECT count(*) FROM pg_class
        WHERE relnamespace='df'::regnamespace AND relkind='r'
        AND relrowsecurity AND relforcerowsecurity""").fetchone()[0],6)
    expect('no public execute',db.execute("""SELECT count(*) FROM pg_proc p,
        lateral aclexplode(coalesce(proacl,acldefault('f',proowner))) a
        WHERE pronamespace='df'::regnamespace AND a.grantee=0""").fetchone()[0],0)
    sqls = ['SET ROLE '+r for r in (*roles,'df_owner','df_write','df_read',os.environ['PGUSER'])]
    sqls += ['SET SESSION AUTHORIZATION df_owner','CREATE TABLE df.extra(id int)',
             "SELECT df.valid_id('D1-0000000000001-01')",'GRANT df_write TO df_a']
    for table in ['issuer','authority','batch','label','receipt','audit']:
        sqls.extend([f'SELECT * FROM df.{table}',f'INSERT INTO df.{table} DEFAULT VALUES',
                     f'DELETE FROM df.{table}', f'TRUNCATE df.{table} CASCADE'])
    sqls += ['UPDATE df.label SET state=\'issued\'', 'UPDATE df.authority SET enabled=true',
             'UPDATE df.audit SET occurred=now()', 'UPDATE df.receipt SET issuer=2']
    for role in roles:
        with login(role) as c:
            c.autocommit=True
            row=c.execute("""SELECT session_user::text,current_user::text,rolsuper,rolbypassrls,
             rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=session_user""").fetchone()
            expect('session',row,(role,role,False,False,False,False))
            checks=[q for q in sqls if q!='SET ROLE '+role]
            checks.append('SELECT df.operate(NULL,NULL,NULL,NULL,NULL,NULL,NULL)' if role=='df_web'
                          else 'SELECT df.resolve(NULL)')
            for q in checks:
                denied(lambda:c.execute(q),pg.errors.InsufficientPrivilege)
            expect(role+' denied SQL/RPC/role changes',len(checks),39)
    with login('df_a') as c:
        c.autocommit=True
        c.execute("SET app.actor='df_b'; SET app.issuer='2'; SET search_path=public")
        denied(lambda:c.execute("SELECT * FROM df.operate('issue',%s,21,'strip1',NULL,1,NULL)",
                                (uuid4(),)),pg.errors.InsufficientPrivilege)
        denied(lambda:c.execute("SELECT * FROM df.operate('issue',%s,11,'strip1',%s,1,%s)",
               (uuid4(),'D1-0000000000001-00',bytes(32))),pg.errors.CheckViolation)
        denied(lambda:c.execute("SELECT * FROM df.operate('issue',%s,11,'strip1',%s,1,%s)",
               (uuid4(),'D1-0000000000001-01',bytes(31))),pg.errors.CheckViolation)
        expect('spoof GUC denied',counts(db),(0,0,0))


def parallel(db, title, same, single=False):
    barrier=threading.Barrier(50,timeout=40)
    key=uuid4()
    def task(n):
        role='df_a' if single or n%2==0 else 'df_b'
        seen=[]
        def connect():
            c=login(role)
            seen.append(c.info.backend_pid)
            barrier.wait()
            return c
        channel=[]
        rec=s.Issuer(connect,1,signing).issue(key if same else uuid4(),11 if role=='df_a' else 21,
                'strip1',deliver=lambda *_:channel.append(True))
        return rec.serial,len(channel),seen[0]
    before=counts(db)
    with ThreadPoolExecutor(50) as pool:
        rows=list(pool.map(task,range(50)))
    total=(1 if single else 2) if same else 50
    expect(title+' independent backends',len({x[2] for x in rows}),50)
    expect(title+' distinct receipts and deliveries',
           (len({x[0] for x in rows}),sum(x[1] for x in rows)),(total,total))
    expect(title+' label receipt audit',tuple(y-x for x,y in zip(before,counts(db))),(total,)*3)


def web(serial, issued):
    with HTTPServer(('127.0.0.1',0),s.public_handler(lambda:login('df_web'))) as srv:
        thread=threading.Thread(target=srv.serve_forever,daemon=True)
        thread.start()
        try:
            for suffix in ('','?x=1','#x','/','%20',"'","/../",";x"):
                conn=HTTPConnection(*srv.server_address,timeout=5)
                conn.request('GET',s.PATH+serial+suffix,headers={'X-Actor':'df_b','X-Role':'admin'})
                r=conn.getresponse()
                assert r.status==200 and r.getheader('Cache-Control')=='no-store'
                assert json.loads(r.read())=={'message':s.ACTIVE if issued and not suffix else s.UNKNOWN}
                conn.close()
            conn=HTTPConnection(*srv.server_address)
            conn.request('POST','/issue')
            r=conn.getresponse()
            assert r.status>=400 and json.loads(r.read())=={'message':s.UNKNOWN}
            conn.close()
        finally:
            srv.shutdown()
            thread.join()
    print('GET loopback',s.PATH+serial,s.ACTIVE if issued else s.UNKNOWN)


def suite(db):
    permissions(db)
    sample=s.encode('0000000000001')
    qr=s.ORIGIN+s.PATH+sample
    assert s.parse_qr(qr)==sample
    for value in ('d1 oooo 0000 0000l 0i',sample,sample.replace('-',''),sample.lower()):
        assert s.manual(value)==sample
    for value in ('',None,'x'*5000,qr,"' OR 1=1",'FL-83480001',sample+'-',sample[:-1]+'0','Ｄ1'+sample[2:]):
        assert s.manual(value) is None
    for value in (qr+'?',qr+'#',qr+'/',qr.upper(),qr.replace('D1','%441'),
                  qr.replace('https','http'),qr.replace('r2.', 'x@r2.'),qr.replace('/r2','//r2'),
                  qr.replace('.invalid/', '.invalid:443/'),qr+'\n',qr[:-1]+'0',sample):
        assert s.parse_qr(value) is None
    for n in range(1,9):
        legacy=f'https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#FL-8348000{n}'
        assert s.parse_qr(legacy) is None
    expect('unknown projection',s.resolve(lambda:login('df_web'),sample),s.UNKNOWN)
    a=s.Issuer(lambda:login('df_a'),1,signing)
    b=s.Issuer(lambda:login('df_b'),1,signing)
    ignore=lambda *_:None
    def issue(client=a,op=None,batch=11,profile='strip1',deliver=ignore):
        return client.issue(op or uuid4(),batch,profile,deliver=deliver)
    key=uuid4()
    sent=[]
    def lost(receipt,hidden):
        sent.append(hidden)
        stored=db.execute('SELECT mac,key_version FROM df.label WHERE serial=%s',(receipt.serial,)).fetchone()
        assert counts(db)==(1,1,1) and stored[1]==1
        assert s.hmac.compare_digest(stored[0],s.mac(signing,1,receipt.serial,hidden))
        assert hidden not in repr(receipt) and hidden not in qr
        assert stored[0]!=s.mac(signing,1,s.encode('0000000000002'),hidden)
        for table in ('audit','receipt','label'):
            assert hidden not in repr(db.execute('SELECT * FROM df.'+table).fetchall())
        raise RuntimeError(hidden)  # A failed channel must never leak its exception.
    def fixture(size):
        return '0000000000001' if size==13 else original(size)
    original=s.random_text
    audit_output=io.StringIO()
    with patch.object(s,'random_text',fixture),contextlib.redirect_stderr(audit_output),contextlib.redirect_stdout(audit_output):
        try:
            issue(op=key,deliver=lost)
        except s.Denied as error:
            assert str(error)=='delivery uncertain'
        else:
            raise AssertionError('lost ack')
    assert len(sent)==1 and sent[0] not in audit_output.getvalue()
    expect('issue channel log characters',len(audit_output.getvalue()),0)
    deliveries=[]
    receipt=issue(op=key,deliver=lambda *_:deliveries.append(1))
    expect('lost ack replay no delivery',(receipt.serial,len(deliveries),counts(db)),(sample,0,(1,1,1)))
    web(sample,True)
    web(s.encode('0000000000002'),False)
    expect('QR strict, eight legacy rejected, HTTP no-store, extra parameters rejected',True,True)
    denied(lambda:issue(op=key,batch=12,profile='strip2'))
    denied(lambda:issue(b,batch=11))
    denied(lambda:issue(a,batch=21))
    denied(lambda:issue(b,batch=21,profile='strip2'))
    denied(lambda:issue(batch=11,profile='strip2'))
    denied(lambda:b.void(uuid4(),sample))
    denied(lambda:issue(profile="strip1'--"))
    denied(lambda:a.issue(key,11,'strip1',actor='df_b',deliver=ignore),TypeError)
    db.execute("UPDATE df.authority SET enabled=false WHERE actor='df_a'")
    denied(lambda:issue(op=key))
    denied(lambda:issue())
    denied(lambda:a.void(uuid4(),sample))
    db.execute("UPDATE df.authority SET enabled=true WHERE actor='df_a'")
    expect('wrong actor profile payload revoked',counts(db),(1,1,1))
    parallel(db,'same op, one actor',True,True)
    parallel(db,'shared op, two actors',True)
    parallel(db,'distinct ops, two actors',False)
    before=counts(db)
    # Fire after all earlier writes. Both transaction types must roll back.
    db.execute("""CREATE FUNCTION df.fail_test() RETURNS trigger LANGUAGE plpgsql AS
        $$ BEGIN RAISE EXCEPTION 'fixture abort'; END $$;
        CREATE TRIGGER fail BEFORE INSERT ON df.audit FOR EACH ROW EXECUTE FUNCTION df.fail_test()""")
    denied(lambda:issue(deliver=lambda *_:deliveries.append(1)))
    denied(lambda:a.void(key,sample))
    db.execute('DROP TRIGGER fail ON df.audit; DROP FUNCTION df.fail_test()')
    expect('rollback issue and void',(counts(db),len(deliveries),s.resolve(lambda:login('df_web'),sample)),
           (before,0,s.ACTIVE))
    def retire(_):
        def connect():
            c=login('df_a')
            ids.add(c.info.backend_pid)
            barrier.wait()
            return c
        return s.Issuer(connect,1,signing).void(key,sample)
    barrier=threading.Barrier(50,timeout=40)
    ids=set()
    with ThreadPoolExecutor(50) as pool:
        voids=list(pool.map(retire,range(50)))
    expect('concurrent void sessions, receipts',(len(ids),len(set(voids))),(50,1))
    first=voids[0]
    assert first==a.void(key,sample)
    denied(lambda:a.void(uuid4(),sample))
    web(sample,False)
    with patch.object(s,'random_text',side_effect=fixture) as rng:
        denied(lambda:issue())
        expect('bounded retry on void serial',rng.call_count,2*s.ATTEMPTS)
    denied(lambda:db.execute('INSERT INTO df.label SELECT * FROM df.label WHERE serial=%s',(sample,)),
           pg.errors.UniqueViolation)
    denied(lambda:db.execute("UPDATE df.label SET serial='D1-0000000000001-00' WHERE serial=%s",(sample,)),
           pg.errors.CheckViolation)
    new=s.Issuer(lambda:login('df_a'),2,secrets.token_bytes(32))
    i=0
    def retry(size):
        nonlocal i
        i+=1
        return fixture(size) if i==1 else original(size)
    with patch.object(s,'random_text',retry):
        replacement=issue(new)
    denied(lambda:a.void(key,replacement.serial))
    old=db.execute('SELECT mac FROM df.label WHERE serial=%s',(sample,)).fetchone()[0]
    assert s.hmac.compare_digest(old,s.mac(signing,1,sample,sent[0]))
    assert not s.hmac.compare_digest(old,s.mac(signing,2,sample,sent[0]))
    sent.clear()
    assert issue(new,key)==receipt
    with login('df_b') as c:
        denied(lambda:c.execute("SELECT * FROM df.operate('void',%s,NULL,NULL,%s,NULL,NULL)",
                                (uuid4(),replacement.serial)),pg.errors.InsufficientPrivilege)
    expect('new key, old row unchanged',db.execute('SELECT key_version,count(*) FROM df.label GROUP BY 1 ORDER BY 1').fetchall(),[(1,54),(2,1)])
    expect('one void plus replacement',counts(db),(55,56,56))
    denied(lambda:db.execute("UPDATE df.label SET serial=NULL WHERE serial=%s",(sample,)),
           pg.errors.NotNullViolation)
    expect('no cross-issuer audit linkage',db.execute('''SELECT count(*) FROM df.receipt r
        JOIN df.label l USING(serial) WHERE l.issuer<>r.issuer''').fetchone()[0],0)
    db.execute("UPDATE df.authority SET authz_version=2 WHERE actor='df_a'")
    denied(lambda:issue(op=key))
    denied(lambda:a.void(key,sample))
    expect('grant generation checked on both replays',counts(db),(55,56,56))


def revoke_race(db, replay, revoke_first):
    """Two competing transactions. Hold the winner until PostgreSQL reports the edge."""
    name=('replay' if replay else 'issue')+(' revoke-first' if revoke_first else ' request-first')
    op=uuid4()
    admin="UPDATE df.authority SET enabled=%s WHERE actor='df_b'"
    db.execute(admin,(True,))
    client=s.Issuer(lambda:login('df_b'),1,signing)
    prior=client.issue(op,21,'strip1',deliver=lambda *_:None) if replay else None
    before=counts(db)
    deliveries=[]
    states=[]
    barrier=threading.Barrier(2,timeout=10)
    sql_limit="SET LOCAL statement_timeout='12s'; SET LOCAL lock_timeout='9s'"

    def blocked(holder, waiter):
        deadline=time.monotonic()+5
        while time.monotonic()<deadline:
            if holder.execute('SELECT pg_backend_pid()=ANY(pg_blocking_pids(%s))',
                              (waiter,)).fetchone()[0]:
                print('LOCK',name,'holder',holder.info.backend_pid,'waiter',waiter)
                return
            time.sleep(.01)
        raise AssertionError('no blocking edge '+name)

    with pg.connect(dbname=database,connect_timeout=5) as revoker, login('df_b') as actor:
        revoker.execute(sql_limit)
        actor.execute(sql_limit)
        def revoke():
            with revoker:
                if not revoke_first:
                    barrier.wait()
                assert revoker.execute(admin,(False,)).rowcount==1
                if revoke_first:
                    barrier.wait()
                    blocked(revoker,actor.info.backend_pid)

        @contextlib.contextmanager
        def channel():
            with actor:
                if revoke_first:
                    barrier.wait()
                try:
                    yield actor
                except pg.Error as error:
                    states.append(error.sqlstate)
                    raise
                if not revoke_first:
                    barrier.wait()
                    blocked(actor,revoker.info.backend_pid)
                    assert not deliveries

        sender=s.Issuer(channel,1,signing)
        def deliver(*_):
            deliveries.append(1)
        with ThreadPoolExecutor(1) as pool:
            job=pool.submit(revoke)
            if revoke_first:
                denied(lambda:sender.issue(op,21,'strip1',deliver=deliver))
            else:
                result=sender.issue(op,21,'strip1',deliver=deliver)
                assert result.operation==op and (not replay or result==prior)
            job.result(timeout=15)
    assert not db.execute("SELECT enabled FROM df.authority WHERE actor='df_b'").fetchone()[0]
    denied(lambda:client.issue(op,21,'strip1',deliver=deliver))
    delta=tuple(y-x for x,y in zip(before,counts(db)))
    n=int(not replay and not revoke_first)
    expect(name+' SQLSTATE, writes, deliveries incl retry',
           (states,delta,len(deliveries)),(['42501'] if revoke_first else [],(n,n,n),n))


class UnsafeCluster(RuntimeError):
    pass


def environment():
    if (not __debug__ or sys.argv[1:]!=['--disposable']
            or os.getenv('PGHOST') not in ('127.0.0.1','pg')
            or (os.getenv('PGHOST')=='pg' and os.getenv('GITHUB_ACTIONS')!='true')
            or os.getenv('PGDATABASE')!='postgres'
            or os.getenv('PGUSER') not in ('postgres','agent','df_bootstrap')
            or any(k in os.environ for k in ('PGHOSTADDR','PGSERVICE','PGSERVICEFILE','PGOPTIONS'))):
        raise UnsafeCluster('fresh disposable cluster required')


def guard(root):
    environment()
    host=os.environ['PGHOST']
    user=os.environ['PGUSER']
    port=int(os.getenv('PGPORT','5432'))
    ident=root.execute("""SELECT current_database(),session_user::text,current_user::text,
        host(inet_server_addr()),inet_server_port(),current_setting('is_superuser'),
        pg_is_in_recovery()""").fetchone()
    if (root.info.host!=host or root.info.port!=port or not root.info.hostaddr
            or ident!=('postgres',user,user,root.info.hostaddr,port,'on',False)
            or (host=='127.0.0.1' and ident[3]!=host)):
        raise UnsafeCluster('unexpected endpoint or identity')
    if root.execute("""SELECT 1 FROM pg_database WHERE NOT datistemplate
                       AND datname<>'postgres'""").fetchone():
        raise UnsafeCluster('additional database')
    if root.execute("""SELECT 1 FROM pg_roles WHERE NOT
        ((oid=10 AND rolname=session_user) OR (oid<16384 AND left(rolname,3)='pg_'))""").fetchone():
        raise UnsafeCluster('unexpected role')
    if root.execute("""SELECT 1 FROM pg_stat_activity WHERE backend_type='client backend'
                       AND pid<>pg_backend_pid()""").fetchone():
        raise UnsafeCluster('other client')


def guard_tests(root):
    def inventory():
        return root.execute("""SELECT oid,datname FROM pg_database ORDER BY oid""").fetchall(),             root.execute("SELECT oid,rolname FROM pg_roles ORDER BY oid").fetchall()

    def refusal(reason):
        before=inventory()
        with patch.object(root,'execute',wraps=root.execute) as queries:
            try:
                guard(root)
            except UnsafeCluster as error:
                assert str(error)==reason
            else:
                raise AssertionError('unsafe positive')
            assert all(q.args[0].startswith('SELECT ') for q in queries.call_args_list)
        expect('guard '+reason+' preserved catalog',inventory()==before,True)

    for override in ('PGHOSTADDR','PGSERVICE','PGSERVICEFILE','PGOPTIONS'):
        with patch.dict(os.environ,{override:'127.0.0.1'}),patch.object(pg,'connect') as connect:
            denied(run,UnsafeCluster)
            connect.assert_not_called()
            print('REFUSED before connection',override)
    with pg.connect(dbname='postgres',connect_timeout=5) as sibling:
        refusal('other client')
        assert sibling.execute('SELECT 1').fetchone()==(1,)
    # Only objects successfully created by this test can enter its cleanup path.
    for kind,reason in [('DATABASE','additional database'),('ROLE','unexpected role')]:
        guard(root)
        obj=sql.Identifier('probe_'+secrets.token_hex(8))
        root.execute(sql.SQL('CREATE '+kind+' {}').format(obj))
        try:
            refusal(reason)
        finally:
            root.execute(sql.SQL('DROP '+kind+' {}').format(obj))


def run():
    environment()
    with pg.connect(dbname='postgres',autocommit=True,connect_timeout=5,
                    options='-c search_path=pg_catalog') as root:
        guard(root)
        role_list='SELECT oid,rolname FROM pg_roles ORDER BY oid'
        initial_roles=root.execute(role_list).fetchall()
        print('Confirmed disposable',root.info.host,root.info.port,root.info.dbname,root.info.user)
        guard_tests(root)
        guard(root)
        root.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(database)))
        try:
            root.execute(sql.SQL('ALTER DATABASE {} SET log_min_error_statement=panic').format(sql.Identifier(database)))
            with pg.connect(dbname=database,autocommit=True) as db:
                print('PostgreSQL',db.execute('SHOW server_version').fetchone()[0])
                db.execute('SET log_statement=none; SET log_min_error_statement=panic')
                migration(db,'up')
                try:
                    suite(db)
                    for replay in (False,True):
                        for revoke_first in (True,False):
                            revoke_race(db,replay,revoke_first)
                finally:
                    migration(db,'down')
                expect('schema removed',db.execute("SELECT to_regnamespace('df')").fetchone()[0],None)
                migration(db,'up')
                expect('reapply empty',counts(db),(0,0,0))
                migration(db,'down')
        finally:
            root.execute(sql.SQL('DROP DATABASE {}').format(sql.Identifier(database)))
        expect('fixture roles removed',root.execute(role_list).fetchall()==initial_roles,True)


if __name__=='__main__':
    signing=secrets.token_bytes(32)
    run()
