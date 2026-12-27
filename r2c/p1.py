"""Extra R2c gates. Fixture-only HTTPS. No headers, bodies, image data or receipts in logs."""
import os
import threading
import time
import traceback
from playwright.sync_api import sync_playwright
from r2b.browser import open_browser,sign,errors,private_clear
from r2b.check import payload
from .backend import cluster,counts
from .site import local_site
from .browser import shot,review


def new(f,root):
    data=payload(f.sample())
    f.bff.claim(f.bff.login('','mai'),data)
    return root+'/r2/v1/'+data['serial']


def enter(p,url,actor='lan'):
    p.goto(url)
    sign(p,actor)
    p.wait_for_selector('#read')


def ready(p,tone=1):
    p.click('#read')
    p.click('#manualColor')
    p.click('#tone'+str(tone))
    review(p,'Bạn tự chọn',['Tím','Hồng san hô'][tone])


def blocked(db,n):
    for _ in range(160):
        db.execute('SELECT pg_stat_clear_snapshot()')
        found=db.execute("""SELECT count(*) FROM pg_stat_activity WHERE
          query LIKE 'SELECT * FROM paper.scope%' AND cardinality(pg_blocking_pids(pid))>0""").fetchone()[0]
        if found==n:
            return
        time.sleep(.015)
    raise AssertionError('missing PostgreSQL lock edge')


def pending(b,f,root):
    for other,width,height in [(False,320,568),(True,390,844)]:
        url=new(f,root)
        before=counts(f)
        with open_browser(b,width,height) as ctx,open_browser(b,390,844) as owner:
            p=ctx.new_page()
            enter(p,url)
            ready(p)
            if other:
                q=owner.new_page()
                enter(q,url,'mai')
                ready(q,0)
            requests=[]
            p.on('request',lambda r:requests.append(1) if r.url.endswith('/seal') else None)
            with f.db.transaction():
                f.db.execute('SELECT serial FROM df.label WHERE serial=%s FOR UPDATE',(url.split('/')[-1],))
                p.click('#seal')
                blocked(f.db,1)
                if other:
                    p.keyboard.press('Escape')
                    q.click('#seal')
                    blocked(f.db,2)
                else:
                    p.go_back()
                p.wait_for_selector('#checkSeal')
                p.click('#checkSeal')
                p.wait_for_selector('#checkSeal')
                assert 'Chưa đọc màu' not in p.inner_text('body') and not p.locator('#read').count()
                assert counts(f)==before and len(requests)==1
                shot(p,'pending-return')
            for _ in range(100):
                if counts(f)!=before:
                    break
                time.sleep(.01)
            assert counts(f)==tuple(n+1 for n in before)
            if other:
                q.wait_for_selector('#savedTime')
                assert q.inner_text('.reading strong')=='Hồng san hô'
            p.click('#checkSeal')
            p.wait_for_selector('#savedTime')
            date=p.inner_text('#savedTime')
            assert p.inner_text('.reading strong')=='Hồng san hô' and len(requests)==1
            assert date==f.db.execute("""SELECT to_char(saved_at AT TIME ZONE 'Asia/Ho_Chi_Minh',
              '"Lưu lúc "HH24:MI" · "DD/MM/YYYY') FROM paper.observation WHERE serial=%s""",
              (url.split('/')[-1],)).fetchone()[0]
            assert not other or q.inner_text('#savedTime')==date
            shot(p,'saved-date')
            times=p.evaluate("""async()=>{
             const m=await import('/paper.js')
             return ['2026-12-31T16:59:59Z','2026-12-31T17:00:00Z'].map(m.savedTime)
            }""")
            assert times==['Lưu lúc 23:59 · 31/12/2026','Lưu lúc 00:00 · 01/01/2027']
            private_clear(p)
            print('PASS blocked precommit','Esc + second writer' if other else 'Back',
                  width,'delta 1/1/1, authoritative saved time',date,times)

    # A first, definite refusal can return to the selection screen.
    with open_browser(b,320,568) as ctx:
        p=ctx.new_page()
        enter(p,new(f,root))
        before=counts(f)
        ready(p)
        def refuse(route):
            import json
            data=route.request.post_data_json
            data['epoch']=''
            route.continue_(post_data=json.dumps(data))
        p.route('**/seal',refuse,times=1)
        p.click('#seal')
        p.wait_for_selector('#read')
        assert counts(f)==before
        print('PASS definite denial, fresh context permits selection, no writes')

    for lost in (False,True):
        url=new(f,root)
        before=counts(f)
        with open_browser(b,390,844) as ctx:
            p=ctx.new_page()
            enter(p,url)
            ready(p)
            held=[]
            def hold(route):
                held.append(route)
            p.route('**/seal',hold,times=1)
            attempts=[]
            p.on('request',lambda r:attempts.append(r.post_data_json) if r.url.endswith('/seal') else None)
            p.click('#seal')
            p.click('#abort')
            p.wait_for_selector('#checkSeal')
            assert len(held)==1 and len(attempts)==1
            if lost:
                assert held[0].fetch().status==200
            with p.expect_event('requestfailed',predicate=lambda r:r.url.endswith('/seal')):
                held[0].abort()
            p.click('#checkSeal')
            if not lost:
                p.click('#retrySeal')
                assert len(attempts)==1 and not p.locator('#read').count()
                shot(p,'retry-explicit')
                p.click('#seal')
            p.wait_for_selector('#savedTime')
            assert len(attempts)==(1 if lost else 2) and attempts[0]==attempts[-1]
            assert counts(f)==tuple(n+1 for n in before)
            print('PASS left and lost ACK' if lost else 'PASS explicit exact retry after disconnect',
                  'attempts',len(attempts),'delta 1/1/1')

    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        enter(p,new(f,root))
        ready(p)
        held=[]
        p.route('**/seal',lambda r:held.append(r),times=1)
        p.click('#seal')
        p.go_back()
        p.click('#back')
        p.wait_for_selector('#manual')
        assert held[0].fetch().status==200
        held[0].abort()
        p.wait_for_timeout(120)
        assert p.is_visible('#manual') and not p.locator('.reading,#read,#checkSeal').count()
        print('PASS late outcome after route exit, no repaint')


def inject(p,w,h,mime='image/png',name='sample.png',size=None):
    p.evaluate("""async ([w,h,mime,name,size])=>{
      const c=document.createElement('canvas'),g=c.getContext('2d')
      c.width=w;c.height=h
      const a=g.createImageData(w,h)
      let seed=1234
      for(let i=0;i<a.data.length;i+=4){
       for(let j=0;j<3;j++){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        a.data[i+j]=[147,79,165][j]+(seed>>>27)
       }
       a.data[i+3]=255
      }
      g.putImageData(a,0,0)
      const blob=size===null?await new Promise(resolve=>c.toBlob(resolve)):new Blob([new Uint8Array(size)])
      const file=new File([blob],name,{type:mime})
      if(size===null&&w===2800){
        const img=new Image(),url=URL.createObjectURL(file)
        img.src=url;await img.decode();URL.revokeObjectURL(url)
        const ref=document.createElement('canvas')
        ref.width=1400;ref.height=700
        ref.getContext('2d').drawImage(img,0,0,1400,700)
        window.reference=ref
      }
      const picker=document.querySelector('#image'),dt=new DataTransfer()
      dt.items.add(file);picker.files=dt.files;picker.dispatchEvent(new Event('change'))
    }""",[w,h,mime,name,size])


def geometry(b,f,root):
    import math
    from pathlib import Path
    import json
    directory=Path(__file__).parent
    for w,h in [(320,568),(390,844)]:
        # Separate context excludes the R2b privacy probe's perpetual frame sampler.
        with b.new_context(ignore_https_errors=True,viewport={'width':w,'height':h},locale='vi-VN',
                           reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
            p=ctx.new_page()
            p.on('pageerror',lambda e:errors.append(type(e).__name__))
            p.set_default_timeout(8500)
            enter(p,new(f,root))
            p.click('#read')
            inject(p,32,32)
            p.locator('[role=alert]').filter(has_text='quá nhỏ').wait_for()
            assert not p.locator('#aim').count()
            shot(p,'min32')
            inject(p,48,48,'','sample.JPG')
            p.press('#aim canvas','Enter')
            p.wait_for_selector('#use:enabled')
            shot(p,'min48')
            original=p.query_selector('#aim canvas')
            for args,hint in [((289,48),'quá hẹp'),((48,48,'image/png','q.png',0),'16 MB'),
                              ((48,48,'image/png','q.png',16777217),'16 MB'),
                              ((48,48,'','q.svg'),'loại ảnh')]:
                inject(p,*args)
                p.locator('[role=alert]').filter(has_text=hint).wait_for()
                assert p.is_disabled('#use') and original.evaluate('c=>c.isConnected&&c.width===48')
                p.press('#aim canvas','Enter')
                p.wait_for_selector('#use:enabled')
            inject(p,288,48,'application/octet-stream','q.png')
            p.wait_for_selector('#aim canvas[width="288"]')
            inject(p,2800,1400)
            p.wait_for_selector('#aim canvas[width="1400"][height="700"]')
            p.press('#aim canvas','Enter')
            expected=p.evaluate("""async()=>{
             const m=await import('/reader.mjs')
             const pixels=c=>c.getContext('2d').getImageData(0,0,1400,700).data
             const a=pixels(reference),b=pixels(document.querySelector('#aim canvas'))
             if(!a.every((x,i)=>x===b[i]))throw Error('resize')
             const disk=[]
             for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
              if(i*i+j*j>324)continue
              const k=4*((350+i)*1400+700+j)
              disk.push(...a.subarray(k,k+4))
             }
             return m.extractColor(new Uint8ClampedArray(disk)).hex
            }""")
            p.click('#use')
            actual=p.locator('.reading i').evaluate("""el=>'#'+getComputedStyle(el).backgroundColor.match(/\\d+/g)
             .map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()""")
            assert expected and actual==expected
            print('PASS',w,'32 reject, 48 accept, ratio, type, size, replace, 2800x1400 -> 1400x700 identical pixels and HEX',actual)
            p.click('#again')
            for width,height,accepted in [(32,32,False),(300,48,False),(48,48,True),(2800,1400,True)]:
                p.evaluate("""([w,h])=>{navigator.mediaDevices.getUserMedia=async()=>{
                  const c=document.createElement('canvas'),g=c.getContext('2d')
                  c.width=w;c.height=h;g.fillStyle='#9861b1';g.fillRect(0,0,w,h)
                  window.cameraFixture=c;window.tracks=c.captureStream(10)
                  return tracks
                }}""",[width,height])
                p.click('#shoot')
                p.click('#snap')
                if accepted:
                    p.wait_for_selector(f'#aim canvas[width="{min(1400,width)}"]')
                    p.press('#aim canvas','Enter')
                    p.click('#use')
                    p.click('#again')
                else:
                    p.wait_for_selector('[role=alert]:not(:empty)')
                    assert not p.locator('#aim').count()
                assert p.evaluate("tracks.getTracks().every(t=>t.readyState==='ended')")
            print('PASS camera canvas 32, ratio, 48 and 2800x1400, tracks ended',w)
            inject(p,1400,1400)
            p.wait_for_selector('#aim canvas')
            cdp=ctx.new_cdp_session(p)
            cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
            try:
                try:
                    stats=p.evaluate((directory/"drag.js").read_text())
                except Exception as error:
                    print("drag assertion",str(error).splitlines()[0][:130])
                    raise
            finally:
                cdp.send('Emulation.setCPUThrottlingRate',{'rate':1})
            print('CPU4x raw ms',w,json.dumps(stats))
            for key in ('latency','sampleTime'):
                raw=sorted(stats[key])
                print('CPU4x',w,key,'n',len(raw),'p50/p95/worst ms',
                      [round(raw[math.ceil(q*len(raw))-1],2) for q in (.5,.95,1)])
            private_clear(p)

if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-gpu'],
                            env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            print('Chrome',b.version)
            pending(b,f,root)
            geometry(b,f,root)
            assert not errors
        except Exception as exc:
            print(type(exc).__name__,[(t.lineno,t.name) for t in traceback.extract_tb(exc.__traceback__)])
            raise SystemExit(1) from None
        finally:
            b.close()
            app.shutdown()
