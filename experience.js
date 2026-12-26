// Phase 5.1: user controls, package metadata and the two coordinated transitions.
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const preferenceKey='freshleaf-preferences-v5'
const prefs={buzz:true,level:'auto'}
let labels={},slow=false,stopFlight=null
function restorePreferences(){
try{
 const v=window.dopPilot?.publicOnly?null:JSON.parse(localStorage.getItem(preferenceKey))
 if(v && ['auto','lite','full'].includes(v.level)){prefs.level=v.level;prefs.buzz=!!v.buzz}
}catch{}
}
if(!window.dopPilot)restorePreferences()
function lightMode(){return systemMotion.matches||prefs.level==='lite'||(prefs.level==='auto'&&slow)}
function applyMotion(){
 document.documentElement.classList.toggle('lite',lightMode())
 endMotion()
 updateMotionNote()
}
function endMotion(){if(stopFlight)stopFlight()}
function updateMotionNote(){
 const note=$('#motionNote'),state=$('#buzzState')
 if(!note||!state)return
 state.textContent=!prefs.buzz?'Đang tắt':lightMode()?'Tạm tắt khi giảm hiệu ứng':'Đã bật (nếu máy hỗ trợ)'
 note.textContent=systemMotion.matches?'Máy đang bật giảm chuyển động. Dấu tích và thông báo vẫn còn; máy sẽ không rung.':lightMode()?'Đã giảm hiệu ứng. Dấu tích và thông báo vẫn còn; máy sẽ không rung.':prefs.level==='full'?'Đã bật hiệu ứng. Nếu máy bật giảm chuyển động, DOPFRESH vẫn tôn trọng cài đặt đó.':'Chế độ tự động giảm hiệu ứng khi máy chạy chậm.'
}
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
// Keep the five short topics. Open the one relevant to the current task.
function currentTip(){
 if($('#serial')||$('[data-act=retrySerial]'))return ['Mã nằm ở đâu?','Mã nằm ngay dưới QR trên giấy thử, bắt đầu bằng FL-. Bạn có thể quét QR hoặc nhập đủ mã. DOPFRESH chỉ kiểm tra định dạng mã; nơi cấp mã và lượt dùng trên thiết bị khác cần đối chiếu riêng.']
 if(conflict)return ['Vì sao chưa lưu được?','Phiếu đã thay đổi ở tab khác. Đóng hướng dẫn và sao chép phần vừa nhập nếu muốn giữ lại.']
 if($('#paper'))return ['Bạn chưa biết hạn của món?','Cứ để trống ngày mua hoặc hạn nếu không biết. Chọn “Không rõ” nếu chưa chắc nơi mua hay cách bảo quản. Chọn nhóm thực phẩm rồi chọn món bạn mua. Có thể ghi thêm “thịt heo xay” để dễ tìm lại.']
 if($('.confirm52'))return ['Đã lưu màu chưa?','Chưa. Kiểm tra lại tên món, ngày mua và hạn. Nếu cần, chọn “Sửa thông tin”. Chọn “Kích hoạt giấy thử” để gắn mã với món. Sau đó bạn mới đọc màu.']
 if($('#activateForm')||$('[data-act=activate]'))return ['Đây là phiếu trải nghiệm','Bạn có thể dùng thông tin điền sẵn để thử. Món này chỉ nằm trong Tủ trải nghiệm.']
 if($('article.empty'))return ['Không còn phiếu này?','Về Tủ của tôi để xem các phiếu còn lại. Nếu đã dùng giấy, hãy lấy giấy mới có mã khác cho lần thử sau.']
 if($('.emptyShelf'))return ['Thêm món đầu tiên','Có giấy thử? Chọn “Đọc giấy thử”. Nếu muốn làm quen trước, chọn “Xem tủ trải nghiệm”.']
 if(index<0&&$('.inventory')){
  if($('#reset button'))return ['Chưa thấy món cần tìm?','Chọn “Xóa bộ lọc” để xem lại cả tủ. Bạn có thể tìm theo tên, nhóm và hạn trên bao bì. Biểu đồ tổng hợp cả tủ; số giữa vòng tròn cho biết số món trong nhóm bạn chọn.']
  return personal?['Tủ của tôi','Chạm vào món để xem giấy thử và màu đã lưu. Chọn “Đọc giấy thử” để mở phiếu bằng mã trên giấy hoặc “Xem tủ trải nghiệm”.']:
   ['Bạn có giấy thử chưa?','Nếu có giấy thử, chọn “Đọc giấy thử”. Nếu chưa có, chọn “Thử đọc màu” để tập đọc màu với ảnh có sẵn.']
 }
 if(mode==='unclear')return ['Không chắc màu nào?','Bạn có thể chọn “Bỏ qua lần này”. DOPFRESH sẽ không ghi màu khi bạn chưa chọn được.']
 if(mode==='manual')return ['Tự chọn màu','Nhìn ô đổi màu trên giấy thử và chọn màu gần nhất. Nếu khó phân biệt, chọn “Không rõ màu”. Bạn vẫn có thể đổi ý trước khi lưu.']
 if(personal&&mode==='result')return ['Màu này chưa lưu', (measurement?'Đây là màu ở ô bạn chọn trên ảnh. Bạn có thể chọn lại ô. ':'Đây là màu bạn tự chọn. Bạn có thể chọn lại. ')+'Nếu đã đúng, chọn “Lưu vào tủ của tôi”. Mỗi mã chỉ lưu một màu trong trình duyệt này.']
 if(personal&&mode==='saved'){
  const p=packages[index]
  const label=colorView('personal',p.result).label
  return temporary.has(p.code)?['Phiếu tạm',label+'. Nếu đóng hoặc tải lại trang, bạn có thể mất thông tin vừa nhập.']:
   ['Xem lại màu đã lưu',label+'. Bạn có thể tìm lại phiếu bằng mã trong Tủ của tôi trên trình duyệt này.']
 }
 if(!personal&&index>=0)return ['Bạn đang xem phiếu trải nghiệm',(mode==='result'?colorView('sample',{hue:selected,source:via}).label+'. ':foods[index][3]?sampleSource(index)+'. ':'')+'Bạn có thể tập đọc màu trên phiếu này. Nếu lưu, kết quả nằm riêng ở Tủ trải nghiệm.']
 return ['Đọc giấy thử của bạn','Làm theo hướng dẫn trên giấy thử. Khi đến lúc đọc màu, hãy chụp rõ ô đổi màu hoặc chọn ảnh có sẵn.']
}
// These hints share a fixed grid cell. Never rebuild the preview to show help.
function inlineGuide(brief,more){
 return '<button type="button" class="assist muted" data-act="hint" aria-expanded="false"><span>'+brief+' <b>Hướng dẫn</b></span><span>'+more+' <b>Đóng</b></span></button>'
}
function toggleHint(b){
 const open=b.getAttribute('aria-expanded')!=='true'
 b.setAttribute('aria-expanded',String(open))
 b.focus({preventScroll:true})
 if(open)markGuide()
 else releaseGuide()
}
// One same-URL entry while reading help. Back returns to the live DOM, even on a dirty form.
let guideURL='',guideHistoryURL=''
function markGuide(){
 try{
  history.pushState({...history.state,guide:true},'',location.href)
  guideURL=location.href
 }catch{} // File viewers may not allow history changes. The close button still works.
}
function releaseGuide(){
 if(!guideURL)return
 if(location.href===guideURL&&history.state?.guide)history.back()
 else guideURL=''
}
function guideBack(){
 // Forward can revisit a closed help entry. It is a same-screen history
 // transition, not a request to rebuild the form, camera or result.
 const current=location.href
 const previous=guideURL||guideHistoryURL
 const same=previous===current||(!previous&&history.state?.guide&&state()===prev)
 guideURL=''
 guideHistoryURL=history.state?.guide?current:''
 if(!same)return false
 const hint=$('.assist[aria-expanded=true]')
 if(hint)toggleHint(hint)
 if($('.guide'))closePop()
 return true
}
function help(opener,settings=false){
 const tourAllowed=!settings&&/^(tu|my)$/.test(state())&&!editing&&!conflict&&!writeTask&&!activePhoto&&!panel.firstChild&&!overlay.firstChild
 const tips=[
 currentTip(),
 $('#paper')?['Có thể điền tiếp sau không?','Chọn “Giữ bản nháp”. Mở phần “Đang nhập” trong Tủ của tôi trên tab này trước khi đóng tab. Nếu chưa lưu được bản nháp, tải lại trang có thể làm mất dữ liệu.']:
 $('.inventory')&&index<0?['Tìm lại món đã lưu ở đâu?',personal?'Nhập tên món, mã, mô tả, nơi mua hoặc vị trí. Nếu không thấy món, chọn “Xóa bộ lọc” để bỏ cả nhóm và hạn đang chọn.':'Nhập tên món, tên bạn đặt, mã hoặc vị trí. Muốn xem lại mọi món, chọn “Xóa bộ lọc” khi có lọc.']:
 ['Chụp ô đổi màu thế nào?','Để ô đổi màu trên giấy nằm rõ trong hình. Tránh bóng và chỗ lóa. Trên ảnh, chạm vào giữa ô rồi kéo vòng tròn nếu cần.'],
 ['Màu này nói lên điều gì?','Màu chỉ để theo dõi. Độ tươi và an toàn cần đánh giá riêng. Trước khi sử dụng, kiểm tra hạn và hướng dẫn bảo quản trên bao bì.'],
 ['Phiếu đã lưu nằm ở đâu?',personal?'Mở “Tủ của tôi” trong cùng trình duyệt. Tìm theo tên món hoặc mã. Xóa dữ liệu trình duyệt có thể làm mất phiếu. DOPFRESH chỉ kiểm tra định dạng mã; nơi cấp mã và lượt dùng trên thiết bị khác cần đối chiếu riêng.':'Phiếu trải nghiệm nằm riêng tại “Tủ trải nghiệm”. Mở tủ trải nghiệm, tìm món hoặc mã thực hành để xem lại. Dữ liệu trải nghiệm không vào Tủ của tôi.'],
 ['Tôi có thể thử lại không?','Mỗi lần thử mới cần một giấy thử mới có mã khác. Muốn tập lại, bạn có thể dùng mã thực hành.']
 ]
 pop(`<div class="popup enter guide" role="dialog" aria-modal="true" aria-labelledby="guideTitle"><div class="guideTitle"><h2 id="guideTitle">${settings?'Cài đặt':'Hướng dẫn'}</h2>${btn('cancel','Đóng','dismissGuide')}</div>
 ${settings?'':`<div class="guideFaq">${tourAllowed?'<div class="tourIntro"><div><strong>Lần đầu dùng DOPFRESH?</strong><p>5 bước để biết cách quét, đọc màu và xem kết quả. Không cần giấy thử, không lưu phiếu.</p></div><button type="button" class="mainbutton" data-tour-open>Khám phá từng bước '+nextIcon+'</button></div>':''}${tips.map(([a,b],i)=>'<details '+(i===0?'open':'')+'><summary>'+a+'</summary><p>'+b+'</p></details>').join('')}</div><div class="guidedPractice" hidden></div>`}
 ${settings?`<fieldset><legend>Chuyển động và rung</legend>
 <label class="preference">Hiệu ứng chuyển động<select id="motion"><option value="auto">Tự động</option><option value="lite">Giảm hiệu ứng</option><option value="full">Bật hiệu ứng</option></select></label>
 <label class="preference"><span>Rung khi đọc màu<small id="buzzState"></small></span><input type="checkbox" id="buzz" ${prefs.buzz?'checked':''}></label><small id="motionNote" role="status"></small></fieldset>` : ''}</div>`)
 returning=opener
 markGuide()
 if(!settings){if(tourAllowed)installPractice($('.guide'));return}
 $('#motion').value=prefs.level
 updateMotionNote()
 $('#motion').onchange=$('#buzz').onchange=()=>{
  prefs.level=$('#motion').value;prefs.buzz=$('#buzz').checked;applyMotion()
  if(window.dopPilot?.publicOnly||window.dopPilot?.paused)return
  try{localStorage.setItem(preferenceKey,JSON.stringify(prefs))}catch{$('#motionNote').textContent+=' Chỉ giữ đến khi đóng hoặc tải lại trang.'}
 }
}
// Teaching only: a single help dialog, local closure state, no real actions,
// camera, storage, route changes or snapshot restoration. FAQ remains intact.
function installPractice(guide){
 guide.parentElement.classList.add('practiceGuideTray')
 const intro=guide.querySelector('.guideFaq'),host=guide.querySelector('.guidedPractice')
 const launch=intro.querySelector('[data-tour-open]')
 let step=0
 const photoStage=(kind,label)=>'<div class="practicePhoto"><img src="'+photo+'" width="1254" height="1254" alt="Hình hướng dẫn: mã QR cạnh ô màu tím trên khay cá hồi"><button type="button" class="practiceTarget '+kind+'" hidden data-practice="next" aria-label="'+label+'"></button><div class="practicePhotoLoad" role="status">Đang mở ảnh…</div><div class="practicePhotoFail" hidden><p>Chưa mở được ảnh. Bạn có thể đọc tiếp hướng dẫn.</p><button class="mainbutton" type="button" data-practice="next">Tiếp tục</button></div></div>'
 const stages=[
  {title:'Bắt đầu với món của bạn',copy:'Tủ của tôi là nơi xem lại những món đã lưu. Có giấy thử? Chọn “Đọc giấy thử” để mở phiếu bằng mã QR hoặc nhập mã.',visual:'<div class="practiceDish"><img src="assets/dish-salmon.webp" alt="Cá hồi phi lê"><div><small>Ví dụ trong tủ</small><strong>Cá hồi phi lê</strong><span>Mở phiếu bằng mã trên giấy</span></div></div>',next:'Tiếp: mở đúng phiếu'},
  {title:'Quét QR trên giấy thử',copy:'Mỗi giấy thử có một mã riêng. Quét QR, chọn món rồi kích hoạt giấy thử. Chạm vào mã trên ảnh để thử.',visual:photoStage('practiceQR','Tập chạm vào mã QR trên ảnh')},
  {title:'Đọc ô đổi màu',copy:'Khi đến lúc đọc theo hướng dẫn trên giấy, chụp rõ ô đổi màu cạnh QR. Chạm vào ô tím trên ảnh để thử.',visual:photoStage('practiceColor','Tập chạm vào ô tím trên ảnh')},
  {title:'Xem kết quả đọc màu',copy:'Giấy thử trong bài thực hành có màu tím. Màu chỉ để theo dõi. Độ tươi và an toàn cần đánh giá riêng. Biểu đồ trong Tủ trải nghiệm sử dụng dữ liệu giả định.',visual:'<div class="practiceResult"><div class="practiceObservation"><i style="background:'+tones[1]+'"></i><div><small>Màu trong trải nghiệm</small><strong>'+names[1]+'</strong></div></div>'+palette(1).replace('Hiện tại','Màu ví dụ')+'</div>',next:'Tiếp: xem lại trong tủ'},
  {title:'Xem lại món của bạn',copy:'Sau khi đọc màu, lưu kết quả để xem lại trong tủ. Muốn thực hành lại? Mở Tủ trải nghiệm rồi chọn “Thử đọc màu”.',visual:'<div class="practiceDone"><span aria-hidden="true">'+checkmark+'</span><div><strong>Đã làm quen!</strong><small>Không có phiếu nào được lưu trong bài hướng dẫn này.</small></div></div>',next:'Kết thúc'}
 ]
 // On short/zoomed screens keep the next step's instructions in view.
 // If its action is clipped, focus the heading; Tab reveals the action
 // with a nearest scroll of this dialog only (never the page behind it).
 const practiceActions=()=>Array.from(host.querySelectorAll('button')).filter(b=>!b.disabled&&b.offsetWidth>0)
 const mainAction=()=>practiceActions().find(b=>['next','done'].includes(b.dataset.practice))
 function guideBounds(){
  const rect=guide.getBoundingClientRect(),scale=rect.height/guide.offsetHeight||1
  const top=rect.top+guide.clientTop*scale
  return {top:Math.max(0,top),bottom:Math.min(innerHeight,top+guide.clientHeight*scale),scale}
 }
 function inGuide(el){
  const r=el.getBoundingClientRect(),g=guideBounds()
  return r.top>=g.top&&r.bottom<=g.bottom
 }
 function revealHere(el){
  const r=el.getBoundingClientRect(),g=guideBounds()
  const dy=r.top<g.top?r.top-g.top-4:r.bottom>g.bottom?r.bottom-g.bottom+4:0
  if(dy)guide.scrollTop+=dy/g.scale
 }
 function focusHere(el,reveal=false){
  if(!el)return
  el.focus({preventScroll:true})
  if(reveal)revealHere(el)
 }
 let stopResize=null
 function watchResize(){
  if(stopResize)return
  const resize=()=>{
   if(!guide.isConnected||host.hidden){stopResize?.();return}
   const focused=document.activeElement
   if(guide.contains(focused)&&!inGuide(focused))revealHere(focused)
  }
  const removed=new MutationObserver(()=>{if(!guide.isConnected)stopResize?.()})
  window.addEventListener('resize',resize)
  removed.observe(overlay,{childList:true})
  stopResize=()=>{window.removeEventListener('resize',resize);removed.disconnect();stopResize=null}
 }
 guide.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||host.hidden||document.activeElement!==host.querySelector('#practiceTitle'))return
  e.preventDefault();e.stopPropagation()
  focusHere(e.shiftKey?guide.querySelector('.guideTitle button'):mainAction()||practiceActions()[0],true)
 })
 function paintStage(){
  const s=stages[step]
  host.innerHTML='<div class="practiceProgress"><span>Tập làm quen</span><span>'+ (step+1) +' / '+stages.length+'</span><div aria-hidden="true">'+stages.map((_,k)=>'<b'+(k<=step?' class="reached"':'')+'></b>').join('')+'</div></div><section class="practiceStage" aria-labelledby="practiceTitle"><h3 id="practiceTitle" tabindex="-1">'+s.title+'</h3><p>'+s.copy+'</p>'+s.visual+(s.next?'<button type="button" class="mainbutton" data-practice="'+(step===stages.length-1?'done':'next')+'">'+s.next+(step===stages.length-1?'':nextIcon)+'</button>':'')+'</section><div class="practiceNav">'+(step?'<button type="button" class="textbtn" data-practice="back">'+backIcon+' Bước trước</button>':'<span></span>')+'<button type="button" class="textbtn" data-practice="faq">Về hướng dẫn</button></div>'
  guide.scrollTop=0
  const img=host.querySelector('.practicePhoto img')
  const heading=host.querySelector('#practiceTitle')
  const focusAction=()=>{
   const action=mainAction()
   if(action&&inGuide(action))focusHere(action)
   else focusHere(heading,true)
  }
  if(img){
   const target=host.querySelector('.practiceTarget'),loading=host.querySelector('.practicePhotoLoad'),fallback=host.querySelector('.practicePhotoFail')
   focusHere(heading,true)
   const ready=ok=>{
    if(!img.isConnected)return
    img.hidden=!ok;target.hidden=!ok;loading.hidden=true;fallback.hidden=ok
    if(document.activeElement===heading)focusAction()
   }
   img.addEventListener('load',()=>ready(true),{once:true})
   img.addEventListener('error',()=>ready(false),{once:true})
   if(img.complete)ready(!!img.naturalWidth)
  }else focusAction()
 }
 launch.onclick=()=>{
  if(conflict||writeTask||editing||activePhoto)return
  step=0;intro.hidden=true;host.hidden=false;guide.classList.add('practiceOpen');paintStage();watchResize()
 }
 host.onclick=e=>{
  const action=e.target.closest('button[data-practice]')
  if(!action||!host.contains(action))return
  const key=action.dataset.practice
  if(key==='faq'){
   stopResize?.();host.hidden=true;host.innerHTML='';intro.hidden=false;guide.classList.remove('practiceOpen');guide.scrollTop=0;focusHere(launch,true)
  }else if(key==='done'){closePop()}
  else if(key==='next'&&step<stages.length-1){step++;paintStage()}
  else if(key==='back'&&step>0){step--;paintStage()}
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
 return '<div class="meta"><div><span>Xuất xứ</span><b>'+(i===6?'Chưa có':i===0?'Na Uy · giả định':'Việt Nam · giả định')+'</b></div>'+
 '<div><span>Nơi mua</span><b>'+esc(src||'Chưa ghi')+'</b></div><div><span>Vị trí</span><b>Ngăn '+cold(i)+(field(i,'slot')?' · '+esc(field(i,'slot')):'')+'</b></div></div>'+btn('metadata','Sửa tên, nơi mua và vị trí','textbtn')
}
function editLabel(){
 pop(`<div class="popup enter form" role="dialog" aria-modal="true" aria-label="Sửa thông tin"><div class="cap">${short(index)} · ${esc(foods[index][0])}</div><h2>Ghi chú cho phiếu thử</h2>
 ${personal?'<label>Bạn mua ở đâu?<select id="meta-kind">'+placeOptions()+'</select></label>':''}
 ${[['title','Tên bạn đặt cho món','Món cho bữa tối'],['source','Tên nơi mua','Cửa hàng gần nhà'],['slot','Vị trí trong ngăn','Kệ trên, bên trái']].map(([key,label,hint])=>'<label>'+label+'<input id="meta-'+key+'" maxlength="32" placeholder="'+hint+'" value="'+esc(field(index,key))+'"></label>').join('')}
 <p class="note">Bạn vẫn có thể tìm phiếu theo tên thực phẩm ban đầu và mã QR.</p>${btn('applyMeta','Lưu thông tin')}${btn('cancel','Hủy','textbtn')}</div>`)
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
 return '<div class="comparison" aria-label="Bảng màu để so sánh">'+[1,2,3].map(k=>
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
