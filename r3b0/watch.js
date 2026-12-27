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
 // Independent fixture oracle. Only categories and ordinals leave the document.
 const log=a.header=[]
 const fixtures={
  A:['Nhà Lá · Mai','Chủ hộ'],B:['Nhà Sen · An','Chủ hộ'],C:['Nhà Lá · Hà','Cùng quản lý']
 }
 const identity=x=>({'1/1/owner':'A','2/4/owner':'B','1/6/editor':'C'})[[x.house,x.actor,x.role].join('/')]
 let grant='',subject='',basis,session,nonceOK=false,ticket=0
 const stamp=(event,kind='')=>log.push([time(),a.net.length,event,kind,grant])
 function label(span){
  if(!span)return ''
  const text=span.textContent.trim(),role=span.querySelector('small')?.textContent||''
  if(!role&&['','Giấy thử màu','Gia đình','Lời mời gia đình'].includes(text))return ''
  // Only standalone R2c and the reader layout omit family.decorate's role.
  const compact=window.paperOnly||!!document.querySelector('main article h1 + p.dish')
  return Object.keys(fixtures).find(k=>{
   const [title,r]=fixtures[k]
   return text===title+role&&role===(compact?'':r)
  })||'other'
 }
 const sample=event=>stamp(event,label(document.querySelector('main .bar span')))
 window.headerMark=sample
 function close(event){
  grant='';nonceOK=false;ticket++
  stamp(event)
 }
 function startCheck(key,bounded){
  if(key==='/bootstrap'&&!bounded){close('route');basis=session=subject=undefined}
  if(key==='/pantry')close('list')
  if(key==='/bootstrap'&&bounded)nonceOK=false
  return ticket
 }
 function received(key,bounded,t,x){
  if(t!==ticket)return
  if(key==='/bootstrap'){
   if(!bounded)session=x.csrf
   else nonceOK=!!session&&session===x.csrf
  }
  if(!bounded&&(key==='summary'||key==='/context')){
   subject=identity(x);basis=x.epoch
  }
  if(key==='/pantry'&&x.epoch!==basis)basis=null
  if(bounded&&key==='/context'&&nonceOK&&basis&&basis===x.epoch&&subject&&identity(x)===subject){
   grant=subject
   stamp('authorized')
  }
 }
 // Observe writes as well as the resulting DOM. A wrong value may be replaced
 // before the observer callback, even with no intervening paint.
 function fragment(text,event){
  if(!text||!text.trim()||['Giấy thử màu','Gia đình','Lời mời gia đình'].includes(text.trim()))return
  const matches=Object.keys(fixtures).filter(k=>{
   const [name,role]=fixtures[k]
   return [name,role,name+role].includes(text.trim())
  })
  stamp(event,matches.includes(grant)?grant:matches[0]||'other')
 }
 const observer=new MutationObserver(records=>{
  for(const m of records){
   const el=m.target.nodeType===1?m.target:m.target.parentElement
   if(m.type==='characterData'){
    if(el?.closest('.bar span')){
     fragment(m.oldValue,'previous')
     fragment(m.target.data,'text')
    }
    continue
   }
   for(const n of m.addedNodes){
    if(el?.closest('.bar span')||el?.matches('.bar')&&n.matches?.('span'))fragment(n.textContent,'part')
    if(n.nodeType!==1)continue
    if(n.matches('.bar'))stamp('insert-bar',label(n.querySelector('span')))
    for(const span of n.querySelectorAll('.bar span'))stamp('insert-span',label(span))
   }
  }
  sample('mutation')
 })
 observer.observe(document,{childList:true,subtree:true,characterData:true,characterDataOldValue:true})
 const push=history.pushState
 history.pushState=function(...args){const result=push.apply(this,args);emit("push",++generation);return result}
 const fetch0=window.fetch
 window.fetch=async function(path,opts){
  const id=++serial,g=generation,key=path.startsWith('/r2/')?'public':
   path==='/context'&&JSON.parse(opts.body).serial?'summary':path
  const signal=opts?.signal
  const requestTicket=startCheck(key,!!signal)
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
     if(!signal?.aborted)received(key,!!signal,requestTicket,x)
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
   sample('frame')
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
   if(k==='pageshow'&&e.persisted)sample('restored')
   if(['pageshow','popstate','hashchange','submit'].includes(k))generation++
   if(k==='pagehide'||k==='pageshow'&&e.persisted){initial=true;a.oldFrame=false}
   const entry=performance.getEntriesByType('navigation')[0]
   const reasons=k==='pageshow'?entry?.notRestoredReasons?.reasons?.map(v=>v.reason)??null:null
   const row=[k,generation,e.persisted??null,document.visibilityState,state(),entry?.type,reasons]
   a.life.push([time(),...row]);emit('life',...row)
  },true)
 addEventListener('load',()=>{
  // The application's own pagehide listener was installed by the deferred module.
  addEventListener('pagehide',()=>{
   close('departed');sample('after-hide')
   emit('after-hide',generation,state(),a.visible,a.exposed)
  })
 })
})()
