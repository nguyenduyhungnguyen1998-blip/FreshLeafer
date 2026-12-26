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
 function hold(loss){
  ++generation
  if(!held)held={node:document.activeElement,y:scrollY,x:scrollX,url:location.href,state:history.state}
  confirmedLoss=confirmedLoss||loss
  cover(true)
  if(cameraSession)cameraFallback(cameraSession.qr,'Hãy mở lại camera khi cần.')
  if(!pause.open)pause.showModal()
  $('#pausedTitle').textContent=confirmedLoss?'Chưa có kết nối':'Đang kiểm tra kết nối…'
  pause.querySelector('p').textContent='Giữ tab này mở để tiếp tục từ chỗ đang dừng. Thao tác lưu sẽ không tự chạy.'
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
   $('#pausedTitle').textContent='Chưa có kết nối'
   pause.querySelector('p').textContent='Giữ tab này mở. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.'
   resume.textContent='Thử kết nối lại'
   return
  }
  if(confirmedLoss&&!explicit){
   $('#pausedTitle').textContent='Đã có kết nối'
   resume.textContent='Tiếp tục'
   return
  }
  const {node,x,y}=held
  held=null;confirmedLoss=false;online=true
  pause.close();cover(false)
  if(node?.isConnected)node.focus({preventScroll:true})
  window.scrollTo(x,y)
  syncDay()
 }
 window.dopPilot={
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
   if(location.href!==held.url)history.replaceState(held.state,'',held.url)
   return true
  },
  defer(route){
   if(permitted)return false
   if(!started||held)return true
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
