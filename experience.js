// Phase 5.1: user controls, package metadata and the two coordinated transitions.
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const preferenceKey='freshleaf-preferences-v5'
const prefs={buzz:true,level:'auto'}
let labels={},slow=false,stopFlight=null
try{
 const v=JSON.parse(localStorage.getItem(preferenceKey))
 if(v && ['auto','lite','full'].includes(v.level)){prefs.level=v.level;prefs.buzz=!!v.buzz}
}catch{}
function lightMode(){return systemMotion.matches||prefs.level==='lite'||(prefs.level==='auto'&&slow)}
function applyMotion(){
 document.documentElement.classList.toggle('lite',lightMode())
 if(lightMode())endMotion()
}
function endMotion(){if(stopFlight)stopFlight()}
applyMotion()
if(systemMotion.addEventListener)systemMotion.addEventListener('change',applyMotion)
else if(systemMotion.addListener)systemMotion.addListener(applyMotion)
window.addEventListener('resize',endMotion)
function evaluateFrames(samples){
 if(prefs.level!=='auto'||samples.length<12||document.hidden)return
 if(samples.filter(x=>x>40).length>=6){slow=true;applyMotion()}
}
function monitorFrames(){
 if(lightMode()||prefs.level!=='auto')return
 const samples=[],frame=$('.sheet .frame')||$('#aim')
 let last=0
 function tick(t){
  if(!frame.isConnected||document.hidden||lightMode())return
  if(last)samples.push(t-last)
  last=t
  if(samples.length===12){evaluateFrames(samples);samples.length=0}
  if(!lightMode())requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
function help(){
 const tips=[
 ['Tôi đã quét QR rồi','Tên và mã FL giúp bạn đối chiếu đúng gói. Chỉ cần xem ô tròn cạnh QR, không phải quét lại.'],
 ['Chụp thế nào?','Ở mục giấy thử của tôi, chụp hoặc chọn ảnh rồi chạm giữa ô cảm biến. Tránh lóa và bóng đổ. Mục QR mẫu dùng ảnh cá hồi mô phỏng.'],
 ['Màu này nói lên điều gì?','Ba màu chỉ để minh họa. Màu và hạn trên bao bì là hai thông tin riêng. Nếu phân vân, chọn Không rõ màu.'],
 ['Tìm lại gói và dữ liệu','Tủ mẫu có sẵn các gói để bạn bấm thử. Chọn Tủ của tôi để tìm phiếu cá nhân theo mã, tên hoặc vị trí. Mỗi mã cá nhân lưu một kết quả trên trình duyệt này. Bản mẫu giữ màu cuối. Dữ liệu mẫu lưu cục bộ nếu trình duyệt cho phép. Xóa dữ liệu trình duyệt có thể làm mất bản lưu.'],
 ['Đọc lại hoặc làm lại','Mở phiếu trong tủ để xem lại. Muốn thử lần nữa, dùng giấy mới với mã khác. Dùng QR mẫu để xem mã khác hoặc đặt lại dữ liệu mẫu.']
 ]
 pop(`<div class="popup enter guide" role="dialog" aria-modal="true" aria-label="Hướng dẫn"><div class="cap">Freshleaf · Bản thử 5.2.1</div><h2>Hướng dẫn nhanh</h2>
 ${tips.map(([a,b],i)=>'<details '+(i===0?'open':'')+'><summary>'+a+'</summary><p>'+b+'</p></details>').join('')}
 <label class="preference">Chuyển động<select id="motion"><option value="auto">Tự động</option><option value="lite">Nhẹ</option><option value="full">Đầy đủ</option></select></label>
 <label class="preference">Rung nhẹ khi khớp mẫu<input type="checkbox" id="buzz" ${prefs.buzz?'checked':''}></label><small id="motionNote" role="status"></small>${btn('cancel','Xong')}</div>`)
 $('#motion').value=prefs.level
 const notify=()=>{$('#motionNote').textContent=systemMotion.matches?'Thiết bị yêu cầu giảm chuyển động. Đã tắt rung và hiệu ứng.':lightMode()?'Chế độ nhẹ đang bật. Vẫn có dấu tích và thông báo, không rung.':'Rung tùy hỗ trợ của thiết bị. Tự động giảm hiệu ứng khi quét bị giật.'}
 notify()
 $('#motion').onchange=$('#buzz').onchange=()=>{
  prefs.level=$('#motion').value;prefs.buzz=$('#buzz').checked;applyMotion();notify()
  try{localStorage.setItem(preferenceKey,JSON.stringify(prefs))}catch{$('#motionNote').textContent+=' Chỉ áp dụng trong phiên này.'}
 }
}
function restoreLabels(data){
 for(let i=0;i<7;i++)if(data&&data[i]){
  labels[i]={}
  for(const k of ['title','slot','source'])labels[i][k]=typeof data[i][k]==='string'?data[i][k].slice(0,36):''
 }
}
function field(i,k){return labels[i]&&labels[i][k]||''}
function alias(i){return field(i,'title')?'<span class="nickname">'+esc(field(i,'title'))+'</span>':''}
function shelfSlot(i){return field(i,'slot')?'<span class="nickname">'+esc(field(i,'slot'))+'</span>':''}
function details(i){
 if(personal)return personalDetails(i)
 const src=field(i,'source')
 return '<div class="meta"><div><span>Xuất xứ</span><b>'+(i===6?'Chưa có':i===0?'Na Uy · mẫu':'Việt Nam · mẫu')+'</b></div>'+
 '<div><span>Nơi mua</span><b>'+esc(src||'Chưa ghi')+'</b></div><div><span>Vị trí</span><b>Ngăn '+cold(i)+(field(i,'slot')?' · '+esc(field(i,'slot')):'')+'</b></div></div>'+btn('metadata','Sửa tên riêng, nơi mua và kệ','textbtn')
}
function editLabel(){
 pop(`<div class="popup enter form" role="dialog" aria-modal="true" aria-label="Sửa thông tin"><div class="cap">${short(index)} · ${esc(foods[index][0])}</div><h2>Ghi chú cho gói này</h2>
 ${personal?'<label>Bạn mua ở đâu?<select id="meta-kind">'+placeOptions()+'</select></label>':''}
 ${[['title','Tên riêng','Cá hồi cho bữa tối'],['source','Nơi mua','Cửa hàng gần nhà'],['slot','Vị trí trong ngăn','Kệ trên, bên trái']].map(([key,label,hint])=>'<label>'+label+'<input id="meta-'+key+'" maxlength="32" placeholder="'+hint+'" value="'+esc(field(index,key))+'"></label>').join('')}
 <p class="note">Tên gốc và mã tem vẫn được giữ để bạn đối chiếu.</p>${btn('applyMeta','Lưu thông tin')}${btn('cancel','Hủy','textbtn')}</div>`)
 if(personal)$('#meta-kind').value=packages[index].placeKind
 $('#meta-title').focus()
}
function commitLabel(){
 labels[index]={}
 for(const k of ['title','source','slot'])labels[index][k]=$('#meta-'+k).value.trim().slice(0,32)
 if(personal){packages[index].fields={...packages[index].fields,...labels[index]};packages[index].placeKind=$('#meta-kind').value}
 const msg=save()
 closePop();if(panel.firstChild)rows()
 const chosen=selected
 paint();if(mode==='manual'&&chosen)pick(chosen)
 toast(msg)
}
function palette(h){
 return '<div class="comparison" aria-label="Bảng đối chiếu minh họa">'+[1,2,3].map(k=>
 '<div class="sample flex '+(h===k?'on':'')+'"><i style="background:'+tones[k]+'"></i>'+names[k]+(k===h?'<b>Hiện tại</b>':'')+'</div>').join('')+'</div>'
}
function animateReading(rect){
 const img=$('.picture img')||$('.picture .product'),chip=$('.resultcard i'),row=$('.comparison .on')
 if(!img||!row||!chip||!img.animate||lightMode())return
 const tray=img.getBoundingClientRect(),dest=chip.getBoundingClientRect()
 const animations=[]
 document.body.classList.add('inflight')
 const play=(el,frames,duration,delay=0)=>animations.push(el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.22,.8,.2,1)'}))
 const move=(x,y,k)=>'translate('+x+'px,'+y+'px) scale('+k+')'
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2
 play(img,[{transform:move(x-tray.left-tray.width/2,y-tray.top-tray.height/2,rect.width/tray.width),borderRadius:'22px'},{transform:'none',borderRadius:'16px'}],320)
 play(chip,[{transform:move(x+rect.width*.13-dest.left-dest.width/2,y-rect.height*.05-dest.top-dest.height/2,1.25),borderRadius:'50%'},{transform:'none',borderRadius:'14px'}],340)
 play(row,[{opacity:.4,transform:'translateY(6px)'},{opacity:1,transform:'none'}],250,230)
 const guard=setTimeout(endMotion,600)
 stopFlight=()=>{stopFlight=null;clearTimeout(guard);animations.forEach(a=>a.cancel());document.body.classList.remove('inflight')}
 animations[2].onfinish=stopFlight
}
