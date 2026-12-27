"""Real loopback HTTPS, PostgreSQL and Chromium. Synthetic profiles only."""
import json
import os
from pathlib import Path
import threading
import traceback
from playwright.sync_api import sync_playwright
from r3a.browser import login,seed,open_browser,private_clear,errors
from r3a.rotations import post
from .backend import cluster
from .site import local_site
from .history import histories
from .tabs import tab_cases
from .overlap import overlap_cases
from .late_join import late_cases

OUT=Path('dist/r3b1')
OUT.mkdir(exist_ok=True,parents=True)
WATCH=Path(__file__).with_name('watch.js').read_text()


def shot(p,key):
    p.evaluate('document.fonts.ready.then(()=>true)')
    assert p.evaluate("""document.body.scrollWidth<=innerWidth &&
     [...document.querySelectorAll('button')].every(el=>!el.offsetWidth||el.offsetHeight>=48)""")
    p.screenshot(path=OUT/(key+'.png'))


def disconnect(ctx,p):
    ctx.set_offline(True)
    p.wait_for_selector('#reveal')
    assert not p.locator('.bar,li,#query,.stats').count()
    p.wait_for_timeout(90)
    p.evaluate("arm(false,'explicit')")
    p.press('#reveal','Enter')
    p.wait_for_selector('li')


def acquire(p):
    p.click('#keep')
    p.wait_for_selector('#drop')
    p.evaluate('pairFrames()')
    assert p.evaluate('meter.snapshot')==1


def delayed(ctx,p,root,kind):
    held=[]
    p.route('**/pantry',lambda route:held.append(route),times=1)
    p.click('#keep')
    for _ in range(100):
        if held:
            break
        p.wait_for_timeout(25)
    p.evaluate("arm(true,'held')")
    r=held[0].fetch()
    assert r.status==200
    if kind=='purge':
        ctx.set_offline(True)
        p.wait_for_selector('#recheck')
    elif kind=='logout':
        other=ctx.new_page()
        other.goto(root+'/')
        other.click('#logout')
        other.wait_for_selector('#manual')
        p.wait_for_selector('#manual')
    else:
        post(ctx,root,'/login',dict(persona='an' if kind=='home' else 'mai'))
    held[0].fulfill(response=r)
    if kind in ('home','same'):
        p.wait_for_selector('#retry')
    p.wait_for_timeout(130)
    assert not p.locator('#drop,#reveal,li,.stats,.bar small').count()


def exercise(ctx,p,root,kind,width):
    login(p,root,'minh' if width==320 else 'mai')
    p.wait_for_selector('#keep')
    assert p.evaluate('meter.snapshot')==0
    p.evaluate('meter.writes=0')
    if kind=='positive':
        p.evaluate("""()=>{
          arm(true,'calibration')
          const n=document.createElement('div')
          n.textContent='Nhà Lá · Cá trùng · Bản cập nhật lúc'
          document.querySelector('main').append(n)
        }""")
        p.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
        hits=p.evaluate('meter.errors')
        assert {'frame','insert'}<={r[1] for r in hits} and all(all(r[2:]) for r in hits)
        return
    if kind in ('cancel','invalid','probe-html','probe-redirect'):
        if kind=='cancel':
            held=[]
            p.route('**/pantry',lambda r:held.append(r),times=1)
            p.click('#keep')
            p.wait_for_function('meter.snapshot===1')
            assert len(held)==1
            r=held[0].fetch()
            p.click('#cancelKeep')
            p.wait_for_selector('#keep')
            held[0].fulfill(response=r)
            p.wait_for_timeout(120)
            assert not p.locator('#drop').count()
        elif kind=='invalid':
            def invalid(r):
                data=r.fetch().json()
                data['duration_ms']=300001
                r.fulfill(json=data)
            p.route('**/pantry',invalid,times=1)
            p.click('#keep')
            p.wait_for_selector('#retry')
        else:
            acquire(p)
            def captive(r):
                if kind=='probe-html':
                    r.fulfill(status=200,content_type='text/html',body='portal')
                else:
                    r.fulfill(status=302,headers={'location':'/not-found'})
            p.route('**/brand.svg',captive)
            ctx.set_offline(True)
            p.wait_for_selector('#recheck')
            assert not p.locator('#reveal').count()
    elif kind in ('home','same','purge','logout'):
        delayed(ctx,p,root,kind)
    elif kind=='none':
        ctx.set_offline(True)
        p.wait_for_selector('#recheck')
        assert not p.locator('#reveal').count()
    elif kind in ('401','403','400','html','timeout'):
        if kind=='timeout':
            held=[]
            p.route('**/bootstrap',lambda route:held.append(route))
        else:
            p.route('**/pantry',lambda r:r.fulfill(status=200,content_type='text/html',body='login') if kind=='html'
                    else r.fulfill(status=int(kind),json={}),times=1)
        p.click('#keep')
        p.wait_for_selector('#recheck')
        if kind=='timeout':
            assert len(held)==2
        ctx.set_offline(True)
        p.wait_for_timeout(80)
        assert not p.locator('#reveal,#drop,li,.stats').count()
    else:
        acquire(p)
        if kind=='signal':
            p.evaluate("dispatchEvent(new Event('offline'))")
            assert not p.locator('#reveal').count()
            return
        if kind=='reconnect':
            p.route('**/bootstrap',lambda route:route.fulfill(status=403,json={}),times=1)
        disconnect(ctx,p)
        assert p.locator('li').count()==100 and '100/120' in p.inner_text('main')
        assert not p.locator('input,select,video,canvas,#family,#seal,#logout,#newPaper').count()
        assert 'Chỉ một phần tủ' in p.inner_text('main')
        assert p.locator('.labelDay').evaluate_all(r"""nodes=>nodes.length===100&&nodes.every(n=>
          /^HSD trên bao bì · (Chưa ghi|[0-9]{2}\/[0-9]{2}\/[0-9]{4})$/.test(n.innerText))""")
        if kind.startswith('screen'):
            if width==768:
                p.evaluate("document.body.style.zoom='200%'")
            shot(p,kind+'-list')
            rows=p.locator('li').filter(has_text='Cá trùng')
            assert rows.count()==10
            ids=[]
            for i in (0,1):
                code=rows.nth(i).locator('code').inner_text()
                ids.append(code)
                rows.nth(i).locator('button').press('Enter')
                assert p.locator('li').count()==1 and p.inner_text('code')==code
                assert 'HSD trên bao bì' in p.inner_text('main') and p.locator('button').count()==1
                if not i:
                    shot(p,kind+'-detail')
                p.keyboard.press('Escape')
            assert ids[0]!=ids[1]
            p.locator('li').filter(has=p.locator('.pantryTone')).first.locator('button').click()
            assert 'Lưu lúc' in p.inner_text('main')
            p.press('#leave','Enter')
            p.press('#leave','Enter')
        elif kind=='reconnect':
            ctx.set_offline(False)
            p.wait_for_selector('#retry')
        elif kind=='channel':
            p.evaluate("new BroadcastChannel('dfb-session').postMessage('changed')")
            p.wait_for_function("!document.querySelector('li')")
        elif kind=='new-home':
            # An independently authorized second client changes the shared browser session.
            post(ctx,root,'/login',dict(persona='an'))
            ctx.set_offline(False)
            p.wait_for_selector('#matches h2')
            assert 'Nhà Sen' in p.inner_text('.bar') and not p.locator('li,#reveal,#drop').count()
            assert p.evaluate("meter.snapshot===1&&meter.log.filter(r=>r[1]==='/pantry'&&r[2]===200).length===2")
        else:
            jump={'forward':600000,'back':-20000,'elapsed':301000,'sleep':5000}[kind]
            p.evaluate("""([n,both])=>{
              arm(true,'jump')
              const w=Date.now,m=performance.now.bind(performance)
              Date.now=()=>w()+n
              if(both)performance.now=()=>m()+n
            }""",[jump,kind in ('elapsed','sleep')])
        if kind not in ('reconnect','channel','new-home'):
            p.wait_for_selector('#recheck')
    p.wait_for_timeout(100)
    private_clear(p)
    assert not p.evaluate('meter.errors.length||meter.writes')
    if kind in ('forward','back','elapsed','sleep'):
        assert p.evaluate('meter.early.length<=1')
    else:
        assert not p.evaluate('meter.early.length')


def run(b,root):
    failed=[]
    for kind in ['screen320','screen390','screen768','screen1366','none','signal','same','home','logout','purge',
                 '401','403','400','html','timeout','forward','back','elapsed','sleep','reconnect','channel','new-home','positive','invalid','cancel','probe-html','probe-redirect']:
        width=int(kind[6:]) if kind.startswith('screen') else 390
        with open_browser(b,width,568 if width==320 else 844) as ctx:
            p=ctx.new_page()
            p.add_init_script(WATCH)
            record=dict(case=kind,width=width)
            try:
                exercise(ctx,p,root,kind,width)
            except Exception as e:
                failed.append(kind)
                record['error']=[type(e).__name__,[x.lineno for x in traceback.extract_tb(e.__traceback__) if x.filename==__file__]]
            record['audit']=p.evaluate('meter')
            with (OUT/'cases.jsonl').open('a') as stream:
                print(json.dumps(record),file=stream)
            print('RAM',kind,record.get('error','PASS'))

    assert not errors and not failed,(errors,failed)


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(args=['--disable-gpu'],env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        print('Chromium',b.version)
        try:
            seed(f,f.bff.login('','mai'))
            try:
                run(b,root)
                tab_cases(b,f,root,OUT)
                overlap_cases(b,f,root,OUT)
                late_cases(b,f,root,OUT)
            finally:
                histories(pw,root,WATCH,OUT)
        finally:
            b.close()
            app.shutdown()
