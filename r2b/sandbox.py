"""Disposable fixture composition root. Run from repo root as python -m r2b.check."""
import contextlib
import secrets
import sys
from pathlib import Path
from uuid import uuid4

import psycopg as pg
from psycopg import sql

from .api import Backend
from r2a import service

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/'r2a'))
from r2a import check as base
sys.path.pop(0)


class Fixture:
    def __init__(self,db):
        self.db=db
        self.password=secrets.token_hex(32)
        self.keys={1:secrets.token_bytes(32),2:secrets.token_bytes(32)}
        self.bff=Backend(self.connect,lambda:base.login('df_web'),self.keys.copy())
        self.issuer=service.Issuer(lambda:base.login('df_a'),2,self.keys[2])

    def connect(self):
        return pg.connect(dbname=base.database,user='bind_server',password=self.password,
                          connect_timeout=6,options='-c statement_timeout=14000 -c lock_timeout=10000')

    def sample(self):
        delivery=[]
        receipt=self.issuer.issue(uuid4(),11,'strip1',deliver=lambda _,v:delivery.append(v))
        return receipt.serial,delivery.pop()

    def migrate(self,step):
        with self.db.transaction():
            self.db.execute((ROOT/(step+'.sql')).read_text())
            if step=='up':
                self.db.execute(sql.SQL('ALTER ROLE bind_server PASSWORD {}').format(sql.Literal(self.password)))

    def counts(self):
        return tuple(self.db.execute('SELECT (SELECT count(*) FROM household.food),'
                                     '(SELECT count(*) FROM household.binding),'
                                     '(SELECT count(*) FROM household.receipt),'
                                     '(SELECT count(*) FROM household.audit)').fetchone())


@contextlib.contextmanager
def cluster():
    base.environment()
    with pg.connect(dbname='postgres',autocommit=True,connect_timeout=5,options='-c search_path=pg_catalog') as root:
        base.guard(root)
        roles='SELECT oid,rolname FROM pg_roles ORDER BY oid'
        initial=root.execute(roles).fetchall()
        base.guard_tests(root)
        base.guard(root)
        name=sql.Identifier(base.database)
        root.execute(sql.SQL('CREATE DATABASE {}').format(name))
        try:
            root.execute(sql.SQL('ALTER DATABASE {} SET log_min_error_statement=panic').format(name))
            with pg.connect(dbname=base.database,autocommit=True) as db:
                db.execute('SET log_statement=none')
                print('R2b PostgreSQL',db.execute('SHOW server_version').fetchone()[0],flush=True)
                base.migration(db,'up')
                try:
                    f=Fixture(db)
                    f.migrate('up')
                    try:
                        yield f
                    finally:
                        f.migrate('down')
                    f.migrate('up')
                    assert f.counts()==(0,0,0,0)
                    f.migrate('down')
                finally:
                    base.migration(db,'down')
        finally:
            root.execute(sql.SQL('DROP DATABASE {}').format(name))
        assert root.execute(roles).fetchall()==initial
        print('R2b down / reapply empty / down, original roles restored PASS')
