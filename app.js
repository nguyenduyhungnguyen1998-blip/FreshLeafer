const KEY='freshleaf-demo-51';let base=Date.UTC(2026,11,23),dayms=86400000
const date=n=>n===null?"—":new Date(base+n*dayms).toISOString().slice(0,10).split('-').reverse().join('/')
const offset=v=>(Date.parse(v+'T00:00:00Z')-base)/dayms
const cold=i=>personal?conditions[packages[i].storage]:i===6?(added.cold?'đông':'mát'):i<3?'mát':'đông'
const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
if(!window.dopPilot)loadPersonal()
let defaultShelf=Object.keys(registry).length||Object.keys(drafts).length?'my':'tu'
let inPageRoute=''
const short=i=>personal?packages[i].code:'FL-0'+(i+1),state=()=>inPageRoute||location.hash.slice(1)||defaultShelf
const checkmark=icon('M4 12l5 5L20 6'),backIcon=icon('M15 5l-7 7 7 7'),nextIcon=icon('M9 5l7 7-7 7'),info=icon('M12 2a10 10 0 1 0 .01 0M12 11v5m0-9v.2')
const panel=$('#panel'),initial=foods.map(f=>f.slice())
let saveOK=true,added=null,readings={},draft=null,mode='start',selected=0,via='',toastID,returning=null,prev=''
function add(x){
 added=x; foods[6]=[foods[x.kind][0],x.weight,x.end,0];cats[6]=cats[x.kind]
}
function valid(x){return x&&Number.isInteger(x.kind)&&x.kind>=0&&x.kind<6&&Number.isInteger(x.weight)&&x.weight>0&&x.weight<=99999&&Number.isInteger(x.start)&&Number.isInteger(x.end)&&x.start<=0&&x.end>=x.start&&x.start>=-3650&&x.end<3650}
function restoreSample(){
try{
 const mem=window.dopPilot?.publicOnly?null:JSON.parse(localStorage.getItem(KEY))
 if(mem){
 restoreLabels(mem.labels);
 if(valid(mem.item))add(mem.item)
 foods.forEach((f,i)=>{const rec=mem.log&&mem.log[i];if(rec&&[1,2,3].includes(rec.hue)){readings[i]=rec;f[3]=rec.hue}})
 }
}catch(e){saveOK=false}
}
if(!window.dopPilot)restoreSample()
function save(){
 if(window.dopPilot?.publicOnly||window.dopPilot?.paused)return 'Chưa lưu'
 if(personal)return writePackage(index)
 try{if(saveOK)localStorage.setItem(KEY,JSON.stringify({item:added,log:readings,labels}))}catch(e){saveOK=false}
 return saveOK?'Đã lưu trên trình duyệt này':'Chỉ giữ trong phiên này'
}
function toast(msg){
 clearTimeout(toastID);$('#tip').textContent=msg;$('#tip').className='toast16'
 toastID=setTimeout(()=>{$('#tip').textContent='';$('#tip').className=''},2600)
}
document.body.insertAdjacentHTML('beforeend','<div id="tip" role="status"></div>')
function btn(a,t,c='mainbutton'){return '<button type="button" data-act="'+a+'" class="'+c+'">'+t+'</button>'}
let addOrigin='my',quick=false
function go(k){
 if(editing&&$('#paper'))return leaveQuestion(k)
 if(history.state?.editing&&state()!==k){
  try{history.replaceState({from:state()},'','#'+k);inPageRoute='';return render()}catch{}
 }
 if(state()!==k){
  try{history.pushState({from:state()},'','#'+k);inPageRoute=''}
  catch{inPageRoute=k}
 }
 render()
}
function resetShelf(){day=group=-1;sort=filter=0;query=''}
function dismiss(){
 if(quick&&overlay.querySelector('.sheet')){quick=false;go('tu');return}
 closePop()
}
function closePop(){
 if($('.guide,.assist[aria-expanded=true]'))releaseGuide()
 stopCamera()
 discardPhoto()
 clearTimeout(timer);locked=false;overlay.innerHTML='';document.body.style.overflow=panel.firstChild?'hidden':''
 if(returning&&returning.isConnected)returning.focus({preventScroll:true})
 returning=null
 if(shelfRefreshPending){
  shelfRefreshPending=false
  if(personal&&state()==='my'){
   const y=scrollY
   openPersonal();dash();window.scrollTo(0,y)
  }
 }
 showConflict()
}
function pop(html){
 if($('.assist[aria-expanded=true]'))releaseGuide()
 stopCamera()
 endMotion()
 if(!overlay.firstChild)returning=document.activeElement
 overlay.innerHTML='<div class="tray">'+html+'</div>'
 document.body.style.overflow='hidden';$('.tray').onclick=e=>{if(e.target===e.currentTarget)dismiss()}
 showConflict()
 overlay.querySelector('button:not(:disabled)').focus({preventScroll:true})
}
function examples(){
 const list=[['FL-01','Cá hồi phi lê','Xem phiếu thử có sẵn'],['FL-07',added?'Mở phiếu trải nghiệm đã lưu':'Thử từ đầu',added?'Xem lại món bạn đã thêm':'Điền thông tin và đọc giấy thử'],['FL-03','Gói đã quá hạn','Xem cách hiển thị cảnh báo'],['loi','Mã QR không hợp lệ','Xem cách nhập lại mã']]
 pop(`<div class="popup enter" role="dialog" aria-modal="true" aria-label="Thử các mã QR"><div class="cap">Tủ trải nghiệm · 23/12/2026</div><h2>Thử với một món ăn</h2><p class="muted">Chọn món hoặc tình huống bạn muốn thử. Kết quả sẽ nằm riêng trong Tủ trải nghiệm.</p>${list.map(([key,n,d])=>btn('link:'+key,'<span>'+n+'<small>'+d+'</small></span>'+nextIcon,'case')).join('')}${btn('cancel','Quay lại','textbtn')}${added||Object.keys(personal?demoSnapshot.labels:labels).length||Object.keys(personal?demoSnapshot.readings:readings).length?btn('askreset','Đặt lại dữ liệu trải nghiệm','textbtn'):''}${btn('customer','Tôi có giấy thử riêng','textbtn realExit')}</div>`)
}
// Reserve the actual square image before it loads. A missing image never gives a simulated reading.
function sampleFrame(failed=false){
 return '<div class="frame'+(failed?' fail':'')+'" data-image="loading" aria-busy="true"><span class="squareSpacer" aria-hidden="true"></span><img src="'+photo+'" width="1254" height="1254" alt="'+(failed?'Hình hướng dẫn: vùng màu bị lóa':'Giấy thử trong ảnh có ô tím cạnh mã QR')+'">'+(failed?'':'<i class="beam"></i>')+'<span class="sampleLoad" role="status">Đang mở ảnh…</span></div>'
}
function watchSampleFrame(){
 const frame=$('.sheet .frame'),img=frame.querySelector('img'),msg=frame.querySelector('.sampleLoad'),capture=$('.sheet [data-act=match]')
 const set=state=>{
  if(!frame.isConnected)return
  frame.dataset.image=state;frame.setAttribute('aria-busy',String(state==='loading'))
  msg.hidden=state==='ready';msg.textContent=state==='error'?(capture?'Chưa mở được ảnh. Quay lại rồi thử lần nữa.':'Chưa mở được ảnh. Chọn Thử lại hoặc Quay lại.'):'Đang mở ảnh…'
  if(capture){
   const focused=document.activeElement===capture
   capture.disabled=state!=='ready'
   if(focused&&capture.disabled)$('[data-act=cancel]').focus({preventScroll:true})
  }
 }
 img.addEventListener('load',()=>set('ready'),{once:true})
 img.addEventListener('error',()=>set('error'),{once:true})
 set(img.complete?(img.naturalWidth?'ready':'error'):'loading')
}
function openScan(){
 pop(`<div class="sheet enter" role="dialog" aria-modal="true" aria-label="Tập đọc ô màu"><h2 aria-live="polite">Ô màu nằm cạnh mã QR</h2>${sampleFrame()}<p>Ảnh trải nghiệm</p>${btn('match','Đọc màu trên ảnh','capture')}${btn('glare','Thử với ảnh bị lóa','minor')}${btn('cancel','Quay lại','cancel')}</div>`)
 watchSampleFrame();monitorFrames()
}
function glare(){
 pop(`<div class="sheet enter" role="dialog" aria-modal="true" aria-label="Ảnh bị lóa"><h2>Chưa đọc được màu</h2>${sampleFrame(true)}<p>Ô đổi màu bị lóa. Hãy nghiêng máy một chút rồi thử lại.</p>${btn('scan','Thử lại','capture')}${btn('manual','Tự chọn màu','minor')}${btn('cancel','Quay lại','cancel')}</div>`)
 watchSampleFrame()
}
function match(e){
 if(locked||$('.sheet .frame')?.dataset.image!=='ready')return
 locked=true
 const sheet=$('.sheet'),reduced=lightMode()
 sheet.classList.add('match');sheet.querySelector('h2').textContent='Đã đọc màu trên ảnh'
 sheet.querySelector('.capture').textContent='Đang mở kết quả…';sheet.querySelector('.minor').style.visibility='hidden'
 if(!reduced&&prefs.buzz&&e.isTrusted&&navigator.vibrate){try{navigator.vibrate(30)}catch{}}
 timer=setTimeout(()=>{
 const rect=$('.frame').getBoundingClientRect()
 quick=false;result(1,'Ảnh mẫu')
 if(!reduced)animateReading(rect)
 },reduced?220:510)
}
function picture(i){
 if(personal)return packageCard(i)
 const [n,g]=foods[i],k=i===6?added.kind:i
 return `<div class="pack"><div class="picture">${i===0?'<img src="'+photo+'" alt="Gói cá hồi có ô tròn màu cạnh QR">':thumb(k,false).replace('thumb','product')}<label>${short(i)} · ${i===6?'Đã thêm vào tủ trải nghiệm':'Gói trải nghiệm'}</label></div><div class="pair"><div><h1>${esc(n)}</h1>${alias(i)}<p>${g} g · Ngăn ${cold(i)}</p></div><strong>${date(foods[i][2]).slice(0,5)} · HSD</strong></div></div>`
}
function schedule(i,view){
 if(personal)return storageCard(i,view)
 const start=i===6?added.start:i===2?-3:-1,d=foods[i][2],percent=d<=0?100:Math.round(-start*100/(d-start))
 return `<article class="surface storage"><small class="sampleDate">Ngày trải nghiệm: 23/12</small><div class="line1"><strong>Hạn trên bao bì</strong>${status(d)}</div><div class="time"><i style="width:${percent}%"></i></div><div class="line1"><small>${i===6?'Ngày mua':'Đóng gói'} · ${date(start).slice(0,5)}</small><small>${date(d)}</small></div>${details(i)}</article>`
}
function colorLimit(){return '<p class="note colorLimit">Màu chỉ để theo dõi. Độ tươi và an toàn cần đánh giá riêng.</p>'}
function showingResult(){
 return mode==='result'||mode==='saved'||(!personal&&mode==='start'&&!!readings[index])
}
function safety(d){
 if(personal||showingResult()){
  // The reading controls explain color limits. Keep the date warning separate.
  if(d===null||d>0)return ''
  return '<div class="safety '+(d<0?'over':'')+'">'+info+'<b>'+(d<0?'Đã quá hạn trên bao bì.':'Hôm nay là ngày hết hạn trên bao bì.')+'</b></div>'
 }
 return `<div class="safety ${d<0?'over':''}">${info}<span>${d<0?'<b>Đã quá hạn trên bao bì.</b> ':d===0?'<b>Đến hạn hôm nay.</b> ':''}Màu chỉ để theo dõi. Độ tươi và an toàn cần đánh giá riêng.</span></div>`
}
function manual(){closePop();mode='manual';selected=0;paint()}
function result(k,source){
 closePop()
 const tip=$('#tip')
 if(personal&&tip.textContent==='Đã kích hoạt · Chưa đọc màu'){
  clearTimeout(toastID);tip.textContent='';tip.className=''
 }
 selected=k;mode='result';via=source;paint()
}
function actionArea(i,view){
 if(personal&&mode!=='manual'&&mode!=='unclear')return readingCard(i,view)
 const previous=foods[i][3],last=readings[i],cap=t=>'<div class="cap">'+t+'</div>'
 if(mode==='manual')return cap(personal?'Phiếu của tôi':'Phiếu trải nghiệm')+`<h2>Chọn màu giống giấy thử</h2><p class="muted">Chọn màu gần nhất với ô đổi màu trên giấy thử.</p>${personal?colorLimit():'<p class="shortnote">Chọn màu trong bài thực hành.</p>'}<div class="swatches">${[1,2,3].map(k=>btn('pick'+k,'<i style="background:'+tones[k]+'"></i>'+names[k],'sw')).join('')}</div><div class="choice" aria-live="polite">Nếu khó phân biệt, hãy chọn “Không rõ màu”.</div>`+btn('unclear','Không rõ màu','outline')+btn('start','Quay lại','textbtn')
 if(mode==='unclear')return cap('Chưa ghi nhận')+'<h2>Thử chọn lại màu</h2><p class="muted">Hãy xem lại dưới ánh sáng tự nhiên, tránh chỗ bị lóa. Nếu vẫn chưa rõ, bạn có thể bỏ qua.</p>'+btn('manual','Chọn lại màu')+btn('start','Bỏ qua lần này','textbtn')
 if(showingResult())return resultPanel(i,last,mode!=='result',view)
 return cap(previous?'Lần gần nhất · '+names[previous]:'Phiếu trải nghiệm')+'<h2>'+(previous?'Xem lại màu giấy thử':'Xem màu giấy thử')+'</h2>'+
 (i===0?'<p class="muted">Hãy thử đọc màu trên ảnh bên dưới.</p><div class="hintpic"><div class="crop"><img src="'+photo+'" alt=""></div><span><b>Tìm ô tròn cạnh mã QR</b><br>Không cần mở camera.</span></div>'+btn('scan',scan+'Tập đọc ô màu')+btn('manual','Tự chọn màu','outline'):'<p class="muted">So sánh ô đổi màu trên giấy thử với bảng màu bên dưới. Bạn có thể bỏ qua nếu chưa rõ.</p>'+btn('manual','Tự chọn màu'))+
 (previous?'<div class="later"><span>'+dot(tones[previous])+names[previous]+'</span><span>'+sampleSource(i)+'</span></div>':'')
}
// Take one civil date and color snapshot for both halves of the receipt.
function paperDecision(i,live=mode==='result'){
 const context=personal?'personal':'sample'
 const p=personal?packages[i]:{exp:foods[i][2]===null?null:iso(base+foods[i][2]*dayms)}
 const saved=personal?p.result:readings[i]
 const reading=live?(personal?{hex:measurement||tones[selected],manual:!measurement}:{hue:selected,source:via}):saved
 const observed=reading?colorView(context,reading,live,!!activePhoto?.selection):null
 return decisionView(p,{day:iso(base),context,observed})
}
// Rebase only date-dependent DOM. Keep the live form, image, comparison,
// drawer and controls in place, including when a sleeping tab resumes.
function refreshDay(updateReceipt=true){
 if(!personal)return
 const today=dayNow()
 if(base===today)return
 const focus=document.activeElement,act=focus.closest('.hist')?null:focus.dataset?.act
 const bar=focus.closest('.hist')&&base+Number(focus.dataset.act.slice(1))*dayms
 const drawer=$('.detail16'),y=scrollY,top=drawer?.scrollTop
 base=today
 packages.forEach((p,j)=>{foods[j][2]=decisionView(p,{day:iso(base)}).expiry})
 if($('#buy'))$('#buy').max=iso(base)
 refreshShelfDay()
 if(updateReceipt&&index>=0&&$('.storage')){
  const view=paperDecision(index)
  const active=$('.active16')
  const focusedLink=focus.closest('.storage,.qualityEstimate')&&focus.href
  $('.storage').outerHTML=storageCard(index,view)
  if($('.qualityEstimate'))$('.qualityEstimate').outerHTML=remainingCard(view)
  active.parentElement.querySelector('.safety')?.remove()
  active.insertAdjacentHTML('beforebegin',safety(view.expiry))
  if(focusedLink)all('.storage a,.qualityEstimate a').find(a=>a.href===focusedLink)?.focus({preventScroll:true})
 }
 if(bar)($('.hist [data-act="d'+(bar-base)/dayms+'"]')||$('#inventoryTitle')).focus({preventScroll:true})
 if(!focus.isConnected&&act)($('[data-act="'+act+'"]')||$('#inventoryTitle'))?.focus({preventScroll:true})
 if(drawer)drawer.scrollTop=top
 window.scrollTo(0,y)
}
let midnightTimer
function syncDay(){
 if(window.dopPilot?.paused)return
 clearTimeout(midnightTimer)
 const now=Date.now()
 const next=Date.parse(vnDay(now)+'T00:00:00+07:00')+dayms
 midnightTimer=setTimeout(syncDay,next-now)
 refreshDay()
}
window.addEventListener('pageshow',syncDay)
window.addEventListener('focus',syncDay)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDay()})
function paint(){
 endMotion()
 const pane=panel.firstChild?$('.detail16'):main
 const i=index
 refreshDay(false)
 const view=paperDecision(i)
 const compact=personal&&mode==='result'&&!measurement
 pane.innerHTML=`<div class="wrap ${showingResult()?'measured':''}${compact?' handPick':''}"><div class="breadcrumb">${panel.firstChild?btn('back',backIcon+(personal?'Tủ của tôi':'Tủ trải nghiệm'),'back'):btn(personal?'shelf':'demoShelf',backIcon+(personal?'Tủ của tôi':'Tủ trải nghiệm'),'back')}${personal||panel.firstChild?'<span>'+(personal?short(index):'Ngày trải nghiệm: 23/12')+'</span>':btn('examples','Mã thực hành ›','sampleMenu')}${panel.firstChild?btn('help','Hướng dẫn','drawerGuide'):''}</div><div class="flow">${picture(i)}<div class="right16">${foods[i][2]!==null&&foods[i][2]<=0?safety(foods[i][2]):''}<article class="surface active16">${actionArea(i,view)}</article>${schedule(i,view)}${foods[i][2]===null||foods[i][2]>0?safety(foods[i][2]):''}</div></div></div>`
 if(panel.firstChild) $('.detail16').classList.toggle('reading',showingResult())
 if(pane===main&&$('.measured')){
  const left=document.createElement('div')
  left.className='summarypack'
  const pack=$('.pack')
  pack.before(left);left.appendChild(pack)
  left.appendChild($('.storage'))
 }
 if(mode==='manual')all('.sw').forEach(b=>b.setAttribute('aria-pressed',false))
 if(panel.firstChild)pane.scrollTop=0;else window.scrollTo(0,0)
 mountPhoto()
 showConflict()
 const h=pane.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true})
 if(!$('.meter')&&mode!=='start'&&!lightMode()&&h.animate)h.animate([{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180})
}
function pick(k){
 selected=k;all('.sw').forEach((b,i)=>b.setAttribute('aria-pressed',i+1===k))
 $('.choice').innerHTML='Đã chọn <b>'+names[k]+'</b>.'+btn('confirm','Xem kết quả màu '+names[k].toLowerCase())
}
function activation(review=false){
 let x=draft||{kind:0,cold:0,weight:500,start:0,end:2}
 const entry=n=>date(n).split('/').reverse().join('-')
 main.innerHTML=`<div class="wrap"><div class="breadcrumb"><span class="flag">${checkmark}Phiếu trải nghiệm · FL-07</span>${btn('examples','Mã thực hành ›','sampleMenu')}</div><div class="flow"><div><div class="pack"><div id="preview" class="picture">${thumb(x.kind).replace('thumb','product')}<label>FL-07</label></div><div class="pair"><div><h1 id="picked">${foods[x.kind][0]}</h1><p>Giấy thử trải nghiệm · Dùng một lần</p></div></div></div></div>
 <div><article class="surface form"><div class="cap">${review?'Bước 2 / 2':'Bước 1 / 2'}</div>${review?`<div class="review"><h2>Kiểm tra phiếu trải nghiệm FL-07</h2><dl><dt>Thực phẩm</dt><dd>${foods[x.kind][0]}</dd><dt>Khối lượng</dt><dd>${x.weight} g</dd><dt>Bảo quản</dt><dd>Ngăn ${x.cold?'đông':'mát'}</dd><dt>Ngày mua</dt><dd>${date(x.start)}</dd><dt>Hạn trên bao bì</dt><dd>${date(x.end)}</dd></dl>${x.end<=0?safety(x.end):''}<div class="note">Phiếu này sẽ nằm trong tủ trải nghiệm. Bạn có thể chọn màu sau.</div>${btn('activate','Thêm vào tủ trải nghiệm')}${btn('edit','Sửa thông tin','textbtn')}</div>`:`
 <h2>Bạn muốn thử món nào?</h2><p class="muted">Đây là phiếu trải nghiệm. Bạn có thể sửa thông tin điền sẵn rồi thử lưu vào tủ trải nghiệm.</p>
 <form id="activateForm" novalidate><label>Thực phẩm<select id="kind">${opt(initial.map(f=>f[0]))}</select></label><div class="double"><label>Khối lượng (g)<input type="number" id="weight" min="1" max="99999" inputmode="numeric" value="${x.weight}"></label><label>Bảo quản<select id="cold">${opt(['Ngăn mát','Ngăn đông'])}</select></label></div>
 <div class="double"><label>Ngày mua<input id="purchase" type="date" value="${entry(x.start)}" max="2026-12-23"></label><label>Hạn trên bao bì<input id="end" type="date" value="${entry(x.end)}"></label></div><div id="problem" class="error" role="alert"></div><button class="mainbutton" type="submit"><span>Kiểm tra thông tin</span></button></form>`}</article>
 ${btn('demoShelf','Về tủ trải nghiệm','textbtn')}</div></div></div>`
 if(!review){
 $('#kind').value=x.kind;$('#cold').value=x.cold
 $('#kind').onchange=e=>{let k=+e.target.value;$('#preview').innerHTML=thumb(k).replace('thumb','product')+'<label>FL-07</label>';$('#picked').textContent=foods[k][0]}
 $('#activateForm').oninput=()=>{$('#problem').textContent=''}
 $('#activateForm').onsubmit=e=>{
 e.preventDefault()
 const fail=(id,t)=>{$('#problem').textContent=t;$(id).focus()}
 const obj={kind:+$('#kind').value,cold:+$('#cold').value,weight:+$('#weight').value,start:offset($('#purchase').value),end:offset($('#end').value)}
 if(!Number.isInteger(obj.weight)||obj.weight<1||obj.weight>99999)return fail('#weight',gramHint(obj.weight))
 if(!Number.isInteger(obj.start)||obj.start>0||obj.start< -3650)return fail('#purchase','Kiểm tra ngày mua. Ngày trải nghiệm là 23/12/2026.')
 if(!valid(obj))return fail('#end','Hạn phải từ ngày mua trở đi và trong phạm vi 10 năm của bản thử.')
 draft=obj;activation(true)
 }
 }
 window.scrollTo(0,0)
}
function render(){
 if(window.dopPilot?.defer(state()))return
 editing=false;exitTo=null
 quick=false
 activePhoto=null;measurement=null
 endMotion()
 closePop()
 const route=state(),was=prev;prev=route
 guideHistoryURL=history.state?.guide?location.href:''
 panel.innerHTML='';document.body.style.overflow='';main.removeAttribute('aria-hidden')
 mode='start';selected=0;index=-1
 if(window.dopPilot?.intercept(route))return
 if(customerRoute(route,was))return
 const direct=route.match(/^FL-0([1-7])$/),drawer=route.match(/^tu-([1-7])$/)
 if(route==='tu'){dash();window.scrollTo(0,was.startsWith('tu-')?position:0);if(was.startsWith('tu-')){const b=$('[data-act="p'+(+was.slice(-1)-1)+'"]');if(b)b.focus({preventScroll:true})}return}
 if(drawer&&foods[+drawer[1]-1]){
 dash();index=+drawer[1]-1;panel.innerHTML='<div class="screen"><div class="detail16" role="dialog" aria-modal="true" aria-label="Chi tiết gói"></div></div>'
 main.setAttribute('aria-hidden','true');document.body.style.overflow='hidden';$('.screen').onclick=e=>{if(e.target===e.currentTarget)back()};paint();return
 }
 if(route==='FL-07'&&!added)return activation()
 if(direct&&foods[+direct[1]-1]){index=+direct[1]-1;paint();return}
 main.innerHTML='<div class="wrap"><article class="surface empty"><div class="qr16">'+scan+'</div><h2>Không nhận ra mã này</h2><p class="muted">Hãy kiểm tra mã in trên giấy thử. Bạn có thể nhập lại mã hoặc mở camera để quét.</p>'+btn('retrySerial','Nhập lại mã trên giấy thử')+btn('retryQR','Quét lại mã QR','outline')+btn('examples','Chọn mã QR thực hành','textbtn')+btn('demoShelf','Về tủ trải nghiệm','textbtn')+'</article></div>'
}
function back(){
 if(personal){if(!inPageRoute&&history.state?.from==="my")history.back();else go("my");return}
 if(!inPageRoute&&history.state&&history.state.from==='tu')history.back()
 else go('tu')
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]')
 if(!b||overlay.firstChild&&!overlay.contains(b)||panel.firstChild&&main.contains(b)||e.detail>1)return
 const a=b.dataset.act
 if(window.dopPilot?.paused)return
 if(window.dopPilot?.publicOnly&&['record','activate','applyMeta','resetdemo','liveQR','livePhoto','metadata','askreset'].includes(a))return
 if(personal&&['bind','seal','applyMeta','deleteOne'].includes(a))return saveFromTab(a,b)
 if(personal&&a==='discardLocal'){
  if(window.dopPilot?.issue&&!confirm('Bỏ phần đang làm và trở về tủ?'))return
  window.dopPilot?.discardTemporary(tag)
  if($('#paper')||$('.confirm52'))removeDraft(tag)
  editing=false;pending=null;resetShelf();go('my');return
 }
 if(a==='retrySerial'||a==='retryQR'){
  addOrigin='tu';go('home')
  const again=()=>{if($('#serial')){if(a==='retryQR')cameraAction('liveQR');else $('#serial').focus()}}
  if(window.dopPilot)window.dopPilot.navigation.then(again)
  else again()
  return
 }
 if(a==='hint')return toggleHint(b)
 if(cameraAction(a))return
 if(a==='customer'){addOrigin=personal?'my':'tu';go('home');return}
 if(a==='exitAdd'){go(addOrigin);return}
 if(a==='leaveForm'){go(history.state?.from==='home'?'home':'my');return}
 if(a==='cancelForm'){cancelDraft();return}
 if(a==='keepEntry'||a==='dropDraft'){finishEntry(a==='keepEntry');return}
 if(a==='draft'){storeDraft();return}
 if(a==='removeOne'){confirmRemoval();return}
 if(a==='deleteOne'){deleteOne();return}
 if(a==='shelf'&&b.closest('header')){resetShelf();go('my');return}
 if(a==='demoShelf'){resetShelf();go('tu');return}
 if(a==='quickScan'){go('FL-01');quick=true;openScan();return}
 if(a==='graphSwitch'){
  const box=$('.graphs'),show=box.classList.toggle('byGroup')
  const next=box.querySelector(show?'.mix button':'.deadlines button')
  next.focus({preventScroll:true});return
 }

 if(personal&&customerAction(a,e))return
 if(a==='help'||a==='settings')return help(b,a==='settings')
 if(a==='metadata')return editLabel()
 if(a==='applyMeta')return commitLabel()
 if(a==='cancel')return dismiss()
 if(locked)return
 if(a==='examples'||a==='newtag')examples()
 else if(a.startsWith('link:'))go(a.slice(5))
 else if(a==='back')back()
 else if(a==='shelf'||a==='view'){if(a==='view')resetShelf();go('tu')}
 else if(a==='manual')manual()
 else if(a==='scan')openScan()
 else if(a==='glare')glare()
 else if(a==='match')match(e)
 else if(a==='start'||a==='unclear'){mode=a;paint()}
 else if(a.startsWith('pick'))pick(+a.slice(4))
 else if(a==='confirm'&&selected)result(selected,'Tự đối chiếu')
 else if(a==='record'&&selected&&mode==='result'){
 readings[index]={hue:selected,source:via};foods[index][3]=selected
 save();mode='saved';if(panel.firstChild)rows();paint();savedFeedback()
 }
 else if(a==='activate'&&valid(draft)&&!added){
 add(draft);draft=null;resetShelf();const msg=save();render();toast('FL-07 · '+msg)
 }
 else if(a==='edit')activation()
 else if(a==='askreset')pop('<div class="popup" role="dialog" aria-modal="true" aria-label="Đặt lại"><h2>Đặt lại tủ trải nghiệm?</h2><p class="muted">Thao tác này xóa phiếu FL-07 và các thay đổi trong tủ trải nghiệm. Tủ của tôi vẫn được giữ nguyên.</p>'+btn('cancel','Giữ dữ liệu')+btn('resetdemo','Đặt lại tủ trải nghiệm','textbtn')+'</div>')
 else if(a==='resetdemo'){if(personal)leavePersonal();foods.splice(0,foods.length,...initial.map(f=>f.slice()));cats.length=6;readings={};labels={};added=draft=null;resetShelf();save();go('FL-01')}
 else if(/^p[0-6]$/.test(a)){position=scrollY;go('tu-'+(+a[1]+1))}
 else if(state()==='tu')action(a)
})
document.addEventListener('keydown',e=>{
 if(window.dopPilot?.paused)return
 const m=overlay.firstChild||$('.detail16');if(!m)return
 if(e.key==='Escape'){e.preventDefault()
  const hint=$('.assist[aria-expanded=true]')
  if(hint)toggleHint(hint)
  else if(overlay.firstChild)dismiss()
  else back()
 }
 if(e.key==='Tab'){
 const bs=Array.from(m.querySelectorAll('button:not([disabled]),video[tabindex],input,select,summary,canvas,a[href]')).filter(b=>b.offsetWidth>0)
 const i=bs.indexOf(document.activeElement)
 if(i<0||i===0&&e.shiftKey||i===bs.length-1&&!e.shiftKey){e.preventDefault();bs[e.shiftKey?bs.length-1:0].focus()}
 }
})
history.scrollRestoration='manual'
window.onpopstate=browserRoute;window.onhashchange=()=>{if(!inPageRoute&&prev!==state())browserRoute()};render()

