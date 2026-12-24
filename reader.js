// Keep one downsized image in memory only for the active reading.
let measurement=null,photoJob=0,revokePhoto=null,candidate=null,activePhoto=null
function discardPhoto(){
 photoJob++;candidate=null
 if(revokePhoto)revokePhoto()
 revokePhoto=null
}
function choosePhoto(camera){
 const input=document.createElement('input')
 input.type='file';input.accept='image/*'
 if(locked)return
 if(camera)input.setAttribute('capture','environment')
 const activeTag=tag,job=photoJob
 input.onchange=()=>{
  const f=input.files[0]
  if(f&&job===photoJob&&tag===activeTag&&personal&&index>=0&&!packages[index].result)readImage(f)
 }
 input.click()
}
// Descriptive hue families only. Not a strip calibration or a freshness scale.
function hueFamily(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16))
 const max=Math.max(r,g,b),min=Math.min(r,g,b),range=max-min
 if(max<32)return 'Đen'
 if(range<14||range/max<.09)return min>225?'Trắng':'Xám'
 const h=((max===r?(g-b)/range:max===g?2+(b-r)/range:4+(r-g)/range)*60+360)%360
 if(h<15||h>=345)return min>110?'Hồng':'Đỏ'
 if(h<45)return max<165?'Nâu':'Cam'
 if(h<70)return 'Vàng'
 if(h<160)return 'Xanh lá'
 if(h<195)return 'Xanh ngọc'
 if(h<255)return 'Xanh dương'
 if(h<305)return 'Tím'
 return 'Hồng'
}
function extractColor(pixels){
 const channels=[[],[],[]]
 let white=0,black=0
 for(let j=0;j<pixels.length;j+=4){
  if(pixels[j+3]<240)continue
  if(Math.min(pixels[j],pixels[j+1],pixels[j+2])>244)white++
  if(Math.max(pixels[j],pixels[j+1],pixels[j+2])<25)black++
  for(let k=0;k<3;k++)channels[k].push(pixels[j+k])
 }
 const n=channels[0].length
 if(n<25||n<pixels.length*.20||white>n*.18||black>n*.18){
  if(n<25)return {reason:'count',error:'Quá ít điểm màu. Kéo vòng vào giữa ô hoặc đổi ảnh.'}
  if(n<pixels.length*.20)return {reason:'fraction',error:'Vùng này có phần trong suốt. Kéo vòng sang phần có màu.'}
  if(white>n*.18&&black>n*.18)return {reason:'both',error:'Có cả vùng rất sáng và rất tối. Chọn chỗ sáng đều hơn.'}
  if(white>n*.18)return {reason:'bright',error:'Vùng này rất sáng. Kéo vòng sang chỗ ít sáng hơn.'}
  return {reason:'dark',error:'Vùng này rất tối. Chọn chỗ sáng hơn hoặc chụp lại.'}
 }
 channels.forEach(a=>a.sort((a,b)=>a-b))
 if(channels.some(a=>a[Math.floor(n*.9)]-a[Math.floor(n*.1)]>55))return {reason:'spread',error:'Chỗ này có nhiều màu. Hãy chạm vào giữa ô đổi màu, tránh viền và chữ.'}
 return {hex:'#'+channels.map(a=>a[Math.floor(n/2)].toString(16).padStart(2,'0')).join('').toUpperCase()}
}
function readImage(file){
 const previous=$('#aim')
 discardPhoto()
 const job=photoJob
 function fail(reason){
  if(job!==photoJob)return
  if(revokePhoto)revokePhoto()
  revokePhoto=null
  const text=reason+' Hãy chọn JPEG, PNG hoặc WebP, tối đa 16 MB.'
  if(previous){
   $('#observed').textContent=reason+' Chạm lại ảnh cũ hoặc đổi ảnh.'
   $('#observed').classList.add('invalid')
   $('[data-act="takeColor"]').disabled=true
   return
  }
  pop('<div role="dialog" aria-modal="true" class="popup"><h2>Chưa dùng được ảnh này</h2><p class="muted">'+text+'</p>'+btn('uploadReal','Chọn ảnh khác')+btn('cancel','Quay lại','textbtn')+'</div>')
 }
 if(previous){
  $('#observed').textContent='Đang mở ảnh…'
  $('[data-act="takeColor"]').disabled=true
 }else pop('<div class="popup" role="dialog" aria-modal="true"><h2>Đang mở ảnh…</h2>'+btn('cancel','Hủy','textbtn')+'</div>')
 if(!file.size)return fail('Ảnh này không có dữ liệu.')
 if(file.size>16*1024*1024)return fail('Ảnh lớn hơn 16 MB.')
 const type=(file.type||'').toLowerCase()
 if(!/^image\/(jpeg|jpg|pjpeg|png|webp|heic|heif|avif|bmp)$/.test(type)&&
 !((!type||type==='application/octet-stream')&&/\.(jpe?g|png|webp|avif|heic|heif|bmp)$/i.test(file.name||'')))return fail('Freshleaf chưa mở được loại ảnh này.')
 const img=new Image(),url=URL.createObjectURL(file)
 revokePhoto=()=>URL.revokeObjectURL(url)
 img.onerror=()=>fail('Máy chưa mở được ảnh này.')
 img.onload=()=>{
  if(job!==photoJob)return
  revokePhoto();revokePhoto=null
  if(Math.min(img.naturalWidth,img.naturalHeight)<48)return fail('Ảnh quá nhỏ để đọc màu.')
  const ratio=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight))
  const w=Math.round(img.naturalWidth*ratio),h=Math.round(img.naturalHeight*ratio)
  if(Math.min(w,h)<48||Math.max(w,h)>6*Math.min(w,h))return fail('Ảnh quá hẹp. Hãy cắt quanh giấy thử.')
  try{
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(img,0,0,w,h)
   editPhoto(canvas)
  }catch{fail('Không xử lý được ảnh.')}
 }
 img.src=url
}
function editPhoto(canvas){
 candidate=null
 pop(`<div class="popup read52" role="dialog" aria-modal="true" aria-label="Chọn vùng đo">
  <div class="readHead"><div id="lens" hidden><canvas width="168" height="168"></canvas><i></i></div><div class="cap">${tag} · ${esc(foods[index][0])}</div><h2>Chọn ô đổi màu</h2>
  ${inlineGuide('Chạm giữa ô màu, tránh viền.',matchMedia('(pointer:coarse)').matches?'Kéo vòng tránh chữ và chỗ lóa.':matchMedia('(max-height:660px)').matches?'Mũi tên di chuyển. Enter đọc.':'Nhấn phím mũi tên để dịch vòng. Giữ Shift để đi xa hơn. Nhấn Enter để đọc màu.')}</div>
  <div id="aim"><span id="ring"></span></div>
  <div id="observed" role="status" class="note">Chạm vào ảnh để xem kính lúp.</div>
  ${colorLimit()}<button data-act="takeColor" class="mainbutton" disabled>Dùng màu này</button>
  <div class="photoActions">${btn('uploadReal','Đổi ảnh','outline')}${btn('cancel','Quay lại','textbtn')}</div></div>`)
 const aim=$('#aim'),ring=$('#ring'),lens=$('#lens'),out=$('#observed'),accept=$('[data-act="takeColor"]')
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d',{willReadFrequently:true})
 const zoom=lens.querySelector('canvas').getContext('2d')
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Ảnh của bạn. Kéo vòng tránh viền, chữ và chỗ lóa. Mũi tên di chuyển vòng. Giữ Shift để đi xa hơn. Nhấn Enter để đọc màu ở vị trí hiện tại, ban đầu là giữa ảnh.')
 canvas.className='sourcePhoto'
 aim.prepend(canvas)
 aim.style.width='min(100%, '+Math.round(39*w/h*100)/100+'vh)'
 const radius=Math.max(3,Math.round(Math.min(w,h)*.025))
 let x=w/2,y=h/2,tick=0,drag=null
 function sample(a,b){
  if(locked||revokePhoto||!aim.isConnected)return
  x=Math.max(radius,Math.min(w-radius-1,Math.round(a)))
  y=Math.max(radius,Math.min(h-radius-1,Math.round(b)))
  const d=2*radius+1
  const pixels=ctx.getImageData(x-radius,y-radius,d,d).data
  let size=0
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   if(i*i+j*j>radius*radius)continue
   const src=((j+radius)*d+i+radius)*4
   for(let k=0;k<4;k++)pixels[size++]=pixels[src+k]
  }
  const result=extractColor(pixels.subarray(0,size))
  candidate=result.hex||null
  const fx=(x+.5)/w,fy=(y+.5)/h
  ring.style.cssText='display:block;left:'+100*fx+'%;top:'+100*fy+'%;width:'+100*d/w+'%;height:'+100*d/h+'%'
  lens.hidden=false
  const span=d*2.5
  zoom.fillStyle='#15382f';zoom.fillRect(0,0,168,168)
  zoom.drawImage(canvas,x+.5-span/2,y+.5-span/2,span,span,0,0,168,168)
  out.classList.toggle('invalid',!candidate)
  out.innerHTML=result.error||dot(candidate)+'<b>'+hueFamily(candidate)+'</b> · '+candidate+' · Màu ước tính'
  accept.disabled=!candidate
 }
 function move(e,now){
  const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)*w/r.width,b=(e.clientY-r.top)*h/r.height
  cancelAnimationFrame(tick)
  if(now)sample(a,b)
  else tick=requestAnimationFrame(()=>sample(a,b))
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||locked)return
  drag=e.pointerId
  try{canvas.setPointerCapture(drag)}catch{}
  move(e,true)
 }
 canvas.onpointermove=e=>{if(drag===e.pointerId)move(e,false)}
 canvas.onpointerup=e=>{if(drag===e.pointerId){drag=null;move(e,true)}}
 canvas.onpointercancel=()=>{cancelAnimationFrame(tick);drag=null}
 canvas.onclick=e=>{if(!e.detail||!window.PointerEvent)move(e,true)}
 canvas.onkeydown=e=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,0]}[e.key]
  if(dir){e.preventDefault();const step=e.shiftKey?radius:1;sample(x+dir[0]*step,y+dir[1]*step)}
 }
 // Observe startup briefly without running a ticker on a still image.
 if(!lightMode()&&prefs.level==='auto'){
  const frames=[]
  let last=0
  requestAnimationFrame(function measure(t){
   if(!aim.isConnected||lightMode()||document.hidden)return
   if(last)frames.push(t-last)
   last=t
   if(frames.length<12)requestAnimationFrame(measure)
   else evaluateFrames(frames)
  })
 }
 canvas.focus({preventScroll:true})
}
function takeColor(e){
 if(!candidate||locked||revokePhoto)return
 locked=true
 const canvas=$('#aim .sourcePhoto'),ring=$('#ring')
 $('#aim').classList.add('accepted')
 $('[data-act="takeColor"]').disabled=true
 $('#observed').textContent='✓ Đã chọn '+hueFamily(candidate)+' · '+candidate
 if(!lightMode()&&prefs.buzz&&e.isTrusted&&navigator.vibrate)try{navigator.vibrate(30)}catch{}
 timer=setTimeout(()=>{
  const box=canvas.getBoundingClientRect(),point=ring.getBoundingClientRect()
  canvas.selection={left:ring.style.left,top:ring.style.top,width:ring.style.width,height:ring.style.height}
  activePhoto=canvas;measurement=candidate
  result(0,'Ảnh của bạn')
  flyPhoto(box,point)
 },lightMode()?60:200)
}
function mountPhoto(){
 if(!personal||!activePhoto||!measurement||mode!=='result')return
 const holder=$('.picture')
 holder.classList.add('chosenPhoto')
 activePhoto.className='customerImage'
 activePhoto.removeAttribute('tabindex')
 activePhoto.setAttribute('aria-label','Ảnh vừa chọn · chỉ xem trước')
 activePhoto.onpointerdown=activePhoto.onpointermove=activePhoto.onpointerup=activePhoto.onclick=activePhoto.onkeydown=null
 activePhoto.onpointercancel=null
 const preview=document.createElement('div')
 preview.className='roiPreview'
 preview.style.setProperty('--ratio',activePhoto.width/activePhoto.height)
 const marker=document.createElement('span')
 Object.assign(marker.style,activePhoto.selection)
 preview.append(activePhoto,marker)
 holder.textContent='';holder.appendChild(preview)
}
function flyPhoto(box,point){
 const photo=activePhoto,chip=$('.resultcard i'),row=$('.comparison .on')
 if(lightMode()||!photo?.isConnected||!photo.animate||!chip||!row)return
 const dest=photo.getBoundingClientRect(),end=chip.getBoundingClientRect()
 if(!dest.width||!end.width)return
 const relative=(a,b)=>'translate('+(a.left+a.width/2-b.left-b.width/2)+'px,'+(a.top+a.height/2-b.top-b.height/2)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')'
 const anim=(el,frames,duration,delay=0)=>el.animate(frames,{duration,delay,easing:'cubic-bezier(.22,.8,.2,1)',fill:'backwards'})
 document.body.classList.add('inflight')
 const effects=[
  anim(photo,[{transform:relative(box,dest)},{transform:'none'}],320),
  anim(chip,[{transform:relative(point,end),borderRadius:'50%'},{transform:'none',borderRadius:'14px'}],340),
  anim(row,[{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],250,230)
 ]
 const timeout=setTimeout(endMotion,630)
 stopFlight=()=>{stopFlight=null;clearTimeout(timeout);effects.forEach(a=>a.cancel());document.body.classList.remove('inflight')}
 effects[2].onfinish=stopFlight
}
