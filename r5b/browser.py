"""Scripted journeys, not a human study. HTTPS loopback and disposable synthetic data."""
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path
from time import monotonic
import qrcode
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
from r3b1.backend import cluster
from r3a.check import ALL
from r5a.browser import fixture
from r5a.site import local_site as previous
from r2c.backend import counts
from r2c import browser as reader
from r2b.browser import private_clear
from .site import local_site

OUT=Path('dist/r5b')
CONFIGS=[(320,568),(390,844),(768,1024),(1366,936)]
TASKS=['cook-home','direct-qr','qr-file','qr-deny-manual','color-preview']
PREAUTH='Đăng nhập thử để mở giấy thử này'
SAMPLE=OUT/'patch.png'
QR=OUT/'qr.png'


@contextmanager
def serve(factory,f):
    with factory(f.bff) as app:
        threading.Thread(target=app.serve_forever,daemon=True).start()
        try:
            yield 'https://127.0.0.1:'+str(app.server_port)
        finally:
            app.shutdown()


def log(file,data):
    with (OUT/(file+'.jsonl')).open('a') as stream:
        print(json.dumps(data,ensure_ascii=False),file=stream)


def labels(sid):
    image=Image.new('RGB',(800,560),'#f8f5e7')
    draw=ImageDraw.Draw(image)
    draw.rounded_rectangle((210,90,590,470),14,fill='#fafafa',outline='#ccc',width=4)
    draw.rectangle((300,210,500,350),fill='#9861b1')
    image.save(SAMPLE)
    qrcode.make('https://r2.example.invalid/r2/v1/'+sid).save(QR)


@contextmanager
def profile(browser,w,h,z,reduce):
    with browser.new_context(ignore_https_errors=True,viewport=dict(width=w,height=h),
            locale='vi-VN',reduced_motion='reduce' if reduce else 'no-preference') as ctx:
        ctx.set_default_timeout(9000)
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(type(e).__name__))
        p.add_init_script(f"addEventListener('DOMContentLoaded',()=>document.body.style.zoom='{z}')")
        yield p
        assert not errors
        private_clear(p)


MEASURE="""()=>{
 const rect=e=>{
  const {x,y,width:w,height:h}=e.getBoundingClientRect()
  const seen=y>=0&&y+h<=innerHeight&&x>=0&&x+w<=innerWidth+.1
  return {id:e.id||e.tagName,x,y,w,h,seen,hit:seen&&e.contains(document.elementFromPoint(x+w/2,y+h/2))}
 }
 const controls=[...document.querySelectorAll('button,input,select,summary')].filter(e=>e.offsetHeight).map(rect)
 const canvas=document.querySelector('#aim canvas')
 return {controls,top:scrollY,overflow:document.documentElement.scrollWidth-innerWidth,
         roi:canvas?rect(canvas):null,focus:document.activeElement.tagName}
}"""


def capture(p,j,stage):
    p.evaluate('document.fonts.ready.then(()=>true)')
    data=p.evaluate(MEASURE)
    j['screens'][stage]=data
    current=j['version']=='after'
    if j['width'] in (320,390) or stage in ('home','paper','review'):
        p.screenshot(path=OUT/(j['id']+'-'+stage+'.png'))
    if not current:
        return
    assert data['overflow']==0,(j['id'],stage,data['overflow'])
    for item in data['controls']:
        assert min(item['w'],item['h'])>=47.9*j['zoom'],(stage,item)
    if stage=='home' and j['zoom']==1:
        for key in ('signIn','camera','upload','serial'):
            assert next(c for c in data['controls'] if c['id']==key)['hit'],key
    if stage=='paper':
        assert 'Túi cá 9 · 900 g' in p.inner_text('.bag')
        assert 'HSD trên bao bì' in p.inner_text('.bag')
        assert p.evaluate("!document.querySelector('#read')||document.querySelector('.bag').getBoundingClientRect().bottom<=document.querySelector('#read').getBoundingClientRect().top")
    if stage=='roi' and j['zoom']==1 and j['width']<=390:
        assert next(c for c in data['controls'] if c['id']=='use')['hit']


def title(p,text):
    p.get_by_role('heading',name=text,exact=True).wait_for()


def check_frames(p,j):
    # Test-only scrolling. Never change scroll from the product's reader.
    p.locator('#seal').scroll_into_view_if_needed()
    frames=p.evaluate("""async()=>{
     const seal=document.querySelector('#seal'),warning=document.querySelector('.note')
     const box=el=>el.getBoundingClientRect()
     if(box(warning).top<0)scrollBy(0,box(warning).top-6)
     const hits=e=>{
      const b=box(e)
      return [3,b.height/2,b.height-3].every(y=>[.15,.5,.85].every(x=>
       e.contains(document.elementFromPoint(b.x+b.width*x,b.y+y))))
     }
     const start=performance.now(),out=[]
     do{
      await new Promise(requestAnimationFrame)
      const w=box(warning),b=box(seal)
      out.push([performance.now()-start,w.top,w.bottom,b.top,b.bottom,hits(warning),hits(seal),
       getComputedStyle(document.querySelector('.reading')).animationName])
     }while(performance.now()-start<240||out.length<3)
     return out
    }""")
    log('frames',dict(case=j['id'],samples=frames))
    assert all(w>=0 and end<=top and bottom<=j['height'] and a and b
               for _,w,end,top,bottom,a,b,_ in frames),frames[0]
    assert len({tuple(r[1:5]) for r in frames})==1
    if j['reduce']:
        assert all(r[-1]=='none' for r in frames)
    else:
        assert all(r[-1]=='appear' for r in frames)
    p.screenshot(path=OUT/(j['id']+'-decision.png'))


def journey(p,root,sid,j):
    old=j['version']=='before'
    task=j['task']
    path=root+'/r2/v1/'+sid
    direct=task in ('direct-qr','color-preview')
    p.goto(path if direct else root+'/')
    def tap(label):
        button=p.get_by_role('button',name=label,exact=True)
        button.click()
        j['actions'].append(label)

    def login(person):
        p.locator('#login select').select_option(label=person)
        j['actions'].append(person)
        tap('Đăng nhập thử')

    if not direct:
        title(p,'Mở giấy thử')
        capture(p,j,'home')
        assert not p.locator('li,.bar small,.bag').count()
    if task=='cook-home':
        tap('Đăng nhập thử' if old else 'Vào tủ · Đăng nhập thử')
        title(p,'Chọn tài khoản thử')
        capture(p,j,'login')
        login('Minh')
        p.wait_for_selector('.stats')
        capture(p,j,'pantry')
        p.get_by_role('searchbox',name='Tìm theo tên, biệt danh hoặc cả mã D1').fill('cá trùng')
        j['actions'].append('search')
        p.locator('[data-open]').nth(9).wait_for()
        assert p.locator('[data-open]').count()==10
        card=p.locator('li').filter(has_text='Túi cá 9')
        assert card.count()==1 and '900 g' in card.inner_text() and sid in card.inner_text()
        tap('Mở phiếu · Cá trùng · '+sid)
        title(p,'Cá trùng')
        assert p.url==path and 'Chỉ xem' in p.inner_text('.bar')
        assert not p.locator('#read,#seal').count()
        capture(p,j,'paper')
        tap('Về tủ')
        p.locator('[data-open]').nth(9).wait_for()
        assert p.input_value('#query')=='cá trùng' and p.locator('[data-open]').count()==10
        capture(p,j,'back')
        return
    if task=='qr-file':
        with p.expect_file_chooser() as fc:
            tap('Chọn ảnh QR')
        fc.value.set_files(QR.absolute())
        j['actions'].append('file')
    if task=='qr-deny-manual':
        tap('Quét mã QR')
        p.locator('[role=alert]').filter(has_text='Chọn ảnh QR').wait_for()
        capture(p,j,'qr-denied')
        assert p.is_visible('#upload.primary') and not p.locator('#shoot,#choose').count()
        for value in ('D1-NOT-VALID',sid):
            p.get_by_role('textbox',name='Hoặc nhập mã trên giấy').fill(value)
            j['actions'].append('type')
            tap('Mở phiếu')
            if value!=sid:
                p.locator('[role=alert]').filter(has_text='Chưa nhận ra mã').wait_for()
                capture(p,j,'invalid')
    title(p,'Chọn tài khoản thử' if old else PREAUTH)
    assert p.url==path and 'Cá trùng' not in p.inner_text('main')
    capture(p,j,'preauth')
    login('Lan')
    title(p,'Cá trùng')
    assert p.url==path and p.inner_text('aside code')==sid and 'Cùng quản lý' in p.inner_text('.bar')
    assert p.is_visible('#read')
    capture(p,j,'paper')
    if task!='color-preview':
        return
    j['actions'].clear()
    tap('Đọc ô màu')
    capture(p,j,'choice')
    tap('Chụp ô màu')
    p.locator('[role=alert]').filter(has_text='Chọn ảnh có sẵn').wait_for()
    capture(p,j,'color-denied')
    if not old:
        assert p.is_visible('#choose.primary') and not p.locator('#shoot.primary').count()
        assert p.evaluate("document.querySelector('[role=alert]').getBoundingClientRect().bottom<=document.querySelector('#choose').getBoundingClientRect().top")
    with p.expect_file_chooser() as fc:
        tap('Chọn ảnh có sẵn')
    fc.value.set_files(SAMPLE.absolute())
    j['actions'].append('file')
    title(p,'Chọn ô đổi màu')
    capture(p,j,'aim')
    p.locator('#aim canvas').click()
    j['actions'].append('ROI')
    p.wait_for_selector('#lens')
    assert p.is_visible('#ring')
    capture(p,j,'roi')
    if not old:
        # Observe from the actual transition, before any Playwright scrolling.
        p.evaluate('''()=>{
         window.transition=new Promise(resolve=>{
          document.querySelector('#use').addEventListener('click',()=>{
           const start=performance.now(),samples=[]
           requestAnimationFrame(function tick(){
            const button=document.querySelector('#seal'),note=document.querySelector('.note')
            const hit=e=>{
             const r=e.getBoundingClientRect()
             return [r.y,r.bottom,[3,r.height/2,r.height-3].every(d=>{
              const y=r.y+d
              return y<0||y>=innerHeight||e.contains(document.elementFromPoint(r.x+r.width/2,y))
             })]
            }
            const reading=document.querySelector('.reading')
            samples.push([performance.now()-start,hit(note),hit(button),reading.getAnimations().length,
             getComputedStyle(reading.querySelector('i')).opacity,document.activeElement.tagName])
            if(performance.now()-start>=230&&samples.length>=3)resolve(samples)
            else requestAnimationFrame(tick)
           })
          },{once:true})
         })
        }''')
    tap('Xem lại màu')
    title(p,'Màu giấy ghi nhận' if old else 'Xem lại màu')
    assert 'Từ ảnh bạn chọn' in p.inner_text('.reading') and 'Chỉ lưu một lần' in p.inner_text('.note')
    capture(p,j,'review')
    if not old:
        assert p.inner_text('#seal')=='Chốt màu'
        raw=p.evaluate('transition')
        log('transition',dict(case=j['id'],samples=raw))
        assert all(n[2] and b[2] and n[1]<=b[0] and opacity=='1' and focus=='H1'
                   for _,n,b,_,opacity,focus in raw)
        assert len({(n[0],b[0]) for _,n,b,*_ in raw})==1
        if j['reduce']:
            assert not any(r[3] for r in raw)
        check_frames(p,j)
    tap('Chọn lại')
    tap('Tự chọn màu')
    capture(p,j,'manual')
    tap('Tím')
    assert 'Bạn tự chọn' in p.inner_text('.reading')
    capture(p,j,'manual-review')
    tap('Quay lại')
    title(p,'Cá trùng')
    capture(p,j,'back')


def matrix(browser,root,f,sid,version,configs=CONFIGS):
    for w,h in configs:
        for z in (1,2):
            reduced=(w==320)==(z==1)
            for task in TASKS:
                key=f'{version}-{w}-{z}-{task}'
                j=dict(id=key,task=task,width=w,height=h,zoom=z,reduce=reduced,version=version,
                       actions=[],screens={},passed=False)
                with profile(browser,w,h,z,reduced) as p:
                    before=(f.counts(),counts(f))
                    started=monotonic()
                    try:
                        journey(p,root,sid,j)
                        assert before==(f.counts(),counts(f))
                        j.update(passed=True,db=before)
                    finally:
                        j['elapsed_ms']=round((monotonic()-started)*1000)
                        log('matrix',j)
                        print(key,j['passed'],j['elapsed_ms'],flush=True)


def permissions(browser,root,f,sid):
    from r2b.browser import sign
    fresh=f.sample()[0]
    for w,h in CONFIGS[:2]:
        for z in (1,2):
            results=[]
            for serial in (sid,fresh):
                with profile(browser,w,h,z,True) as p:
                    p.goto(root+'/r2/v1/'+serial)
                    title(p,PREAUTH)
                    pre=p.inner_text('article')
                    sign(p,'an')
                    p.wait_for_selector('#entry')
                    assert 'Túi cá' not in p.inner_text('main') and not p.locator('#read,.reading').count()
                    assert p.evaluate(MEASURE)['overflow']==0
                    results.append((pre,p.inner_text('article')))
            assert results[0]==results[1]
    print('PASS preauth and other household equal to unbound, 320/390 x 1/2')


def camera(browser,root,f,sid):
    from r2b.browser import sign
    with profile(browser,320,568,1,True) as p:
        p.goto(root+'/')
        p.set_input_files('#file',dict(name='bad.png',mimeType='image/png',buffer=b'bad'))
        p.locator('[role=alert]').filter(has_text='Không đọc được ảnh').wait_for()
        grid=qrcode.QRCode(box_size=8,border=4)
        grid.add_data('https://r2.example.invalid/r2/v1/'+sid)
        p.evaluate("""grid=>{
          navigator.mediaDevices.getUserMedia=async()=>{
           const c=document.createElement('canvas'),g=c.getContext('2d')
           c.width=c.height=grid.length*8
           window.qrStream=c.captureStream(12)
           grid.forEach((row,y)=>row.forEach((v,x)=>{
            g.fillStyle=v?'black':'white';g.fillRect(x*8,y*8,8,8)
           }))
           return qrStream
          }
        }""",grid.get_matrix())
        p.press('#camera','Enter')
        title(p,PREAUTH)
        assert p.url.endswith('/'+sid) and p.evaluate("qrStream.getTracks().every(t=>t.readyState==='ended')")
        assert p.evaluate("delete navigator.mediaDevices.getUserMedia")
        sign(p,'mai')
        p.wait_for_selector('#read')
        assert 'Chủ hộ' in p.inner_text('.bar')
        posts=[]
        p.on('request',lambda r:posts.append(True) if r.url.endswith('/seal') else None)
        reader.explore(p,320)
        p.wait_for_selector('#read')
        p.press('#read','Enter')
        reader.upload(p,'#9861B1')
        p.press('#aim canvas','Enter')
        p.press('#aim canvas','ArrowRight')
        assert not p.is_disabled('#use')
        ring=p.locator('#ring').bounding_box()
        p.evaluate("window.prior=document.querySelector('#aim canvas')")
        reader.upload(p,'broken')
        p.locator('[role=alert]').filter(has_text='Không mở').wait_for()
        assert p.is_disabled('#use') and p.evaluate("prior===document.querySelector('#aim canvas')")
        assert p.locator('#ring').bounding_box()['x']==ring['x']
        p.press('#aim canvas','Enter')
        p.press('#use','Enter')
        reader.review(p,'Từ ảnh bạn chọn','Tím')
        p.keyboard.press('Escape')
        p.wait_for_selector('#read')
        assert not posts
    print('PASS QR simulated stream, broken QR, owner, B0 rejects, retained selection, unknown, Back/Esc, no seal')


def handoff(browser,root,f,sid,other):
    from r2b.browser import sign
    before=counts(f)
    assert before==(2,2,2)
    with profile(browser,320,568,1,True) as p:
        p.goto(root+'/r2/v1/'+sid)
        sign(p,'lan')
        p.click('#read')
        p.click('#manualColor')
        p.click('#tone0')
        reader.review(p,'Bạn tự chọn','Tím')
        assert counts(f)==before
        rect=p.locator('#seal').bounding_box()
        attempts=[]
        def hold(route):
            body=route.request.post_data_json
            assert set(body)=={'serial','op','source','hex','epoch'}
            assert body['serial']==sid and body['hex']=='#9861B1' and body['source']=='manual'
            attempts.append(body['op'])
            if len(attempts)==1:
                assert p.is_disabled('#seal') and p.inner_text('#seal')=='Đang lưu màu…'
                assert rect==p.locator('#seal').bounding_box()
                p.screenshot(path=OUT/'pending.png')
                route.fulfill(status=200,content_type='text/html',body='Portal')
            elif len(attempts)==2:
                assert route.fetch().status==200
                route.abort()
            else:
                route.continue_()
        p.route('**/seal',hold)
        for expected in (2,3):
            p.press('#seal','Enter')
            p.locator('[role=alert]').filter(has_text='Chưa nhận').wait_for()
            assert counts(f)==(expected,)*3 and not p.locator('#savedTime').count()
        p.press('#seal','Enter')
        p.wait_for_selector('#savedTime')
        assert len(attempts)==3 and len(set(attempts))==1
        stamp=p.inner_text('#savedTime')
        assert stamp==f.db.execute("""SELECT to_char(saved_at AT TIME ZONE 'Asia/Ho_Chi_Minh',
           '"Lưu lúc "HH24:MI" · "DD/MM/YYYY') FROM paper.observation WHERE serial=%s""",(sid,)).fetchone()[0]
        assert counts(f)==(3,3,3) and 'Bạn tự chọn' in p.inner_text('.reading')
        p.screenshot(path=OUT/'editor.png',full_page=True)
    with profile(browser,390,844,1,False) as p:
        p.goto(root+'/r2/v1/'+sid)
        sign(p,'minh')
        p.wait_for_selector('#savedTime')
        assert p.inner_text('#savedTime')==stamp and 'Bạn tự chọn' in p.inner_text('.reading')
        assert p.inner_text('.reading strong')=='Tím' and 'Túi cá 9' in p.inner_text('.bag')
        assert not p.locator('#read,#seal').count()
        p.screenshot(path=OUT/'viewer.png',full_page=True)
        p.goto(root+'/r2/v1/'+other)
        title(p,'Cá trùng')
        assert not p.locator('#read,#seal,.reading,#savedTime').count()
        assert 'Túi cá 7' in p.inner_text('.bag') and 'Chưa đọc màu' in p.inner_text('article')
        p.screenshot(path=OUT/'other.png',full_page=True)
    assert counts(f)==(3,3,3)
    print('PASS editor to viewer, other bag unchanged, portal + lost ACK + retry, one op, PG 2/2/2 -> 3/3/3 -> 3/3/3',stamp)


def run():
    from .pending import pending
    from r2b.browser import errors
    OUT.mkdir(parents=True,exist_ok=True)
    for file in ('matrix.jsonl','frames.jsonl','transition.jsonl'):
        (OUT/file).unlink(missing_ok=True)
    reader.OUT=OUT
    with cluster() as f, sync_playwright() as pw:
        b=pw.chromium.launch(args=['--disable-gpu'],env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            print('Chromium',b.version)
            a=f.bff.login('','mai')
            fixture(f,a)
            rows=f.bff.pantry(a,dict(ALL,query='cá trùng'))['items']
            assert len({r['first_serial'] for r in rows})==10
            def bag(n):
                return next(r['first_serial'] for r in rows if r['alias']=='Túi cá '+str(n))
            sid=bag(9)
            labels(sid)
            with serve(previous,f) as old:
                matrix(b,old,f,sid,'before')
            with serve(local_site,f) as root:
                matrix(b,root,f,sid,'after')
                print('PASS same fixture 40 before + 40 after, unchanged business counts')
                before=(f.counts(),counts(f))
                reader.parity(b,root)
                permissions(b,root,f,sid)
                camera(b,root,f,sid)
                assert (f.counts(),counts(f))==before
                handoff(b,root,f,sid,bag(7))
                pending(b,f,root)
                assert not errors
        finally:
            b.close()


if __name__=='__main__':
    run()
