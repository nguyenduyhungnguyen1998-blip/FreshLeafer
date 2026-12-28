"""Observe only booleans, never log request bodies or entered text."""
import json
from r2b.browser import sign
from r2d.check import grant, op, issue, join
from r5b.browser import profile

WATCH="""()=>{
 const old=document.querySelector('#phrase'),button=document.querySelector('#applyQuick')
 window.reports=[]
 window.detached=()=>{button.click();return !old.isConnected&&!old.value}
 function sample(t){
  const form=document.querySelector('#entry')
  const exposed=!!form&&form.checkVisibility({visibilityProperty:true})&&
   !!(form.elements.name.value||form.querySelector('#proof').value||document.querySelector('#phrase')?.value)
  reports.push([Math.round(t),exposed,!!old.value,old.isConnected])
  if(reports.length<180)requestAnimationFrame(sample)
 }
 requestAnimationFrame(sample)
}"""


def sample(p):
    p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")


def fences(b,root,sid,secret,f,out):
    from .browser import enter,propose,TEXT
    url=root+'/r2/v1/'+sid
    a=f.bff.login('','mai')
    for who,case in [('mai','logout'),('lan','rejoin')]:
        with profile(b,320,568,1,True) as p:
            enter(p,url,who)
            p.wait_for_selector('#entry')
            other=p.context.new_page()
            other.goto(root)
            other.wait_for_selector('.pantry')
            p.bring_to_front()
            p.fill('[name=name]','Gói thử')
            p.fill('#proof',secret)
            propose(p,TEXT)
            p.wait_for_selector('#applyQuick')
            if case=='logout':
                # Real second-tab UI. Start frame sampling at the local channel fence.
                p.evaluate("""()=>{window.spy=new BroadcastChannel('dfb-session')
                 spy.onmessage=e=>{if(e.data.kind==='changing'&&!window.seen){window.seen=true;window.edge=reports.length}}}""")
                p.evaluate(WATCH)
                sample(p)
                assert p.evaluate('reports.some(r=>r[1])')
                other.click('#logout')
                p.wait_for_selector('#entry',state='detached')
                other.wait_for_selector('#signIn')
                other.click('#signIn')
                sign(other,'an')
                other.wait_for_selector('.pantry')
                assert p.evaluate('window.seen')
                p.wait_for_selector('#entry')
                assert 'Nhà Sen' in p.inner_text('.bar')
            else:
                p.evaluate(WATCH)
                sample(p)
                assert p.evaluate('reports.some(r=>r[1])')
                p.evaluate("window.dispatchEvent(new Event('blur'));window.edge=reports.length")
                f.bff.family(a,'remove',op(id=grant(f.bff,a,2)))
                join(f.bff,f.bff.login('','lan'),issue(f.bff,a,'viewer',2))
                p.evaluate("window.dispatchEvent(new Event('focus'))")
                p.wait_for_selector('#safe')
                assert not p.locator('#quick,#entry').count()
                p.click('#safe')
                p.wait_for_selector('#signIn')
                p.click('#signIn')
                sign(p,'lan')
                p.wait_for_selector('.pantry')
                p.locator('.bar').filter(has_text='Chỉ xem').wait_for()
                assert not p.locator('#quick,#entry').count()
            for _ in range(3):
                sample(p)
            assert p.evaluate('detached()')
            rows=p.evaluate('reports.slice(edge)')
            assert len(rows)>=5 and all(not exposed and not raw for _,exposed,raw,_ in rows)
            assert p.evaluate("!Array.from(document.querySelectorAll('#entry input,#phrase')).some(e=>e.value)")
            with (out/'frames.jsonl').open('a') as fp:
                print(json.dumps(dict(case=case,frames=rows)),file=fp)
            print('PASS',case,'post-fence frames',len(rows),'zero stale values')
            other.close()
