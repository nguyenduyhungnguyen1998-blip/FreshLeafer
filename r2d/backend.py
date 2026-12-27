"""Disposable mock identities. All PostgreSQL calls run as bind_server."""
import contextlib
import hashlib
import re
import secrets
from pathlib import Path
from uuid import UUID

from r2b import api
from r2c import backend as paper

HERE=Path(__file__).resolve().parent
PEOPLE={**api.PEOPLE,'ha':6,'tuan':7}
FAIL='Không mở được lời mời. Kiểm tra tài khoản hoặc nhờ chủ nhà gửi lời mời mới.'


def identifier(value):
    api.require(type(value) is str and len(value)==36)
    result=UUID(value)
    api.require(result.version==4 and str(result)==value)
    return result


def verifier(value):
    api.require(type(value) is str and re.fullmatch('[0-9a-f]{64}',value))
    return hashlib.sha256(b'DOPFRESH/invite/v1\0'+bytes.fromhex(value)).digest()


class Backend(paper.Backend):
    family_error=FAIL

    def login(self,previous,persona):
        api.require(type(persona) is str and persona in PEOPLE)
        cookie=secrets.token_hex(32)
        with self.connect() as c:
            c.execute('SELECT family.sign_in(%s,%s)',(api.digest(cookie),PEOPLE[persona]))
            c.execute('SELECT family.sign_out(%s)',(api.digest(previous),))
        return cookie

    def logout(self,cookie):
        with self.connect() as c:
            c.execute('SELECT family.sign_out(%s)',(api.digest(cookie),))

    def family(self,cookie,path,data):
        token=api.digest(cookie)
        new=None
        link=None
        with self.connect() as c:
            def one(sql,*args):
                return c.execute(sql,(token,*args)).fetchone()[0]
            if path=='guest':
                api.exact(data)
                who=one('SELECT family.guest(%s)')
                api.require(who)
                result={'guest':who}
            elif path=='roster':
                api.exact(data)
                result=one('SELECT family.roster(%s)')
            elif path=='preview':
                api.exact(data,'invite')
                result=one('SELECT family.preview(%s,%s)',verifier(data['invite']))
            elif path=='accept':
                api.exact(data,'invite','op')
                candidate=secrets.token_hex(32)
                joined=one('SELECT family.accept(%s,%s,%s,%s)',identifier(data['op']),
                           verifier(data['invite']),api.digest(candidate))
                new=candidate if joined else None
                result={'joined':True,'csrf':self.csrf(new or cookie)}
            else:
                api.require(path in ('issue','cancel','remove'))
                person=role=ref=mac=None
                if path=='issue':
                    api.exact(data,'op','person','role')
                    person,role=data['person'],data['role']
                    api.require(type(person) is int and person in PEOPLE.values() and role in ('viewer','editor'))
                    link=secrets.token_hex(32)
                    mac=verifier(link)
                else:
                    api.exact(data,'op','id')
                    ref=identifier(data['id'])
                result=one('SELECT family.manage(%s,%s,%s,%s,%s,%s,%s)',path,identifier(data['op']),
                           person,role,ref,mac)
        # All exits from the connection context above have committed successfully.
        if link and result['fresh']:
            result['invite']=link
        return result,new


@contextlib.contextmanager
def cluster():
    with paper.cluster() as f:
        def migrate(step):
            with f.db.transaction():
                f.db.execute((HERE/(step+'.sql')).read_text())
        migrate('up')
        try:
            f.bff=Backend(f.connect,f.bff.public,f.keys.copy())
            yield f
        finally:
            migrate('down')
        migrate('up')
        for table in ('visitor','invitation','receipt','audit'):
            assert f.db.execute('SELECT count(*) FROM family.'+table).fetchone()==(0,)
        migrate('down')
        print('R2d down / reapply empty / down PASS')
