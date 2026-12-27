// Test profile only. Never export DOM text, URLs, session values, IDs or request bodies.
(()=>{
 const time=()=>Math.round(performance.now()),emit=(...e)=>console.debug('gate '+JSON.stringify([time(),...e]))
 const a=window.audit={frames:0,visible:0,added:0,exposed:0,first:null,net:[],life:[]}
 let generation=0,serial=0,token,epoch,initial=true
 const privateNode=n=>n?.nodeType===1&&(
  n.matches('dl,.stats,[data-open],#savedTime,.reading')||
  n.querySelector('dl,.stats,[data-open],#savedTime,.reading')||
  /R3B-OLD|Không tìm thấy món|Cả nhà ·|Tìm thấy \d+ món/.test(n.textContent))
 const old=n=>n?.textContent?.includes('R3B-OLD')||false
 const state=()=>{const m=document.querySelector('main')
  return !m?'empty':privateNode(m)?'protected':m.querySelector('#login,#manual,#safe')?'public':
   m.querySelector('#again,#retry')?'recovery':'neutral'}
 const net=(...e)=>{a.net.push([time(),...e]);emit('network',...e)}
 const push=history.pushState
 history.pushState=function(...args){const result=push.apply(this,args);emit("push",++generation);return result}
 const fetch0=window.fetch
 window.fetch=async function(path,opts){
  const id=++serial,g=generation,key=path.startsWith('/r2/')?'public':
   path==='/context'&&JSON.parse(opts.body).serial?'summary':path
  const signal=opts?.signal
  net(id,g,key,'sent',!!signal)
  signal?.addEventListener('abort',()=>net(id,g,key,'deadline'),{once:true})
  try{
   const r=await fetch0.apply(this,arguments)
   net(id,g,key,r.status,r.headers.get('cache-control')==='no-store')
   if(r.ok&&r.headers.get('content-type')?.startsWith('application/json')){
    const read=r.json.bind(r)
    r.json=async()=>{
     const x=await read()
     if(x.csrf){net(id,g,key,!token?'session-first':token===x.csrf?'session-same':'session-changed');token=x.csrf}
     if(x.epoch){net(id,g,key,!epoch?'epoch-first':epoch===x.epoch?'epoch-same':'epoch-changed');epoch=x.epoch}
     return x
    }
   }
   return r
  }catch(e){net(id,g,key,e.name);throw e}
 }
 new MutationObserver(ms=>{
  for(const m of ms)for(const n of m.addedNodes)if(privateNode(n)){
   a.added++;emit('insert',generation,old(n))
  }
 }).observe(document,{childList:true,subtree:true})
 function tick(){
  a.frames++
  if(!document.hidden){
   a.visible++
   const s=state()
   if(s==='protected'){
    a.exposed++
    if(old(document.querySelector('main'))&&!a.oldFrame){a.oldFrame=true;emit('old-frame',generation)}
   }
   if(initial&&s!=='empty'){initial=false;a.first=[time(),s];emit('first-visible',generation,s)}
  }
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
 for(const k of ['pageshow','pagehide','focus','blur','visibilitychange','popstate','hashchange','submit'])
  addEventListener(k,e=>{
   if(['pageshow','popstate','hashchange','submit'].includes(k))generation++
   if(k==='pagehide'||k==='pageshow'&&e.persisted){initial=true;a.oldFrame=false}
   const entry=performance.getEntriesByType('navigation')[0]
   const reasons=k==='pageshow'?entry?.notRestoredReasons?.reasons?.map(v=>v.reason)??null:null
   const row=[k,generation,e.persisted??null,document.visibilityState,state(),entry?.type,reasons]
   a.life.push([time(),...row]);emit('life',...row)
  },true)
 addEventListener('load',()=>{
  // The application's own pagehide listener was installed by the deferred module.
  addEventListener('pagehide',()=>emit('after-hide',generation,state(),a.visible,a.exposed))
 })
})()
