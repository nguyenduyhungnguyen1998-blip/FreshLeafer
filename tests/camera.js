// Run in a disposable browser context on localhost. Never bundled into the site.
async function exerciseCamera(){
 const check=(x,name)=>{if(!x)throw Error(name)}
 const wait=t=>new Promise(resolve=>setTimeout(resolve,t))
 const until=async(pred,name)=>{for(let i=0;i<90;i++){if(pred())return;await wait(50)}throw Error(name)}
 const tap=k=>{
  const b=(overlay.firstChild||panel.firstChild||document).querySelector('[data-act="'+k+'"]')
  check(b&&!b.disabled,k)
  b.click()
 }
 const md=navigator.mediaDevices,original=md.getUserMedia
 const live=()=>cameraSession?.ready
 const tracksEnded=st=>st.getTracks().every(t=>t.readyState==='ended')
 let stream,clock
 try{
  go('FL-008AC411')
  $('#paper').requestSubmit();tap('bind');await writeTask
  for(const name of ['NotAllowedError','NotFoundError','NotReadableError']){
   md.getUserMedia=()=>Promise.reject(new DOMException('test',name))
   tap('livePhoto')
   await until(()=>$('#camFail'),'missing fallback '+name)
   check(overlay.querySelector('[data-act=uploadReal]')&&!cameraSession,'file alternative')
   tap('cancel')
  }
  const source=document.createElement('canvas')
  source.width=480;source.height=360
  const ctx=source.getContext('2d')
  let draw=()=>{
   ctx.fillStyle='#235B39';ctx.fillRect(0,0,480,360)
   ctx.fillStyle='#AD68AC';ctx.fillRect(300,90,100,90)
  }
  draw()
  clock=setInterval(()=>draw(),55)
  let allow
  md.getUserMedia=()=>new Promise(resolve=>{allow=resolve})
  tap('livePhoto');tap('cancel')
  stream=source.captureStream(15);allow(stream)
  await until(()=>tracksEnded(stream),'late permission leak')
  md.getUserMedia=async()=>stream=source.captureStream(15)
  tap('livePhoto');await until(live,'video start')
  tap('shutter')
  check(tracksEnded(stream)&&!cameraSession,'stop after shutter')
  const photo=$('#aim .sourcePhoto'),bounds=photo.getBoundingClientRect()
  check(photo.width===480&&photo.height===360&&!$('#aim .beam'),'full frame')
  const pixels=photo.getContext('2d')
  check(pixels.getImageData(12,12,1,1).data[0]<70,'green corner')
  photo.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:bounds.left+bounds.width*350/480,clientY:bounds.top+bounds.height*135/360}))
  check(candidate&&hueFamily(candidate)==='Tím'&&!$('#lens').hidden,'off-center purple')
  const measured=candidate
  tap('takeColor');await until(()=>$('.chosenPhoto canvas'),'preview')
  check($('.chosenPhoto canvas')===photo&&measurement===measured,'original frame and sample')
  tap('start');tap('livePhoto');await until(live,'second stream')
  tap('cancel');check(tracksEnded(stream),'cancel')
  tap('livePhoto');await until(live,'third stream')
  tap('hint');check(cameraSession.stream===stream,'same stream before leaving help')
  go('home');check(tracksEnded(stream),'route change')
  tap('liveQR');await until(live,'QR stream')
  check(!$('.live [data-act=shutter]'),'no photo on QR')
  tap('hint');check(cameraSession.stream===stream,'QR guide keeps stream')
  const detector=cameraSession.detector
  cameraSession.detector={detect:async()=>[{rawValue:'https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#FL-07'}]}
  await until(()=>cameraSession.hint.textContent.includes('mã thực hành'),'sample QR recovery')
  check(state()==='home'&&!$('#paper')&&cameraSession.stream===stream,'sample QR is not registered or navigated')
  cameraSession.detector=detector
  // QR version 1-L for FL-ACDC1001. Generated independently with reportlab.
  const matrix=['111111100111101111111', '100000100101001000001', '101110100100001011101', '101110101111001011101', '101110101011101011101', '100000100010101000001', '111111101010101111111', '000000000111100000000', '110001110100100011000', '111001000000111011001', '110101111101000100001', '000001010000000001111', '010110101100011110010', '000000001101111001001', '111111101010101100001', '100000101101110010011', '101110100010100110110', '101110100110100010000', '101110100100001001011', '100000101100000001101', '111111101111010101100']
  draw=()=>{
   ctx.fillStyle='white';ctx.fillRect(0,0,480,360)
   ctx.fillStyle='black'
   matrix.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')ctx.fillRect(135+10*x,75+10*y,10,10)}))
  }
  draw()
  await until(()=>state()==='FL-ACDC1001'&&$('#paper'),'QR via video')
  check(tracksEnded(stream)&&!cameraSession,'stop after QR')
  return 'PASS '+measured+' FL-ACDC1001'
 }finally{
  clearInterval(clock)
  stopCamera()
  if(stream)stream.getTracks().forEach(t=>t.stop())
  md.getUserMedia=original
 }
}
