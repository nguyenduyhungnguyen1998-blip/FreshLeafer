"""Apply pinned test bodies with #34 assertions intact. Change only test setup and IDs."""
import inspect
import sys
from types import SimpleNamespace
from urllib.parse import parse_qs,urlsplit
from r3a import rotations
from r3b1 import overlap,late_join
from r5c import browser as old
from r2b.browser import errors
from p0a.build import edit
from .browser import setup,browser,enter,fixture,SESSION,LOG,ALL
from .harness import random


def signed(f,who,prior=''):
    # Setup/rotation only. Use the same signed exchange directly, not the HTTP rate bucket.
    f.p.who={'mai':0,'ha':4,'an':3}[who]
    oldtok=prior or random()
    url,state,binding=f.bff.start(oldtok,dict(serial='',invite=None))
    params={k:v[0] for k,v in parse_qs(urlsplit(url).query).items()}
    return f.bff.finish(oldtok,dict(code=f.p.issue(params),state=state),binding)[0]


def install(ctx,f,who):
    prior=next((c['value'] for c in ctx.cookies() if c['name']==SESSION),'')
    token=signed(f,who,prior)
    ctx.add_cookies([dict(name=SESSION,value=token,url=f.root+'/',secure=True,httpOnly=True,sameSite='Strict')])


def run(b,f,suite):
    owner,bag=setup(f)
    root=f.root
    def login(ctx,who):
        install(ctx,f,who)
    if suite=='rotation':
        sid=f.bff.pantry(owner,dict(ALL,query='Đậu phụ Huế'))['items'][0]['first_serial']
        scope=dict(vars(rotations),login=login,signed=signed,OUT=LOG/'rotations.jsonl')
        src=inspect.getsource(rotations.rotations)
        for x in ("person","'an' if kind=='house' else person"):
            src=edit(src,"post(ctx,root,'/login',dict(persona="+x+"))","login(ctx,"+x+")")
        for a,c in [("f.bff.login('','ha')","signed(f,'ha')"),('issue(f.bff,owner)','issue(f.bff,owner,person=104)'),
                    ('grant(f.bff,owner)','grant(f.bff,owner,104)')]:
            assert src.count(a)==2
            src=src.replace(a,c)
        exec(src,scope)
        scope['rotations'](b,f,root,sid,owner)
        query=dict(vars(old),enter=enter)
        exec(edit(inspect.getsource(old.delayed),"pantry.login(p, root, 'mai')","enter(p,f,'',0)"),query)
        query['delayed'](b,root,f,owner)
    else:
        for module,func,runner in [(overlap,overlap.run,overlap.overlap_cases),
                                    (late_join,late_join.exercise,late_join.late_cases)]:
            mask=edit(module.METER,'Nhà Lá','Nhà Lá|Nhà 81|Thành viên 100|TV 100')
            scope=dict(vars(module),login=login,METER=mask)
            src=edit(inspect.getsource(func),"post(ctx,root,'/login',dict(persona='mai'))","login(ctx,'mai')")
            src=edit(src,'actor=1 AND revoked','actor=100 AND revoked')
            if module==overlap:
                src=edit(src,'actor=1 AND NOT revoked','actor=100 AND NOT revoked')
            exec(src+'\n'+inspect.getsource(runner),scope)
            scope[runner.__name__](b,f,root,LOG)
    assert not errors


if __name__=='__main__':
    with fixture() as f,browser() as b:
        run(b,f,sys.argv[1])
