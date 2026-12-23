// Read a small region selected by the user. These are image-quality checks only.
let measurement=null,photoJob=0,revokePhoto=null,candidate=null
function discardPhoto(){
 photoJob++;candidate=null
 if(revokePhoto)revokePhoto()
 revokePhoto=null
}
function choosePhoto(camera){
 // Keep the current preview when the system picker is cancelled.
 if(!document.querySelector('#aim'))closePop()
 const input=document.createElement('input')
 input.type='file';input.accept='image/*'
 if(camera)input.setAttribute('capture','environment')
 const activeTag=tag
 input.onchange=()=>{
  const f=input.files[0]
  if(f&&tag===activeTag&&personal&&index>=0&&!packages[index].result){
   closePop()
   readImage(f)
  }
 }
 input.click()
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
 if(n<25||white>n*.18||black>n*.18)return {error:'Vùng quá sáng, tối hoặc trong suốt. Đổi góc chụp hoặc chọn vùng khác.'}
 channels.forEach(a=>a.sort((a,b)=>a-b))
 if(channels.some(a=>a[Math.floor(n*.9)]-a[Math.floor(n*.1)]>55))return {error:'Vùng có nhiều màu. Chạm vào giữa phần đổi màu, tránh viền và chữ.'}
 return {hex:'#'+channels.map(a=>a[Math.floor(n/2)].toString(16).padStart(2,'0')).join('').toUpperCase()}
}
function readImage(file){
 discardPhoto()
 const job=photoJob
 const fail=()=>{if(job===photoJob)pop('<div role="dialog" aria-modal="true" class="popup"><h2>Chưa mở được ảnh</h2><p class="muted">Hãy chọn ảnh JPG hoặc PNG rõ nét, dưới 16 MB.</p>'+btn('uploadReal','Chọn ảnh khác')+btn('cancel','Quay lại','textbtn')+'</div>')}
 if(file.size>16*1024*1024||!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))return fail()
 pop('<div class="popup" role="dialog" aria-modal="true"><h2>Đang mở ảnh…</h2>'+btn('cancel','Hủy','textbtn')+'</div>')
 const img=new Image(),url=URL.createObjectURL(file)
 revokePhoto=()=>URL.revokeObjectURL(url)
 img.onerror=fail
 img.onload=()=>{
  URL.revokeObjectURL(url)
  if(job!==photoJob)return
  if(Math.min(img.width,img.height)<48)return fail()
  try{
   pop(`<div class="popup read52" role="dialog" aria-modal="true" aria-label="Chọn màu trên ảnh">
    <div class="cap">${tag} · ${esc(foods[index][0])}</div><h2>Chạm vào ô màu</h2>
    <p class="muted">Chọn giữa vùng giấy đổi màu. Tránh mã QR, mép giấy và nền.</p>
    <div id="aim"><canvas tabindex="0" aria-label="Ảnh giấy thử. Dùng phím mũi tên để chọn vùng."></canvas><i class="beam"></i><span id="ring"></span></div>
    <div role="status" id="observed" class="note">Chưa chọn điểm đo.</div>
    <button data-act="takeColor" class="mainbutton" disabled>Xác nhận vùng đo</button>
    ${btn('uploadReal','Đổi ảnh','outline')}${btn('cancel','Quay lại','textbtn')}</div>`)
   const canvas=$('#aim canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
   const ratio=Math.min(1,1400/Math.max(img.width,img.height))
   const w=canvas.width=Math.round(img.width*ratio),h=canvas.height=Math.round(img.height*ratio)
   ctx.drawImage(img,0,0,w,h)
   const radius=Math.max(3,Math.round(Math.min(w,h)*.025))
   let x=w/2,y=h/2
   function sample(a,b){
    if(locked)return
    $('#aim').classList.add("focused")
    x=Math.max(radius,Math.min(w-radius-1,Math.round(a)))
    y=Math.max(radius,Math.min(h-radius-1,Math.round(b)))
    const result=extractColor(ctx.getImageData(x-radius,y-radius,2*radius+1,2*radius+1).data)
    candidate=result.hex||null
    $('#ring').style.cssText='display:block;left:'+100*x/w+'%;top:'+100*y/h+'%;width:'+200*radius/w+'%;height:'+200*radius/h+'%'
    $('#observed').innerHTML=result.error||dot(candidate)+'Màu ảnh '+candidate+' · Chưa lưu'
    $('[data-act="takeColor"]').disabled=!candidate
   }
   canvas.onclick=e=>{const r=canvas.getBoundingClientRect();sample((e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height)}
   canvas.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,0]}[e.key]
    if(d){e.preventDefault();sample(x+d[0]*radius,y+d[1]*radius)}
   }
   monitorFrames()
   canvas.focus({preventScroll:true})
  }catch{fail()}
 }
 img.src=url
}
function takeColor(e){
 if(!candidate||locked)return
 locked=true;measurement=candidate
 $('#aim').classList.add('accepted')
 $('[data-act="takeColor"]').textContent='Đang mở kết quả…'
 const box=$('#aim').getBoundingClientRect()
 $('#observed').textContent='✓ Đã chọn '+candidate
 if(!lightMode()&&prefs.buzz&&e.isTrusted&&navigator.vibrate)try{navigator.vibrate(30)}catch{}
 timer=setTimeout(()=>{result(0,'Ảnh của bạn');if(!lightMode())animateReading(box)},lightMode()?80:340)
}
