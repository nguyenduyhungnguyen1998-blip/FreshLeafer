"""Disposable loopback profiles; capture only synthetic pantry rows, never credentials."""
import os
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from .backend import cluster
from .site import local_site
from .check import seed,verify,ALL

OUT=Path('dist/r3a')
OUT.mkdir(exist_ok=True,parents=True)
os.environ['LABEL_PNG']=str(OUT/'fake.png')
from r2b.browser import open_browser,sign,errors,private_clear


def login(p,root,persona):
    p.goto(root+'/')
    p.click('#signIn')
    sign(p,persona)
    p.wait_for_selector('#query')


def search(p,q,n=1):
    p.fill('#query',q)
    p.press('#query','Enter')
    p.wait_for_function("n=>document.querySelectorAll('[data-open]').length===n && !!document.querySelector('#matches ul')",arg=n)


def shot(p,key):
    p.evaluate('document.fonts.ready.then(()=>true)')
    assert p.evaluate("""document.body.scrollWidth<=innerWidth && [...document.querySelectorAll('button,input,select')].every(el=>!el.offsetWidth||el.offsetHeight>=48)""")
    p.screenshot(path=OUT/(key+'.jpg'),quality=82)


def exercise(b,f,root):
    token=f.bff.login('','mai')
    sid,item,day=seed(f,token)
    verify(f,token,sid,item,day)
    for width,height in [(320,568),(390,844),(768,1024),(1366,768)]:
        with open_browser(b,width,height) as ctx:
            p=ctx.new_page()
            login(p,root,'mai')
            p.wait_for_selector('[data-open]')
            assert p.locator('[data-open]').count()==100
            shot(p,str(width)+'-list')
            search(p,'ca trung',10)
            for term in ('dau phu hue',"O'Brien",sid):
                search(p,term)
                assert p.locator('[data-open]').get_attribute('data-open')==sid
            shot(p,str(width)+'-search')
            p.click('[data-open]')
            p.wait_for_selector('#savedTime')
            assert p.url.endswith('/'+sid) and 'Đối chiếu' in p.inner_text('article')
            shot(p,str(width)+'-detail')
            p.keyboard.press('Escape')
            p.wait_for_selector('[data-open]')
            assert p.input_value('#query')==sid and p.evaluate("document.activeElement.matches('[data-open]')")
            p.go_forward()
            p.wait_for_selector('#savedTime')
            private_clear(p)
            print('PASS pantry',width,'search x3 focus Esc forward no storage')
    from .extra import performance,parity,supersede
    from .rotations import rotations
    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        login(p,root,'lan')
        p.wait_for_selector('[data-open]')
        rows=[r for k in ('missing','cool','room','other','frozen') for r in f.bff.pantry(token,dict(ALL,storage=k))['items']]
        parity(p,rows,day)
        supersede(p,search)
        performance(ctx,p,root,search)
    from .journeys import edges,journeys
    failures=[]
    for check,args in [(edges,(b,root,login,search,shot)),(rotations,(b,f,root,sid,token)),(journeys,(b,f,root,login,search,shot))]:
        try:
            check(*args)
        except Exception as exc:
            import traceback
            print('FAILED',check.__name__,type(exc).__name__,[(Path(frame.filename).name,frame.lineno) for frame in traceback.extract_tb(exc.__traceback__)])
            if check is edges:
                print('EDGE diagnostic',str(exc).splitlines()[0][:180])
            failures.append(check.__name__)
    assert not failures,failures
    assert not errors
    from .pending import pending,disconnects
    from .fences import fences
    pending(b,f,root,login,search,shot)
    fences(b,root,login,shot)
    disconnects(b,f,root,login,search,shot)
    assert not errors


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(args=['--disable-gpu'],env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        print('Chromium',b.version)
        try:
            exercise(b,f,root)
        finally:
            b.close()
            app.shutdown()
