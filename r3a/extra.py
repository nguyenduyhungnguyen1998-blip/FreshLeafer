import json
import math
import time
from pathlib import Path
from r2b.browser import open_browser,sign,private_clear


def parity(p,rows,day):
    out=p.evaluate("""async ([items,day])=>{
      const {decisionView,vnDay}=await import('/calendar.js'),{taskFor}=await import('/task.mjs')
      const task=(r,k=day)=>taskFor(decisionView,r,k)
      const days=['2028-02-28T16:59:59Z','2028-02-28T17:00:00Z'].map(s=>vnDay(Date.parse(s)))
      const bag={place:'frozen',expiry:days[1]}
      return [items.filter(r=>{const a=task(r);return a.priority!==r.priority||a.observed!==r.observation||a.labelDate!==r.expiry||a.purchaseDate!==r.bought}).length,
       days,days.map(d=>task(bag,d).priority),['photo','manual'].map(source=>{
         const observation={source,hex:'#9861B1'}
         const t=task({...bag,observation},days[0])
         return [t.priority,t.location,t.observed===observation]
       })]
    }""",[rows,day])
    assert len(rows)==120 and out==[0,['2028-02-28','2028-02-29'],[2,0],[[3,'Bạn ghi: Ngăn đông',True]]*2]
    print('HTTP calendar module 120 rows, leap, midnight, source identity',out)


def performance(ctx,p,root,search):
    cdp=ctx.new_cdp_session(p)
    cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
    samples=dict(open=[],filter=[],scroll=[])
    for i in range(10):
        p.goto(root+'/')
        p.wait_for_selector('[data-open]')
        samples['open'].append(p.evaluate("""new Promise(r=>requestAnimationFrame(()=>r(performance.now())))"""))
        t=time.monotonic()
        search(p,'ca trung',10)
        samples['filter'].append(round(1000*(time.monotonic()-t),2))
        samples['scroll'].append(await_scroll(p))
    cdp.send('Emulation.setCPUThrottlingRate',{'rate':1})
    for k,values in samples.items():
        x=sorted(values)
        print('CPU4x',k,'ms raw',values,'p50 p95 worst',[x[math.ceil(q*len(x))-1] for q in (.5,.95,1)])
    Path('dist/r3a/perf.json').write_text(json.dumps(samples))


def await_scroll(p):
    return p.evaluate("""new Promise(resolve=>{
      const start=performance.now()
      scrollTo(0,document.body.scrollHeight)
      requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()-start)))
    })""")


def supersede(p,search):
    held=[]
    p.route('**/pantry',lambda r:held.append(r),times=1)
    p.fill('#query','ca trung')
    p.press('#query','Enter')
    for _ in range(100):
        if held:
            break
        p.wait_for_timeout(25)
    r=held[0].fetch()
    assert r.json()['matched_total']==10
    search(p,'dau phu hue')
    held[0].fulfill(response=r)
    p.wait_for_timeout(160)
    assert p.locator('[data-open]').count()==1 and 'Cá trùng' not in p.inner_text('main')
    print('PASS late query ignored')
