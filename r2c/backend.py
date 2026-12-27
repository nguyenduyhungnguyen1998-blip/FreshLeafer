"""R2c only. No camera bytes or client-selected authority cross this interface."""
import contextlib
import hashlib
import hmac
import json
import re
from pathlib import Path
from uuid import UUID

from r2b import api, sandbox

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
legacy=(ROOT/'reader.js').read_bytes()
functions=legacy[legacy.index(b'function hueFamily('):legacy.index(b'function readImage(')]
palette=(ROOT/'dashboard.js').read_bytes().split(b'const tones=',1)[1].split(b',notes=',1)[0]
module=b'const tones='+palette+b'\n'+functions+b'export {tones,names,hueFamily,extractColor}\n'
BUILD='B0-'+hashlib.sha256(module).hexdigest()
MANUAL={'#9861B1','#D66A86','#E69446'}


class Backend(api.Backend):
    def context(self,cookie,sid):
        api.require(sid=='' or api.codes.canonical(sid))
        # Use a single live identity for both projections.
        with self.connect() as c:
            token=api.digest(cookie)
            info=c.execute('SELECT household.context(%s,%s)',(token,sid)).fetchone()[0]
            info['epoch']=self.epoch(token,UUID(info.pop('_grant')),info.pop('_version'))
            if info['food']:
                info['observation']=c.execute('SELECT paper.summary(%s,%s)',(token,sid)).fetchone()[0]
        return info

    def epoch(self,token,grant,version):
        pointer=grant.bytes+version.to_bytes(4,'big')
        return hmac.digest(self.epoch_key,b'DOPFRESH/context/v1\0'+token+pointer,'sha256').hex()

    def seal(self,cookie,data):
        api.exact(data,'serial','op','source','hex','epoch')
        api.require(all(type(x) is str for x in data.values()))
        sid,src,rgb=data['serial'],data['source'],data['hex']
        api.require(api.codes.canonical(sid) and re.fullmatch('#[0-9a-fA-F]{6}',rgb))
        rgb=rgb.upper()
        api.require(src=='photo' or (src=='manual' and rgb in MANUAL))
        op=UUID(data['op'])
        api.require(op.version==4 and str(op)==data['op'])
        tok=api.digest(cookie)
        with self.connect() as c:
            item,home,kind,actor,gid,version=c.execute('SELECT * FROM paper.scope(%s,%s,%s)',
                                                      (tok,op,sid)).fetchone()
            api.require(hmac.compare_digest(data['epoch'],self.epoch(tok,gid,version)))
            fields=['seal-v1',actor,str(gid),version,home,sid,str(item),kind,src,rgb,BUILD]
            fp=hmac.digest(self.retry_key,json.dumps(fields,separators=(',',':')).encode(),'sha256')
            result=c.execute('SELECT paper.seal(%s,%s,%s,%s,%s,%s,%s)',
                             (tok,op,sid,src,rgb,BUILD,fp)).fetchone()[0]
        return {'op':str(op),'observationId':str(result)}


def counts(f):
    return f.db.execute('SELECT (SELECT count(*) FROM paper.observation),'
                        '(SELECT count(*) FROM paper.seal_receipt),(SELECT count(*) FROM paper.seal_audit)').fetchone()


@contextlib.contextmanager
def cluster():
    with sandbox.cluster() as f:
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
        assert counts(f)==(0,0,0)
        migrate('down')
        print('R2c down / reapply empty / down PASS')
