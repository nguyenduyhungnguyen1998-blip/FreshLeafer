"""Serve only the opt-in loopback composition. Never load the legacy application."""
from hashlib import sha256
from pathlib import Path
from r2d.site import local_site as family_site

HERE=Path(__file__).parent
ROOT=HERE.parent


def calendar():
    source=(ROOT/'customer.js').read_text()
    def part(a,b):
        return source[source.index(a):source.index(b,source.index(a))].rstrip()+'\n'
    day=(ROOT/'app.js').read_text().split(',dayms=',1)[1].splitlines()[0]
    code=('const dayms='+day+'\n'+part('const catalog=', 'const groupIds=')+
          part('const conditions=', 'const tagPattern=')+
          part('const vnCalendar=', 'const dayNow=')+
          part('const iso=', 'const dayText=')+part('const validDay=', 'const isHex=')+
          part('const handlingURL=', '// Projections retained')+
          'export {decisionView,vnDay}\n').encode()
    if sha256(code).hexdigest()!='293d6a254655837f870936c506bccc01c7f82d53555d9f53d154e47f49449d53':
        raise ValueError('Review the R0b source and parity before updating the pin')
    return code


def local_site(backend,extra=None):
    def extend(files):
        js,page=files['/page.js']
        files['/page.js']=(js,b"import {pantryUI} from '/pantry.js'\n"+page)
        files['/calendar.js']=(js,calendar())
        for name in ('pantry.js','task.mjs'):
            files['/'+name]=(js,(HERE/name).read_bytes())
        css,style=files['/app.css']
        files['/app.css']=(css,style+b'\n'+(HERE/'pantry.css').read_bytes())
        if extra:
            extra(files)
    return family_site(backend,extend)
