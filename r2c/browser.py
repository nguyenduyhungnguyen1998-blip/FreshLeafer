"""Disposable loopback only. No traces or screenshots of credentials."""
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from r2b.browser import (open_browser,fixture,via,sign,submit,private_clear,PRIVATE,SERIAL,
                         errors,delayed,rotate)
from r2b.check import payload
from .backend import cluster,counts,module,ROOT,BUILD
from .site import local_site

OUT=Path('dist/r2c')
OUT.mkdir(exist_ok=True,parents=True)


def shot(p,tag):
    assert p.evaluate("""async()=>{
     await document.fonts.ready
     return !document.querySelector('#proof') && document.body.scrollWidth<=innerWidth &&
       [...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=47.9)
    }""")
    p.screenshot(path=OUT/f'{p.viewport_size["width"]}-{tag}.png',full_page=True)


def parity(browser,root):
    # Only the legacy synthetic generator needs data: images. No login on this page.
    with browser.new_context(ignore_https_errors=True) as ctx:
        p=ctx.new_page()
        def allow_fixture(route):
            r=route.fetch()
            headers=r.headers
            key='content-security-policy'
            headers[key]=headers[key].replace("img-src 'self' blob:","img-src 'self' blob: data:")
            route.fulfill(response=r,headers=headers)
        p.route(root+'/',allow_fixture)
        p.goto(root+'/')
        p.wait_for_selector('#manual')
        assert ctx.request.get(root+'/reader.mjs').body()==module
        src=(ROOT/'reader.js').read_text()
        legacy=src[src.index('function hueFamily'):src.index('function readImage')]
        dev=(ROOT/'tests/10a0/dev.js').read_text()
        old=(ROOT/'tests/10a0/b0.js').read_text()
        result=p.evaluate("""async()=>{
          const live=await import('/reader.mjs')
          """+legacy+dev+"""
          const old=invocation
          let valid=0,n=0,seen=new Set()
          for(const [j,count] of counts10.entries())for(let i=0;i<count;i++){
           const {bytes,id,reason}=await dev10('ABCDEFGHIJ'[j],i)
           const a=extractColor(bytes),b=live.extractColor(bytes),ref=old(bytes)
           if(JSON.stringify(a)!==JSON.stringify(b)||a.hex!==ref.hex||!!a.error!==!!ref.error||
              (reason&&reason!==(b.reason||'pass')))throw Error(id)
           if(b.hex){valid++;if(hueFamily(a.hex)!==live.hueFamily(b.hex))throw Error(id)}
           seen.add(b.reason||'pass');n++
          }
          return [n,valid,[...seen].sort(),live.names,live.tones]
        }""".replace('invocation','('+old+')'))
        assert result[0]==1200 and len(result[2])==7 and result[3][1:]==['Tím','Hồng san hô','Cam nhạt']
        assert result[4][1:]==['#9861b1','#d66a86','#e69446']
        print('HTTP module exact',BUILD,'legacy decisions/reasons/HEX/families',result[:3])


def upload(p,kind):
    if kind=='broken':
        p.set_input_files('#image',dict(name='broken.png',mimeType='image/png',buffer=b'bad'))
        return
    p.evaluate("""async kind=>{
       const c=document.createElement('canvas'),g=c.getContext('2d')
       c.width=400;c.height=300
       g.fillStyle=kind==='mixed'?'#8432b1':kind;g.fillRect(0,0,400,300)
       if(kind==='mixed'){g.fillStyle='#e69446';g.fillRect(200,0,200,300)}
       const blob=await new Promise(resolve=>c.toBlob(resolve))
       const picker=document.querySelector('#image'),dt=new DataTransfer()
       dt.items.add(new File([blob],'synthetic.png',{type:'image/png'}))
       picker.files=dt.files;picker.dispatchEvent(new Event('change'))
    }""",kind)
    p.wait_for_selector('#aim:has(#ring[hidden]) canvas')


def review(p,source,name):
    p.wait_for_selector('#seal')
    assert p.inner_text('.reading strong')==name and source in p.inner_text('.reading')
    assert '#' not in p.inner_text('article')
    p.locator('#seal').scroll_into_view_if_needed()
    assert p.evaluate("""()=>{
     const s=document.querySelector('#seal'),r=s.getBoundingClientRect(),w=document.querySelector('.note').getBoundingClientRect()
     return w.top>=0&&w.bottom<=r.top&&r.bottom<=innerHeight&&[2,r.height/2,r.height-2].every(d=>document.elementFromPoint(r.x+r.width/2,r.y+d)===s)
    }""")


def stream(p):
    p.evaluate("""()=>{navigator.mediaDevices.getUserMedia=async()=>{
      const c=document.createElement('canvas'),g=c.getContext('2d')
      c.width=360;c.height=270
      g.fillStyle='#d66a86';g.fillRect(0,0,360,270)
      window.fake=c;window.videoTrack=c.captureStream(15)
      return window.videoTrack
    }}""")
    for action in ('back','capture','hide'):
        p.click('#read')
        p.click('#shoot')
        p.wait_for_selector('#snap:enabled')
        if action=='capture':
            p.click('#snap')
            p.press('#aim canvas','Enter')
            p.click('#use')
            review(p,'Từ ảnh bạn chọn','Hồng')
            shot(p,'captured')
            p.keyboard.press('Escape')
        elif action=='hide':
            p.evaluate("""()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true})
              document.dispatchEvent(new Event('visibilitychange'))}""")
            assert not p.locator('video,canvas,.dish').count()
            p.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        else:
            p.go_back()
        p.wait_for_selector('#read')
        assert p.evaluate("videoTrack.getTracks().every(t=>t.readyState==='ended')")
    print('PASS simulated video capture, Back, synthetic visibility, ended tracks')


def explore(p,width):
    p.click('#read')
    p.click('#manualColor')
    shot(p,'manual')
    p.click('#tone1')
    review(p,'Bạn tự chọn','Hồng san hô')
    shot(p,'review')
    p.click('#again')
    p.click('#manualColor')
    p.click('#unknown')
    p.wait_for_selector('#read')
    p.click('#read')
    for kind,hint in [('#ffffff','rất sáng'),('#000000','rất tối'),('mixed','nhiều màu')]:
        upload(p,kind)
        p.press('#aim canvas','Enter')
        assert hint in p.inner_text('#observed') and p.is_disabled('#use')
    shot(p,'mixed')
    upload(p,'broken')
    p.locator('[role=alert]').filter(has_text='Không mở').wait_for()
    assert p.is_disabled('#use')
    aim=p.locator('#aim canvas')
    box=aim.bounding_box()
    pos={'x':box['width']*.75,'y':box['height']*.5}
    if width<=390:
        session=p.context.new_cdp_session(p)
        session.send('Emulation.setTouchEmulationEnabled',{'enabled':True,'maxTouchPoints':1})
        aim.scroll_into_view_if_needed()
        bounds=aim.bounding_box()
        touch={k:bounds[k]+pos[k] for k in ('x','y')}
        session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[touch]})
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:
        aim.click(position=pos)
    p.wait_for_selector('#lens')
    old=p.locator('#ring').bounding_box()
    aim.press('Shift+ArrowRight')
    assert p.locator('#ring').bounding_box()['x']>old['x'] and not p.is_disabled('#use')
    shot(p,'roi')
    p.click('#use')
    review(p,'Từ ảnh bạn chọn','Cam')
    shot(p,'photo')
    p.go_back()
    p.wait_for_selector('#read')
    assert not p.locator('canvas,video,.reading').count()
    if width==320:
        assert p.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
        p.click('#read')
        p.click('#shoot')
        p.locator('[role=alert]').filter(has_text='camera').wait_for()
        assert p.is_visible('#choose')
        p.click('#unknown')
        stream(p)


def retry(p,f):
    p.click('#read')
    upload(p,'#e69446')
    p.press('#aim canvas','Enter')
    p.click('#use')
    review(p,'Từ ảnh bạn chọn','Cam')
    ops=[]
    target=p.locator('#seal').bounding_box()
    def intercept(route):
        body=route.request.post_data_json
        assert set(body)=={'serial','op','source','hex','epoch'} and body['hex']=='#E69446'
        ops.append(body['op'])
        if len(ops)==1:
            assert p.is_disabled('#seal') and p.text_content('[role=status]')=='Đang lưu màu…'
            assert p.locator('#seal').bounding_box()==target
            shot(p,'pending')
            route.fulfill(status=200,content_type='text/html',body='Wi-Fi')
        elif len(ops)==2:
            assert route.fetch().status==200
            route.abort()
        else:
            route.continue_()
    p.route('**/seal',intercept)
    for i in (0,1):
        p.click('#seal')
        p.locator('[role=alert]').filter(has_text='Chưa nhận').wait_for()
        assert counts(f)==(i,)*3
    p.press('#seal','Enter')
    p.wait_for_selector('#back')
    assert len(ops)==3 and len(set(ops))==1 and counts(f)==(1,)*3
    assert p.inner_text('.reading strong')=='Cam' and not p.locator('#read').count()
    shot(p,'saved')
    print('PASS captive, lost ACK, keyboard retry single op, one append, stable pending CTA')


def exercise(b,f,root):
    secret=fixture(f)
    for w,h,way in [(320,568,'manual'),(768,1024,'link'),(1366,936,'link'),(390,844,'qr')]:
        with open_browser(b,w,h) as ctx:
            p=ctx.new_page()
            via(p,root,way)
            sign(p,'mai')
            if w==320:
                p.fill('[name=name]',PRIVATE)
                submit(p,secret)
                p.click('#confirm')
            p.wait_for_selector('#read')
            assert PRIVATE in p.inner_text('article')
            shot(p,'start')
            seals=[]
            p.on('request',lambda r:seals.append(True) if r.url.endswith('/seal') else None)
            explore(p,w)
            assert counts(f)==(0,)*3 and not seals
            private_clear(p)
            print('PASS review, ROI, manual, unknown, rejects, Back, no seal',w)
            if w==390:
                retry(p,f)
    for name in ('lan','minh','an'):
        with open_browser(b,390,844) as ctx:
            p=ctx.new_page()
            via(p,root,'link')
            sign(p,name)
            if name=='an':
                p.wait_for_selector('#entry')
                assert PRIVATE not in p.inner_text('body') and not p.locator('.reading').count()
            else:
                p.wait_for_selector('.reading')
                assert 'Từ ảnh bạn chọn' in p.inner_text('.reading') and not p.locator('#read').count()
                shot(p,name)
    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        sign_data=payload(f.sample())
        f.bff.claim(f.bff.login('','mai'),sign_data)
        p.goto(root+'/r2/v1/'+sign_data['serial'])
        p.wait_for_selector('#login')
        sign(p,'lan')
        p.click('#read')
        p.click('#manualColor')
        p.click('#tone2')
        review(p,'Bạn tự chọn','Cam nhạt')
        p.click('#seal')
        p.wait_for_selector('#back')
        assert 'Cam nhạt' in p.inner_text('.reading') and counts(f)==(2,)*3
        shot(p,'manual-saved')
    print('PASS same-home editor and viewer, outsider, manual save on separate paper')
    delayed(b,f,root)
    rotate(b,f,root)
    assert not errors and counts(f)==(2,)*3
    print('PASS zero page errors, two immutable observations')


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-gpu'],
                            env={k:v for k,v in os.environ.items() if not k.startswith('PG')},
                            ignore_default_args=['--disable-back-forward-cache'])
        print('Chromium',b.version)
        try:
            parity(b,root)
            exercise(b,f,root)
        except Exception as exc:
            import traceback
            print(type(exc).__name__,[(Path(t.filename).name,t.lineno) for t in traceback.extract_tb(exc.__traceback__)])
            raise SystemExit(1) from None
        finally:
            b.close()
            app.shutdown()
