// Test records are keyed by the printed code, never by a food name.
// Keep B5's numeric slots 0–8 unchanged. New storage also carries explicit IDs.
// [label, existing sprite, chart group, min days, max days, stable food id]
const catalog=[
 ['Thịt heo miếng',1,0,3,5,'pork.cut'],['Thịt bò miếng',3,0,3,5,'beef.cut'],
 ['Thịt heo xay',1,0,1,2,'pork.ground'],['Thịt bò xay',3,0,1,2,'beef.ground'],['Thịt gà',2,2,1,2,'chicken'],
 ['Cá hồi',0,1,1,2,'salmon'],['Cá tươi khác',0,1,1,2,'fish.other'],['Tôm',4,1,1,2,'shrimp'],['Mực',4,1,1,2,'squid'],
 ['Thịt heo',1,0,null,null,'pork'],['Thịt bò',3,0,null,null,'beef'],['Thịt khác',null,0,null,null,'meat.other'],
 ['Hải sản khác',null,1,null,null,'seafood.other'],['Gia cầm khác',null,2,null,null,'poultry.other'],
 ['Trứng gà',null,3,null,null,'egg.chicken'],['Trứng vịt',null,3,null,null,'egg.duck'],['Trứng khác',null,3,null,null,'egg.other'],
 ['Bánh mì',null,4,null,null,'bread'],['Bánh ngọt',null,4,null,null,'pastry'],['Bánh khác',null,4,null,null,'bakery.other'],
 ['Loại khác',null,5,null,null,'other'],['Chưa rõ loại',null,5,null,null,'unknown']
]
const groupIds=['meat','seafood','poultry','eggs','bakery','other']
const groupNames=['Thịt','Hải sản','Gia cầm','Trứng','Bánh','Khác']
const places={unknown:'Không rõ',market:'Chợ',supermarket:'Siêu thị',shop:'Cửa hàng',online:'Mua qua mạng',other:'Khác'}
const unknownFood=catalog.findIndex(r=>r[5]==='unknown')
const namedOptions=items=>items.map(([id,text])=>'<option value="'+id+'">'+text+'</option>').join('')
const placeOptions=()=>namedOptions(Object.entries(places))
function classify(p){
 const id=p.foodId===undefined?p.type:catalog.findIndex(r=>r[5]===p.foodId)
 if(!Number.isInteger(id)||!catalog[id])return false
 p.type=id
 p.foodId=catalog[id][5]
 p.groupId=groupIds[catalog[id][2]]
 p.placeKind=Object.prototype.hasOwnProperty.call(places,p.placeKind)?p.placeKind:'unknown'
 p.description=typeof p.description==='string'?p.description.slice(0,60):''
 return true
}
function originLabel(p){
 const kind=p.placeKind==='unknown'?'':places[p.placeKind]
 return [kind,p.fields?.source].filter(Boolean).join(' · ')||'Chưa ghi'
}
const conditions=['Ngăn mát ≤ 4°C','Đông liên tục (−18°C hoặc lạnh hơn)','Nhiệt độ phòng','Đã rã đông','Không rõ']
const tagPattern=/^FL-[A-F0-9]{8}$/, prefix='freshleaf-user52:'
let personal=false,packages=[],demoSnapshot,registry={},pending=null,tag=''
let durable=true
const vnCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'})
function vnDay(instant){
 const parts=Object.fromEntries(vnCalendar.formatToParts(instant).map(x=>[x.type,x.value]))
 return parts.year+'-'+parts.month+'-'+parts.day
}
const dayNow=()=>Date.parse(vnDay(Date.now()))
const iso=n=>new Date(n).toISOString().slice(0,10)
const dayText=s=>s?s.split('-').reverse().join('/'):'Chưa ghi'
const validDay=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(Date.parse(v))===v
const isHex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)
function validPack(p){
 return p&&typeof p.code==="string"&&tagPattern.test(p.code)&&Number.isInteger(p.type)&&catalog[p.type]&&
 Number.isInteger(p.storage)&&conditions[p.storage]&&(validDay(p.bought)||(p.version===2&&p.bought===null))&&
 (!p.exp||validDay(p.exp))&&(!p.weight||Number.isInteger(p.weight))&&
 (!p.result||isHex(p.result.hex)&&Number.isFinite(p.result.time))
}
const usedCodes=new Set(), temporary=new Set()
const draftKey='freshleaf-drafts-v1'
let drafts={}
function restoreDrafts(){
try{
 const items=window.dopPilot?.publicOnly?{}:JSON.parse(sessionStorage.getItem(draftKey)||'{}')
 for(const [id,p] of Object.entries(items)){
  if(p&&classify(p)&&(validPack(p)||incomplete(p))&&tagPattern.test(id)&&p.code===id&&!p.result&&typeof p.fields?.source==='string')drafts[id]=p
 }
}catch{}
}
if(!window.dopPilot)restoreDrafts()
// A parked draft belongs to this tab, even if another tab registers its code.
function draftConflict(code){
 return !!drafts[code]&&!!(drafts[code].conflict||window.dopPilot&&(registry[code]||usedCodes.has(code)))
}
function flagDraft(code){
 if(drafts[code]&&!drafts[code].conflict){drafts[code].conflict=true;syncDrafts()}
}
function loadPersonal(){
 if(window.dopPilot?.publicOnly||window.dopPilot?.paused)return
 try{
  const recordStore=window.localStorage
  if(!recordStore)return
  for(let i=0;i<recordStore.length;i++){
   const key=recordStore.key(i)
   if(!key.startsWith(prefix))continue
   try{const raw=recordStore.getItem(key),p=JSON.parse(raw);if(p&&tagPattern.test(p.code)&&prefix+p.code===key){
    if(window.dopPilot?.isolated(p.code))continue
    if(p.deleted===true){usedCodes.add(p.code);delete registry[p.code];if(!window.dopPilot)flagDraft(p.code)}
    else if(classify(p)&&validPack(p)&&!temporary.has(p.code)){originals.set(p,raw);registry[p.code]=p;if(!window.dopPilot)flagDraft(p.code)}
   }}catch{}
  }
 }catch{durable=false}
}
function writePackage(i){
 const p=packages[i]
 if(durable)try{
  const existing=JSON.parse(localStorage.getItem(prefix+p.code))
  if(existing?.deleted){render();return 'Phiếu đã xóa ở cửa sổ khác'}
  if(existing&&classify(existing)&&validPack(existing)&&existing.code===p.code&&existing.result)p.result=existing.result
  const raw=JSON.stringify(p)
  localStorage.setItem(prefix+p.code,raw);originals.set(p,raw)
 }catch{durable=false}
 if(!durable)temporary.add(p.code)
 return durable?'Đã lưu trên trình duyệt này':'Chỉ giữ đến khi tải lại trang'
}
function openPersonal(){
 if(!personal)demoSnapshot={foods:foods.slice(),cats:cats.slice(),labels,readings}
 personal=true;types=groupNames;loadPersonal()
 base=dayNow();labels={};readings={}
 packages=Object.values(registry)
 // Keep isolated copies out of shelf counts, charts and current rows.
 if(window.dopPilot)packages=packages.filter(p=>!window.dopPilot.isolated(p.code)||state()===p.code||state()==='my-'+p.code)
 foods.length=cats.length=0
 packages.forEach((p,i)=>{
  const [name,kind]=catalog[p.type]
  p.kind=kind
  const clean={}
  for(const k of ['source','title','slot'])clean[k]=String(p.fields?.[k]||'').slice(0,32)
  labels[i]=clean;p.fields={...p.fields,...clean}
  foods.push([name,p.weight||null,decisionView(p,{day:iso(base)}).expiry,0]);cats.push(groupIds.indexOf(p.groupId))
 })
}
function leavePersonal(){
 if(!personal)return
 personal=false;types=demoTypes;resetShelf();base=Date.UTC(2026,11,23)
 foods.splice(0,foods.length,...demoSnapshot.foods);cats.splice(0,cats.length,...demoSnapshot.cats)
 labels=demoSnapshot.labels;readings=demoSnapshot.readings
}
function customerRoute(r,was){
 conflict=false
 const drawer=r.startsWith('my-')&&tagPattern.test(r.slice(3))
 if(!(r==='home'||r==='my'||tagPattern.test(r)||drawer)){leavePersonal();return false}
 if(!personal)resetShelf()
 openPersonal()
 tag=drawer?r.slice(3):r
 if(tagPattern.test(tag)&&draftConflict(tag)&&!drawer){
  pending=drafts[tag];register();warnConflict();return true
 }
 if(r==='home'){landing();showDrafts();return true}
 if(r==='my'){
  dash()
  const previous=was.startsWith('my-')?packages.findIndex(p=>p.code===was.slice(3)):-1
  window.scrollTo(0,previous>=0?position:0)
  if(previous>=0)(document.querySelector('[data-act="p'+previous+'"]')||$('#inventoryTitle'))?.focus({preventScroll:true})
  return true
 }
 const i=packages.findIndex(p=>p.code===tag)
 if(i<0){
  if(usedCodes.has(tag)||drawer||window.dopPilot?.removed===tag){
   main.innerHTML=`<div class="wrap"><article class="surface empty"><div class="cap">${tag}</div><h2>${usedCodes.has(tag)?'Giấy thử đã dùng':'Không còn phiếu này'}</h2><p class="muted">Phiếu đã được xóa. Hãy dùng giấy mới cho lần thử tiếp theo.</p>${btn('shelf','Về tủ của tôi')}${btn('customer','Đọc giấy thử','outline')}</article></div>`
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
 if(window.dopPilot?.isolated(tag))conflict=true
 index=i;if(packages[i].result)mode='saved';paint();return true
}
function landing(){
 main.innerHTML=`<div class="wrap addPaper"><div class="breadcrumb">${btn('exitAdd',backIcon+(addOrigin==='tu'?'Xem tủ trải nghiệm':'Quay lại'),'back')}<span>Đọc giấy thử</span></div>
 <div class="flow">
 <div class="paperMain"><article class="surface form">
 <h2>Mở phiếu thử</h2>
 ${btn('liveQR',scan+'Quét mã QR')}
 <div class="orCode">hoặc</div>
 <form id="codeInput"><label>Nhập mã trên giấy<input id="serial" maxlength="160" autocapitalize="characters" autocomplete="off" placeholder="Mã in dưới QR" aria-describedby="serialExample problem"></label>
 <small id="serialExample" class="serialExample">Ví dụ: FL-7B30A192</small><div class="error" role="alert" id="problem"></div><button class="mainbutton">Mở phiếu bằng mã</button></form>
 <p class="shortnote">Phiếu lưu trên trình duyệt này.</p></article></div>
 <div class="paperAside"><div class="pack"><div class="pair"><div><h1>Một giấy cho một lần thử</h1><p>Quét QR trên giấy thử, chọn món rồi kích hoạt. Khi đến lúc đọc, chụp ô đổi màu.</p><p>Đã lưu màu? Mở lại mã để xem kết quả. Lần thử mới cần giấy mới.</p></div></div></div>
 <div class="sampleEntry surface"><strong>Chưa có giấy thử?</strong><p class="muted">Thử đọc ô màu trên khay cá hồi hoặc tập điền phiếu và tự chọn màu.</p>${btn('quickScan','Thử đọc màu','outline')}${btn('link:FL-07',added?'Mở phiếu trải nghiệm đã lưu':'Thử từ đầu','outline')}${addOrigin==='tu'?'':btn('demoShelf','Xem tủ trải nghiệm','textbtn')}</div></div></div></div>`
 const serial=$('#serial'),problem=$('#problem')
 serial.oninput=()=>{problem.textContent='';serial.removeAttribute('aria-invalid')}
 $('#codeInput').onsubmit=e=>{
  e.preventDefault()
  const raw=serial.value.trim(),c=parseLabel(raw)
  if(tagPattern.test(c)){go(c);return}
  problem.textContent=!raw?'Bạn chưa nhập mã giấy thử.':sampleLabel(raw)?'Đây là mã thực hành. Hãy mở tủ trải nghiệm.':'Mã chưa đúng. Kiểm tra mã dưới QR hoặc quét lại.'
  serial.setAttribute('aria-invalid','true');serial.focus({preventScroll:true})
 }
 window.scrollTo(0,0)
}
function gramHint(value){
 return Number(value)>0?'Nhập số gam nguyên từ 1 đến 99.999.':'Nhập số gam lớn hơn 0, ví dụ 350.'
}
function register(){
 const x=pending||{type:unknownFood,storage:4,bought:'',weight:'',exp:'',placeKind:'unknown',description:'',fields:{source:''}}
 const name=catalog[x.type][0]
 main.innerHTML=`<div class="wrap paperEntry"><div class="breadcrumb">${btn('leaveForm',backIcon+'Quay lại','back')}<span>${tag} · Chưa kích hoạt</span></div><div class="flow">
 <div class="pack"><div class="picture wideFood"><span class="food product" id="cover"></span><label>Hình tham khảo</label></div><div class="pair"><div><h1 id="meat">${name}</h1><p>${drafts[tag]?'Bản nháp · Tủ của tôi':'Phiếu mới · Tủ của tôi'}</p></div></div></div>
 <article class="surface form"><div class="cap">Kích hoạt giấy thử</div><h2>Bạn muốn kiểm tra món gì?</h2>
 <form id="paper" novalidate>
 <div class="double foodPair"><label>Nhóm thực phẩm<select id="foodGroup">${namedOptions(groupIds.map((id,k)=>[id,groupNames[k]]))}</select></label>
 <label>Loại thực phẩm<select id="which"></select></label></div>
 <div class="double"><label>Bảo quản thế nào?<select id="condition">${opt(conditions)}</select></label><label>Bạn mua ở đâu?<select id="placeKind">${placeOptions()}</select></label></div>
 <div class="double"><label class="dateField">Ngày mua (nếu nhớ)<input id="buy" type="date" max="${iso(base)}" value="${esc(x.bought||'')}"></label>
 <label class="dateField">Hạn trên bao bì<input type="date" id="expire" value="${esc(x.exp)}"></label></div>
 <details class="extra" ${x.description||x.weight||x.fields.source?'open':''}><summary>Thêm mô tả, khối lượng, tên nơi mua</summary>
 <label class="descField"><span>Mô tả thêm (nếu muốn)</span><input id="description" maxlength="60" value="${esc(x.description)}" placeholder="Ghi thêm để dễ tìm lại"></label>
 <label>Khối lượng (g)<input type="number" id="grams" min="1" max="99999" value="${esc(x.weight||'')}"></label>
 <label>Tên nơi mua<input maxlength="32" id="place" value="${esc(x.fields.source)}" placeholder="Ví dụ: Chợ Bến Thành"></label></details>
 <div class="error" role="alert" id="problem"></div><button type="submit" class="mainbutton"><span>Xem lại thông tin</span></button>
 <div class="paperTools">${btn('draft','Giữ bản nháp','outline')}${btn('cancelForm','Hủy','textbtn')}</div></form></article></div></div>`
 const group=$('#foodGroup'),which=$('#which')
 const preview=()=>{
  const [name,,,,,foodId]=catalog[+which.value]
  $('#cover').dataset.dish=dishArt[foodId]
  $('#meat').textContent=name
  $('#description').placeholder=({pork:'Ví dụ: thịt heo xay',shrimp:'Ví dụ: tôm sú bóc vỏ',squid:'Ví dụ: mực ống',chicken:'Ví dụ: đùi gà','egg.chicken':'Ví dụ: trứng gà ta',bread:'Ví dụ: bánh mì nguyên cám'})[foodId]||'Ghi thêm để dễ tìm lại'
 }
 const populate=()=>{
  const options=catalog.map(([name],k)=>[k,name]).filter(([k])=>groupIds[catalog[k][2]]===group.value)
  if(group.value==='meat')options.sort(([a],[b])=>Number(['pork','beef'].includes(catalog[b][5]))-Number(['pork','beef'].includes(catalog[a][5])))
  which.innerHTML=namedOptions(options)
  // A group alone cannot identify a specific food or a storage reference.
  const fallback=({meat:'meat.other',seafood:'seafood.other',poultry:'poultry.other',eggs:'egg.other',bakery:'bakery.other',other:'unknown'})[group.value]
  which.value=catalog.findIndex(r=>r[5]===fallback)
 }
 group.value=groupIds[catalog[x.type][2]];populate();which.value=x.type
 $('#condition').value=x.storage;$('#placeKind').value=x.placeKind
 const reminder=$('.descField span'),description=$('#description')
 const updateDish=()=>{
  preview()
  if(description.value.trim())reminder.textContent='Bạn xem lại mô tả cho món mới nhé'
 }
 description.oninput=()=>{reminder.textContent='Mô tả thêm (nếu muốn)'}
 group.oninput=group.onchange=()=>{if(groupIds[catalog[+which.value][2]]!==group.value){populate();updateDish()}}
 which.onchange=updateDish;preview()
 $('#paper').oninput=changedPaper;$('#paper').onchange=changedPaper
 $('#paper').onsubmit=e=>{
  e.preventDefault()
  const bad=Array.from($('#paper').elements).find(el=>!el.validity.valid)
  if(bad){
   if(bad.closest('details'))bad.closest('details').open=true
   $('#problem').textContent=bad.id==='grams'?gramHint(bad.value):bad.id==='buy'?'Chọn ngày mua từ hôm nay trở về trước.':'Bạn kiểm tra lại hạn trên bao bì nhé.'
   bad.focus();return
  }
  const p=copyForm()
  delete p.partial
  p.bought=p.bought||null;p.weight=p.weight?Number(p.weight):null
  p.description=p.description.trim();p.fields.source=p.fields.source.trim()
  if(!validPack(p)||p.bought&&(offset(p.bought)>0||p.exp&&p.exp<p.bought)){
   $('.extra').open=true;$('#problem').textContent='Hạn trên bao bì phải từ ngày mua trở đi.';$('#expire').focus();return
  }
  editing=false;pending=p;saveDraftValues(p);review(p);if(conflict)warnConflict()
 }
 window.scrollTo(0,0)
}
function review(p){
 const entries=[['Thực phẩm',groupNames[catalog[p.type][2]]+' · '+catalog[p.type][0]],...(p.description?[['Mô tả',p.description]]:[]),['Ngày mua',dayText(p.bought)],['Nơi mua',originLabel(p)],['Bảo quản',conditions[p.storage]],['Khối lượng',p.weight?p.weight+' g':'Chưa ghi'],['Hạn trên bao bì',dayText(p.exp)]]
 main.innerHTML=`<div class="wrap"><article class="surface review confirm52"><div class="cap">${p.code} · Chưa kích hoạt · Chưa đọc màu</div><h2>Kiểm tra lại thông tin</h2><dl>${entries.map(([l,v])=>'<dt>'+l+'</dt><dd>'+esc(v)+'</dd>').join('')}</dl><p class="note">Kích hoạt để lưu giấy thử với món này. Khi cần đọc màu, bạn chỉ việc quét lại mã.</p>${btn('bind','Kích hoạt giấy thử')}${btn('change','Sửa thông tin','textbtn')}${btn('cancelForm','Hủy nhập','textbtn')}</article></div>`
 window.scrollTo(0,0)
}
function packageCard(i){
 const p=packages[i]
 return `<div class="pack"><div class="picture wideFood">${thumb(i).replace('thumb','product')}<label>Hình tham khảo</label></div><div class="pair"><div><h1>${foods[i][0]}</h1>${alias(i)}<p>${p.weight?p.weight+' g · ':''}${cold(i)}</p></div><strong>${!p.result&&mode==='result'?'Chưa lưu màu':temporary.has(p.code)?'Lưu tạm':p.result?'Đã lưu':'Chưa đọc màu'}</strong></div></div>`
}
function personalDetails(i){
 const p=packages[i]
 return (temporary.has(p.code)?'<p class="warnLocal">Trình duyệt chưa lưu được phiếu. Nếu đóng hoặc tải lại trang, bạn sẽ mất thay đổi vừa nhập.</p>':'')+'<div class="meta">'+(p.description?'<div><span>Mô tả</span><b>'+esc(p.description)+'</b></div>':'')+'<div><span>Nơi mua</span><b>'+esc(originLabel(p))+'</b></div><div><span>Vị trí</span><b>'+esc(field(i,'slot')||'Chưa ghi')+'</b></div></div>'+btn('metadata','Sửa tên, nơi mua và vị trí','textbtn')+btn('removeOne','Xóa phiếu này','textbtn danger')
}
function storageCard(i,view){
 const d=view.expiry,past=view.age,sea=view.sourceURL===seafoodURL
 const progress=past!==null&&past>=0&&!view.missing.includes('dates')
 const general=view.sourceURL?(sea?'Tối đa '+view.interval[1]:view.interval.join('–'))+' ngày nếu giữ lạnh liên tục ở 4°C trở xuống.':''
 return `<article class="surface storage" data-priority="${view.priority}"><h2>Theo dõi &amp; bảo quản</h2><div class="line1"><strong>Hạn trên bao bì</strong>${status(d)}</div>
 ${d===null?'':(progress?'<div class="time"><i style="width:'+(d<=0?100:Math.round(past*100/(past+d)))+'%"></i></div>':'')+'<small>Hạn trên bao bì · '+dayText(view.labelDate)+'</small>'}
 <div class="careInfo"><b>${cold(i)}</b> · ${past===null?'Chưa ghi ngày mua':'Mua ngày '+dayText(view.purchaseDate)}</div>
 <div class="note">${general&&view.source==='label'?'':'<b>'+view.detail+'</b>'}
 ${general?'<div class="reference52">Tham khảo chung · '+general+' <a href="'+view.sourceURL+'" target="_blank" rel="noopener noreferrer">Nguồn '+(sea?'FDA':'FoodSafety.gov')+'</a></div>':''}</div>
 ${showingResult()?'':'<p class="careNext"><b>Việc nên làm</b> · '+view.action+'</p>'}${personalDetails(i)}</article>`
}
// Only interpret explicit provenance. The view and current selection never enter storage.
function colorView(context,r,live=false,checked=false){
 const sample=context==='sample'
 const source=sample?(r.source==='Ảnh mẫu'?'simulated':r.source==='Tự đối chiếu'?'manual':'unknown'):
  r.manual===true?'manual':r.manual===false?'photo':'unknown'
 const hex=sample?tones[r.hue]:r.hex
 const swatch=sample?r.hue:source==='manual'?tones.indexOf(hex.toLowerCase()):-1
 const label={simulated:'Màu trong trải nghiệm',manual:'Bạn tự chọn',photo:'Từ ảnh bạn chọn',unknown:'Chưa rõ cách đọc màu'}[source]
 const measured=live&&source==='photo'&&checked
 return {context,source,label,hex:hex.toUpperCase(),name:swatch>0?names[swatch]:hueFamily(hex),swatch,
  roiMode:measured?'user_selected':source==='photo'||source==='unknown'?'unknown':'not_applicable',
  quality:!live?'unknown':measured?'passed_image_checks':'not_checked'}
}
function recordedColor(r){return colorView('personal',r).name}
function colorBadge(v){
 if(!v)return 'Chưa đọc màu'
 return dot(v.hex)+v.name+'<small>'+v.label+'</small>'
}
function sampleSource(i){
 return readings[i]?colorView('sample',readings[i]).label:'Dữ liệu trải nghiệm'
}
// Compare the recorded digital color with a user-selected initial swatch. This is
// a descriptive color comparison, not an indicator chemistry or freshness model.
function compareSignal(hex,k){
 if(!/^#[0-9a-f]{6}$/i.test(hex)||![1,2,3].includes(k))return null
 const ref=tones[k],same=hex.toLowerCase()===ref.toLowerCase(),family=hueFamily(hex)===hueFamily(ref)
 return {kind:same?'same':family?'related':'changed',title:same?'Hai màu trùng nhau':family?'Cùng nhóm màu, khác sắc độ':'Hai màu khác nhóm',
  advice:same?'Màu ghi nhận trùng màu bạn chọn.':family?'Hai màu khác sắc độ. Ánh sáng có thể ảnh hưởng đến màu nhìn thấy.':'Màu ghi nhận khác nhóm với màu bạn chọn.',
  scenario:same?'Hai màu trùng nhau.':family?'Hai màu cùng nhóm, khác sắc độ.':'Hai màu khác nhóm.'}
}
function signalPanel(v){
 if(v.source==='unknown')return ''
 const demo=v.context==='sample'
 return `<aside class="signalPanel" data-observed="${v.hex}" aria-label="Phân tích màu">
 <div class="signalHeading"><div><small>Giấy thử DOPFRESH</small><h3>Đối chiếu màu</h3></div><span class="signalPill">So màu</span></div>
 <p>Chọn màu gần giống với giấy trước khi thử.</p>
 <div class="signalPair"><div><span class="signalSwatch signalInitial"></span><small>Màu đối chiếu</small><b class="signalInitialName">Chọn bên dưới</b></div><div><span class="signalSwatch" style="background:${v.hex}"></span><small>Màu ghi nhận</small><b>${v.name}</b></div></div>
 <div class="signalChoices" role="group" aria-label="Chọn màu đối chiếu">${[1,2,3].map(k=>`<button type="button" data-reference="${k}" aria-pressed="false"><span style="background:${tones[k]}" aria-hidden="true"></span>${names[k]}</button>`).join('')}</div>
 <div class="signalOutcome" aria-live="polite"><strong class="signalTitle">Chọn màu đối chiếu</strong><p class="signalAdvice">${demo?'Bạn có thể chọn một màu để thử.':'Nếu chưa nhớ màu trước lúc thử, bạn vẫn có thể lưu kết quả.'}</p></div>
 <p class="signalLimit">Đọc màu ở nơi sáng đều. Lần thử mới dùng giấy mới.</p>
 </aside>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-reference]'),box=b?.closest('.signalPanel')
 if(!box||overlay.firstChild&&!overlay.contains(b)||panel.firstChild&&main.contains(b))return
 const k=Number(b.dataset.reference),out=compareSignal(box.dataset.observed,k)
 if(!out)return
 box.querySelectorAll('[data-reference]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
 box.querySelector('.signalInitial').style.background=tones[k]
 box.querySelector('.signalInitialName').textContent=names[k]
 box.querySelector('.signalTitle').textContent=out.title
 box.querySelector('.signalAdvice').textContent=out.advice
 box.querySelector('.signalOutcome').dataset.kind=out.kind
 const scenario=box.closest('.meter')?.querySelector('.sampleSignals .signalScenario')
 if(scenario)scenario.textContent=out.scenario
})
// All calendar arithmetic uses UTC day keys for civil dates, never elapsed hours.
// No clock, storage, DOM or reference swatch input inside decisionView.
const handlingURL='https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling'
const seafoodURL='https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely'
const chartURL='https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts'
function decisionView(p,{day,context='personal',interval,continuous=null,observed=null}={}){
 const row=Number.isInteger(p?.type)?catalog[p.type]:null
 const group=row?.[2],sea=group===1,id=row?.[5]
 const span=interval===undefined?[sea?row?.[4]:row?.[3],row?.[4]]:interval
 const [from,to]=Array.isArray(span)&&span.length===2?span:[]
 const supported=!!row?.[3]&&Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>0&&from<=to
 const key=s=>validDay(s)&&s.slice(0,4)!=='0000'?Date.parse(s):null
 const now=key(day),start=key(p?.bought),end=key(p?.exp)
 const age=start===null||now===null?null:(now-start)/dayms
 const expiry=end===null||now===null?null:(end-now)/dayms
 const supplied=v=>v!=null&&v!==''
 const invalid=now===null||age<0||(supported&&start!==null&&start+to*dayms>Date.UTC(9999,11,31))||(start!==null&&end!==null&&end<start)||
  (end===null&&supplied(p?.exp))||(start===null&&supplied(p?.bought))
 const storage=p?.storage
 const missing=[]
 if(!row||id==='unknown')missing.push('food')
 if(!supported)missing.push('interval')
 if(start===null)missing.push('purchase')
 if(end===null)missing.push('label')
 if(!Number.isInteger(storage)||!conditions[storage]||storage===4)missing.push('storage')
 if(storage===0&&continuous!==true)missing.push('coldChain')
 if(invalid)missing.push('dates')
 const common={day,context,observed,age,expiry,missing,storage,interval:supported?[from,to]:null,
  labelDate:end===null?null:p.exp,purchaseDate:start===null?null:p.bought,
  early:null,late:null,date:null,source:null,capped:false,reference:'',sourceURL:null}
 // A sample has its own fixed calendar and no personal advice.
 if(context!=='personal')return {...common,priority:'example',state:'Trải nghiệm',action:null,value:null}
 const sourceURL=supported&&storage===0?(sea?seafoodURL:chartURL):null
 const finish=(priority,state,value,action,note='',extra={})=>{
  const detail=storage===1?'Đang cấp đông liên tục. Xem hướng dẫn trên bao bì.':
   !supported?'Chưa có khuyến nghị riêng cho món này.':extra.reference||state
  return {...common,priority,state,value,action,note,detail,guide:handlingURL,sourceURL,...extra}
 }
 if(expiry!==null&&expiry<=0){
  const value=expiry<0?'Đã quá hạn trên bao bì':'Đến hạn trên bao bì'
  return finish('label','Ưu tiên kiểm tra hạn',value,expiry<0?'Đã quá hạn ghi trên bao bì. Không cố chế biến để tận dụng.':'Hạn trên bao bì là hôm nay. Xem kỹ giờ và hướng dẫn của nhà sản xuất.',
   invalid?'Kiểm tra lại ngày mua và hạn ghi trên bao bì.':'Không kéo dài hạn theo màu.',{date:p.exp,source:'label',reference:supported?value:''})
 }
 if(storage===2&&[0,1,2,3].includes(group))return finish('urgent','Cần xem lại ngay','Xem cách bảo quản',
  'Thực phẩm dễ hỏng để ngoài quá 2 giờ nên bỏ. Nếu trời nóng trên 32°C, giới hạn là 1 giờ.')
 if(storage===1)return finish('frozen','Đang cấp đông','Đang cấp đông',
  'Duy trì ngăn đông ở −18°C hoặc lạnh hơn. Rã đông trong ngăn mát theo hướng dẫn trên bao bì.')
 if(storage===3)return finish('thawed','Đã rã đông','Xem cách bảo quản',
  'Giữ lạnh theo hướng dẫn trên bao bì. Nếu rã đông bằng nước lạnh hoặc lò vi sóng, chế biến ngay khi thực phẩm vẫn đủ điều kiện sử dụng.')
 // The form reports the current compartment, never a cold-chain history.
 if(!invalid&&supported&&storage===0&&continuous!==true)
  return finish('verify','Kiểm tra giữ lạnh','Xem cách bảo quản','Kiểm tra việc giữ lạnh và hạn trên bao bì.')
 if(invalid||!supported||storage!==0||age===null){
  const reason=invalid?'Kiểm tra ngày mua và hạn ghi trên bao bì.':
   !supported?'Chưa có khuyến nghị riêng cho món này. Xem hướng dẫn trên bao bì.':
   storage!==0?'Kiểm tra lại cách bảo quản và nhiệt độ thực tế.':
   'Cần ngày mua để tính mốc bảo quản. Xem hạn trên bao bì nếu có.'
  return finish('verify','Xem lại thông tin bảo quản',invalid?'Xem lại ngày mua':'Xem cách bảo quản',reason)
 }
 const early=start+from*dayms,late=start+to*dayms
 const capped=end!==null&&end<late
 const first=end===null?early:Math.min(end,early)
 const last=capped?end:late
 const low=Math.max(0,(first-now)/dayms),high=Math.max(0,(last-now)/dayms)
 const reached=now>=early
 const value=now>late?'Đã qua mốc bảo quản':now===late?'Đến mốc bảo quản':
  sea?'Mốc tối đa: '+high+' ngày':reached?'Đến mốc sớm · tối đa '+high+' ngày':
  'Còn '+(low===high?high:low+'–'+high)+' ngày'
 const reference=now>late?'Đã qua thời gian bảo quản khuyến nghị':now===late?'Đã đến mốc bảo quản khuyến nghị':
  reached?'Đã đến mốc sớm':end!==null&&end<=early?'Ưu tiên hạn trên bao bì':'Chưa đến mốc bảo quản khuyến nghị'
 const source=end!==null&&end<=early?'label':sea?'FDA':'FoodSafety.gov'
 const action=reached?'Kiểm tra hạn trên bao bì và việc giữ lạnh ngay. Nếu đã quá mốc hoặc không chắc an toàn, không cố chế biến để tận dụng.':
  source==='label'?'Theo hạn trên bao bì. Không kéo dài hạn theo màu giấy thử.':
  'Giữ ở ngăn mát 4°C trở xuống, đậy kín và để riêng khỏi đồ ăn chín.'
 const cooking=reached?null:id==='pork.cut'||id==='beef.cut'?'Đo nhiệt độ bên trong đạt ít nhất 63°C, để nghỉ 3 phút.':id==='pork.ground'||id==='beef.ground'?'Nấu đến ít nhất 71°C ở phần giữa món.':id==='chicken'?'Nấu đến ít nhất 74°C ở phần dày nhất.':id==='salmon'||id==='fish.other'?'Nấu cá đến ít nhất 63°C bên trong.':null
 return finish(reached?'review':'monitor',reached?'Ưu tiên kiểm tra':'Theo dõi bảo quản',value,action,
  'Chỉ áp dụng nếu giữ lạnh liên tục ở 4°C trở xuống.',{
   early:iso(early),late:iso(late),date:iso(first),source,capped,reference,cooking
  })
}
// Projections retained for callers and the original regression table.
function remainingStorage(p,now=dayNow(),continuous=null){
 const day=Number.isFinite(now)?vnDay(now):now
 return decisionView(p,{day,continuous})
}
function careDecision(p,now,continuous){return remainingStorage(p,now,continuous)}
function timing(p,now,continuous){return remainingStorage(p,now,continuous).reference}
function remainingCard(d){
 const source=d.sourceURL===seafoodURL?'FDA':'FoodSafety.gov'
 const title=d.source==='label'?'Hạn trên bao bì · '+dayText(d.labelDate):d.priority==='review'?d.reference:d.priority==='monitor'?'Kiểm tra ngày '+dayText(d.date):d.value
 return `<aside class="qualityEstimate" data-priority="${d.priority}" aria-label="Theo dõi chất lượng"><div class="careHead"><h3>Đánh giá bảo quản</h3>${title===d.state?'':'<span class="careState">'+d.state+'</span>'}</div>
 ${d.sourceURL&&d.date&&d.source!=='label'?'<small>Mốc tham khảo từ ngày mua · '+source+'</small>':''}
 <strong class="estimateValue">${title}</strong>
 ${d.capped&&d.source!=='label'?'<small class="capSource">Hạn trên bao bì · '+dayText(d.labelDate)+'</small>':''}
 ${d.note?'<p>'+d.note+'</p>':''}
 ${d.sourceURL&&d.source!=='label'&&d.date?'<a href="'+d.sourceURL+'" target="_blank" rel="noopener noreferrer">Khuyến nghị gốc: '+source+'</a>':''}
 <div class="careAction"><h4>Việc nên làm</h4><p>${d.action}</p>${d.cooking?'<h4>Khi chế biến</h4><p>Nếu thực phẩm vẫn đủ điều kiện sử dụng: '+d.cooking+'</p><a href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures" target="_blank" rel="noopener noreferrer">Nhiệt độ nấu khuyến nghị</a>':''}<a href="${d.guide}" target="_blank" rel="noopener noreferrer">Hướng dẫn bảo quản và xử lý</a></div></aside>`
}
// Three fixed hypothetical time outputs for a contest demonstration only.
// They never run for a personal record or affect safety, real dates, or storage.
function exampleForecast(k){
 return k===1?{value:'2 ngày',state:'Tín hiệu ít đổi màu',next:'Xem lịch theo dõi trong ví dụ.'}:k===2?{value:'1 ngày',state:'Tín hiệu đã đổi màu',next:'Ưu tiên kiểm tra lại nhiệt độ tủ và giấy thử.'}:{value:'Đến mốc kiểm tra',state:'Tín hiệu đổi màu rõ',next:'Kiểm tra điều kiện bảo quản và hướng dẫn sử dụng ngay.'}
}
function sampleSignals(v){
 const forecast=exampleForecast(v.swatch)
 return `<aside class="sampleSignals" aria-label="Phân tích chất lượng">
 <h3>Phân tích chất lượng</h3>
 <div class="exampleForecast"><strong>Kịch bản trải nghiệm · Dữ liệu giả định</strong><details><summary>Xem mốc nhắc giả định</summary><small>Mốc nhắc giả định · Khác với hạn bao bì</small><b class="exampleTime">${forecast.value}</b><span class="exampleState">${forecast.state}</span><p><b>Việc nên làm:</b> ${forecast.next}</p></details></div>
 <p>Xem màu giấy thử thay đổi qua các thời điểm.</p>
 <h4>Giấy thử đổi màu thế nào?</h4>
 <p>Mỗi cột là một giấy thử riêng trong ví dụ.</p>
 <ul aria-label="Mức đổi màu giả định của ba giấy thử riêng">
 <li><span>0 giờ</span>Ít</li><li><span>24 giờ</span>Vừa</li><li><span>48 giờ</span>Rõ</li>
 </ul>
 <p>Để hiểu màu giấy thử, hãy xem cả loại thực phẩm và cách bảo quản.</p>
 <h4>Theo dõi tiếp</h4>
 <p class="signalScenario" aria-live="polite">Chọn màu bên dưới nếu bạn muốn so với màu đã ghi nhận.</p>
 <h4>Bạn nên làm gì?</h4>
 <p>Xem tủ có đủ lạnh không và làm theo hướng dẫn trên bao bì.</p>
 </aside>`
}
function resultPanel(i,r,saved,view){
 const sample=!personal,temp=sample?!saveOK:temporary.has(packages[i].code)
 const v=view.observed
 const photo=v.source==='photo',context=sample?'Phiếu trải nghiệm':'Phiếu của tôi · Trên trình duyệt này'
 const status=!saved?'Chưa lưu màu':temp?'Lưu tạm':'Đã lưu màu'
 const detail=sample?'':(saved?'<br>Thời điểm lưu · '+new Date(r.time).toLocaleString('vi-VN'):'')+
  (photo?'<p>Ảnh không được lưu cùng phiếu.</p>':'')+
  '<p>DOPFRESH chỉ kiểm tra định dạng mã; nơi cấp mã và lượt dùng trên thiết bị khác cần đối chiếu riêng.</p>'
 const compare=v.swatch>0&&(sample||v.source==='manual')?
  '<div class="scaleTitle">'+(sample?'Bảng màu để so sánh':'Bảng màu để so sánh')+'</div>'+palette(v.swatch):
  '<div class="comparison"><div class="sample on">'+(photo?(saved?'Nhóm màu từ ảnh đã đọc':'Màu ô bạn chọn trong ảnh'):'Màu trên phiếu đã lưu')+'</div></div>'
 const practice=sample&&saved&&mode==='start'
 const primary=practice?(i===0?btn('scan',scan+'Tập đọc ô màu'):btn('manual','Tự chọn màu')):sample?(saved||window.dopPilot?.publicOnly?btn('view','Xem trong tủ trải nghiệm'):btn('record','Lưu vào tủ trải nghiệm')):
  saved?btn('shelf','Về tủ của tôi'):btn('seal','Lưu vào tủ của tôi')
 const secondary=practice?((i===0?btn('manual','Tự chọn màu','outline'):'')+btn('view','Xem trong tủ trải nghiệm','textbtn')):sample?(saved?btn(i===0?'scan':'manual','Tập đọc lại','outline'):btn('manual','Chọn lại màu','outline')+btn('start','Bỏ qua','textbtn')):
  saved?btn('another','Mở mã khác','textbtn'):photo?btn('adjustPhoto','Chọn lại ô màu hoặc đổi ảnh','outline')+btn('start','Bỏ ảnh và quay lại','textbtn'):btn('manual','Chọn lại màu','outline')+btn('start','Bỏ qua','textbtn')
 return `<div class="meter" data-source="${v.source}">
 <div class="meterContext">${context}${sample?' · '+short(i)+' · Ngày trải nghiệm: 23/12':''}</div>
 ${!sample&&!saved&&!photo?'<strong class="meterDish">'+esc(foods[i][0])+'</strong>':''}
 <div class="resultcard"><i aria-hidden="true" style="background:${v.hex}"></i><div>
 <h2 aria-label="Màu ghi nhận: ${v.name}">${v.name}</h2><span class="sourceLabel">${v.label}</span>
 <strong class="saveState ${saved&&!temp?'':'pending'}">${saved&&!temp?'✓ ':''}${status}</strong></div></div>
 ${compare}
 ${colorLimit()}${saved&&temp?'<p class="temporary">Chỉ giữ trong phiên này. Tải lại trang có thể làm mất màu.</p>':''}
 ${!sample&&!saved?'<p class="sealNotice">Màu đã lưu không sửa được. Mỗi mã chỉ dùng một lần trên trình duyệt này.</p>':''}
 ${primary}${sample?'<div class="sampleChoices">'+secondary+'</div>':secondary}
 ${sample?sampleSignals(v):remainingCard(view)}
 ${signalPanel(v)}
 <details class="colorFacts"><summary>Chi tiết lần đọc</summary><b>${v.label}</b> · ${status}${detail}</details></div>`
}
function savedFeedback(){
 const flag=$('.meter .saveState')
 if(!flag?.animate||lightMode())return
 const animation=flag.animate([{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'})
 stopFlight=()=>{stopFlight=null;animation.cancel()}
 animation.onfinish=stopFlight
}
function readingCard(i,view){
 const p=packages[i],saved=p.result
 if(saved||mode==='result')return resultPanel(i,saved,!!saved,view)
 return `<div class="cap readStep">Đã kích hoạt · Chưa đọc màu</div><h2>Đọc ô đổi màu</h2><p class="muted">Đọc màu đúng thời điểm trên hướng dẫn của giấy thử. Chụp rõ ô màu, tránh ánh đèn phản chiếu.</p>${colorLimit()}${btn('livePhoto',icon('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')+'Chụp ô đổi màu')}${btn('uploadReal','Chọn ảnh có sẵn','outline')}${btn('manual','Tự chọn màu','textbtn')}<p class="shortnote">DOPFRESH chỉ lưu màu, không lưu ảnh của bạn.</p>`
}
function customerAction(a,e){
 if(a==='examples'){examples();return true}
 if(a.startsWith('link:')){go(a.slice(5));return true}
 if(a==='shelf'||a==='view'){resetShelf();go('my');return true}
 if(a==='another'||a==='newtag'){addOrigin='my';go('home');return true}
 if(a==='change'){register();if(conflict)warnConflict();return true}
 if(a==='bind'&&pending&&pending.code===tag){
  loadPersonal()
  if(registry[tag]||usedCodes.has(tag)){render();return true}
  removeDraft(tag);registry[tag]=pending;pending=null;openPersonal()
  const msg=writePackage(packages.findIndex(p=>p.code===tag));resetShelf();render();toast(!registry[tag]||registry[tag].result?msg:durable?'Đã kích hoạt · Chưa đọc màu':'Phiếu chỉ lưu tạm · Chưa đọc màu');return true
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
  const msg=writePackage(index);activePhoto=null;measurement=null;mode='saved';if(panel.firstChild)rows();paint();savedFeedback();toast(msg);return true
 }
 if(state()==='my'&&/^(sort|reset|[fdg]\d+)$/.test(a)){action(a);return true}
 return false
}

// Drafts are form fields only, scoped to this tab. Neither photos nor results go here.
function syncDrafts(){
 if(window.dopPilot?.publicOnly||window.dopPilot?.paused)return false
 try{sessionStorage.setItem(draftKey,JSON.stringify(drafts));return true}catch{return false}
}
function removeDraft(code){delete drafts[code];syncDrafts()}
function saveDraftValues(p){if(conflict)p.conflict=true;drafts[tag]=p;return syncDrafts()}
function storeDraft(){
 if(!$('#paper'))return
 exitTo='my'
 finishEntry(true)
}
function showDrafts(){
 if(window.dopPilot){
  for(const code of temporary)if(window.dopPilot.isolated(code)){
   const host=$('.heading')||$('#codeInput').closest('article')
   host.insertAdjacentHTML('afterend',btn('link:'+code,'Xem bản tạm cần kiểm tra · '+code,'textbtn'))
  }
 }
 const list=Object.values(drafts).filter(p=>draftConflict(p.code)||!registry[p.code]&&!usedCodes.has(p.code))
 if(!list.length)return
 const host=$('.heading')||$('#codeInput').closest('article')
 host.insertAdjacentHTML('afterend','<details open class="draftBox"><summary>Đang nhập · '+list.length+' phiếu</summary><p class="draftScope">Bản nháp chỉ mở lại trong tab này, trước khi đóng tab.</p>'+
 list.map(p=>btn('link:'+p.code,(draftConflict(p.code)?'Cần xem lại · ':'')+esc(catalog[p.type][0])+' · '+p.code+' ›','textbtn')).join('')+'</details>')
}
function cancelDraft(){
 if($('#paper'))return leaveQuestion('my')
 pop('<div class="popup" role="dialog" aria-modal="true"><h2>Bạn muốn bỏ phiếu đang nhập?</h2><p class="muted">'+tag+' chưa có kết quả. Bản nháp của mã này cũng sẽ bị xóa.</p>'+btn('cancel','Tiếp tục nhập')+btn('dropDraft','Bỏ bản nháp','textbtn danger')+'</div>')
}
function confirmRemoval(){
 const p=packages[index]
 pop('<div class="popup" role="dialog" aria-modal="true"><h2>Xóa phiếu '+p.code+'?</h2><p class="muted">'+esc(foods[index][0])+' · '+dayText(p.bought)+'</p><p class="note">Bạn sẽ không lấy lại được phiếu sau khi xóa. '+(p.result?'Trình duyệt chỉ giữ lại mã để nhớ giấy thử này đã dùng.':'Phiếu chưa lưu màu. Chỉ dùng lại mã nếu bạn chưa dùng giấy thử.')+'</p>'+btn('cancel','Giữ phiếu')+btn('deleteOne','Xác nhận xóa','textbtn danger')+'</div>')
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
// Snapshot before display normalization. Never persist a stale whole receipt.
const originals=new WeakMap()
let conflict=false,writeTask=null,shelfRefreshPending=false
function warnConflict(){
 conflict=true
 if(window.dopPilot?.issue)return showConflict()
 if(drafts[tag]&&($('#paper')||$('.confirm52'))){
  drafts[tag].conflict=true;syncDrafts()
 }
 showConflict()
 toast('Phiếu đã thay đổi ở tab khác. Hãy kiểm tra lại.')
}
function showConflict(){
 if(!conflict)return
 const aim=window.dopPilot?.issue?$('#aim'):null
 const host=aim?.closest('.read52')||$('#meta-title,[data-act=deleteOne]')?.closest('.popup')||$('#paper')||$('.confirm52')||$('.active16')
 if(!host||host.querySelector('.tabConflict'))return
 const action=host.querySelector('[data-act=bind],[data-act=applyMeta],[data-act=deleteOne],[data-act=seal]')
 if(action)action.disabled=true
 const warning=document.createElement('div')
 warning.className='tabConflict note';warning.setAttribute('role','alert')
 warning.innerHTML='Phiếu đã được sửa hoặc xóa ở tab khác. Thông tin bạn đang nhập chưa được lưu vào tủ. '+(host.matches('form,.form')?'Sao chép phần vừa nhập nếu bạn muốn giữ lại.':'Hãy xem lại phiếu trong tủ trước khi tiếp tục.')+btn('discardLocal','Bỏ phần đang nhập và xem lại tủ','textbtn')
 if(window.dopPilot?.issue){
  const reason=window.dopPilot.issue==='deleted'?'Phiếu này đã bị xóa ở tab khác.':'Phiếu này đã được cập nhật ở tab khác.'
  if(aim){
   warning.textContent=reason+' Bạn vẫn có thể xem màu, nhưng không thể lưu.'
   aim.after(warning)
   return
  }
  const isolated=window.dopPilot.isolated(tag)
  if(isolated&&$('#tip').textContent==='Phiếu chỉ lưu tạm · Chưa đọc màu'){
   clearTimeout(toastID);$('#tip').textContent='';$('#tip').className=''
  }
  warning.innerHTML=reason+(isolated?' Đây là bản tạm trong tab này.':' Phần bạn đang làm vẫn còn.')+
   btn('discardLocal',isolated?'Bỏ bản tạm và về tủ':'Bỏ phần đang làm và về tủ','textbtn')
  if(isolated&&host.matches('.active16')&&mode==='start'){
   host.replaceChildren(warning)
   return
  }
  if(!action){host.append(warning);return}
 }
 if(action)action.before(warning)
 else host.prepend(warning)
}
function saveFromTab(action,button){
 if(writeTask)return
 const id=tag,creating=action==='bind',p=creating?pending:packages[index]
 if(!p||p.code!==id)return
 const apply=()=>{
  if(!button.isConnected||tag!==id||!personal)return
  if(conflict||window.dopPilot?.isolated(id))return warnConflict()
  if(durable){
   let now
   try{now=localStorage.getItem(prefix+id)}catch{toast('Chưa kiểm tra được phiếu. Hãy thử lưu lại.');return}
   if(now!==(creating?null:originals.get(p)))return warnConflict()
  }
  if(action==='applyMeta')commitLabel()
  else if(action==='deleteOne')deleteOne()
  else customerAction(action)
 }
 // Serialize check and write by code across same-origin tabs where supported.
 // Probe inside the lock. Recheck the button, label and raw record after the network round trip.
 const commit=window.dopPilot?async()=>{if(await window.dopPilot.authorize())apply()}:apply
 if(!durable||!navigator.locks){
  if(!window.dopPilot)return apply()
  writeTask=commit().finally(()=>{writeTask=null})
 }else writeTask=navigator.locks.request(prefix+id,commit).finally(()=>{writeTask=null})
}
window.addEventListener('storage',e=>{
 if(window.dopPilot?.publicOnly||window.dopPilot?.paused)return
 if(e.key!==null&&!e.key.startsWith(prefix))return
 const id=e.key===null?null:e.key.slice(prefix.length)
 if(id!==null&&!tagPattern.test(id))return
 if(id===null){for(const key of Object.keys(registry))if(!temporary.has(key))delete registry[key]}
 else if(!temporary.has(id))delete registry[id]
 // Keep parked drafts visible even while the user is on another screen.
 if(id&&e.newValue&&drafts[id]){
  try{const p=JSON.parse(e.newValue);if(p?.code===id&&(p.deleted===true||classify(p)&&validPack(p)))flagDraft(id)}catch{}
 }
 if(!personal)return
 if(state()==='my'){
  if(overlay.firstChild)shelfRefreshPending=true
  else render()
  return
 }
 if(tagPattern.test(tag)&&(id===null||tag===id)){
  if($('#paper')||$('.confirm52')||overlay.firstChild||mode==='result'||mode==='manual'||mode==='unclear')warnConflict()
  else{render();toast('Phiếu đã cập nhật ở tab khác')}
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
 const p={version:2,code:tag,partial:true,type:+$('#which').value,storage:+$('#condition').value,
  description:$('#description').value,placeKind:$('#placeKind').value,
  bought:$('#buy').value,exp:$('#expire').value,weight:$('#grams').value,fields:{source:$('#place').value}}
 classify(p);return p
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
 pop('<div class="popup" role="dialog" aria-modal="true" aria-labelledby="leaveTitle"><h2 id="leaveTitle">Bạn muốn giữ bản nháp?</h2><p class="muted">Phiếu '+tag+' chưa lưu vào tủ. Nếu giữ bản nháp, bạn có thể mở lại trước khi đóng tab này.</p>'+btn('keepEntry','Giữ bản nháp')+btn('cancel','Tiếp tục nhập','outline')+btn('dropDraft','Bỏ bản nháp','textbtn danger')+'</div>')
}
function finishEntry(keep){
 const dest=exitTo||'my'
 const saved=keep&&saveDraftValues(copyForm())
 if(!keep)removeDraft(tag)
 editing=false;exitTo=null;pending=null
 go(dest)
 if(keep)toast(saved?'Đã giữ bản nháp trong tab này':'Chỉ giữ đến khi tải lại trang')
}
function browserRoute(){
 if(window.dopPilot?.holdHistory())return
 if(guideBack())return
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
 if(window.dopPilot?.paused||!saveDraftValues(copyForm())){e.preventDefault();e.returnValue=''}
})
