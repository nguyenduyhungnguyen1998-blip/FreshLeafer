;(async()=>{
 const root=SHELL_ROOT
 const bar=document.getElementById('connection'),pause=document.getElementById('pause')
 const message=bar.querySelector('span'),retry=bar.querySelector('button')
 const blocked=()=>{bar.hidden=false;message.textContent='Đang ngoại tuyến · Bạn vẫn có thể xem hướng dẫn.'}
 if(![root,root+'index.html'].includes(location.href.split('#')[0])||!isSecureContext){
  bar.hidden=false;message.textContent='Bản thử chỉ mở trên máy thử được chỉ định.';retry.hidden=true
  return
 }
 // This network-only sentinel is outside the worker's table. Never accept redirects or captive HTML.
 let previousFocus
 let generation=0,online=false,started=false,publicOnly=false
 const probe=async()=>{
  const ticket=++generation
  let ok=false
  try{
   const response=await fetch(root+'probe.txt',{cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(3500)})
   ok=response.status===200&&response.headers.get('content-type')?.split(';')[0]==='text/plain'&&await response.text()==='DOPFRESH-R1-OK'
  }catch{}
  if(ticket!==generation)return false
  setConnection(ok)
  return ok
 }
 function setConnection(ok){
  online=ok
  if(!started)return
  if(publicOnly){
   bar.hidden=false
   message.textContent=ok?'Đã có mạng. Bạn có thể mở lại ứng dụng.':'Đang ngoại tuyến · Bạn có thể tập đọc màu và xem hướng dẫn.'
   retry.textContent=ok?'Mở lại':'Thử lại'
   if(!ok&&!publicPath())blocked()
   return
  }
  if(!ok&&!pause.open){
   previousFocus=document.activeElement
   pause.showModal()
   document.body.classList.add('paused')
   if(cameraSession)cameraFallback(cameraSession.qr,'Hãy mở lại camera khi cần.')
  }else if(ok&&pause.open){
   document.body.classList.remove('paused')
   pause.close()
   if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})
   previousFocus=null
  }
 }
 function publicPath(){return /^#?(tu|tu-[1-6]|FL-0[1-6])?$/.test(location.hash)}
 const reg='serviceWorker' in navigator?navigator.serviceWorker.register(root+'sw.js',{scope:root,updateViaCache:'none'}).catch(()=>null):Promise.resolve(null)
 await probe()
 publicOnly=!online
 document.body.classList.toggle('public',publicOnly)
 window.dopPilot={
  publicOnly,
  get paused(){return !online&&!publicOnly},
  async authorize(){if(publicOnly||!online)return false;return await probe()&&online},
  intercept(route){
   if(!publicOnly||/^(tu|tu-[1-6]|FL-0[1-6])$/.test(route))return false
   blocked()
   const title=route==='my'?'Kết nối mạng để xem tủ của bạn':'Kết nối mạng để mở mã này'
   document.querySelector('main').innerHTML='<div class="wrap"><article class="surface empty"><h2>'+title+'</h2><p>Trong lúc chờ, bạn có thể tập đọc màu trên ảnh có sẵn.</p><button data-act="demoShelf" class="mainbutton">Xem tủ trải nghiệm</button></article></div>'
   return true
  }
 }
 pause.oncancel=e=>e.preventDefault()
 pause.querySelector('button').onclick=async()=>{
  if(!await probe()&&pause.open)pause.querySelector('p').textContent='Vẫn chưa có kết nối. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.'
 }
 retry.onclick=async()=>{
  const reopen=online
  if(await probe()&&reopen)location.reload()
 }
 addEventListener('offline',()=>{generation++;setConnection(false)})
 addEventListener('online',probe)
 addEventListener('pageshow',probe)
 addEventListener('focus',probe)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)probe()})
 for(const [name,integrity] of SCRIPT_LIST){
  const script=document.createElement('script')
  script.src=root+name;script.integrity=integrity
  const loaded=new Promise(resolve=>{script.onload=()=>resolve(true);script.onerror=()=>resolve(false)})
  document.body.append(script)
  if(!await loaded){
   message.textContent='Chưa tải đủ ứng dụng. Kết nối mạng rồi mở lại.';bar.hidden=false
   retry.onclick=()=>location.reload()
   return
  }
 }
 started=true
 setConnection(online)
 const install=document.createElement('details')
 install.id='installHint'
 install.innerHTML='<summary>Thêm vào màn hình chính</summary><p>Android · Mở trình đơn Chrome, chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</p><p>iPhone · Mở trong Safari, chọn Chia sẻ rồi Thêm vào Màn hình chính.</p>'
 document.querySelector('main').after(install)
 function safe(){
  return !!document.querySelector('main .inventory')&&!document.querySelector('#panel > *,#overlay > *')&&!pause.open
 }
 function notices(){
  install.hidden=!safe()||!online||publicOnly||matchMedia('(display-mode: standalone)').matches||!!navigator.standalone
 }
 new MutationObserver(notices).observe(document.body,{childList:true,subtree:true})
 notices()
})()
