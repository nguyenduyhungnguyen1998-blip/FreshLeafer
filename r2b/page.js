'use strict'
;(()=>{
 const main=document.querySelector('main'), $=q=>main.querySelector(q)
 const prefix='/r2/v1/', origin='https://r2.example.invalid'
 const people={mai:'Mai · Nhà Lá · Chủ hộ',lan:'Lan · Nhà Lá · Cùng quản lý',minh:'Minh · Nhà Lá · Chỉ xem',an:'An · Nhà Sen · Chủ hộ',bao:'Bảo · Nhà Sen · Cùng quản lý'}
 const places={'':'Chưa rõ',cool:'Ngăn mát',frozen:'Ngăn đông',room:'Bên ngoài tủ',other:'Nơi khác'}
 const fields={name:'Món gì?',bought:'Mua khi nào?',place:'Đang để ở đâu?',expiry:'HSD trên bao bì',grams:'Khối lượng (g)',shop:'Nơi mua',alias:'Tên gọi riêng'}
 // Only the disposable RAM composition enables the pre-ACK fence.
 const ramSite=typeof temporarySession!=='undefined'&&temporarySession===true
 let channel
 try{channel=new BroadcastChannel('dfb-session')}
 catch{
  main.innerHTML='<p role="alert">Không thể kiểm tra thay đổi tài khoản giữa các tab. Hãy mở lại bằng trình duyệt hỗ trợ tính năng này.</p>'
  return
 }
 const pending=new Set()
 let sending='',uncertain=false,parked=null,reads=new AbortController()
 const waiting=()=>!!sending||pending.size>0
 function notifyLegacy(){if(!ramSite)channel.postMessage('changed')}
 let generation=0,csrf='',user=null,sid='',draft={},proof='',op='',page='',stream,scanFrame,checkingOut=false
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const btn=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>'
 const family=typeof household==='function'?household({main,$,layout,send,btn,note,
  current:()=>generation,who:()=>user,openPage,logout,choose,
  rotate(token){if(pantry){pantry.clear();purge()}csrf=token;notifyLegacy()}
 }):null
 if(family)Object.assign(people,family.people)
 const pantry=typeof pantryUI==='function'?pantryUI({main,$,esc,send,layout,move,openPage,verifySession,current:()=>generation,changed}):null
 function changed(){
  pantry?.clear();purge();csrf='';user=null
  layout('changed','Phiên đã thay đổi',btn('retry','Mở lại','primary'))
  $('#retry').onclick=()=>openPage()
 }
 let disposePaper
 function stop(){
  pantry?.stop()
  disposePaper?.();disposePaper=null
  cancelAnimationFrame(scanFrame)
  stream?.getTracks().forEach(t=>t.stop())
  stream=null
 }
 function purge(){
  if(typeof paperFlow==='function')paperFlow.reset()
  clearDraft()
 }
 function clearDraft(){
  parked=null
  proof='';draft={};op=''
 }
 function cover(){
  ++generation;stop()
  main.classList.remove('rechecking')
  proof='';user=null;page=''
  main.innerHTML='<p role="status">Đang kiểm tra phiên…</p>'
  return generation
 }
 async function send(path,data,token=csrf,signal){
  const rotating=ramSite&&['/login','/logout','/family/accept'].includes(path)
  const id=rotating?crypto.randomUUID():'',started=generation
  if(ramSite){
   if(waiting()||uncertain)throw Error('Session pending')
   if(rotating){
    channel.postMessage({kind:'changing',id})
    sending=id
   }else if(signal||['/pantry','/bootstrap','/context','/family/roster','/family/guest','/family/preview'].includes(path)){
    signal=signal?AbortSignal.any([signal,reads.signal]):reads.signal
   }
  }
  let confirmed=false
  try{
   const r=await fetch(path,{signal,method:data?'POST':'GET',credentials:'same-origin',redirect:'error',cache:'no-store',
    ...(data?{headers:{'Content-Type':'application/json','X-CSRF':token},body:JSON.stringify(data)}:{})})
   if(!r.headers.get('Content-Type')?.startsWith('application/json'))throw Error()
   const json=await r.json()
   if(!r.ok)throw Error(String(r.status))
   if(rotating){
    if(path!=='/logout'&&(!json.csrf||path==='/family/accept'&&!json.joined))throw Error()
    confirmed=true
   }
   return json
  }finally{
   // Publish exactly once, even if a route change invalidated the original UI callback.
   if(rotating){
    sending=''
    channel.postMessage({kind:confirmed?'changed':'uncertain',id})
    if(started!==generation){
     if(path==='/logout'&&confirmed)checkingOut=false
     settle(confirmed)
    }
   }
  }
 }
 // Only the read-only fence can retry. Never replay a business operation.
 async function verifySession(info,live){
  for(let attempt=0;attempt<2&&live();attempt++){
   const controller=new AbortController()
   const deadline=setTimeout(()=>controller.abort(),2500)
   try{
    const latest=await send('/bootstrap',null,csrf,controller.signal)
    if(!live())return false
    if(latest.csrf!==csrf){changed();return false}
    const fence=await send('/context',{serial:''},latest.csrf,controller.signal)
    if(!live())return false
    if(!/^[a-f0-9]{64}$/.test(info.epoch)||['actor','house','role','epoch'].some(k=>fence[k]!==info[k])){
     changed();return false
    }
    return true
   }catch(e){
    if(!controller.signal.aborted||attempt)throw e
   }finally{clearTimeout(deadline)}
  }
  return false
 }
 function note(msg){
  const a=$('[role=alert]')
  if(a&&a.textContent!==msg){a.textContent=msg;a.scrollIntoView({block:'nearest'})}
 }
 function layout(stage,title,content){
  ++generation;stop();page=stage
  const top=family?family.title(user,stage):user?(user.house===1?'Nhà Lá':'Nhà Sen')+' · '+['','Mai','Lan','Minh','An','Bảo'][user.actor]:'Giấy thử màu'
  main.innerHTML='<div class="bar"><span>'+top+'</span>'+(user?btn('logout','Đăng xuất','text'):'')+'</div>'+
   '<div class="frame"><aside class="'+(sid?'':'hero')+'"><img alt="Ảnh minh họa các loại thực phẩm" src="/food.webp"><section>'+
   (sid?'<strong>Mã trên giấy</strong><code>'+esc(sid)+'</code>':'<p>Quét QR để mở phiếu. Mã dưới lớp che dùng để kích hoạt giấy thử.</p>')+
   '</section></aside><article><h1 tabindex="-1">'+title+'</h1>'+content+'<div role="alert"></div></article></div>'
  $('h1').focus({preventScroll:true});scrollTo(0,0)
  if($('#logout'))$('#logout').onclick=logout
  family?.decorate(stage,user)
 }
 function offline(){
  layout('offline','Chưa kết nối được','<p>Giữ tab này mở và thử lại khi có mạng.</p>'+btn('retry','Thử lại','primary'))
  $('#retry').onclick=()=>openPage()
 }
 async function logout(){
  family?.reset()
  pantry?.clear()
  checkingOut=true
  purge();cover()
  return finishLogout()
 }
 async function finishLogout(){
  const g=generation
  try{
   await send('/logout',{})
   if(g!==generation)return
   csrf='';checkingOut=false;notifyLegacy()
   history.replaceState(null,'','/')
   openPage()
  }catch{
   if(g!==generation)return
   retryLogout()
  }
 }
 function retryLogout(){
   layout('retryLogout','Chưa đăng xuất được','<p>Kết nối lại để kết thúc phiên trên máy chủ.</p>'+btn('retry','Thử đăng xuất lại','primary'))
   $('#retry').onclick=()=>{
    if(waiting())return
    uncertain=false
    if(ramSite)cover()
    finishLogout()
   }
 }
 function move(path,state=null){
  history.pushState(state,'',path)
  openPage()
 }
 function backButton(){
  return btn('back','Mở mã khác','text')
 }
 function back(){
  if(family?.back(page))return
  if(pantry&&user&&(page==='start'&&history.state?.scan||page==='summary'&&history.state?.fromPantry))return history.back()
  if(page==='review'||page==='camera'||page==='paper')history.back()
  else if(sid)move('/')
 }
 function choose(){
  layout('login','Chọn tài khoản thử','<p>Chỉ dùng thông tin giả định. Mã trên giấy sẽ được giữ nguyên.</p>'+
   '<form id="login"><label>Người dùng mẫu<select name="persona">'+Object.entries(people).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+
   '</select></label><button class="primary">Đăng nhập thử</button></form>'+backButton())
  $('#back').onclick=back
  family?.loginCopy()
  $('#login').onsubmit=async e=>{
   e.preventDefault()
   const g=generation
   $('#login button').disabled=true
   try{
    const result=await send('/login',{persona:$('select').value})
    if(g!==generation)return
    purge();csrf=result.csrf
    notifyLegacy()
    openPage()
   }catch{if(g===generation)offline()}
  }
 }
 async function lookup(mode,value,g){
  if(g!==generation)return
  try{
   const out=await send('/lookup',{mode,value})
   if(g!==generation)return
   const path=prefix+out.serial
   if(page==='camera'){history.replaceState(null,'',path);openPage()}
   else move(path)
  }catch(e){
   if(g===generation)note(e.message==='400'?'Chưa nhận ra mã này. Chọn đúng QR trên giấy thử hoặc nhập mã bắt đầu bằng D1.':'Kiểm tra kết nối rồi thử lại.')
  }
 }
 function decode(source){
  const canvas=document.createElement('canvas'),w=source.videoWidth||source.width,h=source.videoHeight||source.height
  const ratio=Math.min(1,1600/Math.max(w,h))
  canvas.width=w*ratio;canvas.height=h*ratio
  const ctx=canvas.getContext('2d')
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  return jsQR(pixels.data,pixels.width,pixels.height)?.data
 }
 async function scanValue(value,g){
  if(!value||!value.startsWith(origin+prefix)||value.length!==origin.length+prefix.length+19){
   note(page==='camera'&&stream?'Chưa đúng QR. Hãy đưa mã trên giấy thử vào khung.':'Chưa nhận ra QR trên giấy thử. Chọn ảnh khác hoặc nhập mã.')
   return
  }
  await lookup('qr',value,g)
 }
 async function camera(){
  history.pushState({camera:true},'','/')
  layout('camera','Quét QR trên giấy','<video autoplay playsinline muted></video>'+btn('cancel','Quay lại nhập mã','text'))
  $('#cancel').onclick=back
  const g=generation
  try{
   const capture=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   if(g!==generation){capture.getTracks().forEach(t=>t.stop());return}
   stream=capture
   const video=$('video')
   video.srcObject=stream;await video.play()
   let last=0,previous='',lastLookup=-Infinity
   async function tick(now){
    if(g!==generation)return
    if(video.readyState>=2&&now-last>220){
     last=now
     const code=decode(video)
     if(code&&(code!==previous||now-lastLookup>=2000)){
      previous=code;lastLookup=now
      await scanValue(code,g)
      if(g!==generation)return
     }
    }
    scanFrame=requestAnimationFrame(tick)
   }
   tick(0)
  }catch{
   if(g===generation)start(true)
  }
 }
 function start(denied=false){
  const lead=denied?'':btn('camera','Quét mã QR','primary')
  layout(denied?'camera':'start','Mở giấy thử','<div class="stack">'+lead+btn('upload','Chọn ảnh QR',denied?'primary':'')+
   '<input id="file" type="file" hidden accept="image/png,image/jpeg,image/webp"></div><hr>'+
   '<form id="manual"><label>Hoặc nhập mã trên giấy<input id="serial" required maxlength="40" autocomplete="off" placeholder="D1-…"></label><button>Mở phiếu</button></form>'+(denied?btn('cancel','Quay lại','text'):''))
  if(pantry&&user&&!denied){
   $('#manual').insertAdjacentHTML('afterend',btn('back','Về tủ','text'))
   $('#back').onclick=back
  }
  $('#manual').onsubmit=e=>{e.preventDefault();lookup('manual',$('#serial').value,generation)}
  if(denied){
   $('.stack').before($('[role=alert]'))
   $('[role=alert]').textContent='Chưa mở được camera. Chọn ảnh QR hoặc nhập mã trên giấy.'
   $('#cancel').onclick=back
  }
  else $('#camera').onclick=camera
  $('#upload').onclick=()=>$('#file').click()
  $('#file').onchange=async e=>{
   const file=e.target.files[0],g=generation
   e.target.value=''
   if(!file)return
   if(file.size>8000000)return note('Chọn ảnh QR nhỏ hơn 8 MB.')
   try{
    const pic=await createImageBitmap(file)
    if(g===generation)scanValue(decode(pic),g)
    pic.close()
   }catch{if(g===generation)note('Không đọc được ảnh. Chọn ảnh khác hoặc nhập mã.')}
  }
 }
 function vnToday(){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
 }
 function input(k,type='text',more=''){
  const day=type==='date'
  if(day)more='aria-describedby="'+k+'Hint"'
  return '<label>'+fields[k]+'<input name="'+k+'" type="'+type+'" maxlength="64" value="'+esc(draft[k])+'" '+more+'>'+
   (day?'<small id="'+k+'Hint" aria-live="polite">Có thể để trống.</small>':'')+'</label>'
 }
 function edit(){
  layout('edit','Gắn giấy với món','<p>Chỉ cần tên món và mã kích hoạt. Bạn có thể bỏ trống thông tin chưa rõ.</p>'+
   '<form id="entry" autocomplete="off">'+input('name','text','required placeholder="Ví dụ: Cá hồi"')+
   '<div class="formgrid">'+input('bought','date')+'<label>'+fields.place+'<select name="place">'+Object.entries(places).map(([v,l])=>'<option value="'+v+'" '+(draft.place===v?'selected':'')+'>'+l+'</option>').join('')+
   '</select></label></div><details><summary>Hạn trên bao bì và thông tin thêm</summary>'+
   '<div class="formgrid">'+input('expiry','date')+input('grams','text','inputmode="numeric" pattern="[1-9][0-9]{0,5}"')+
   input('shop')+input('alias')+'</div></details><hr>'+
   '<label>Mã kích hoạt dưới lớp che<input id="proof" type="password" required maxlength="14" minlength="12" placeholder="12 ký tự" autocomplete="off" spellcheck="false"></label>'+
   '<button class="primary">Xem lại phiếu</button></form>'+backButton())
  $('#back').onclick=back
  const form=$('#entry')
  form.oninput=()=>{
   draft=Object.fromEntries(new FormData(form))
   for(const k of ['bought','expiry']){
    form.elements[k].removeAttribute('aria-invalid')
    $('#'+k+'Hint').textContent=draft[k]?'':'Có thể để trống.'
   }
  }
  function dateError(k,text){
   const field=form.elements[k]
   if(field.closest('details'))$('details').open=true
   field.setAttribute('aria-invalid','true')
   $('#'+k+'Hint').textContent=text
   field.focus()
   field.scrollIntoView({block:'center'})
  }
  form.addEventListener('invalid',e=>{if(e.target.closest('details'))$('details').open=true},true)
  form.onsubmit=e=>{
   e.preventDefault();form.oninput()
   if(!draft.name.trim())return note('Hãy nhập tên món.')
   if(draft.bought>vnToday())return dateError('bought','Chọn ngày hôm nay hoặc ngày đã qua.')
   if(draft.expiry&&draft.expiry<draft.bought)return dateError('expiry','Hạn trên bao bì đang trước ngày mua. Hãy kiểm tra lại.')
   const raw=$('#proof').value
   const code=/^[\x00-\x7f]+$/.test(raw)?raw.toUpperCase():''
   if(!/^(?:[0-9A-TV-Z]{12}|[0-9A-TV-Z]{4}([ -])[0-9A-TV-Z]{4}\1[0-9A-TV-Z]{4})$/.test(code))return note('Nhập đủ 12 ký tự dưới lớp che.')
   proof=code;$('#proof').value=''
   op=op||crypto.randomUUID()
   history.pushState({review:true},'',location.pathname)
   review()
  }
 }
 function details(data){
  return '<dl>'+Object.entries(fields).map(([k,label])=>{
   let value=data[k]
   if(k==='place')value=places[value]
   if(value&&['bought','expiry'].includes(k))value=value.split('-').reverse().join('/')
   return '<div><dt>'+label+'</dt><dd>'+esc(value||'Chưa ghi')+'</dd></div>'
  }).join('')+'</dl>'
 }
 function review(){
  layout('review','Kiểm tra phiếu',details(draft)+'<p class="note">Mỗi giấy chỉ gắn với một món. Hãy kiểm tra đúng món và đúng nhà.</p>'+
    btn('confirm','Kích hoạt giấy thử','primary')+btn('edit','Quay lại sửa mã','text')+'<span class="sr" role="status"></span>')
  $('#edit').onclick=back
  $('#confirm').onclick=async()=>{
   const g=generation,button=$('#confirm')
   if(button.disabled)return
   $('[role=alert]').textContent=''
   button.disabled=true;button.setAttribute('aria-busy','true')
   button.textContent=$('.sr').textContent='Đang kích hoạt…'
   try{
    const receipt=await send('/claim',{serial:sid,op,food:draft,proof})
    if(!receipt.foodId||receipt.op!==op)throw Error()
    if(g===generation)openPage()
   }catch(e){
    if(g!==generation)return
    button.disabled=false;button.removeAttribute('aria-busy')
    button.textContent='Kích hoạt giấy thử';$('.sr').textContent=''
    if(e.message==='400'){
     try{await send('/context',{serial:''})}
     catch{if(g===generation)openPage();return}
     if(g===generation)note('Chưa kích hoạt được. Kiểm tra mã trên giấy. Chọn “Quay lại sửa mã” để nhập lại mã dưới lớp che.')
    }else note('Chưa nhận được xác nhận. Khi có mạng, bấm lại để kiểm tra cùng phiếu.')
   }
  }
 }
 function interruption(){
  if(waiting()){
   main.innerHTML='<p role="status">Đang chờ xác nhận thay đổi tài khoản. Tủ sẽ được ẩn trong lúc chờ.</p>'
   return
  }
  main.innerHTML='<article><h1>Chưa xác nhận thay đổi</h1><p>Kiểm tra lại phiên trước khi mở tủ.</p>'+
   btn('resumeSession','Kiểm tra lại tài khoản','primary')+'</article>'
  $('#resumeSession').onclick=()=>{
   if(waiting()||!uncertain)return
   uncertain=false
   openPage()
  }
 }
 function interrupt(){
  // Do not reset the sign-out retry or a submitted claim/seal on an unconfirmed intent.
  if(user&&sid&&(page==='edit'||page==='review')){
   parked={epoch:user.epoch,sid,route:location.href,stage:page,code:$('#proof')?.value??proof}
  }
  reads.abort();reads=new AbortController()
  cover()
  interruption()
 }
 async function openPage(){
  const g=cover(),route=location.href
  if(waiting())return interruption()
  if(checkingOut)return ramSite?retryLogout():finishLogout()
  if(parked&&parked.route!==route)clearDraft()
  if(uncertain)return interruption()
  const next=location.pathname.startsWith(prefix)?location.pathname.slice(prefix.length):''
  // Pantry navigation clears proof and form, not an unconfirmed seal in this epoch.
  if(next!==sid){
   if(pantry)clearDraft()
   else purge()
  }
  sid=next
  if(location.hash||location.search||location.href!==location.origin+location.pathname||
     (location.pathname!=='/'&&!next)){
   purge();sid='';start();note('Liên kết không đúng. Hãy mở mã in trên giấy.');return
  }
  try{
   const init=await send('/bootstrap')
   if(g!==generation)return
   if(csrf!==init.csrf){pantry?.clear();purge()}
   csrf=init.csrf
   if(sid){
    const status=await send(prefix+sid)
    if(g!==generation)return
    if(!status.message.startsWith('Mã thử đã được phát hành')){
     purge();sid='';start();note(status.message);return
    }
   }
   const info=await send('/context',{serial:sid})
   if(g!==generation)return
   // Fence a delayed summary against the live session and grant before paint.
   if(!await verifySession(info,()=>g===generation&&route===location.href)||g!==generation||route!==location.href)return
   if(pantry&&document.hidden)return
   if(pantry?.accept(info.epoch))purge()
   if(parked&&(parked.epoch!==info.epoch||parked.sid!==sid))clearDraft()
   user=info
   if(family?.member(info))return
   if(!sid)return pantry&&!history.state?.scan&&!history.state?.camera?pantry.show(info):start()
   if(info.food){
    clearDraft()
    if(typeof paperFlow==='function'){
     let priority=''
     if(pantry){
      const data=await pantry.read({query:sid,status:'all',storage:'all'},info,()=>g===generation&&route===location.href&&!document.hidden)
      if(!data)return
      const item=data.items.find(r=>r.first_serial===sid)
      if(!item||!!item.observation!==!!info.observation)return offline()
      priority=pantry.detail(item,data.day)
     }
     paperFlow(info,sid,{layout,details,back,btn,esc,send,openPage,note,$,
      cleanup(fn){disposePaper=fn},current(){return generation}})
     if(pantry){
      $('h1').insertAdjacentHTML('afterend',priority)
      if($('#read'))$('#read').textContent='Đọc ô màu'
      if($('#back'))$('#back').textContent='Về tủ'
     }
     return
    }
    layout('summary','Giấy đã gắn với món',details(info.food)+backButton())
   }else if(info.role==='viewer'){
    layout('viewer','Chưa có phiếu trong nhà','<p>Bạn chỉ có quyền xem. Hãy nhờ người quản lý kích hoạt giấy thử.</p>'+backButton())
   }else{
    const resume=parked
    parked=null
    if(resume?.stage==='review'){proof=resume.code;return review()}
    edit()
    if(resume)$('#proof').value=resume.code
    return
   }
   $('#back').onclick=back
  }catch(e){
   if(g!==generation)return
   if(pantry&&['403','400'].includes(e.message))return changed()
   if(e.message==='401'){
    pantry?.clear()
    purge()
    if(family&&await family.anonymous(g))return
    if(g===generation)sid?choose():start()
   }
   else offline()
  }
 }
 function settle(confirmed){
  if(!confirmed)uncertain=true
  if(waiting())return interruption()
  if(confirmed){pantry?.clear();family?.reset();purge()}
  if(checkingOut)return retryLogout()
  if(uncertain)return interruption()
  if(!document.hidden)openPage()
 }
 channel.onmessage=e=>{
  if(ramSite){
   // Older tabs may invalidate a lease, but cannot acknowledge any request.
   if(e.data==='changed'&&!waiting()&&!uncertain){
    uncertain=true;return interrupt()
   }
   const {kind,id}=e.data||{}
   if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)||id===sending)return
   if(kind==='changing'){
    if(pending.has(id))return
    pending.add(id)
    return interrupt()
   }
   if(kind!=='changed'&&kind!=='uncertain')return
   if(pending.delete(id))return settle(kind==='changed')
   // A late tab may have missed the intent. Invalidate, never acknowledge a different ID.
   uncertain=true
   interrupt()
   return
  }
  pantry?.clear();family?.reset();purge();checkingOut=false;cover()
  if(!document.hidden)openPage()
 }
 addEventListener('pagehide',()=>{if(parked)clearDraft();family?.reset();cover()})
 addEventListener('pageshow',()=>openPage())
 addEventListener('popstate',()=>openPage())
 addEventListener('hashchange',()=>openPage())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cover();else openPage()})
 if(family){
  addEventListener('blur',()=>{
   if(pantry&&(main.classList.contains('pantry')||page==='summary'||!page)){
    cover();main.classList.add('rechecking');return
   }
   if(user||page==='family')main.classList.add('rechecking')})
  addEventListener('focus',async()=>{
   if(document.hidden||!main.classList.contains('rechecking'))return
   if(!user||['summary','family','start','viewer'].includes(page))return openPage()
   const g=generation,epoch=user.epoch
   try{
    const check=await send('/context',{serial:''})
    if(g===generation&&check.epoch===epoch){main.classList.remove('rechecking');return}
   }catch{}
   if(g===generation)openPage()
  })
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape')back()})
})()
