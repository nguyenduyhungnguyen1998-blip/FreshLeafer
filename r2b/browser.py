"""Run with CHROME and LABEL_PNG against a fresh local cluster. Never record form input."""
import os
import hashlib
import threading
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright
from . import api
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
    with patch.object(service,'random_text',lambda n:'0000000000001' if n==13 else '110'+gen(9)):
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
            if w in (320,390):
                p.click('#camera')
                p.locator('[role=alert]').filter(has_text='camera').wait_for()
                assert not p.locator('video').count()
                assert p.evaluate("['[role=alert]','#upload','#serial','#manual button'].every(q=>{let r=document.querySelector(q).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})")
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
        p.get_by_role('button',name='Quay lại sửa mã',exact=True).click()
        p.wait_for_selector('#entry')
        assert p.input_value('#proof')=='' and p.input_value('[name=name]')==PRIVATE
        submit(p,secret)
        ops=[]
        def network(route):
            ops.append(route.request.post_data_json['op'])
            if len(ops)==1:
                p.wait_for_timeout(420)
                assert p.locator('#confirm').is_disabled()
                assert p.inner_text('#confirm')=='Đang kích hoạt…' and p.text_content('[role=status]')=='Đang kích hoạt…'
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
        for switch in (False,True):
            # Keep Playwright waits out of a nested route callback. Deliver exactly
            # one old response only after the competing change has completed.
            held=[]
            p.route('**/context',lambda route:held.append(route),times=1)
            p.reload()
            for _ in range(160):
                if held:
                    break
                p.wait_for_timeout(25)
            assert len(held)==1 and held[0].request.post_data_json['serial']==SERIAL
            response=held[0].fetch()
            assert response.status==200 and response.json()['food']['name']==PRIVATE
            p.evaluate('window.denyPrivate=true')
            if switch:
                other.click('#logout')
                other.wait_for_selector('#manual')
            else:
                f.db.execute("UPDATE household.member SET enabled=false WHERE actor=1")
            held[0].fulfill(response=response)
            p.wait_for_selector('#login')
            p.wait_for_timeout(140)
            assert p.evaluate('leaks')==0 and PRIVATE not in p.inner_text('body')
            if not switch:
                f.db.execute("UPDATE household.member SET enabled=true WHERE actor=1")
                p.evaluate('window.denyPrivate=false')
                sign(p,'mai')
                p.wait_for_selector('dl')
                other.reload()
                other.wait_for_selector('#logout')
            else:
                sign(p,'an')
                p.wait_for_selector('#entry')
                assert PRIVATE not in p.inner_text('body')
    print('PASS delayed old summary after revoke and cross-tab logout / switch, zero observed stale frames')


def rotate(browser,f,root):
    # A second HTTP client sharing the browser cookie jar changes auth while the
    # old response is held. No BroadcastChannel event or route change masks the fence.
    with open_browser(browser,390,844) as ctx:
        p=ctx.new_page()
        via(p,root,'link')
        sign(p,'mai')
        p.wait_for_selector('dl')
        for rejoin in (False,True):
            verified=[]
            def hold(route):
                old=route.fetch()
                assert route.request.post_data_json['serial']==SERIAL and old.status==200
                before=old.json()
                assert before['food']['name']==PRIVATE
                def post(path,obj):
                    token=ctx.request.get(root+'/bootstrap').json()['csrf']
                    result=ctx.request.post(root+path,data=obj,headers={'Origin':root,'X-CSRF':token})
                    assert result.status==200
                    return result.json()
                post('/logout',{})
                if rejoin:
                    f.db.execute('UPDATE household.member SET enabled=false WHERE actor=1')
                    f.db.execute("""WITH g AS (INSERT INTO household.history(actor,home,version,permission)
                     VALUES(1,1,2,'owner') RETURNING *)
                     UPDATE household.member m SET grant_id=g.grant_id,version=g.version,enabled=true
                     FROM g WHERE m.actor=g.actor""")
                post('/login',{'persona':'mai'})
                after=post('/context',{'serial':''})
                assert all(before[k]==after[k] for k in ('actor','house','role'))
                assert before['epoch']!=after['epoch']
                p.evaluate("""()=>{window.denyPrivate=true;window.observed=0;window.stale=0
                  new MutationObserver(changes=>{
                    for(const c of changes)for(const n of c.addedNodes)
                      if(n.textContent.includes('Cá hồi Nhà Lá'))stale++
                  }).observe(document.querySelector('main'),{childList:true,subtree:true})
                  requestAnimationFrame(function tick(){observed++;requestAnimationFrame(tick)})}""")
                verified.append(True)
                route.fulfill(response=old)
            p.route('**/context',hold,times=1)
            p.reload()
            p.get_by_text('Phiên đã thay đổi',exact=True).wait_for()
            frame(p,'epoch-rejoin' if rejoin else 'epoch-rotation')
            frames,dom,leaks=p.evaluate('[observed,stale,leaks]')
            assert verified==[True] and frames>0 and dom==leaks==0 and PRIVATE not in p.inner_text('body')
            print('PASS delayed same actor/house/role', 'G1 -> G2' if rejoin else 'session rotation',
                  'frames',frames,'stale DOM',dom,'private frames',leaks)
            p.evaluate('window.denyPrivate=false')
            p.click('#retry')
            p.wait_for_selector('dl')


def instances(browser,f):
    with api.server(f.bff) as first,api.server(f.bff) as second,open_browser(browser,320,568) as ctx:
        def run(app):
            threading.Thread(target=app.serve_forever,daemon=True).start()
            p=ctx.new_page()
            p.goto('http://127.0.0.1:'+str(app.server_port)+PATH)
            return p
        def actor(p,persona=None):
            return p.evaluate("""async who=>{
             let csrf=(await (await fetch('/bootstrap')).json()).csrf
             async function post(url,data){
              return fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf},body:JSON.stringify(data)})
             }
             if(who)csrf=(await (await post('/login',{persona:who})).json()).csrf
             const r=await post('/context',{serial:''})
             return r.status===401?0:(await r.json()).actor
            }""",persona)
        try:
            a=run(first)
            assert actor(a,'mai')==1
            b=run(second)
            assert actor(b)==0 and actor(b,'an')==4
            assert actor(a)==1 and actor(b)==4
            assert len({c['name'] for c in ctx.cookies()})==2
            print('PASS two HTTP ports, one browser profile, independent login and household')
        finally:
            first.shutdown()
            second.shutdown()


def camera_stream(browser,f,root):
    from reportlab.graphics.barcode.qrencoder import QRCode,QRErrorCorrectLevel
    def grid(url):
        qr=QRCode(4,QRErrorCorrectLevel.M)
        qr.addData(url)
        qr.make()
        return qr.modules
    with open_browser(browser,320,568) as ctx:
        p=ctx.new_page()
        foreign=[]
        p.on('request',lambda req:foreign.append(True) if not req.url.startswith(root+'/') else None)
        p.goto(root+'/')
        p.wait_for_selector('#camera')
        p.evaluate("""grids=>{
         const c=document.createElement('canvas'),g=c.getContext('2d')
         c.width=c.height=(grids[0].length+8)*10
         window.draw=i=>{
          g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black'
          grids[i].forEach((r,y)=>r.forEach((v,x)=>{if(v)g.fillRect(40+x*10,40+y*10,10,10)}))
         }
         navigator.mediaDevices.getUserMedia=async()=>{
          window.testStream=c.captureStream(12)
          draw(0);return testStream
         }
        }""",[grid('https://elsewhere.invalid/foreign'),grid(service.ORIGIN+PATH[:-1]+'0'),grid(service.ORIGIN+PATH)])
        def invalid():
            p.click('#camera')
            p.locator('[role=alert]').filter(has_text='Chưa đúng QR').wait_for()
            assert p.evaluate("testStream.getVideoTracks()[0].readyState==='live'&&document.querySelector('video').srcObject===testStream")
        stopped="testStream.getVideoTracks().every(t=>t.readyState==='ended')"
        invalid()
        frame(p,'live-foreign')
        p.evaluate('draw(1)')
        p.locator('[role=alert]').filter(has_text='Chưa nhận ra').wait_for()
        assert p.evaluate("testStream.getVideoTracks()[0].readyState==='live'")
        p.evaluate('draw(2)')
        p.wait_for_selector('#login')
        assert p.url==root+PATH and p.evaluate(stopped)
        p.click('#back')
        p.wait_for_selector('#camera')
        invalid()
        p.go_back()
        p.wait_for_selector('#camera')
        assert p.evaluate(stopped)
        invalid()
        cdp=ctx.new_cdp_session(p)
        p.evaluate("document.addEventListener('visibilitychange',()=>{if(document.hidden)window.sawHidden=true})")
        cdp.send('Page.setWebLifecycleState',{'state':'frozen'})
        cdp.send('Page.setWebLifecycleState',{'state':'active'})
        if not p.evaluate('!!window.sawHidden'):
            print('No native hide in headless, dispatching simulated visibilitychange')
            p.evaluate("""()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true})
              document.dispatchEvent(new Event('visibilitychange'))}""")
        assert p.evaluate('!!window.sawHidden&&'+stopped)
        assert not foreign and f.counts()==(0,)*4
        print('PASS canvas video foreign -> bad checksum -> valid jsQR, tracks ended success/Back/hidden, no foreign request')


def dates(browser,f,root,secret):
    from datetime import datetime
    for w,h in [(320,568),(390,844)]:
        with open_browser(browser,w,h) as ctx:
            p=ctx.new_page()
            p.clock.set_fixed_time(datetime.fromisoformat('2026-12-31T16:59:59+00:00'))
            via(p,root,'link')
            sign(p,'mai')
            p.wait_for_selector('#entry')
            p.fill('[name=name]',PRIVATE)
            assert all('để trống' in p.text_content('#'+k+'Hint') for k in ('bought','expiry'))
            p.fill('[name=bought]','2027-01-01')
            p.fill('#proof',secret)
            p.click('#entry button')
            assert p.evaluate("document.activeElement.name==='bought'") and p.input_value('[name=name]')==PRIVATE
            p.fill('#proof','')
            frame(p,'future')
            p.clock.set_fixed_time(datetime.fromisoformat('2026-12-31T17:00:00+00:00'))
            p.click('summary')
            p.fill('[name=expiry]','2026-12-31')
            p.fill('#proof',secret)
            p.click('#entry button')
            assert p.evaluate("document.activeElement.name==='expiry'") and p.input_value('[name=name]')==PRIVATE
            p.fill('#proof','')
            frame(p,'expiry')
            p.fill('[name=expiry]','')
            p.fill('#proof','U'+secret[1:])
            p.click('#entry button')
            p.locator('[role=alert]').filter(has_text='12 ký tự').wait_for()
            typed='ilO'+secret[3:].lower()
            submit(p,'-'.join(typed[i:i+4] for i in range(0,12,4)))
            assert '01/01/2027' in p.inner_text('dl') and f.counts()==(0,)*4
            print('PASS VN midnight UTC 16:59:59 -> 17:00:00, date focus, blank dates, proof alphabet',w)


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
            instances(b,f)
            camera_stream(b,f,root)
            dates(b,f,root,value)
            cases(b,f,root,value)
            delayed(b,f,root)
            rotate(b,f,root)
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
