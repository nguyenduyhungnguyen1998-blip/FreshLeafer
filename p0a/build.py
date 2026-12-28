"""Offline compiler. Run from the pinned repository. Only web/ is the runtime."""
import ast
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BASE = json.loads((HERE/'base.json').read_text())
OUT = ROOT/'dist/p0a'
WEB = OUT/'web'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def edit(s, old, new):
    if s.count(old) != 1:
        raise ValueError(old[:70])
    return s.replace(old,new)


def span(s, start, end, replacement=''):
    if s.count(start)!=1 or s.count(end)!=1:
        raise ValueError(start)
    return edit(s,s[s.index(start):s.index(end,s.index(start))],replacement)


def assets():
    # Extract just the allowlist construction. Never open a socket or generate TLS.
    from r2b import site
    from r2d import site as family
    from r5d.site import local_site
    body = Path(site.__file__).read_text()
    src = body[body.index('    logo='):body.index('    return api.server')]
    scope = dict(BASE=site.BASE,HERE=site.HERE)
    exec('def compose(backend,extend):\n'+src+'    return files\n',scope)
    with patch.object(family,'fixture_site',scope['compose']):
        files = local_site(SimpleNamespace())
    if len(files)!=19 or {k:sha(v[1]) for k,v in files.items()}!=BASE['served']:
        raise ValueError('served asset drift')
    from .overlay import adapt
    adapt(files)
    paths = {}
    for path,(mime,data) in files.items():
        name = {'/':'index.html','/invite':'invite.html'}.get(path,path[1:])
        (WEB/'static'/name).write_bytes(data)
        paths[path]=[name,mime]
    (WEB/'paths.json').write_text(json.dumps(paths,sort_keys=True))


def business():
    # Export only the named routines, retaining their original transaction bodies.
    def pick(path,*names):
        s=(ROOT/path).read_text()
        tree=ast.parse(s)
        nodes={n.name:n for n in tree.body if isinstance(n,(ast.ClassDef,ast.FunctionDef))}
        return '\n\n'.join(ast.get_source_segment(s,nodes[n]) for n in names)+'\n'
    code=(ROOT/'r2a/service.py').read_text()
    code=code[:code.index('class Denied')]+pick('r2a/service.py','resolve')
    code=edit(code,"ORIGIN = 'https://r2.example.invalid'","ORIGIN = None")
    code=edit(code,'def parse_qr(value):','def parse_qr(value, ORIGIN):')
    code=edit(code,'ORIGIN = None\n','')
    (WEB/'codes.py').write_text(code)
    api=(ROOT/'r2b/api.py').read_text()
    api=api[api.index('import hashlib'):api.index('def server(')]
    api=edit(api,'from r2a import service as codes','from . import codes')
    api=span(api,'PEOPLE=', 'FAIL=')
    api=span(api,'    def __init__','    def csrf')
    api=span(api,'    def login','    def claim')
    api=edit(api,'Hãy chọn lại tài khoản thử để tiếp tục.','Vui lòng đăng nhập lại.')
    (WEB/'api.py').write_text(api)
    src="""import hashlib, hmac, json, re, secrets
from uuid import UUID
from . import api
BUILD='B0-"""+BASE['served']['/reader.mjs']+"""'
MANUAL={'#9861B1','#D66A86','#E69446'}
"""
    c=pick('r2c/backend.py','Backend')
    src+=edit(c,'class Backend','class Paper')
    f=pick('r2d/backend.py','identifier','verifier','Backend')
    f=span(f,'    def login','    def logout')
    f=edit(f,'class Backend(paper.Backend):','class Family(Paper):')
    f=edit(f,'    family_error=FAIL','')
    f=edit(f,'person in PEOPLE.values()','0 < person < 2**31')
    f=edit(f,"result=one('SELECT family.roster(%s)')","result=one('SELECT family.roster(%s)')\n                result.update(one('SELECT gate.labels(%s)'))")
    for key in ('preview','accept'):
        token="verifier(data['invite'])"
        i=f.index(token,f.index("path=='"+key+"'"))
        f=f[:i]+"self.invitation(c,token,data['invite'])"+f[i+len(token):]
    src+=f+'\n'+edit(pick('r3a/backend.py','Backend'),'Backend(family.Backend)','Pantry(Family)')
    src+='\n'+edit(pick('r3b1/backend.py','Backend'),'Backend(pantry.Backend)','Backend(Pantry)')
    (WEB/'business.py').write_text(src)


def migration():
    parts=[]
    for name in ('r2a','r2b','r2c','r2d','r3a','r3b1'):
        s=(ROOT/name/'up.sql').read_text()
        if name=='r2a':
            s=span(s,'INSERT INTO df.issuer','DO $$')
            s=edit(s,'CREATE ROLE df_b LOGIN','CREATE ROLE df_b NOLOGIN')
        if name=='r2b':
            s=span(s,'INSERT INTO household.home','DO $$\nDECLARE t text;')
            s=span(s,'-- Trusted fixture','CREATE FUNCTION household.live')
            s=edit(s,'household.login_fixture(bytea,int), ','')
            s=edit(s,' SELECT * INTO STRICT ticket',' PERFORM gate.require_live(tok);\n SELECT * INTO STRICT ticket')
        if name=='r2d':
            s=span(s,'CREATE FUNCTION family.sign_in','CREATE FUNCTION family.guest')
            s=edit(s,'family.sign_in(bytea,int),','')
            s=edit(s,' CHECK(actor BETWEEN 1 AND 7)','')
            s=edit(s,'target BETWEEN 1 AND 7 AND target<>sender','target<>sender')
            s=edit(s,'person NOT BETWEEN 1 AND 7',"""person IS NULL OR (act='issue' AND NOT EXISTS
   (SELECT FROM gate.contact c WHERE c.home=hid AND c.actor=person))""")
            s=edit(s,'SELECT actor FROM family.visitor WHERE digest=tok AND NOT revoked',
                   'SELECT actor FROM family.visitor WHERE digest=tok AND gate.active(tok) AND NOT revoked')
            s=edit(s,' SELECT actor INTO STRICT who FROM (',' PERFORM gate.require_live(tok);\n SELECT actor INTO STRICT who FROM (')
            s=edit(s,' INSERT INTO family.receipt VALUES(who,\'accept\'',""" PERFORM gate.rotate(tok,newtok);
 INSERT INTO family.receipt VALUES(who,'accept'""")
        parts.append(s)
    # gate.active must exist before the SQL-language guest function is parsed.
    parts.insert(3,(HERE/'identity.sql').read_text())
    parts.append((HERE/'exchange.sql').read_text())
    sql='\n'.join(parts)
    for forbidden in ('login_fixture','family.sign_in','BETWEEN 1 AND 7','DROP TABLE'):
        if forbidden in sql: raise ValueError(forbidden)
    (OUT/'001.sql').write_text(sql)
    (OUT/'001.sha256').write_text(sha(sql.encode())+'\n')


def build():
    for path,digest in BASE['sources'].items():
        if sha((ROOT/path).read_bytes())!=digest: raise ValueError(path)
    (WEB/'static').mkdir(parents=True)
    assets()
    business()
    migration()
    for name in ('app.py','auth.py'):
        (WEB/name).write_bytes((HERE/'runtime'/name).read_bytes())
    sums={}
    for file in WEB.rglob('*'):
        if file.is_file():
            data=file.read_bytes()
            if any(x in data for x in (b'login_fixture',b'family.sign_in',b'persona:',b'name="persona"',b'r2.example.invalid',b'PEOPLE=',b'PRIVATE KEY')):
                raise ValueError(file)
            sums[str(file.relative_to(WEB))]=sha(data)
    (WEB/'manifest.json').write_text(json.dumps(sums,sort_keys=True,indent=2)+'\n')
    print('Parent 94 files / 19 assets verified. Web manifest',sha((WEB/'manifest.json').read_bytes()))


if __name__=='__main__':
    build()
