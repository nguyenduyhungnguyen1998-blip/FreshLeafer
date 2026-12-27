;(async()=>{
 const root=SHELL_ROOT
 const bar=document.getElementById('connection'),pause=document.getElementById('pause')
 const message=bar.querySelector('span'),retry=bar.querySelector('button')
 if(![root,root+'index.html'].includes(location.href.split('#')[0])||!isSecureContext){
  bar.hidden=false;message.textContent='Bản thử chỉ mở trên máy thử được chỉ định.';retry.hidden=true
  return
 }
 // No storage or application rendering during script loading. A probe proves
 // only that this loopback server replied, never identity or permission.
 let lostDuringLoad=false,generation=0,started=false,online=false,publicOnly=true,pending=true,permitted=false
 let navigation=Promise.resolve(),held=null,confirmedLoss=false,privateLoaded=false
 const publicRoute=r=>/^(tu|tu-[1-6]|FL-0[1-6])$/.test(r)
 function cover(on){
  document.body.classList.toggle('public',publicOnly)
  document.body.classList.toggle('paused',on)
 }
 const resume=pause.querySelector('button')
 const probe=async()=>{
  const ticket=++generation,url=location.href
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500)
  let ok=false
  try{
   const r=await fetch(root+'probe.txt',{cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal})
   ok=r.status===200&&r.url===root+'probe.txt'&&r.headers.get('content-type')?.split(';')[0]==='text/plain'&&await r.text()==='DOPFRESH-R1-OK'
  }catch{}finally{clearTimeout(timer)}
  if(ticket!==generation||url!==location.href)return null
  return ok&&navigator.onLine
 }
 function banner(ok){
  online=ok;bar.hidden=false
  message.textContent=ok?'Đã có kết nối. Mở lại để tiếp tục.':'Đang ngoại tuyến · Bạn vẫn có thể tập đọc màu và xem hướng dẫn.'
  retry.textContent=ok?'Mở lại':'Thử lại'
 }
 function paintRoute(){
  permitted=true
  try{render()}finally{permitted=false}
 }
 function offline(){
  ++generation;online=false
  if(!started){lostDuringLoad=true;return}
  if(held||personal&&!pending){hold(true);return}
  pending=false;publicOnly=true;retry.hidden=false
  // A public session must not reuse saved names, notes or personal filters.
  if(personal)leavePersonal()
  foods.splice(0,foods.length,...initial.map(f=>f.slice()));cats.length=6
  labels={};readings={};added=draft=null;resetShelf()
  $('#tip').textContent=''
  banner(false);paintRoute();cover(false)
 }
 async function enter(first){
  pending=true;cover(true)
  bar.hidden=false;retry.hidden=true;message.textContent='Đang kiểm tra kết nối…'
  const ok=await probe()
  if(ok===null)return
  retry.hidden=false
  if(!ok||document.hidden)return offline()
  publicOnly=false;online=true;pending=false;bar.hidden=true
  if(first){restorePreferences();applyMotion();restoreSample()}
  if(!privateLoaded&&(!publicRoute(state())||!location.hash)){
   restoreDrafts();privateLoaded=true
   if(!location.hash){
    loadPersonal()
    if(Object.keys(registry).length||Object.keys(drafts).length)defaultShelf='my'
   }
  }
  paintRoute();cover(false)
 }
 // The cover stays up while inspecting both the previous view and current storage.
 // This is an optimistic read, not a transaction or a replacement for the write lock.
 let revision=0,removed='',issue=''
 // A conflicting in-memory copy stays available until explicitly discarded.
 const isolated=new Map()
 addEventListener('storage',e=>{
  if(held&&(e.key===null||e.key.startsWith(prefix)))revision++
 })
 function dirty(){
  return !!(editing||$('#paper,.confirm52,#aim,#meta-title,[data-act=deleteOne]')||
   mode==='result'||mode==='manual'||mode==='unclear'||activePhoto||revokePhoto||writeTask||$('#serial')?.value)
 }
 function snapshot(){
  const raw=new Map(),store=localStorage
  for(let i=0;i<store.length;i++){
   const key=store.key(i)
   if(!key?.startsWith(prefix))continue
   const code=key.slice(prefix.length)
   if(tagPattern.test(code))raw.set(code,store.getItem(key))
  }
  return raw
 }
 function reconcile(raw){
  const next={},deleted=new Set(),changed=new Set(),collisions=new Map()
  for(const code of new Set([...Object.keys(registry),...raw.keys()])){
   const old=registry[code],value=raw.get(code)
   if(temporary.has(code)&&old){
    next[code]=old
    if(value!=null&&value!==originals.get(old)){
     const incoming=JSON.parse(value)
     if(incoming?.code!==code||incoming.deleted!==true&&(!classify(incoming)||!validPack(incoming)))throw Error('Invalid record')
     collisions.set(code,incoming.deleted===true?'deleted':'changed')
     changed.add(code)
    }
    continue
   }
   if(old&&value!=null&&originals.get(old)===value){next[code]=old;continue}
   if(value==null){if(old)changed.add(code);continue}
   const p=JSON.parse(value)
   if(p?.code!==code)throw Error('Invalid record')
   if(p.deleted===true){
    deleted.add(code)
    if(old||!usedCodes.has(code))changed.add(code)
   }else{
    if(!classify(p)||!validPack(p))throw Error('Invalid record')
    next[code]=p;originals.set(p,value);changed.add(code)
   }
  }
  if(!changed.size)return
  registry=next
  for(const [code,reason] of collisions)isolated.set(code,reason)
  for(const code of deleted)usedCodes.add(code)
  const affected=changed.has(tag)
  if(dirty()){
   if(affected){
    issue=isolated.get(tag)||(deleted.has(tag)||!next[tag]?'deleted':'changed')
    conflict=true
    showConflict()
   }
   return
  }
  if(affected||state()==='my'||state()==='home'||state().startsWith('my-')){
   removed=affected&&!next[tag]?tag:''
   try{paintRoute()}finally{removed=''}
  }
 }
 function hold(loss){
  ++generation
  if(!held){
   const node=document.activeElement
   held={node,y:scrollY,x:scrollX,url:location.href,state:history.state,
    caret:node?.selectionStart==null?null:[node.selectionStart,node.selectionEnd,node.selectionDirection]}
  }
  confirmedLoss=confirmedLoss||loss
  cover(true)
  if(cameraSession)cameraFallback(cameraSession.qr,'Hãy mở lại camera khi cần.')
  if(!pause.open)pause.showModal()
  $('#pausedTitle').textContent=confirmedLoss?'Chưa có kết nối. Thử lại khi có mạng.':'Đang kiểm tra kết nối…'
  pause.querySelector('p').textContent=dirty()?'Giữ tab này mở để không mất phần đang làm.':''
  resume.textContent='Thử kết nối lại'
 }
 async function wake(explicit=false){
  if(!started||document.hidden||pending)return
  if(publicOnly){
   const ok=await probe()
   if(ok!==null)banner(ok)
   return
  }
  if(!personal&&!held){
   if(await probe()===false)offline()
   return
  }
  hold(false)
  const ok=await probe()
  if(ok===null||document.hidden||!held)return
  if(!ok){
   confirmedLoss=true;online=false
   $('#pausedTitle').textContent='Chưa có kết nối. Thử lại khi có mạng.'
   pause.querySelector('p').textContent=(dirty()?'Giữ tab này mở để không mất phần đang làm. ':'')+'Kiểm tra Wi-Fi hoặc dữ liệu di động.'
   return
  }
  if(confirmedLoss&&!explicit){
   $('#pausedTitle').textContent='Đã có mạng.'
   resume.textContent='Tiếp tục'
   return
  }
  const ticket=generation,url=held.url,route=state(),rev=revision
  const current=()=>held&&ticket===generation&&!document.hidden&&url===location.href&&route===state()
  if(!current())return
  try{
   const first=snapshot()
   await new Promise(resolve=>setTimeout(resolve,0))
   if(!current())return
   const last=snapshot()
   if(!current())return
   if(rev!==revision||first.size!==last.size||[...first].some(([k,v])=>last.get(k)!==v))return wake(explicit)
   reconcile(last)
  }catch{
   if(!current())return
   confirmedLoss=true
   $('#pausedTitle').textContent='Chưa đọc được tủ trên máy này. Hãy thử lại.'
   resume.textContent='Thử lại'
   return
  }
  if(!current())return
  const {node,x,y,caret}=held
  held=null;confirmedLoss=false;online=true
  pause.close();cover(false)
  if(node?.isConnected&&!node.disabled){
   node.focus({preventScroll:true})
   if(caret)node.setSelectionRange(...caret)
  }else{
   const target=$('.tabConflict,.detail16 h1,main h1,main h2')
   if(target){target.tabIndex=-1;target.focus({preventScroll:true})}
  }
  window.scrollTo(x,y)
  syncDay()
 }
 window.dopPilot={
  get removed(){return removed},
  get issue(){
   return isolated.get(tag)||issue||(draftConflict(tag)?usedCodes.has(tag)?'deleted':'changed':'')
  },
  isolated(code){return isolated.has(code)},
  discardTemporary(code){
   if(!isolated.delete(code))return
   temporary.delete(code)
   delete registry[code]
  },
  get publicOnly(){return publicOnly},
  get paused(){return pending||!!held},
  get navigation(){return navigation},
  async authorize(){
   if(publicOnly||this.paused||!online)return false
   const ok=await probe()
   if(ok===false)offline()
   return ok===true&&!this.paused&&!publicOnly
  },
  holdHistory(){
   if(!started)return true
   if(!held)return false
   ++generation
   if(location.href!==held.url)history.replaceState(held.state,'',held.url)
   queueMicrotask(()=>wake())
   return true
  },
  defer(route){
   if(permitted)return false
   if(!started||held)return true
   issue=''
   if(publicRoute(route)){
    if(pending){++generation;pending=false;retry.hidden=false;bar.hidden=!publicOnly;cover(false)}
    return false
   }
   if(publicOnly&&!pending)return false
   if(!pending&&personal&&route===prev)return false
   navigation=enter(false)
   return true
  },
  intercept(route){
   if(!publicOnly||publicRoute(route))return false
   const title=route==='my'?'Kết nối mạng để xem tủ của bạn':'Kết nối mạng để mở mã này'
   main.innerHTML='<div class="wrap"><article class="surface empty"><h2>'+title+'</h2><p>Trong lúc chờ, bạn có thể tập đọc màu trên ảnh có sẵn.</p><button data-act="demoShelf" class="mainbutton">Xem tủ trải nghiệm</button></article></div>'
   return true
  }
 }
 pause.oncancel=e=>e.preventDefault()
 resume.onclick=()=>wake(true)
 retry.onclick=async()=>{
  const reopen=online
  const ok=await probe()
  if(ok===null)return
  if(ok&&reopen)location.reload()
  else banner(ok)
 }
 function suspend(){
  if(!started)return
  if(pending)return offline()
  if(personal)hold(false)
  else ++generation
 }
 addEventListener('offline',offline)
 addEventListener('online',()=>wake())
 addEventListener('pagehide',suspend)
 addEventListener('pageshow',e=>{if(e.persisted)wake()})
 addEventListener('focus',()=>wake())
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():wake())
 document.addEventListener('freeze',suspend)
 document.addEventListener('resume',()=>wake())
 const registration='serviceWorker' in navigator?navigator.serviceWorker.register(root+'sw.js',{scope:root,updateViaCache:'none'}).catch(()=>null):null
 cover(true)
 bar.hidden=false;retry.hidden=true;message.textContent='Đang mở DOPFRESH…'
 for(const [name,integrity] of SCRIPT_LIST){
  const script=document.createElement('script')
  script.src=root+name;script.integrity=integrity
  const loaded=new Promise(resolve=>{script.onload=()=>resolve(true);script.onerror=()=>resolve(false)})
  document.body.append(script)
  if(!await loaded){
   message.textContent='Chưa tải đủ ứng dụng. Kết nối mạng rồi mở lại.';bar.hidden=false
   cover(false);retry.hidden=false;retry.onclick=()=>location.reload()
   return
  }
 }
 started=true
 if(lostDuringLoad)offline()
 else await enter(true)
 const install=document.createElement('details')
 install.id='installHint'
 install.innerHTML='<summary>Thêm vào màn hình chính</summary><p>Android · Mở trình đơn Chrome, chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</p><p>iPhone · Mở trong Safari, chọn Chia sẻ rồi Thêm vào Màn hình chính.</p>'
 document.querySelector('main').after(install)
 function safe(){
  return !!document.querySelector('main .inventory,main .emptyShelf')&&!document.querySelector('#panel > *,#overlay > *')&&!pause.open
 }
 const release=document.createElement('details')
 release.id='release';release.hidden=true
 release.innerHTML='<summary>Có bản cập nhật đang chờ</summary><p>Bạn có thể tiếp tục dùng bản này. Đóng tab sẽ mất bản nháp trong tab đó. Ở từng tab, hãy hoàn tất phiếu hoặc chủ động bỏ bản nháp và tắt camera. Khi sẵn sàng, đóng các tab DOPFRESH rồi mở lại khi có mạng để cập nhật.</p>'
 document.querySelector('main').before(release)
 let reg
 function notices(){
  const summary=release.querySelector('summary')
  const text=!publicOnly&&Object.keys(drafts).length?'Có cập nhật · Đóng tab sẽ mất bản nháp':'Có bản cập nhật đang chờ'
  if(summary.textContent!==text)summary.textContent=text
  release.hidden=!reg?.waiting||!safe()||pending||!!cameraSession||!!writeTask||editing

  install.hidden=!safe()||!online||publicOnly||matchMedia('(display-mode: standalone)').matches||!!navigator.standalone
 }
 registration?.then(value=>{
  if(!value)return
  reg=value
  const watch=()=>{reg.installing?.addEventListener('statechange',notices);notices()}
  reg.addEventListener('updatefound',watch);watch()
 })
 new MutationObserver(notices).observe(document.body,{childList:true,subtree:true})
 notices()
})()
