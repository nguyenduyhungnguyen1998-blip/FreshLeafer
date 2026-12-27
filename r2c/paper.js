import {tones,names,hueFamily,extractColor} from './reader.mjs'

// Tab RAM only. Store the exact retry body and attempt count, never the reader or pixels.
const pending=new Map()
paperFlow.reset=()=>pending.clear()
export function awaitingSeal(serial,epoch,saved){
 if(saved)pending.delete(serial)
 return pending.get(serial)?.body.epoch===epoch
}

export function savedTime(value){
 const parts=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hourCycle:'h23',
  hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(new Date(value))
 const t=Object.fromEntries(parts.map(p=>[p.type,p.value]))
 return 'Lưu lúc '+t.hour+':'+t.minute+' · '+t.day+'/'+t.month+'/'+t.year
}

function color({source,hex}){
 const name=source==='manual'?names[tones.indexOf(hex.toLowerCase())]:hueFamily(hex)
 return '<div class="reading"><i></i><div><strong>'+name+'</strong><br>'+
  (source==='manual'?'Bạn tự chọn':'Từ ảnh bạn chọn')+'</div></div>'
}

export function paperFlow(info,serial,{layout,details,back,btn,esc,send,openPage,note,$,cleanup,current}){
 const name=esc(info.food.name),saved=info.observation
 const waiting=awaitingSeal(serial,info.epoch,saved)
 const cancel=btn('abort','Quay lại','text')
 const limit='Màu giấy không cho biết món còn tươi hay an toàn để ăn.'
 const upload='<input type="file" id="image" accept="image/jpeg,image/png,image/webp,image/avif,image/bmp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.avif,.bmp,.heic,.heif" hidden>'
 const intro='<p class="dish">'+name+'</p>'
 function summary(){
  if(waiting){
   const task=pending.get(serial)
   layout('summary',name,'<p role="status">Chờ xác nhận lưu màu</p>'+
    '<p>Quay lại không hủy lần lưu. Kiểm tra phiếu trước khi thử lại.</p>'+
    btn('checkSeal','Kiểm tra phiếu','primary')+
    btn('retrySeal','Xem lại màu đã gửi','text')+
    details(info.food)+btn('back','Mở mã khác','text'))
   $('#checkSeal').onclick=()=>openPage()
   $('#retrySeal').onclick=()=>{
    history.pushState({paper:true},'',location.pathname)
    review(task.body,task)
   }
   $('#back').onclick=back
   return
  }
  const action=info.role==='viewer'?'<p>Nhà mình chưa lưu màu giấy thử.</p>':btn('read','Đọc ô đổi màu','primary')
  const state=saved?'<p class="state">Đã lưu · Màu giấy ghi nhận</p>'+color(saved)+'<p id="savedTime">'+savedTime(saved.saved_at)+'</p><p>'+limit+'</p>':
   '<p class="state">Đã kích hoạt · Chưa đọc màu</p>'+action
  layout('summary',name,state+details(info.food)+btn('back','Mở mã khác','text'))
  if(saved)$('.reading i').style.backgroundColor=saved.hex
  if($('#read'))$('#read').onclick=()=>{
   history.pushState({paper:true},'',location.pathname)
   choose()
  }
  $('#back').onclick=back
 }
 function screen(title,content){
  layout('paper',title,intro+content)
  if($('#abort'))$('#abort').onclick=back
  const turn=current(),url=location.href
  return ()=>current()===turn&&location.href===url&&!document.hidden
 }
 function choose(){
  const alive=screen('Đọc ô đổi màu','<p>Chụp gần ô màu trên giấy, tránh bóng và ánh sáng chói.</p>'+
   '<div class="stack">'+btn('shoot','Chụp ô màu','primary')+btn('choose','Chọn ảnh có sẵn')+
   btn('manualColor','Tự chọn màu')+upload+'</div>'+btn('unknown','Không rõ màu','text'))
  $('#shoot').onclick=camera
  $('#manualColor').onclick=manual
  $('#unknown').onclick=back
  picker(alive)
 }
 function manual(){
  screen('Tự chọn màu','<p>Chọn màu gần nhất với ô trên giấy thử.</p><div class="stack">'+
   names.slice(1).map((n,i)=>btn('tone'+i,'<i></i>'+n,'tone')).join('')+'</div>'+
   btn('unknown','Không rõ màu','text')+btn('again','Chọn cách khác','text'))
  document.querySelectorAll('.tone').forEach((el,i)=>{
   const hex=tones[i+1].toUpperCase()
   el.querySelector('i').style.backgroundColor=hex
   el.onclick=()=>review({source:'manual',hex})
  })
  $('#unknown').onclick=back
  $('#again').onclick=choose
 }
 function picker(alive){
  let job=0
  const file=$('#image')
  $('#choose').onclick=()=>file.click()
  file.onchange=async()=>{
   const input=file.files[0]
   file.value=''
   if(!input)return
   const id=++job
   file.disabled=true
   if($('#use')){
    $('#use').disabled=true
    $('#use').onclick=null
    $('#observed').textContent='Chọn lại vùng màu nếu tiếp tục dùng ảnh này.'
   }
   let bitmap
   try{
    if(!input.size||input.size>16*1024*1024)return note('Chọn ảnh có dữ liệu, tối đa 16 MB.')
    const type=input.type.toLowerCase()
    if(!/^image\/(jpeg|jpg|pjpeg|png|webp|heic|heif|avif|bmp)$/.test(type)&&
     !((!type||type==='application/octet-stream')&&/\.(jpe?g|png|webp|avif|heic|heif|bmp)$/i.test(input.name)))
     return note('Không mở được loại ảnh này. Hãy chọn ảnh khác.')
    bitmap=await createImageBitmap(input)
    if(alive()&&job===id)aim(bitmap,bitmap.width,bitmap.height)
   }catch{
    if(alive()&&job===id)note('Không mở được ảnh. Chọn ảnh JPEG, PNG hoặc WebP tối đa 16 MB.')
   }finally{file.disabled=false;bitmap?.close()}
  }
 }
 async function camera(){
  const alive=screen('Chụp ô màu','<video muted playsinline autoplay></video>'+btn('snap','Chụp ảnh','primary')+cancel)
  const video=$('video'),snap=$('#snap')
  snap.disabled=true
  let media
  function release(){
   media?.getTracks().forEach(t=>t.stop())
   video.srcObject=null
  }
  cleanup(release)
  try{
   media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   if(!alive())return release()
   video.srcObject=media
   await video.play()
   if(!alive())return release()
   snap.disabled=false
   snap.onclick=()=>aim(video,video.videoWidth,video.videoHeight)
  }catch{
   release()
   if(alive()){choose();note('Chưa mở được camera. Chọn ảnh có sẵn hoặc tự chọn màu.')}
  }
 }
 function aim(image,width,height){
  function rejectImage(message){
   if($('video'))choose()
   note(message)
  }
  if(Math.min(width,height)<48)return rejectImage('Ảnh quá nhỏ để đọc màu. Hãy chọn ảnh lớn hơn.')
  const scale=Math.min(1,1400/Math.max(width,height))
  const w=Math.round(width*scale),h=Math.round(height*scale)
  if(Math.min(w,h)<48||Math.max(w,h)>6*Math.min(w,h))
   return rejectImage('Ảnh quá hẹp. Hãy cắt quanh giấy thử.')
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0,w,h)
  const alive=screen('Chọn ô đổi màu','<div class="guide">Chạm giữa ô màu. Kéo vòng hoặc dùng phím mũi tên.'+
   '<div id="lens" hidden><canvas width="168" height="168"></canvas></div></div>'+
   '<div id="aim"><span id="ring" hidden></span></div><div id="observed" role="status">Chưa chọn vùng màu.</div>'+
   btn('use','Xem lại màu','primary')+'<div class="row">'+btn('choose','Đổi ảnh','text')+cancel+'</div>'+upload)
  const box=$('#aim'),ring=$('#ring'),lens=$('#lens'),out=$('#observed'),use=$('#use')
  const zoom=$('#lens canvas').getContext('2d')
  let drag=null,tick=0,latest=null
  function cancelDrag(){
   if(tick)cancelAnimationFrame(tick)
   tick=0;drag=null;latest=null
  }
  cleanup(()=>{cancelDrag();canvas.width=0;zoom.canvas.width=0})
  box.style.width='min(100%, '+(39*w/h)+'vh)'
  canvas.tabIndex=0
  canvas.setAttribute('aria-label','Vùng chọn màu. Nhấn Enter để đọc ở giữa ảnh hoặc dùng các phím mũi tên.')
  box.prepend(canvas)
  picker(alive)
  use.disabled=true
  const r=Math.max(3,Math.round(Math.min(w,h)*.025)),d=r*2+1
  let x=w/2,y=h/2
  function sample(a,b){
   if(!alive()||$('#image').disabled)return
   $('[role=alert]').textContent=''
   x=Math.max(r,Math.min(w-r-1,Math.round(a)))
   y=Math.max(r,Math.min(h-r-1,Math.round(b)))
   const pixels=ctx.getImageData(x-r,y-r,d,d).data
   let n=0
   for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    if(i*i+j*j>r*r)continue
    const start=((j+r)*d+i+r)*4
    for(let k=0;k<4;k++)pixels[n++]=pixels[start+k]
   }
   const result=extractColor(pixels.subarray(0,n))
   ring.hidden=lens.hidden=false
   Object.assign(ring.style,{left:100*(x+.5)/w+'%',top:100*(y+.5)/h+'%',width:100*d/w+'%',height:100*d/h+'%'})
   const span=d*2.5
   zoom.fillStyle='#15382f';zoom.fillRect(0,0,168,168)
   zoom.drawImage(canvas,x+.5-span/2,y+.5-span/2,span,span,0,0,168,168)
   use.disabled=!result.hex
   out.textContent=result.error||'Màu đã chọn · '+hueFamily(result.hex)
   use.onclick=result.hex?()=>review({source:'photo',hex:result.hex}):null
  }
  function point(e){
   const rect=canvas.getBoundingClientRect()
   sample((e.clientX-rect.left)*w/rect.width,(e.clientY-rect.top)*h/rect.height)
  }
  canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||drag!==null)return
   drag=e.pointerId
   try{canvas.setPointerCapture(drag)}catch{}
   point(e)
  }
  canvas.onpointermove=e=>{
   if(e.pointerId!==drag)return
   latest=e
   if(!tick)tick=requestAnimationFrame(()=>{
    tick=0
    if(latest)point(latest)
    latest=null
   })
  }
  canvas.onpointerup=e=>{
   if(e.pointerId!==drag)return
   cancelDrag()
   point(e)
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(drag===e.pointerId)cancelDrag()
  }
  canvas.onkeydown=e=>{
   const step=e.shiftKey?r:1
   const v={ArrowRight:[step,0],ArrowLeft:[-step,0],ArrowUp:[0,-step],ArrowDown:[0,step],Enter:[0,0]}[e.key]
   if(v){e.preventDefault();cancelDrag();sample(x+v[0],y+v[1])}
  }
 }
 function review(value,retry=null){
  const body=retry?.body||{serial,op:crypto.randomUUID(),epoch:info.epoch,...value}
  const task=retry||{body,attempt:0}
  const alive=screen('Màu giấy ghi nhận',color(value)+'<p class="note">Chỉ lưu một lần, không thể sửa. '+limit+'</p>'+
   btn('seal','Lưu màu giấy thử','primary')+'<span class="sr" role="status"></span>'+
   '<div class="row">'+btn('again','Chọn lại','text')+cancel+'</div>')
  $('.reading i').style.backgroundColor=value.hex
  $('#again').onclick=choose
  if(retry){$('#again').disabled=true;$('#seal').textContent='Thử lưu lại cùng màu'}
  const save=$('#seal'),status=$('.sr')
  save.onclick=async()=>{
   if(!alive()||save.disabled)return
   $('[role=alert]').textContent=''
   const attempt=++task.attempt
   pending.set(serial,task)
   save.disabled=$('#again').disabled=true
   save.textContent=status.textContent='Đang lưu màu…'
   save.setAttribute('aria-busy','true')
   try{
    const response=await send('/seal',body)
    if(!response.observationId||response.op!==body.op)throw Error()
    if(pending.get(serial)===task&&alive())openPage()
   }catch(error){
    if(pending.get(serial)!==task||attempt!==task.attempt)return
    const denied=error.message==='400'||error.message==='401'
    if(denied&&attempt===1)pending.delete(serial)
    if(!alive())return
    if(denied)return openPage()
    save.disabled=false
    save.removeAttribute('aria-busy')
    save.textContent='Kiểm tra và thử lại'
    status.textContent=''
    note('Chưa nhận được xác nhận. Khi có mạng, hãy thử lại với cùng màu này.')
   }
  }
 }
 summary()
}
