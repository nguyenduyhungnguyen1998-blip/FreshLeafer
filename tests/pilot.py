"""Only disposable profiles and an isolated loopback static server. Run from repo root."""
import http.server, json, os, pathlib, subprocess, sys, threading, time, hashlib
from playwright.sync_api import sync_playwright, Error

Path=pathlib.Path
root='http://127.0.0.1:48731/r1/'
directory=Path('dist/sandbox/r1')
evidence=Path('dist/r1-evidence')
evidence.mkdir(parents=True,exist_ok=True)
errors=[]
requests=[]
def build():
    global files,report
    report=json.loads(subprocess.check_output([sys.executable,'pilot/build.py','--loopback']))
    files={f:(directory/f).read_bytes() for f in [*report['files'],'sw.js','probe.txt']}
    print('BUILD',json.dumps(report))
class Server(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_POST(self):self.send_error(405)
    def do_GET(self):
        requests.append(self.path)
        name=self.path.removeprefix('/r1/') or 'index.html'
        if name not in files:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type',{'js':'text/javascript','css':'text/css','html':'text/html','webmanifest':'application/manifest+json','webp':'image/webp','woff':'font/woff','png':'image/png','txt':'text/plain'}[name.split('.')[-1]])
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(files[name])

def page(ctx,w=390,h=844):
    p=ctx.new_page()
    p.set_default_timeout(7000)
    p.set_viewport_size(dict(width=w,height=h))
    p.on('pageerror',lambda e:errors.append(str(e)))
    return p
def tap(p,a):
    p.locator('[data-act="'+a+'"]:visible').first.click()
def state(p):
    return p.evaluate('JSON.stringify([localStorage,sessionStorage])')
def shot(p,label):
    p.wait_for_timeout(220)
    assert p.evaluate('document.body.scrollWidth<=innerWidth+1'),label
    p.screenshot(path=evidence/(label+'.png'))
def ready(p):
    p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>r?.active?.state==='activated')")
def shell(p):
    p.wait_for_selector('main>*')
    p.evaluate('document.fonts.ready.then(()=>true)')
def cache(p):
    return p.evaluate("""async()=>{const out={}
      for(const name of await caches.keys())if(name.startsWith('dopfresh-r1-shell-')){
       const store=await caches.open(name), sizes=out[name]={}
       for(const r of await store.keys()){
        if(!r.url.startsWith(location.origin+'/r1/')||r.method!=='GET')throw Error('unexpected request')
        sizes[r.url.split('/r1/')[1]]=(await (await store.match(r)).arrayBuffer()).byteLength
       }
      }
      return out}""")
def cold(browser):
    with browser.new_context(offline=True) as ctx:
        p=page(ctx)
        try:p.goto(root)
        except Error as ex:
            assert 'INTERNET_DISCONNECTED' in str(ex),ex
            print('COLD offline browser error as expected')
        else:raise AssertionError('Cold offline loaded')
    with browser.new_context() as ctx:
        p=page(ctx)
        # Serve generated HTML to a different origin entirely via interception, without external traffic.
        ctx.route('**/*',lambda r:r.fulfill(body=files['index.html'],content_type='text/html') if r.request.is_navigation_request() else r.abort())
        p.goto('https://pages.invalid/FreshLeafer/?pilot=1')
        assert p.evaluate("!window.dopPilot && document.querySelector('#connection').innerText.includes('máy thử')")
        assert p.evaluate("navigator.serviceWorker.getRegistrations().then(rs=>!rs.length)")
        print('DENY other origin + query')
    with browser.new_context() as ctx:
        p=page(ctx)
        p.route(root+'?pilot=1',lambda r:r.fulfill(body=files['index.html'],content_type='text/html'))
        p.goto(root+'?pilot=1')
        assert p.evaluate("!window.dopPilot && navigator.serviceWorker.getRegistrations().then(rs=>!rs.length)")
        print('DENY loopback query')
def warm(browser,w,h):
    with browser.new_context(reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
        p=page(ctx,w,h)
        started=time.monotonic()
        p.goto(root)
        shell(p)
        loaded=time.monotonic()
        ready(p)
        installed=time.monotonic()
        p.locator('#installHint summary').focus()
        p.keyboard.press('Enter')
        shot(p,str(w)+'-install')
        p.evaluate("""()=>{const id='FL-83480001'
         localStorage.setItem(prefix+id,JSON.stringify({type:0,storage:0,code:id,bought:'2026-12-23',description:'PRIVATE_SENTINEL'}))
         localStorage.setItem(KEY,JSON.stringify({labels:{0:{title:'PRIVATE_SAMPLE'}}}))
         sessionStorage.setItem(draftKey,'{"private":"PRIVATE_DRAFT"}')}""")
        before=state(p)
        p.goto(root+'index.html#my')
        p.wait_for_selector('tr[data-item]')
        assert 'PRIVATE_SENTINEL' in p.inner_text('main')
        ctx.set_offline(True)
        p.wait_for_selector('#pause[open]')
        t=time.monotonic()
        response=p.goto(root+'#tu')
        shell(p)
        elapsed=time.monotonic()-t
        assert response.from_service_worker and p.evaluate("dopPilot.publicOnly&&!personal&&!Object.keys(registry).length")
        assert 'PRIVATE' not in p.inner_text('body')
        print('MS',w,'cold shell / installed / warm shell',*[round(1000*v,1) for v in [loaded-started,installed-started,elapsed]])
        shot(p,str(w)+'-offline')
        tap(p,'help')
        p.wait_for_selector('.guide')
        p.keyboard.press('Escape')
        p.wait_for_selector('.guide',state='detached')
        tap(p,'quickScan')
        tap(p,'match')
        p.wait_for_selector('.sampleSignals')
        assert not p.locator('[data-act=record]').count()
        assert 'Tím' in p.inner_text('.meter')
        shot(p,str(w)+'-result')
        if w==390:
            c=ctx.new_cdp_session(p)
            c.send('Emulation.setPageScaleFactor',{'pageScaleFactor':2})
            assert p.evaluate('visualViewport.scale')>=1.99
            shot(p,'390-zoom')
            c.send('Emulation.setPageScaleFactor',{'pageScaleFactor':1})
        for code in ['my','FL-83480001','FL-FFFFFFFF','unrecognized']:
            p.goto(root+'#'+code)
            p.wait_for_selector('main .empty')
            assert 'Kết nối mạng' in p.inner_text('main') and 'PRIVATE' not in p.inner_text('body')
            assert not p.locator('#paper,.inventory,.meter').count()
        shot(p,str(w)+'-blocked')
        assert state(p)==before
        # New offline documents may already report navigator.onLine=true under CDP.
        # Exercise foreground return independently of an online event.
        other=ctx.new_page()
        ctx.set_offline(False)
        p.bring_to_front()
        other.close()
        if p.inner_text('#connection button')=='Thử lại':
            p.locator('#connection button').focus()
            p.keyboard.press('Enter')
        p.wait_for_function("document.querySelector('#connection button').textContent==='Mở lại'")
        assert state(p)==before and p.evaluate('dopPilot.publicOnly')
        p.goto(root+'#FL-83480001')
        p.click('#connection button')
        p.wait_for_selector('.readStep')
        assert state(p)==before
        print('WARM',w,'help, sample, private, QR, reconnect, bytes unchanged')
        if w==320:
            p.evaluate("""async()=>{for(const [url,opt] of [['api'],['callback'],['share/test'],['index.html?token=synthetic'],['app.js?secret=test'],['reader.js',{headers:{Authorization:'Bearer fixture'}}],['app.js',{method:'POST',body:'synthetic'}],['https://third.invalid/image']]){
             await fetch(url,opt).catch(()=>{})
            }}""".replace('https://third.invalid/image','http://127.0.0.1:48732/image'))
            items=cache(p)
            assert items=={'dopfresh-r1-shell-'+report['version']:report['files']},items
            print('CACHE',json.dumps(items))
def disconnect(browser):
    with browser.new_context() as ctx:
        p=page(ctx,320,568)
        p.goto(root+'#FL-83480008')
        p.wait_for_selector('#paper')
        ready(p)
        p.select_option('#foodGroup','meat')
        p.select_option('#which','0')
        p.fill('#buy','2026-12-23')
        p.click('#paper summary')
        p.fill('#description','DRAFT_TEST')
        p.evaluate('window.heldInput=document.activeElement')
        before=state(p)
        ctx.set_offline(True)
        p.wait_for_selector('#pause[open]')
        shot(p,'320-paused')
        ctx.set_offline(False)
        p.wait_for_function("document.querySelector('#pause button').textContent==='Tiếp tục'")
        assert state(p)==before
        p.click('#pause button')
        p.wait_for_selector('#pause',state='hidden')
        assert state(p)==before and p.evaluate("heldInput===document.activeElement&&heldInput.isConnected&&heldInput.value==='DRAFT_TEST'")
        p.click('#paper button[type=submit]')
        p.wait_for_selector('[data-act=bind]')
        for action in ['bind','seal']:
            before=state(p)
            normal=files['probe.txt']
            files['probe.txt']=b'<html>Sign in</html>'
            tap(p,action)
            p.wait_for_selector('#pause[open]')
            assert p.evaluate('navigator.onLine') and before==state(p)
            del files['probe.txt']
            p.click('#pause button')
            p.wait_for_function("document.querySelector('#pause p').innerText.includes('Wi-Fi')")
            files['probe.txt']=normal
            p.evaluate("window.dispatchEvent(new Event('focus'))")
            p.wait_for_function("document.querySelector('#pause button').textContent==='Tiếp tục'")
            assert state(p)==before
            p.click('#pause button')
            p.wait_for_selector('#pause',state='hidden')
            assert state(p)==before
            p.evaluate("a=>{let b=document.querySelector('[data-act='+a+']');b.click();b.click();return writeTask}",action)
            if action=='bind':
                p.wait_for_selector('.readStep')
                tap(p,'manual');tap(p,'pick1');tap(p,'confirm')
                p.wait_for_selector('.sealNotice')
        assert p.evaluate("JSON.parse(localStorage.getItem(prefix+tag)).result.manual && Object.keys(registry).length===1")
        print('LOSS draft + focus, captive 200 + unreachable, foreground probe, no auto-commit, bind/seal double retry OK')

def run(browser):
    cold(browser)
    for size in [(320,568),(390,844),(768,1024),(1366,936)]:warm(browser,*size)
    disconnect(browser)

if __name__=='__main__':
    build()
    with http.server.ThreadingHTTPServer(('127.0.0.1',48731),Server) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        print('Chromium',b.version)
        run(b)
        b.close()
        server.shutdown()
        assert not errors,errors
        assert not any('#FL-' in path for path in requests)
        print('PASS no pageerrors, no hash sent')
