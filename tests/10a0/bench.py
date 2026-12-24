"""Run from repo root after build. Requires Playwright Python and CHROME."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json, math, platform, sys
here=Path(__file__).parent
def js(name):return (here/name).read_text()
def page_for(browser,k,w=390,h=844):
    p=browser.new_page(viewport=dict(width=w,height=h))
    html=Path('dist/Freshleaf-8B1b.html').read_text()
    # Benchmark every model with the unchanged #8 error strings and estimator.
    html=html[:html.index('function extractColor(')]+js('b0.js')+html[html.index('function readImage(file)'):]
    assert html.count('function sample(a,b){')==1
    html=html.replace('function sample(a,b){','function sample(a,b){const t0=performance.now()').replace('const result=extractColor(pixels.subarray(0,size))','const result=window.test10(pixels.subarray(0,size))').replace('accept.disabled=!candidate','accept.disabled=!candidate; window.t2.push(performance.now()-t0)')
    p.route('http://localhost/**',lambda r:r.fulfill(body=html,content_type='text/html'))
    p.goto('http://localhost/#FL-8C030010')
    p.evaluate("document.querySelector('#paper').requestSubmit()")
    p.locator('[data-act=bind]').click()
    p.wait_for_function("index>=0 && !!foods[index]")
    p.evaluate(js('models.js')+f'\nwindow.t2=[];window.test10=models10(extractColor)[{k}];void 0')
    p.evaluate("""()=>{
      const c=document.createElement('canvas'); c.width=c.height=1400
      const ctx=c.getContext('2d',{willReadFrequently:true}),im=ctx.createImageData(1400,1400)
      let state=1234
      for(let i=0;i<im.data.length;i+=4){
        state=Math.imul(state,1664525)+1013904223>>>0
        const x=i/4%1400, delta=x>1030?130:x>770?((state&1)?19:-19):0
        for(let j=0;j<3;j++)im.data[i+j]=120+delta+((state>>>(j*8))&15)
        im.data[i+3]=255
      }
      ctx.putImageData(im,0,0);editPhoto(c)
      window.disk=r=>{
        const d=ctx.getImageData(700-r,700-r,2*r+1,2*r+1).data, a=[]
        for(let y=-r,i=0;y<=r;y++)for(let x=-r;x<=r;x++,i+=4)
          if(x*x+y*y<=r*r)a.push(...d.subarray(i,i+4))
        return Uint8ClampedArray.from(a)
      }
    }""")
    p.wait_for_timeout(400)
    return p
def stats(a):
    b=sorted(a)
    return [len(a),*[round(b[math.ceil(len(a)*q)-1],3) for q in [.5,.95,.99,1]],a.index(max(a))]
def run(browser,k,rep,rate,seconds):
    p=page_for(browser,k)
    session=p.context.new_cdp_session(p)
    session.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    t1=p.evaluate("""()=>[3,8,16,35].map(r=>{
      const bytes=disk(r),a=[]
      for(let i=-200;i<1000;i++){
        const t=performance.now();test10(bytes);const dt=performance.now()-t
        if(i>=0)a.push(dt)
      }return a
    })""")
    t2=p.evaluate("""()=>{
      const c=document.querySelector('.sourcePhoto')
      t2.length=0
      for(let i=0;i<500;i++)c.dispatchEvent(new KeyboardEvent('keydown',{key:i%2?'ArrowRight':'ArrowLeft'}))
      return t2.slice()
    }""")
    r=p.locator('.sourcePhoto').bounding_box()
    p.evaluate("""()=>{window.stamps10=[];window.tasks=[];window.t2.length=0
      window.obs=new PerformanceObserver(l=>tasks.push(...l.getEntries().map(e=>[e.startTime,e.duration])))
      obs.observe({type:'longtask'})
      window.raf=requestAnimationFrame(function loop(t){stamps10.push(t);window.raf=requestAnimationFrame(loop)})
    }""")
    import time
    x,y=r['x']+.15*r['width'],r['y']+.50*r['height']
    p.mouse.move(x,y);p.mouse.down()
    start=time.monotonic();moves=0
    while (t:=time.monotonic()-start)<seconds:
        p.mouse.move(x+.70*r['width']*(1-math.cos(2*math.pi*t))/2,y)
        moves+=1
    p.mouse.move(x,y);p.mouse.up()
    drag=p.evaluate("""()=>{cancelAnimationFrame(raf);return {dt:stamps10.slice(1).map((v,i)=>v-stamps10[i]),tasks,t2,final:parseFloat(document.querySelector('#ring').style.left)}}""")
    assert abs(drag['final']-15)<1
    p.close()
    d=drag['dt']
    rec=dict(k=k,rep=rep,rate=rate,moves=moves,t1=list(map(stats,t1)),t2=stats(t2),drag=stats(drag['t2']),frames=stats(d),slow=sum(t>33.3 for t in d),tasks=drag['tasks'])
    print(json.dumps(rec),flush=True)
    with open('timings.ndjson','a') as f:print(json.dumps(dict(rec=rec,t1=t1,t2=t2,drag=drag)),file=f)
if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-gpu'])
        print(b.version,platform.platform(),flush=True,file=sys.stderr)
        for rep in range(int(os.getenv('REPS','5'))):
            for j in range(5):run(b,(rep+j)%5,rep,4,float(os.getenv('DURATION','10')))
        for k in range(5):run(b,k,0,1,2)
        b.close()
