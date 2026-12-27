"""Late replies. All identities and grants here belong to the disposable cluster."""
import json
import time
from pathlib import Path
from r2b.browser import open_browser,private_clear,sign
from r2d.check import grant,issue,join,op

OUT=Path('dist/r3a/rotations.jsonl')
# Start before scripts. Do not log payloads, cookies, CSRF values, epochs or proofs.
WATCH="""window.audit={frames:0,exposed:0,added:0,first:null}
audit.events=[]
const mark=(...event)=>audit.events.push([Math.round(performance.now()),...event])
const original=window.fetch
window.fetch=async function(path,...args){
 const key=String(path).startsWith('/r2/')?'public':String(path)
 mark(key,'start')
 try{const r=await original.call(this,path,...args);mark(key,r.status);return r}
 catch(e){mark(key,e.name);throw e}
}
for(const e of ['visibilitychange','blur','focus','pageshow','pagehide','popstate'])addEventListener(e,()=>mark(e,document.hidden))
window.deny=true
function privateNode(n){
 return n.nodeType===1&&(n.matches('.stats,[data-open],#savedTime,dl')||
 n.querySelector('.stats,[data-open],#savedTime,dl')||/Đậu phụ Huế|Cá trùng|Không tìm thấy món|Cả nhà có/.test(n.textContent))
}
new MutationObserver(ms=>{
 if(deny)for(const m of ms)for(const n of m.addedNodes)if(privateNode(n))audit.added++
}).observe(document,{subtree:true,childList:true})
requestAnimationFrame(function check(){
 if(deny){
  const m=document.querySelector('main')
  if(audit.first===null&&m&&m.innerText)audit.first=performance.now()
  audit.frames++
  if(m&&privateNode(m))audit.exposed++
 }
 requestAnimationFrame(check)
})"""


def post(ctx,root,path,data):
    csrf=ctx.request.get(root+'/bootstrap').json()['csrf']
    r=ctx.request.post(root+path,data=data,headers={'Origin':root,'X-CSRF':csrf})
    assert r.ok,(path,r.status)
    return r.json()


def held_response(p,path,url):
    held=[]
    p.route('**/'+path,lambda route:held.append(route),times=1)
    p.goto(url,wait_until='domcontentloaded')
    for _ in range(200):
        if held:
            break
        p.wait_for_timeout(25)
    assert len(held)==1
    route=held[0]
    response=route.fetch()
    assert response.status==200 and response.headers['cache-control']=='no-store'
    return route,response


def rotations(b,f,root,sid,owner):
    OUT.write_text('')
    for i in range(36):
        kind=['session','house','regrant','revoke','logout','session'][i//2%6]
        detail=i%2
        person='ha' if kind in ('regrant','revoke') else 'mai'
        if person=='ha':
            join(f.bff,f.bff.login('','ha'),issue(f.bff,owner))
        with open_browser(b,390,844) as ctx:
            p=ctx.new_page()
            p.add_init_script(WATCH)
            p.goto(root+'/')
            p.wait_for_selector('#manual')
            post(ctx,root,'/login',dict(persona=person))
            other=None
            if kind in ('logout','revoke'):
                other=ctx.new_page()
                other.goto(root+'/')
                other.wait_for_selector('[data-open]')
            path='context' if detail else 'pantry'
            rec={'case':i,'path':path,'rotation':kind}
            start=time.monotonic()
            def stamp():
                return round(1000*(time.monotonic()-start),2)
            try:
                route,r=held_response(p,path,root+('/r2/v1/'+sid if detail else '/'))
                before=r.json()
                rec.update(response_ms=stamp(),status=r.status)
                assert before['food']['name']=='Đậu phụ Huế' if detail else before['total_household']>=120
                if person=='ha':
                    f.bff.family(owner,'remove',op(id=grant(f.bff,owner)))
                if kind=='logout':
                    other.click('#logout')
                    other.wait_for_selector('#manual')
                elif kind=='revoke':
                    other.reload()
                    other.wait_for_selector('#safe,#manual')
                else:
                    if person=='ha':
                        join(f.bff,f.bff.login('','ha'),issue(f.bff,owner))
                    post(ctx,root,'/login',dict(persona='an' if kind=='house' else person))
                    new=post(ctx,root,'/context',dict(serial=''))
                    assert new['epoch']!=before['epoch']
                    if detail and kind!='house':
                        assert all(new[k]==before[k] for k in ('actor','role','house'))
                    rec['epoch_changed']=True
                rec['rotation_ms']=stamp()
                p.wait_for_timeout(25+15*(i%4))
                if i in (0,1):
                    # Stall only the first verification GET after the held response.
                    stalled=[]
                    p.route('**/bootstrap',lambda pending:stalled.append(pending),times=1)
                route.fulfill(response=r)
                rec['delivery_ms']=stamp()
                if kind=='logout':
                    p.wait_for_selector('#login' if detail else '#manual')
                elif kind=='revoke':
                    p.wait_for_selector('#login,#manual,#safe,#retry')
                else:
                    p.get_by_text('Phiên đã thay đổi',exact=True).wait_for()
                p.wait_for_timeout(120)
                rec.update(p.evaluate('audit'),end_ms=stamp())
                if i in (0,1):
                    assert len(stalled)==1 and any(e[1:]==['/bootstrap','AbortError'] for e in rec['events'])
                    rec['bounded_retry']=True
                    stalled[0].abort()  # release the interception after the browser timed out
                assert rec['frames']>0 and rec['first'] is not None and rec['added']==rec['exposed']==0
                private_clear(p)
                rec['pass']=True
            finally:
                rec['controls']=p.evaluate("Array.from(document.querySelectorAll('button'),b=>b.id).slice(0,10)")
                rec['state']=p.evaluate("['Phiên đã thay đổi','Chưa kết nối được','Đang kiểm tra phiên…','Bạn không còn quyền mở tủ này'].find(x=>document.body.innerText.includes(x))||'other'")
                if 'pass' not in rec:
                    rec.update(p.evaluate('audit'),end_ms=stamp(),failed=True)
                with OUT.open('a') as out:
                    print(json.dumps(rec),file=out)
                print('FENCE',json.dumps(rec))
                if kind=='regrant':
                    f.bff.family(owner,'remove',op(id=grant(f.bff,owner)))
