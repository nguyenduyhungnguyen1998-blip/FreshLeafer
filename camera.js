// Optional local QR reading. Never navigate to text returned by a scanner.
function trustedLabelHash(raw){
 if(raw.length>320||/[\s\\]/.test(raw)||!/^https:\/\//i.test(raw))return ''
 try{
  const u=new URL(raw)
  const clean=p=>p.replace(/\/index\.html$/,'/')
  const project=u.origin==='https://nguyenduyhungnguyen1998-blip.github.io'&&clean(u.pathname)==='/FreshLeafer/'
  const here=u.origin===location.origin&&clean(u.pathname)===clean(location.pathname)
  if(!(project||here)||u.username||u.password||u.search||raw.includes('?'))return ''
  return u.hash
 }catch{return ''}
}
function parseLabel(value){
 const raw=String(value||'').trim()
 if(/^FL-?[a-f0-9]{8}$/i.test(raw))return 'FL-'+raw.slice(-8).toUpperCase()
 const hash=trustedLabelHash(raw)
 return /^#FL-[A-F0-9]{8}$/i.test(hash)?hash.slice(1).toUpperCase():''
}
// Recognize only our demonstrator tags to explain why real registration is unavailable.
function sampleLabel(value){
 const raw=String(value||'').trim()
 return /^FL-?0[1-7]$/i.test(raw)||/^#FL-0[1-7]$/i.test(trustedLabelHash(raw))
}
let cameraSession=null
function releaseStream(stream){
 if(stream)for(const track of stream.getTracks()){
  track.onended=null
  track.stop()
 }
}
function stopCamera(){
 const s=cameraSession
 if(!s)return
 cameraSession=null
 clearTimeout(s.loop);clearTimeout(s.timeout)
 s.video.onloadeddata=s.video.onerror=null
 releaseStream(s.stream)
 s.video.pause()
 s.video.srcObject=null
}
function cameraFallback(qr,reason){
 stopCamera()
 const alternatives=qr?btn('typeSerial','Nhập mã in dưới mã QR'):btn('uploadReal','Chọn ảnh có sẵn')+btn('captureReal','Dùng ứng dụng máy ảnh','outline')
 pop('<div class="popup" role="dialog" aria-modal="true" aria-labelledby="camFail"><h2 id="camFail">'+(qr?'Mở phiếu bằng mã trên giấy thử':'Chọn cách lấy ảnh')+'</h2><p class="muted">'+reason+'</p>'+alternatives+btn('cancel','Quay lại','textbtn')+'</div>')
}
function cameraError(s,e){
 if(cameraSession!==s)return
 const reasons={NotAllowedError:'Bạn chưa cho phép dùng camera. Hãy bật quyền camera trong trình duyệt hoặc chọn cách khác bên dưới.',NotFoundError:'Máy chưa có camera để dùng. Bạn có thể chọn cách khác bên dưới.',NotReadableError:'Hãy đóng ứng dụng đang dùng camera rồi thử lại.',SecurityError:'Hãy cho phép trang này dùng camera rồi thử lại.'}
 cameraFallback(s.qr,reasons[e?.name]||'Chưa thể mở camera. Bạn có thể thử lại sau.')
}
async function openCamera(qr=false){
 stopCamera()
 if(location.protocol==='file:')return cameraFallback(qr,'Bạn đang mở bản tải về. Để chụp trực tiếp, hãy mở DropFresh trên trang web bảo mật.')
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)return cameraFallback(qr,'Trang này chưa mở được camera. Hãy chọn cách khác bên dưới.')
 const alt=qr?btn('typeSerial','Nhập mã in dưới mã QR','outline'):btn('uploadReal','Chọn ảnh có sẵn','outline')
 pop('<div role="dialog" aria-modal="true" aria-labelledby="liveTitle" class="popup live">'+
 '<h2 id="liveTitle">'+(qr?'Quét mã QR trên giấy thử':'Chụp ô đổi màu')+'</h2>'+
 '<div class="finder"><video muted autoplay playsinline aria-label="Hình trực tiếp từ camera"></video></div>'+
 inlineGuide('<span id="liveHint" role="status">Cho phép DropFresh dùng camera để tiếp tục.</span>',qr?'Đặt một mã vào khung. Nếu chưa quét được, nhập mã in dưới mã QR.':'Giữ ô đổi màu trong khung. Nếu bị lóa, đổi góc chụp hoặc chọn ảnh có sẵn.')+
 (qr?'':'<button class="mainbutton" data-act="shutter" disabled>Chụp ảnh</button>')+alt+btn('cancel','Hủy','textbtn')+'</div>')
 const s=cameraSession={qr,video:$('.live video'),hint:$('#liveHint'),code:tag}
 const v=s.video
 s.timeout=setTimeout(()=>{if(cameraSession===s)cameraFallback(qr,'Mở camera quá lâu. Hãy kiểm tra quyền truy cập.')},18000)
 try{
  if(qr){
   try{
    if(window.BarcodeDetector&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code')){
     s.detector=new BarcodeDetector({formats:['qr_code']})
     s.native=true
    }
   }catch{}
   if(cameraSession!==s)return
   if(!s.detector)s.detector=localDecoder()
   if(!s.detector)return cameraFallback(true,'Chưa quét được mã QR. Bạn có thể nhập mã in trên giấy thử.')
  }
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}})
  if(cameraSession!==s||document.hidden){releaseStream(stream);if(s===cameraSession)dismiss();return}
  s.stream=stream
  const track=stream.getVideoTracks()[0]
  if(!track||track.readyState!=='live')throw Error()
  track.onended=()=>cameraError(s)
  v.onerror=()=>cameraError(s)
  v.onloadeddata=()=>{
   if(cameraSession!==s||s.ready)return
   clearTimeout(s.timeout);s.ready=true
   s.hint.textContent=qr?'Đưa mã QR trên giấy thử vào khung.':'Chụp rõ ô đổi màu. Tránh bóng và chỗ lóa.'
   if(qr)scanLabel(s)
   else $('[data-act=shutter]').disabled=false
  }
  v.muted=true;v.srcObject=stream
  await v.play()
 }catch(e){cameraError(s,e)}
}
function shutter(){
 const s=cameraSession
 if(!s||s.qr||!s.ready||s.code!==tag||s.video.readyState<2)return
 const v=s.video
 try{
  const canvas=document.createElement('canvas')
  const ratio=Math.min(1,1400/Math.max(v.videoWidth,v.videoHeight))
  canvas.width=Math.round(v.videoWidth*ratio);canvas.height=Math.round(v.videoHeight*ratio)
  if(Math.min(canvas.width,canvas.height)<48)throw Error()
  // One frame taken synchronously from the uncropped preview. No upload or JPEG round trip.
  canvas.getContext('2d',{willReadFrequently:true}).drawImage(v,0,0,canvas.width,canvas.height)
  stopCamera()
  editPhoto(canvas)
 }catch{cameraFallback(false,'Chưa chụp được ảnh. Hãy thử lại hoặc chọn ảnh.')}
}
async function scanLabel(s){
 if(s!==cameraSession)return
 try{
  const found=await s.detector.detect(s.video)
  if(cameraSession!==s)return
  if(found.length){
   const code=found.length===1&&parseLabel(found[0].rawValue)
   if(code){stopCamera();go(code);return}
   s.hint.textContent=found.length>1?'Chỉ để một mã trong khung.':sampleLabel(found[0].rawValue)?'Đây là mã thực hành. Chọn Hủy rồi mở phiếu trải nghiệm để tập.':'Chưa nhận ra mã. Thử quét lại hoặc nhập mã in dưới mã QR.'
  }
  s.loop=setTimeout(()=>scanLabel(s),300)
 }catch{
  if(s!==cameraSession)return
  if(s.native){
   s.native=false;s.detector=localDecoder()
   if(s.detector)return scanLabel(s)
  }
  cameraFallback(true,'Chưa đọc được mã QR. Hãy nhập mã trên giấy thử.')
 }
}
function cameraAction(a){
 if(a==='livePhoto'){openCamera();return true}
 if(a==='liveQR'){openCamera(true);return true}
 if(a==='shutter'){shutter();return true}
 if(a==='typeSerial'){closePop();$('#serial')?.focus();return true}
 if(a==='uploadReal'&&cameraSession)closePop()
 return false
}
function suspendCapture(){if(cameraSession)closePop()}
window.addEventListener('pagehide',suspendCapture)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendCapture()})

// Decode at most one small frame per cycle. The fallback runs offline.
function localDecoder(){
 if(typeof jsQR!=='function')return null
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 return {detect(video){
  const ratio=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight))
  const w=Math.round(video.videoWidth*ratio),h=Math.round(video.videoHeight*ratio)
  if(!w||!h)return []
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.drawImage(video,0,0,w,h)
  const item=jsQR(ctx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'})
  return item?[{rawValue:item.data}]:[]
 }}
}
