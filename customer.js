// Test records are keyed by the printed code, never by a food name.
const catalog=[
 ['Thịt heo miếng',1,0,3,5],['Thịt bò miếng',3,0,3,5],
 ['Thịt heo xay',1,0,1,2],['Thịt bò xay',3,0,1,2],['Thịt gà',2,2,1,2],
 ['Cá hồi',0,1,1,2],['Cá tươi khác',0,1,1,2],['Tôm',4,1,1,2],['Mực',4,1,1,2]
]
const conditions=['Ngăn mát ≤ 4°C','Đông liên tục ≤ −18°C','Nhiệt độ phòng','Đã rã đông','Không rõ / gián đoạn']
const tagPattern=/^FL-[A-F0-9]{8}$/, prefix='freshleaf-user52:'
let personal=false,packages=[],demoSnapshot,registry={},pending=null,tag=''
let durable=true
const dayNow=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())}
const iso=n=>new Date(n).toISOString().slice(0,10)
const dayText=s=>s.split('-').reverse().join('/')
const validDay=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(Date.parse(v))===v
const isHex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)
function validPack(p){
 return p&&typeof p.code==="string"&&tagPattern.test(p.code)&&Number.isInteger(p.type)&&catalog[p.type]&&
 Number.isInteger(p.storage)&&conditions[p.storage]&&validDay(p.bought)&&
 (!p.exp||validDay(p.exp))&&(!p.weight||Number.isInteger(p.weight))&&
 (!p.result||isHex(p.result.hex)&&Number.isFinite(p.result.time))
}
const usedCodes=new Set(), temporary=new Set()
const draftKey='freshleaf-drafts-v1'
let drafts={}
try{
 const items=JSON.parse(sessionStorage.getItem(draftKey)||'{}')
 for(const [id,p] of Object.entries(items)){
  if((validPack(p)||incomplete(p))&&tagPattern.test(id)&&p.code===id&&!p.result&&typeof p.fields?.source==='string')drafts[id]=p
 }
}catch{}
function loadPersonal(){
 try{
  const recordStore=window.localStorage
  if(!recordStore)return
  for(let i=0;i<recordStore.length;i++){
   const key=recordStore.key(i)
   if(!key.startsWith(prefix))continue
   try{const p=JSON.parse(recordStore.getItem(key));if(p&&tagPattern.test(p.code)&&prefix+p.code===key){
    if(p.deleted===true){usedCodes.add(p.code);delete registry[p.code];delete drafts[p.code]}
    else if(validPack(p)&&!temporary.has(p.code)){registry[p.code]=p;delete drafts[p.code]}
   }}catch{}
  }
 }catch{durable=false}
}
function writePackage(i){
 const p=packages[i]
 if(durable)try{
  const existing=JSON.parse(localStorage.getItem(prefix+p.code))
  if(existing?.deleted){render();return 'Phiếu đã xóa ở cửa sổ khác'}
  if(validPack(existing)&&existing.code===p.code&&existing.result)p.result=existing.result
  localStorage.setItem(prefix+p.code,JSON.stringify(p))
 }catch{durable=false}
 if(!durable)temporary.add(p.code)
 return durable?'Đã lưu trên trình duyệt này':'Chỉ giữ đến khi tải lại trang'
}
function openPersonal(){
 if(!personal)demoSnapshot={foods:foods.slice(),cats:cats.slice(),labels,readings}
 personal=true;loadPersonal()
 base=dayNow();labels={};readings={}
 packages=Object.values(registry)
 foods.length=cats.length=0
 packages.forEach((p,i)=>{
  const [name,kind,cat]=catalog[p.type]
  p.kind=kind
  const clean={}
  for(const k of ['source','title','slot'])clean[k]=String(p.fields?.[k]||'').slice(0,32)
  labels[i]=p.fields=clean
  foods.push([name,p.weight||null,p.exp?offset(p.exp):null,0]);cats.push(cat)
 })
}
function leavePersonal(){
 if(!personal)return
 personal=false;resetShelf();base=Date.UTC(2026,11,23)
 foods.splice(0,foods.length,...demoSnapshot.foods);cats.splice(0,cats.length,...demoSnapshot.cats)
 labels=demoSnapshot.labels;readings=demoSnapshot.readings
}
function customerRoute(r,was){
 const drawer=r.startsWith('my-')&&tagPattern.test(r.slice(3))
 if(!(r==='home'||r==='my'||tagPattern.test(r)||drawer)){leavePersonal();return false}
 if(!personal)resetShelf()
 openPersonal()
 tag=drawer?r.slice(3):r
 if(r==='home'){landing();showDrafts();return true}
 if(r==='my'){
  dash()
  const previous=was.startsWith('my-')?packages.findIndex(p=>p.code===was.slice(3)):-1
  window.scrollTo(0,previous>=0?position:0)
  if(previous>=0)document.querySelector('[data-act="p'+previous+'"]')?.focus({preventScroll:true})
  return true
 }
 const i=packages.findIndex(p=>p.code===tag)
 if(i<0){
  if(usedCodes.has(tag)||drawer){
   main.innerHTML=`<div class="wrap"><article class="surface empty"><div class="cap">${tag}</div><h2>${usedCodes.has(tag)?'Giấy thử đã dùng':'Không còn phiếu này'}</h2><p class="muted">Phiếu đã được xóa. Hãy dùng giấy mới cho lần thử tiếp theo.</p>${btn('shelf','Về tủ của tôi')}${btn('customer','Thêm giấy mới','outline')}</article></div>`
  }else{
   pending=drafts[tag]||null
   register()
  }
  return true
 }
 if(drawer){
  dash();panel.innerHTML='<div class="screen"><div class="detail16" role="dialog" aria-modal="true" aria-label="Phiếu thử"></div></div>'
  main.setAttribute('aria-hidden','true');document.body.style.overflow='hidden'
  $('.screen').onclick=e=>{if(e.target===e.currentTarget)back()}
 }
 index=i;if(packages[i].result)mode='saved';paint();return true
}
function landing(){
 main.innerHTML=`<div class="wrap addPaper"><div class="breadcrumb">${btn('exitAdd',backIcon+(addOrigin==='tu'?'Tủ mẫu':'Tủ của tôi'),'back')}<span>Thêm vào tủ cá nhân</span></div>
 <div class="flow"><div class="pack"><div class="picture"><img src="${photo}" alt="Minh họa vị trí mã QR và ô màu"><label>Minh họa</label></div><div class="pair"><div><h1>Một mã, một lần thử</h1><p>Lưu phiếu trong tủ rồi bỏ giấy sau khi thử.</p></div></div></div>
 <div><article class="surface form"><div class="cap">Bắt đầu</div><h2>Thêm vào tủ của tôi</h2><p class="muted">Quét QR bằng camera điện thoại để đến thẳng phiếu. Nếu đã vào web, bạn có thể nhập mã in trên tem.</p>
 <form id="codeInput"><label>Mã trên tem<input id="serial" maxlength="160" autocapitalize="characters" autocomplete="off" placeholder="FL-7B30A192"></label><div class="error" role="alert" id="problem"></div><button class="mainbutton">Mở phiếu thử</button></form>
 ${btn('liveQR','Quét QR bằng camera','outline')}${btn('trytag','Tạo mã thử trong tủ cá nhân','outline')}<p class="note">Bản thử lưu phiếu trong trình duyệt này. Chưa xác thực mã với nhà phát hành.</p></article>
 ${btn('demoShelf','Khám phá tủ mẫu','textbtn')}</div></div></div>`
 $('#codeInput').onsubmit=e=>{e.preventDefault();const c=parseLabel($('#serial').value);if(tagPattern.test(c))go(c);else $('#problem').textContent='Kiểm tra mã FL- và 8 ký tự 0–9, A–F.'}
 window.scrollTo(0,0)
}
function register(){
 const x=pending||{type:0,storage:4,bought:iso(base),weight:'',exp:'',fields:{source:''}}
 const name=catalog[x.type][0]
 main.innerHTML=`<div class="wrap paperEntry"><div class="breadcrumb">${btn('leaveForm',backIcon+'Quay lại','back')}<span>${tag} · Một lần</span></div><div class="flow">
 <div class="pack"><div class="picture wideFood"><span class="food product" id="cover"></span><label>Minh họa</label></div><div class="pair"><div><h1 id="meat">${name}</h1><p>${drafts[tag]?'Bản nháp trong thẻ này':'Tủ cá nhân · Chưa đăng ký'}</p></div></div></div>
 <article class="surface form"><div class="cap">Bước 1 / 2 · Thực phẩm sống</div><h2>Hôm nay bạn thử gì?</h2>
 <form id="paper" novalidate><label>Loại thực phẩm<select id="which">${opt(catalog.map(a=>a[0]))}</select></label>
 <div class="double"><label class="dateField">Ngày mua<input id="buy" type="date" max="${iso(base)}" required value="${esc(x.bought)}"></label><label>Nơi mua<input maxlength="32" id="place" value="${esc(x.fields.source)}" placeholder="Ví dụ chợ gần nhà"></label></div>
 <label>Bảo quản từ khi mua<select id="condition">${opt(conditions)}</select></label>
 <details class="extra" ${x.weight||x.exp?'open':''}><summary>Khối lượng, hạn nhãn (nếu có)</summary><div class="double"><label>Khối lượng (g)<input type="number" id="grams" min="1" max="99999" value="${esc(x.weight||'')}"></label><label class="dateField">Hạn trên nhãn<input type="date" id="expire" value="${esc(x.exp)}"></label></div></details>
 <div class="error" role="alert" id="problem"></div><button type="submit" class="mainbutton"><span>Kiểm tra thông tin</span></button>
 <div class="paperTools">${btn('draft','Lưu tạm','outline')}${btn('cancelForm','Hủy','textbtn')}</div></form></article></div></div>`
 const change=()=>{const [n,k]=catalog[+$('#which').value];$('#cover').style.backgroundPosition=(k%3)*50+'% '+(k>2?100:0)+'%';$('#meat').textContent=n}
 $('#which').value=x.type;$('#condition').value=x.storage;$('#which').onchange=change;change()
 $('#paper').oninput=changedPaper;$('#paper').onchange=changedPaper
 $('#paper').onsubmit=e=>{
  e.preventDefault()
  const bad=Array.from($('#paper').elements).find(el=>!el.validity.valid)
  if(bad){
   if(bad.closest('details'))bad.closest('details').open=true
   $('#problem').textContent=bad.id==='grams'?'Nhập số gam nguyên từ 1 đến 99.999.':bad.id==='buy'?'Chọn ngày mua hợp lệ, không sau hôm nay.':'Kiểm tra lại ngày trên nhãn.'
   bad.focus();return
  }
  const p={type:+$('#which').value,bought:$('#buy').value,storage:+$('#condition').value,weight:+$('#grams').value,fields:{source:$('#place').value.trim()},exp:$('#expire').value,code:tag}
  if(!validPack(p)||offset(p.bought)>0||p.exp&&p.exp<p.bought){
   $('.extra').open=true;$('#problem').textContent='Hạn trên nhãn không thể trước ngày mua.';$('#expire').focus();return
  }
  editing=false;pending=p;saveDraftValues(p);review(p)
 }
 window.scrollTo(0,0)
}
function review(p){
 const entries=[['Thực phẩm',catalog[p.type][0]],['Ngày mua',dayText(p.bought)],['Nơi mua',p.fields.source||'Chưa ghi'],['Bảo quản',conditions[p.storage]],['Khối lượng',p.weight?p.weight+' g':'Chưa ghi'],['Hạn ghi trên nhãn',p.exp?dayText(p.exp):'Không có']]
 main.innerHTML=`<div class="wrap"><article class="surface review confirm52"><div class="cap">${p.code} · Bước 2 / 2</div><h2>Kiểm tra trước khi thử</h2><dl>${entries.map(([l,v])=>'<dt>'+l+'</dt><dd>'+esc(v)+'</dd>').join('')}</dl><p class="note">Một giấy chỉ thử một lần. Bạn có thể chụp lại cùng giấy trước khi lưu, trong thời gian đọc do nhà sản xuất quy định.</p>${btn('bind','Đăng ký và đọc giấy thử')}${btn('change','Quay lại sửa','textbtn')}${btn('cancelForm','Hủy nhập','textbtn')}</article></div>`
 window.scrollTo(0,0)
}
function packageCard(i){
 const p=packages[i]
 return `<div class="pack"><div class="picture wideFood">${thumb(i).replace('thumb','product')}<label>Ảnh minh họa</label></div><div class="pair"><div><h1>${foods[i][0]}</h1>${alias(i)}<p>${p.weight?p.weight+' g · ':''}${cold(i)}</p></div><strong>${temporary.has(p.code)?'Lưu tạm':p.result?'Đã lưu':'Chưa đo'}</strong></div></div>`
}
function personalDetails(i){
 const p=packages[i]
 return (temporary.has(p.code)?'<p class="warnLocal">Không ghi được vào trình duyệt. Tải lại hoặc đóng trang sẽ mất thay đổi.</p>':'')+'<div class="meta"><div><span>Nơi mua</span><b>'+esc(field(i,'source')||'Chưa ghi')+'</b></div><div><span>Vị trí</span><b>'+esc(field(i,'slot')||'Chưa ghi')+'</b></div><div><span>Ngày mua</span><b>'+dayText(p.bought)+'</b></div></div>'+btn('metadata','Sửa tên riêng, nơi mua và kệ','textbtn')+btn('removeOne','Xóa phiếu này','textbtn danger')
}
function storageCard(i){
 const p=packages[i],d=foods[i][2],past=-offset(p.bought),sea=[5,6,7,8].includes(p.type)
 const [,,,from,to]=catalog[p.type]
 const url=sea?'https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely':'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts'
 let note=p.storage===1?'Đông liên tục. Không dùng mốc ngăn mát để tính hạn cho gói này.':'Không đủ thông tin để áp dụng mốc ngăn mát. Không suy ra độ tươi từ ngày mua.'
 if(p.storage===0){
  const span=sea?'FDA hướng dẫn chỉ giữ lạnh nếu dự định dùng trong vòng 2 ngày sau mua.':'Mốc tham khảo tại ≤ 4°C cho '+foods[i][0].toLowerCase()+' sống là '+from+'–'+to+' ngày.'
  note=span+' '+(past>to?'Đã vượt mốc tham khảo.':past>=to?'Đã chạm mốc theo ngày lịch. Cần xét cả giờ mua.':'Đây không phải hạn sử dụng.')+' <a href="'+url+'" target="_blank" rel="noopener noreferrer">Nguồn '+(sea?'FDA':'FoodSafety.gov')+'</a>'
 }
 return `<article class="surface storage"><div class="line1"><strong>Hạn trên nhãn</strong>${status(d)}</div>
 ${d===null?'':'<div class="time"><i style="width:'+(d<=0?100:Math.round(past*100/(past+d)))+'%"></i></div><small>Hạn '+date(d)+'</small>'}
 <div class="note"><b>${past===0?'Mua hôm nay':'Mua cách đây '+past+' ngày'} · ${cold(i)}</b><br>${note}</div>${personalDetails(i)}</article>`
}
function colorBadge(i){
 const r=packages[i].result
 return r?dot(r.hex)+r.hex+'<small>'+(r.manual?'Tự chọn':'Ảnh')+' · '+hueFamily(r.hex)+'</small>':'Chưa đo'
}
function timing(p){
 const age=-offset(p.bought),limit=catalog[p.type][4]
 if(p.storage!==0)return 'Không áp dụng mốc ngăn mát'
 return (age>limit?'Đã vượt mốc tham khảo':age===limit?'Đã chạm mốc theo ngày mua':'Chưa vượt mốc tham khảo')+' · '+(age===0?'Mua hôm nay':'Mua cách đây '+age+' ngày')
}
function readingCard(i){
 const p=packages[i],saved=p.result
 if(saved||mode==='result'){
  const r=saved||{hex:measurement||tones[selected],manual:!measurement}
  const time=saved?new Date(r.time).toLocaleString('vi-VN'):'Chưa lưu'
  return '<div class="cap">'+(saved?'Đã dùng · ':'Kết quả · ')+tag+'</div><h2>'+(saved?(temporary.has(p.code)?'Phiếu tạm · Chưa lưu lâu dài':'Phiếu thử đã lưu'):'Màu vùng đã chọn')+'</h2><div class="resultcard"><i style="background:'+r.hex+'"></i><div><b>'+r.hex+' · '+hueFamily(r.hex)+'</b><small>'+(r.manual?'Tự chọn màu mẫu':'Màu từ ảnh')+' · '+time+'</small></div></div>'+
  (r.manual?palette(tones.indexOf(r.hex)):'<div class="comparison"><div class="sample on">Nhóm màu ước tính · Chưa hiệu chuẩn</div></div>')+
  '<div class="reference52">'+timing(p)+'</div><p class="muted">Chưa thể kết luận độ tươi. Cần bảng màu đối chứng riêng cho giấy thử và thực phẩm này.</p>'+
  (saved?'<div class="note">Mã này đã có kết quả. Mỗi lần thử mới cần giấy và mã mới.</div>'+btn('shelf','Về tủ của tôi')+btn('another','Mở mã khác','textbtn'):
  '<p class="note">Ảnh không được lưu. Mỗi mã chỉ ghi một kết quả trên trình duyệt này.</p>'+btn('seal','Lưu và khóa kết quả')+(measurement?btn('adjustPhoto','Chọn lại vùng đo','outline')+btn('start','Bỏ ảnh và quay lại','textbtn'):btn('start','Chọn lại trước khi lưu','outline')))
 }
 return `<div class="cap">Giấy thử · ${p.code}</div><h2>Đọc màu giấy thử</h2><p class="muted">Làm theo hướng dẫn trên giấy thử. Chụp rõ vùng đổi màu, tránh bóng và phản sáng.</p>${btn('livePhoto',scan+'Chụp trực tiếp')}${btn('uploadReal','Chọn ảnh có sẵn','outline')}${btn('manual','Tự đối chiếu màu mẫu','textbtn')}<p class="shortnote">JPEG, PNG, WebP đến 16 MB. HEIC và AVIF tùy trình duyệt. Nếu không mở được camera, hãy chọn ảnh. Ảnh chỉ xử lý trên thiết bị.</p>`
}
function customerAction(a,e){
 if(a==='examples'){examples();return true}
 if(a.startsWith('link:')){go(a.slice(5));return true}
 if(a==='shelf'||a==='view'){resetShelf();go('my');return true}
 if(a==='another'||a==='newtag'){addOrigin='my';go('home');return true}
 if(a==='trytag'){
  const code=Array.from(crypto.getRandomValues(new Uint8Array(4)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
  go('FL-'+code);return true
 }
 if(a==='change'){register();return true}
 if(a==='bind'&&pending&&pending.code===tag){
  loadPersonal()
  if(registry[tag]||usedCodes.has(tag)){render();return true}
  removeDraft(tag);registry[tag]=pending;pending=null;openPersonal()
  const msg=writePackage(packages.findIndex(p=>p.code===tag));resetShelf();render();toast(msg);return true
 }
 if(/^p\d+$/.test(a)){position=scrollY;go('my-'+short(+a.slice(1)));return true}
 if(a==='adjustPhoto'&&activePhoto&&mode==='result'){
  editPhoto(activePhoto.cloneNode(true))
  $('#aim .sourcePhoto').getContext('2d').drawImage(activePhoto,0,0)
  return true
 }
 if(a==='manual'||a==='start'||a==='unclear'){measurement=null;activePhoto=null}
 if(a==='captureReal'||a==='uploadReal'){choosePhoto(a==='captureReal');return true}
 if(a==='takeColor'){takeColor(e);return true}
 if(a==='seal'&&index>=0&&mode==='result'){
  const p=packages[index];loadPersonal()
  if(usedCodes.has(p.code)){render();return true}
  if(registry[p.code]?.result){render();toast('Mã này đã có kết quả');return true}
  const hex=measurement||tones[selected]
  if(!isHex(hex))return true
  p.result={hex,manual:!measurement,time:Date.now()};registry[p.code]=p
  const msg=writePackage(index);activePhoto=null;measurement=null;mode='saved';if(panel.firstChild)rows();paint();toast(msg);return true
 }
 if(state()==='my'&&/^(sort|reset|[fdg]\d+)$/.test(a)){action(a);return true}
 return false
}

// Drafts are form fields only, scoped to this tab. Neither photos nor results go here.
function syncDrafts(){
 try{sessionStorage.setItem(draftKey,JSON.stringify(drafts));return true}catch{return false}
}
function removeDraft(code){delete drafts[code];syncDrafts()}
function saveDraftValues(p){drafts[tag]=p;return syncDrafts()}
function storeDraft(){
 if(!$('#paper'))return
 exitTo='my'
 finishEntry(true)
}
function showDrafts(){
 const list=Object.values(drafts).filter(p=>!registry[p.code]&&!usedCodes.has(p.code))
 if(!list.length)return
 const host=$('.heading')||$('#codeInput').closest('article')
 host.insertAdjacentHTML('afterend','<details open class="draftBox"><summary>Đang nhập · '+list.length+' bản nháp trong thẻ này</summary>'+
 list.map(p=>btn('link:'+p.code,esc(catalog[p.type][0])+' · '+p.code+' ›','textbtn')).join('')+'</details>')
}
function cancelDraft(){
 if($('#paper'))return leaveQuestion('my')
 pop('<div class="popup" role="dialog" aria-modal="true"><h2>Bỏ thông tin đang nhập?</h2><p class="muted">'+tag+' chưa có kết quả. Bản nháp của mã này cũng sẽ bị xóa.</p>'+btn('cancel','Tiếp tục nhập')+btn('dropDraft','Bỏ bản nháp','textbtn danger')+'</div>')
}
function confirmRemoval(){
 const p=packages[index]
 pop('<div class="popup" role="dialog" aria-modal="true"><h2>Xóa phiếu '+p.code+'?</h2><p class="muted">'+esc(foods[index][0])+' · '+dayText(p.bought)+'</p><p class="note">Xóa thông tin trên trình duyệt này, không thể hoàn tác. '+(p.result?'Chỉ giữ dấu mã đã dùng. Không thể dùng lại giấy này.':'Chưa có màu đã lưu. Chỉ dùng lại mã nếu giấy chưa được thử.')+'</p>'+btn('cancel','Giữ phiếu')+btn('deleteOne','Xác nhận xóa','textbtn danger')+'</div>')
}
function deleteOne(){
 const p=packages[index]
 let used=!!p.result
 try{
  const key=prefix+p.code
  const stored=JSON.parse(localStorage.getItem(key))
  used=used||!!stored?.result||!!stored?.deleted
  if(used)localStorage.setItem(key,JSON.stringify({code:p.code,deleted:true}))
  else localStorage.removeItem(key)
 }catch{
  if(!temporary.has(p.code)){closePop();toast('Không thể xóa. Phiếu vẫn còn trong tủ.');return}
  try{if(localStorage.getItem(prefix+p.code)){closePop();toast('Không thể xóa dữ liệu cũ');return}}catch{}
 }
 if(used)usedCodes.add(p.code)
 delete registry[p.code];temporary.delete(p.code);removeDraft(p.code)
 resetShelf();go('my');toast('Đã xóa phiếu '+p.code)
}
window.addEventListener('storage',e=>{
 if(e.key?.startsWith(prefix)){
  const id=e.key.slice(prefix.length)
  if(tagPattern.test(id)){
   delete registry[id];temporary.delete(id)
   loadPersonal()
   if(personal&&(state()==='my'||tag===id)){render();toast('Phiếu đã cập nhật ở thẻ khác')}
  }
 }
})

// Keep incomplete fields separate from valid registered receipts.
let editing=false,exitTo=null
function incomplete(p){
 return p?.partial===true&&Number.isInteger(p.type)&&catalog[p.type]&&
  Number.isInteger(p.storage)&&conditions[p.storage]&&
  typeof p.fields?.source==='string'&&typeof p.weight==='string'&&
  typeof p.exp==='string'&&typeof p.bought==='string'
}
function copyForm(){
 return {code:tag,partial:true,type:+$('#which').value,storage:+$('#condition').value,
  bought:$('#buy').value,exp:$('#expire').value,weight:$('#grams').value,fields:{source:$('#place').value}}
}
function protectEdit(){
 if(!editing||history.state?.editing===tag)return
 try{history.pushState({from:history.state?.from,editing:tag},'',location.href)}catch{}
}
function changedPaper(){
 $('#problem').textContent=''
 editing=true
 protectEdit()
 // Mobile may suspend or leave without a cancelable unload event.
 saveDraftValues(copyForm())
}
function leaveQuestion(destination){
 exitTo=destination
 pop('<div class="popup" role="dialog" aria-modal="true" aria-labelledby="leaveTitle"><h2 id="leaveTitle">Giữ lại thông tin?</h2><p class="muted">Phiếu '+tag+' chưa đăng ký. Bạn có thể mở lại bản nháp trong thẻ này.</p>'+btn('keepEntry','Giữ bản nháp')+btn('cancel','Tiếp tục nhập','outline')+btn('dropDraft','Xác nhận bỏ bản nháp','textbtn danger')+'</div>')
}
function finishEntry(keep){
 const dest=exitTo||'my'
 const saved=keep&&saveDraftValues(copyForm())
 if(!keep)removeDraft(tag)
 editing=false;exitTo=null;pending=null
 go(dest)
 if(keep)toast(saved?'Đã giữ bản nháp trong thẻ này':'Chỉ giữ đến khi tải lại trang')
}
function browserRoute(){
 inPageRoute=''
 if(editing&&$('#paper')){
  const dest=state()===tag?(history.state?.from==='home'?'home':'my'):state()
  if(state()!==tag){
   try{history.pushState({from:dest,editing:tag},'','#'+tag)}catch{inPageRoute=tag}
  }
  protectEdit()
  leaveQuestion(dest)
  return
 }
 render()
}
window.addEventListener('beforeunload',e=>{
 if(!editing||!$('#paper'))return
 if(!saveDraftValues(copyForm())){e.preventDefault();e.returnValue=''}
})
