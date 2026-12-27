"""Run with CHROME and LABEL_PNG against a fresh local cluster. Never record form input."""
import os
import hashlib
import threading
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright
from .sandbox import cluster,service
from .site import local_site

ART=Path('dist/r2b')
ART.mkdir(exist_ok=True,parents=True)
LABEL=Path(os.environ['LABEL_PNG'])
SERIAL=service.encode('0000000000001')
PATH=service.PATH+SERIAL
PRIVATE='Cá hồi Nhà Lá'
errors=[]


def frame(p,name):
    p.evaluate("async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))}")
    assert p.evaluate("""()=>document.body.scrollWidth<=innerWidth &&
     !document.querySelector('#proof')?.value &&
     [...document.querySelectorAll('button,input,select,summary')].every(el=>{
      let r=el.getBoundingClientRect();return !r.width||r.height>=47.9})"""),name
    p.screenshot(path=ART/(str(p.viewport_size['width'])+'-'+name+'.png'),full_page=True)


def fixture(f):
    gen=service.random_text
    with patch.object(service,'random_text',lambda n:'0000000000001' if n==13 else gen(n)):
        code,secret=f.sample()
    assert code==SERIAL
    return secret


def open_browser(browser,w,h):
    ctx=browser.new_context(ignore_https_errors=True,viewport={'width':w,'height':h},
                            locale='vi-VN',reduced_motion='reduce' if w==320 else 'no-preference')
    ctx.set_default_timeout(8500)
    ctx.on('page',lambda p:p.on('pageerror',lambda e:errors.append(type(e).__name__)))
    ctx.add_init_script("""window.leaks=0;window.hideReceipts=[];window.restores=[]
       function sample(){
        if(window.denyPrivate && document.body?.innerText.includes('Cá hồi Nhà Lá'))leaks++
        requestAnimationFrame(sample)
       }
       sample()
       addEventListener('pagehide',()=>queueMicrotask(()=>hideReceipts.push(!document.body.innerText.includes('Cá hồi Nhà Lá'))))
       addEventListener('pageshow',e=>restores.push(e.persisted))""")
    return ctx


def sign(p,who):
    p.select_option('#login select',who)
    p.click('#login button')


def via(p,root,way):
    if way=='link':
        p.goto(root+PATH)
    else:
        p.goto(root+'/')
        p.wait_for_selector('#manual')
        if way=='qr':
            with p.expect_file_chooser() as choose:
                p.click('#upload')
            choose.value.set_files(str(LABEL))
        else:
            p.fill('#serial','d1 oooo 0000 0000l 0i')
            p.press('#serial','Enter')
    p.wait_for_selector('#login')
    assert p.url==root+PATH and p.locator('code').text_content()==SERIAL


def private_clear(p):
    assert p.evaluate("""async()=>!document.cookie && !localStorage.length && !sessionStorage.length &&
     !(await indexedDB.databases()).length && !(await caches.keys()).length &&
     !(await navigator.serviceWorker.getRegistrations()).length""")


def submit(p,secret):
    p.fill('#proof',secret)
    p.press('#proof','Enter')
    p.wait_for_selector('#confirm')
    assert p.locator('#proof').count()==0


def cases(browser,f,root,secret):
    for w,h in [(320,568),(390,844),(768,1024),(1366,936)]:
        with open_browser(browser,w,h) as ctx:
            p=ctx.new_page()
            p.goto(root+'/')
            p.wait_for_selector('#manual')
            frame(p,'start')
            if w==320:
                p.click('#camera')
                p.locator('[role=alert]').filter(has_text='camera').wait_for()
                frame(p,'camera-denied')
                p.click('#cancel')
                p.wait_for_selector('#manual')
                print('PASS camera denied fallback')
            p.fill('#serial','FL-83480001')
            p.click('#manual button')
            p.locator('[role=alert]').filter(has_text='Chưa nhận ra').wait_for()
            via(p,root,'qr' if w==390 else 'manual' if w==320 else 'link')
            frame(p,'login')
            sign(p,'mai')
            p.wait_for_selector('#entry')
            frame(p,'form')
            p.fill('[name=name]',PRIVATE)
            p.select_option('[name=place]','cool')
            p.fill('[name=bought]','2026-01-01')
            p.click('summary')
            p.fill('[name=expiry]','2026-01-03')
            p.fill('[name=shop]','Chợ mẫu')
            p.fill('[name=grams]','300')
            p.fill('[name=alias]','Bữa tối')
            submit(p,secret)
            frame(p,'review')
            p.keyboard.press('Escape')
            p.wait_for_selector('#entry')
            assert p.input_value('#proof')=='' and p.input_value('[name=name]')==PRIVATE
            assert f.counts()==(0,)*4
            private_clear(p)
            print('PASS viewport entry review Esc draft no writes',w,flush=True)
    with open_browser(browser,390,844) as ctx:
        p=ctx.new_page()
        via(p,root,'qr')
        sign(p,'lan')
        p.wait_for_selector('#entry')
        cookie=ctx.cookies()[0]
        assert cookie['httpOnly'] and cookie['secure'] and cookie['sameSite']=='Strict'
        p.fill('[name=name]',PRIVATE)
        p.click('summary')
        p.fill('[name=alias]','<b>mẫu</b>')
        submit(p,('0' if secret[0]!='0' else '1')+secret[1:])
        p.click('#confirm')
        p.locator('[role=alert]').filter(has_text='Kiểm tra').wait_for()
        assert f.counts()==(0,)*4
        frame(p,'wrong')
        p.go_back()
        p.wait_for_selector('#entry')
        assert p.input_value('#proof')=='' and p.input_value('[name=name]')==PRIVATE
        submit(p,secret)
        ops=[]
        def network(route):
            ops.append(route.request.post_data_json['op'])
            if len(ops)==1:
                p.wait_for_timeout(420)
                assert p.locator('#confirm').is_disabled()
                assert p.locator('#confirm').bounding_box()==target
                p.keyboard.press('Enter')
                frame(p,'pending')
                route.fulfill(status=200,content_type='text/html',body='<title>Wi-Fi</title>')
            elif len(ops)==2:
                response=route.fetch()
                assert response.status==200
                route.abort()
            else:
                route.continue_()
        button=p.locator('#confirm')
        button.scroll_into_view_if_needed()
        target=button.bounding_box()
        p.route('**/claim',network)
        def retry():
            p.locator('[role=alert]').filter(has_text='Chưa nhận').wait_for()
        p.click('#confirm')
        retry()
        assert f.counts()==(0,)*4
        p.click('#confirm')
        retry()
        assert f.counts()==(1,)*4
        frame(p,'lost-ack')
        p.locator('#confirm').focus()
        p.keyboard.press('Enter')
        p.wait_for_selector('#back')
        assert len(ops)==3 and len(set(ops))==1 and f.counts()==(1,)*4
        assert PRIVATE in p.inner_text('dl') and not p.locator('dd b').count()
        frame(p,'saved')
        private_clear(p)
        p.click('#logout')
        p.wait_for_selector('#manual')
        assert PRIVATE not in p.inner_text('body')
        p.go_back()
        p.wait_for_timeout(220)
        assert PRIVATE not in p.inner_text('body')
        print('PASS slow pending button, wrong proof, captive, committed ACK loss, Enter same op, logout Back, no cache')
    for w,h,way in [(320,568,'manual'),(390,844,'qr'),(768,1024,'link'),(1366,936,'link')]:
        with open_browser(browser,w,h) as ctx:
            p=ctx.new_page()
            via(p,root,way)
            sign(p,'minh')
            p.wait_for_selector('dl')
            assert PRIVATE in p.inner_text('dl') and not p.locator('form').count()
            frame(p,'summary')
            if w==320:
                p.goto(root+service.PATH+f.sample()[0])
                p.wait_for_selector('#back')
                assert not p.locator('#proof').count() and 'Chưa có phiếu' in p.inner_text('h1')
                p.goto(root+PATH)
                p.wait_for_selector('dl')
                p.goto(root+'/')
                p.wait_for_selector('#manual')
                p.go_back()
                p.wait_for_selector('dl')
                print('actual Back pageshow persisted',p.evaluate('restores'))
    with open_browser(browser,320,568) as ctx:
        p=ctx.new_page()
        via(p,root,'link')
        sign(p,'an')
        p.wait_for_selector('#entry')
        assert PRIVATE not in p.inner_text('body')
        p.fill('[name=name]','Món khác')
        submit(p,secret)
        p.click('#confirm')
        p.locator('[role=alert]').filter(has_text='Kiểm tra').wait_for()
        assert PRIVATE not in p.inner_text('body') and f.counts()==(1,)*4
    print('PASS same serial 3 paths read-only, viewer no claim, stranger no details')


def delayed(browser,f,root):
    with open_browser(browser,390,844) as ctx:
        p=ctx.new_page()
        via(p,root,'link')
        sign(p,'mai')
        p.wait_for_selector('dl')
        other=ctx.new_page()
        other.goto(root+'/')
        other.wait_for_selector('#logout')
        def hold(route):
            r=route.fetch()
            assert r.status==200
            if route.request.post_data_json['serial']==SERIAL:
                if switch:
                    other.click('#logout')
                    other.wait_for_selector('#manual')
                else:
                    f.db.execute("UPDATE household.member SET enabled=false WHERE actor=1")
                p.evaluate('window.denyPrivate=true')
                route.fulfill(response=r)
            else:
                route.fulfill(response=r)
        for switch in (False,True):
            p.route('**/context',hold,times=1)
            p.reload()
            p.wait_for_selector('#login')
            p.wait_for_timeout(140)
            assert p.evaluate('leaks')==0 and PRIVATE not in p.inner_text('body')
            if not switch:
                f.db.execute("UPDATE household.member SET enabled=true WHERE actor=1")
                p.evaluate('window.denyPrivate=false')
                sign(p,'mai')
                p.wait_for_selector('dl')
                other.wait_for_selector('#logout')
            else:
                sign(p,'an')
                p.wait_for_selector('#entry')
                assert PRIVATE not in p.inner_text('body')
    print('PASS delayed old summary after revoke and cross-tab logout / switch, zero observed stale frames')


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        print('QR fixture',hashlib.sha256(LABEL.read_bytes()).hexdigest())
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-gpu'],
                             env={k:v for k,v in os.environ.items() if not k.startswith('PG')},
                             ignore_default_args=['--disable-back-forward-cache'])
        print('Chromium',b.version,flush=True)
        try:
            value=fixture(f)
            cases(b,f,root,value)
            delayed(b,f,root)
            assert not errors
            print('PASS no page errors',f.counts())
        except Exception as exc:
            # Never export browser action arguments or request bodies.
            import traceback
            print(type(exc).__name__,[(Path(t.filename).name,t.lineno) for t in traceback.extract_tb(exc.__traceback__)])
            raise SystemExit(1) from None
        finally:
            b.close()
            app.shutdown()
