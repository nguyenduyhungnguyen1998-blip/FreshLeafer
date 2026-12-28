"""Opt-in sandbox composition only. No writes, credentials or browser persistence."""
from contextlib import contextmanager
from pathlib import Path
from uuid import UUID
import hmac
import re

from r2b import api
from r3a import backend as pantry


class Backend(pantry.Backend):
    def pantry(self,cookie,data):
        if type(data) is not dict or 'snapshot' not in data:
            return super().pantry(cookie,data)
        api.exact(data,'snapshot','epoch')
        api.require(data['snapshot'] is True and type(data['epoch']) is str and
                    re.fullmatch('[a-f0-9]{64}',data['epoch']))
        token=api.digest(cookie)
        with self.connect() as c:
            result=c.execute('SELECT pantry.temporary_page(%s)',(token,)).fetchone()[0]
            epoch=self.epoch(token,UUID(result.pop('_grant')),result.pop('_version'))
            api.require(hmac.compare_digest(data['epoch'],epoch))
            result['epoch']=epoch
            for row in result['items']:
                del row['food_id'],row['priority']
        return result


@contextmanager
def cluster():
    with pantry.cluster() as f:
        with f.db.transaction():
            f.db.execute(Path(__file__).with_name('up.sql').read_text())
        try:
            f.bff=Backend(f.connect,f.bff.public,f.keys.copy())
            yield f
        finally:
            f.db.execute('DROP FUNCTION pantry.temporary_page(bytea)')
            assert f.db.execute("SELECT to_regprocedure('pantry.temporary_page(bytea)')").fetchone()==(None,)
            print('R3b1 rollback OK')
