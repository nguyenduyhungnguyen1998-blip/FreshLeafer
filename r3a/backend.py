"""A read-only sandbox extension to the R2d composition root."""
import contextlib
from pathlib import Path
from uuid import UUID

from r2b import api
from r2d import backend as family


class Backend(family.Backend):
    def pantry(self,cookie,data):
        api.exact(data,'query','status','storage')
        api.require(all(type(v) is str for v in data.values()))
        q=data['query']
        api.require(len(q)<=96 and q.isprintable() and '\0' not in q)
        api.require(data['status'] in ('all','label','storage','unread','saved'))
        api.require(data['storage'] in ('all','missing','cool','room','frozen','other'))
        token=api.digest(cookie)
        with self.connect() as c:
            info=c.execute('SELECT pantry.list_items(%s,%s,%s,%s)',
                           (token,q.strip(),data['status'],data['storage'])).fetchone()[0]
            info['epoch']=self.epoch(token,UUID(info.pop('_grant')),info.pop('_version'))
        return info


@contextlib.contextmanager
def cluster():
    with family.cluster() as f:
        def migrate(step):
            with f.db.transaction():
                f.db.execute(Path(__file__).with_name(step+'.sql').read_text())
        migrate('up')
        try:
            f.bff=Backend(f.connect,f.bff.public,f.keys.copy())
            yield f
        finally:
            migrate('down')
        migrate('up')
        assert f.db.execute("SELECT count(*) FROM pg_tables WHERE schemaname='pantry'").fetchone()==(0,)
        migrate('down')
        assert f.db.execute("SELECT to_regnamespace('pantry')").fetchone()==(None,)
        print('R3a down / reapply no tables / down PASS')
