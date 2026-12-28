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
const dayNow=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())}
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
try{
 const items=JSON.parse(sessionStorage.getItem(draftKey)||'{}')
 for(const [id,p] of Object.entries(items)){
  if(p&&classify(p)&&(validPack(p)||incomplete(p))&&tagPattern.test(id)&&p.code===id&&!p.result&&typeof p.fields?.source==='string')drafts[id]=p
 }
}catch{}
// A parked draft belongs to this tab, even if another tab registers its code.
function flagDraft(code){
 if(drafts[code]&&!drafts[code].conflict){drafts[code].conflict=true;syncDrafts()}
}
function loadPersonal(){
 try{
  const recordStore=window.localStorage
  if(!recordStore)return
  for(let i=0;i<recordStore.length;i++){
   const key=recordStore.key(i)
   if(!key.startsWith(prefix))continue
   try{const raw=recordStore.getItem(key),p=JSON.parse(raw);if(p&&tagPattern.test(p.code)&&prefix+p.code===key){
    if(p.deleted===true){usedCodes.add(p.code);delete registry[p.code];flagDraft(p.code)}
    else if(classify(p)&&validPack(p)&&!temporary.has(p.code)){originals.set(p,raw);registry[p.code]=p;flagDraft(p.code)}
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
 foods.length=cats.length=0
 packages.forEach((p,i)=>{
  const [name,kind]=catalog[p.type]
  p.kind=kind
  const clean={}
  for(const k of ['source','title','slot'])clean[k]=String(p.fields?.[k]||'').slice(0,32)
  labels[i]=clean;p.fields={...p.fields,...clean}
  foods.push([name,p.weight||null,p.exp?offset(p.exp):null,0]);cats.push(groupIds.indexOf(p.groupId))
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
 if(tagPattern.test(tag)&&drafts[tag]?.conflict&&!drawer){
  pending=drafts[tag];register();warnConflict();return true
 }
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
 index=i;if(packages[i].result)mode='saved';paint();return true
}
function landing(){
 main.innerHTML=`<div class="wrap addPaper"><div class="breadcrumb">${btn('exitAdd',backIcon+(addOrigin==='tu'?'Về tủ trải nghiệm':'Tủ của tôi'),'back')}<span>Đọc giấy thử</span></div>
 <div class="flow">
 <div class="paperMain"><article class="surface form">
 <div class="homeEyebrow">GIẤY THỬ MÀU</div><h2>Mở phiếu thử</h2>
 <p class="heroLead">Quét mã trên giấy để tìm đúng gói thực phẩm.</p>
 ${btn('liveQR',scan+'Quét mã QR')}
 <div class="orCode">hoặc</div>
 <form id="codeInput"><label>Nhập mã trên giấy<input id="serial" maxlength="160" autocapitalize="characters" autocomplete="off" placeholder="Mã in dưới QR" aria-describedby="serialExample problem"></label>
 <small id="serialExample" class="serialExample">Ví dụ: FL-7B30A192</small><div class="error" role="alert" id="problem"></div><button class="mainbutton">Mở phiếu bằng mã</button></form>
 <p class="shortnote">Phiếu lưu trên trình duyệt này.</p></article></div>
 <div class="paperAside"><div class="pack homeExplainer"><div class="homePhoto"><img src="${photo}" alt="Khay cá hồi trong trải nghiệm, mã QR cạnh ô đổi màu"><small>Ảnh trải nghiệm</small></div><div class="pair"><div><h1>Một giấy cho một lần thử</h1><ol class="homeSteps"><li><b>1</b><span>Quét mã trên giấy</span></li><li><b>2</b><span>Đọc ô đổi màu</span></li><li><b>3</b><span>Xem lại và lưu</span></li></ol><p>Đã lưu màu? Mở lại mã để xem phiếu. Lần thử mới cần giấy mới.</p></div></div></div>
 <div class="sampleEntry surface"><strong>Khám phá cách sử dụng</strong><p class="muted">Thử các thao tác trên phiếu trải nghiệm trước khi dùng giấy của bạn.</p>${btn('quickScan','Thử đọc màu','textbtn')}${btn('link:FL-07',added?'Mở phiếu trải nghiệm đã lưu':'Thử từ đầu','textbtn')}${addOrigin==='tu'?'':btn('demoShelf','Xem tủ trải nghiệm','textbtn')}</div></div></div></div>`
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
 clearQuickEntry()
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
  e.preventDefault();clearQuickEntry()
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
 mountQuickEntry($('#paper'))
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
function storageCard(i){
 const p=packages[i],d=foods[i][2],past=p.bought?-offset(p.bought):null,sea=p.groupId==='seafood'
 const reference=(p.result||mode==='result')&&p.storage===0&&timing(p)
 const [,,,from,to]=catalog[p.type]
 const url=sea?'https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely':'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts'
 let note=p.storage===1?'Đang cấp đông liên tục. Xem hướng dẫn bảo quản đông trên bao bì.':'Mốc cho ngăn mát chỉ áp dụng khi bạn giữ lạnh liên tục ở 4°C trở xuống.'
 if(!to)note='Chưa có khuyến nghị riêng cho món này. Hãy xem hướng dẫn bảo quản trên bao bì.'
 else if(p.storage===0&&past===null)note='Chưa có ngày mua để tính thời gian đã bảo quản.'
 else if(p.storage===0){
  const span=sea?'FDA khuyến nghị dùng trong vòng 2 ngày sau mua nếu giữ liên tục ở ngăn mát ≤ 4°C.':'Bảo quản ở 4°C trở xuống, '+foods[i][0].toLowerCase()+' sống nên dùng trong '+from+'–'+to+' ngày.'
  note=span+' '+(past>to?'Đã qua thời gian bảo quản khuyến nghị. Hãy kiểm tra điều kiện bảo quản thực tế.':past>=to?'Đã đến mốc bảo quản khuyến nghị nếu tính theo ngày. Bạn nhớ xem cả giờ mua.':'Hạn dùng xem riêng trên bao bì.')+' <a href="'+url+'" target="_blank" rel="noopener noreferrer">Nguồn '+(sea?'FDA':'FoodSafety.gov')+'</a>'
 }
 const next=d!==null&&d<=0?'Kiểm tra lại hạn in trên bao bì và hướng dẫn của nhà sản xuất.':d===null?'Xem hạn trên nhãn nếu còn bao bì.':p.storage===4?'Kiểm tra lại cách bảo quản trên nhãn.':'Đối chiếu nhiệt độ bảo quản với hướng dẫn trên nhãn.'
 return `<article class="surface storage"><h2>Theo dõi &amp; bảo quản</h2><div class="line1"><strong>Hạn trên bao bì</strong>${status(d)}</div>
 ${d===null?'':past===null?'<small>Hạn '+date(d)+'</small>':'<div class="time"><i style="width:'+(d<=0?100:Math.round(past*100/(past+d)))+'%"></i></div><small>Hạn '+date(d)+'</small>'}

 <div class="careInfo"><b>${cold(i)}</b> · ${past===null?'Chưa ghi ngày mua':'Mua ngày '+dayText(p.bought)}</div><dl class="reportData"><dt>Mã giấy thử</dt><dd>${esc(p.code)}</dd>${field(i,'title')?'<dt>Tên gọi riêng</dt><dd>'+esc(field(i,'title'))+'</dd>':''}<dt>Khối lượng</dt><dd>${p.weight?p.weight+' g':'—'}</dd><dt>Ngày mua</dt><dd>${dayText(p.bought)}</dd><dt>Hạn trên bao bì</dt><dd>${dayText(p.exp)}</dd></dl>
 <div class="note"><b>Thời gian bảo quản khuyến nghị</b><br>${note}${reference?'<div class="reference52">'+reference+'</div>':''}</div>
 <p class="careNext"><b>Việc nên làm</b> · ${next}</p>${personalDetails(i)}</article>`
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
function readingStamp(time){return new Date(time).toLocaleString('vi-VN')}
function colorBadge(i){
 const r=packages[i].result
 if(!r)return 'Chưa đọc màu'
 const v=colorView('personal',r)
 return '<span class="hueMark">'+dot(v.hex)+v.name+'</span><small title="Giờ thiết bị">'+v.label+' · '+esc(readingStamp(r.time))+'</small>'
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
  advice:same?'Hai màu đang trùng nhau. Tiếp tục theo hướng dẫn của giấy thử.':family?'Hai màu cùng nhóm nhưng sắc độ khác. Ánh sáng có thể ảnh hưởng đến màu nhìn thấy.':'Hai màu thuộc hai nhóm khác nhau. Hãy xem lại cách bảo quản và hướng dẫn trên giấy thử.',
  scenario:same?'Trong ví dụ, lời nhắc theo lịch trên hướng dẫn giấy thử.':family?'Trong ví dụ, hệ thống nhắc xem lại ô màu dưới ánh sáng đều.':'Trong ví dụ, hệ thống ưu tiên nhắc kiểm tra lại giấy thử và cách bảo quản.'}
}
function signalPanel(v){
 if(v.source==='unknown')return ''
 const demo=v.context==='sample'
 return `<aside class="signalPanel" data-observed="${v.hex}" aria-label="Phân tích màu">
 <div class="signalHeading"><div><small>Giấy thử DropFresh</small><h3>Đối chiếu màu</h3></div><span class="signalPill">So màu</span></div>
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
 if(scenario)scenario.textContent=out.scenario+' Lần thử mới dùng giấy mới.'
})
// Product-facing remaining storage reference, computed from the published food
// storage window, purchase date and reported storage, never from uncalibrated color.
function remainingStorage(p,now=dayNow()){
 const row=catalog[p.type],from=row?.[3],to=row?.[4]
 const expiry=validDay(p.exp)?(Date.parse(p.exp)-now)/dayms:null
 if(expiry!==null&&expiry<=0)return {value:expiry<0?'Đã quá hạn trên bao bì':'Đến hạn trên bao bì',note:'Ưu tiên hạn ghi trên bao bì và hướng dẫn của nhà sản xuất.',source:false}
 if(p.storage===1)return {value:'Đang cấp đông',note:'Thời gian bảo quản tùy nhiệt độ và hướng dẫn trên bao bì.',source:false}
 if(!from||!to||p.storage!==0||!validDay(p.bought))return {value:'Xem cách bảo quản',note:'Mốc còn lại cần loại thực phẩm cụ thể, ngày mua và bảo quản ngăn mát liên tục.',source:false}
 const age=(now-Date.parse(p.bought))/dayms
 if(!Number.isInteger(age)||age<0||(validDay(p.exp)&&p.exp<p.bought))return {value:'Xem lại ngày mua',note:'Ngày mua cần đúng để tính thời gian bảo quản.',source:false}
 const seafood=row[2]===1,high=Math.min(Math.max(0,to-age),expiry===null?Infinity:expiry),low=Math.min(Math.max(0,(seafood?to:from)-age),high)
 const capped=expiry!==null&&expiry<Math.max(0,to-age)
 const note=(low===0&&high>0?'Đã tới đầu khoảng khuyến nghị. ':'')+'Tính theo ngày mua, nếu giữ lạnh liên tục ở 4°C trở xuống. Không vượt hạn trên bao bì.'
 if(high===0)return {value:age>to?'Đã qua mốc bảo quản':'Đến mốc bảo quản',note:'Không dựa vào màu để kéo dài thời gian bảo quản. '+note,source:true}
 return {value:seafood?'Mốc tối đa: '+high+' ngày':low===0?'Đến mốc sớm · tối đa '+high+' ngày':'Còn '+(low===high?high:low+'–'+high)+' ngày',note,source:true,capped}
}
// Actionable guidance uses dates and declared storage, not the color signal.
// Cooking guidance is conditional, and never suggests salvaging a risky food.
function careDecision(p,now=dayNow()){
 const row=catalog[p.type],id=row?.[5],group=row?.[2],from=row?.[3],to=row?.[4]
 const age=validDay(p.bought)?(now-Date.parse(p.bought))/dayms:null
 const expiry=validDay(p.exp)?(Date.parse(p.exp)-now)/dayms:null
 const perishable=[0,1,2,3].includes(group)
 const fda='https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling'
 if(expiry!==null&&expiry<=0)return {state:'Ưu tiên kiểm tra hạn',action:expiry<0?'Đã quá hạn ghi trên bao bì. Không cố chế biến để tận dụng.':'Hạn trên bao bì là hôm nay. Xem kỹ giờ và hướng dẫn của nhà sản xuất; không kéo dài hạn theo màu.',source:fda}
 if(p.storage===2&&perishable)return {state:'Cần xem lại ngay',action:'Thực phẩm dễ hỏng để ngoài quá 2 giờ nên bỏ; nếu trời nóng trên 32°C, giới hạn là 1 giờ. Không dùng màu để kéo dài thời gian này.',source:fda}
 if(p.storage===1)return {state:'Đang cấp đông',action:'Duy trì ngăn đông ở −18°C hoặc lạnh hơn. Rã đông trong ngăn mát khi cần, theo hướng dẫn trên bao bì.',source:fda}
 if(p.storage===3)return {state:'Đã rã đông',action:'Giữ lạnh theo hướng dẫn trên bao bì. Nếu rã đông bằng nước lạnh hoặc lò vi sóng, chế biến ngay khi thực phẩm vẫn đủ điều kiện sử dụng.',source:fda}
 if(p.storage!==0||!from||!to||age===null||!Number.isInteger(age)||age<0||validDay(p.exp)&&p.exp<p.bought)return {state:'Xem lại thông tin bảo quản',action:'Đối chiếu ngày mua, loại món và nhiệt độ tủ với hướng dẫn trên bao bì trước khi quyết định sử dụng.',source:fda}
 const early=group===1?to:from
 if(age>=early)return {state:'Ưu tiên kiểm tra',action:'Đã đến khoảng thời gian bảo quản khuyến nghị. Xem lại hạn và điều kiện giữ lạnh; nếu đã quá mốc hoặc không chắc an toàn, không cố chế biến để tận dụng.',source:fda}
 const action=perishable?'Giữ ở ngăn mát 4°C trở xuống, đậy kín và để riêng khỏi đồ ăn chín. Lên kế hoạch sử dụng theo thời gian bảo quản.':'Giữ theo hướng dẫn trên bao bì.'
 const cooking=id==='pork.cut'||id==='beef.cut'?'Đo nhiệt độ bên trong đạt ít nhất 63°C, để nghỉ 3 phút.':id==='pork.ground'||id==='beef.ground'?'Nấu đến ít nhất 71°C ở phần giữa món.':id==='chicken'?'Nấu đến ít nhất 74°C ở phần dày nhất.':id==='salmon'||id==='fish.other'?'Nấu cá đến ít nhất 63°C bên trong.':null
 return {state:'Theo dõi bảo quản',action,cooking,source:fda}
}
function remainingCard(p){
 const e=remainingStorage(p),care=careDecision(p),sea=p.groupId==='seafood'
 const src=sea?'https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely':'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts'
 const age=validDay(p.bought)?(dayNow()-Date.parse(p.bought))/dayms:null
 const ageKnown=Number.isInteger(age)&&age>=0
 return `<aside class="qualityEstimate" aria-label="Theo dõi chất lượng"><div class="careHead"><h3>Đánh giá bảo quản</h3><span class="careState">${care.state}</span></div><div class="reportMetrics"><div><small>Thời gian bảo quản tham khảo</small><strong class="estimateValue">${e.value}</strong></div><div><small>Ngày mua</small><strong class="purchaseValue">${dayText(p.bought)}</strong><span>${ageKnown?(age===0?'Hôm nay':'Cách đây '+age+' ngày'):'—'}</span></div></div>${e.capped?'<small class="capSource">Mốc rút ngắn theo hạn trên bao bì</small>':''}<p>${e.note}</p>${e.source?'<a href="'+src+'" target="_blank" rel="noopener noreferrer">Khuyến nghị gốc: '+(sea?'FDA':'FoodSafety.gov')+'</a>':''}<div class="careAction"><h4>Việc nên làm</h4><p>${care.action}</p>${care.cooking?'<h4>Khi chế biến</h4><p>Nếu thực phẩm vẫn đủ điều kiện sử dụng: '+care.cooking+'</p><a href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures" target="_blank" rel="noopener noreferrer">Nhiệt độ nấu khuyến nghị</a>':''}<a href="${care.source}" target="_blank" rel="noopener noreferrer">Hướng dẫn bảo quản và xử lý</a></div></aside>`
}
// Three fixed hypothetical time outputs for a contest demonstration only.
// They never run for a personal record or affect safety, real dates, or storage.
function exampleForecast(k){
 return k===1?{value:'2 ngày',state:'Tín hiệu ít đổi màu',next:'Duy trì bảo quản lạnh và theo dõi theo lịch.'}:k===2?{value:'1 ngày',state:'Tín hiệu đã đổi màu',next:'Ưu tiên kiểm tra lại nhiệt độ tủ và giấy thử.'}:{value:'Đến mốc kiểm tra',state:'Tín hiệu đổi màu rõ',next:'Kiểm tra điều kiện bảo quản và hướng dẫn sử dụng ngay.'}
}
function sampleSignals(v){
 const forecast=exampleForecast(v.swatch)
 return `<aside class="sampleSignals" aria-label="Phân tích chất lượng">
 <h3>Phân tích chất lượng</h3>
 <div class="exampleForecast"><strong>Kịch bản trải nghiệm · Dữ liệu giả định</strong><small>Thời gian còn lại dự kiến</small><b class="exampleTime">${forecast.value}</b><span class="exampleState">${forecast.state}</span><p><b>Việc nên làm:</b> ${forecast.next}</p></div>
 <p>Xem màu giấy thử thay đổi qua các thời điểm.</p>
 <h4>Giấy thử đổi màu thế nào?</h4>
 <p>Mỗi cột là một giấy thử riêng trong ví dụ.</p>
 <ul aria-label="Mức đổi màu giả định của ba giấy thử riêng">
 <li><span>0 giờ</span>Ít</li><li><span>24 giờ</span>Vừa</li><li><span>48 giờ</span>Rõ</li>
 </ul>
 <p>Để hiểu màu giấy thử, hãy xem cả loại thực phẩm và cách bảo quản.</p>
 <h4>Theo dõi tiếp</h4>
 <p class="signalScenario" aria-live="polite">Bạn có thể đối chiếu màu bên dưới để xem gợi ý tiếp theo.</p>
 <h4>Bạn nên làm gì?</h4>
 <p>Xem tủ có đủ lạnh không và làm theo hướng dẫn trên bao bì.</p>
 </aside>`
}
function resultPanel(i,r,saved){
 const sample=!personal,temp=sample?!saveOK:temporary.has(packages[i].code)
 const v=colorView(sample?'sample':'personal',r,!saved,!!activePhoto?.selection)
 const photo=v.source==='photo',context=sample?'Phiếu trải nghiệm':'Phiếu của tôi · Trên trình duyệt này'
 const status=!saved?'Chưa lưu màu':temp?'Lưu tạm':'Đã lưu màu'
 const detail=sample?'':(saved?'<br>Thời điểm lưu (giờ thiết bị) · '+readingStamp(r.time):'')+
  (photo?'<p>Ảnh không được lưu cùng phiếu.</p>':'')+
  '<p>DropFresh chỉ kiểm tra định dạng mã; nơi cấp mã và lượt dùng trên thiết bị khác cần đối chiếu riêng.</p>'
 const compare=v.swatch>0&&(sample||v.source==='manual')?
  '<div class="scaleTitle">'+(sample?'Bảng màu để so sánh':'Bảng màu để so sánh')+'</div>'+palette(v.swatch):
  '<div class="comparison"><div class="sample on">'+(photo?(saved?'Nhóm màu từ ảnh đã đọc':'Màu ô bạn chọn trong ảnh'):'Màu trên phiếu đã lưu')+'</div></div>'
 const practice=sample&&saved&&mode==='start'
 const primary=practice?(i===0?btn('scan',scan+'Tập đọc ô màu'):btn('manual','Tự chọn màu')):sample?(saved?btn('view','Xem trong tủ trải nghiệm'):btn('record','Lưu vào tủ trải nghiệm')):
  saved?btn('shelf','Về tủ của tôi'):btn('seal','Lưu vào tủ của tôi')
 const secondary=practice?((i===0?btn('manual','Tự chọn màu','outline'):'')+btn('view','Xem trong tủ trải nghiệm','textbtn')):sample?(saved?btn(i===0?'scan':'manual','Tập đọc lại','outline'):btn('manual','Chọn lại màu','outline')+btn('start','Bỏ qua','textbtn')):
  saved?btn('another','Mở mã khác','textbtn'):photo?btn('adjustPhoto','Chọn lại ô màu hoặc đổi ảnh','outline')+btn('start','Bỏ ảnh và quay lại','textbtn'):btn('manual','Chọn lại màu','outline')+btn('start','Bỏ qua','textbtn')
 return `<div class="meter" data-source="${v.source}">
 <div class="meterContext">${context}${sample?' · '+short(i)+' · Ngày trải nghiệm: 23/12':saved?' · '+short(i):''}</div>
 ${!sample&&!saved&&!photo?'<strong class="meterDish">'+esc(foods[i][0])+'</strong>':''}
 <div class="resultcard"><i aria-hidden="true" style="background:${v.hex}"></i><div>
 <h2 aria-label="Màu ghi nhận: ${v.name}">${v.name}</h2><span class="sourceLabel">${v.label}</span>
 <strong class="saveState ${saved&&!temp?'':'pending'}">${saved&&!temp?'✓ ':''}${status}</strong>${!sample&&saved?'<span class="readingTime" title="Giờ thiết bị">'+esc(readingStamp(r.time))+'</span>':''}</div></div>
 ${!sample&&saved?colorLimit()+remainingCard(packages[i]):''}
 ${compare}
 ${!sample&&saved?'':colorLimit()}${saved&&temp?'<p class="temporary">Chỉ giữ trong phiên này. Tải lại trang có thể làm mất màu.</p>':''}
 ${!sample&&!saved?'<p class="sealNotice">Màu đã lưu không sửa được. Mỗi mã chỉ dùng một lần trên trình duyệt này.</p>':''}
 ${primary}${sample?'<div class="sampleChoices">'+secondary+'</div>':secondary}
 ${sample?sampleSignals(v):saved?'':remainingCard(packages[i])}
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
function timing(p){
 const limit=catalog[p.type][4]
 if(!limit||!p.bought)return ''
 const age=-offset(p.bought)
 if(p.storage!==0)return 'Xem mốc theo điều kiện bảo quản'
 return (age>limit?'Đã qua thời gian bảo quản khuyến nghị':age===limit?'Đã đến mốc bảo quản khuyến nghị':'Chưa đến mốc bảo quản khuyến nghị')+' · '+(age===0?'Mua hôm nay':'Mua cách đây '+age+' ngày')
}
function readingCard(i){
 const p=packages[i],saved=p.result
 if(saved||mode==='result')return resultPanel(i,saved||{hex:measurement||tones[selected],manual:!measurement},!!saved)
 return `<div class="cap readStep">Đã kích hoạt · Chưa đọc màu</div><h2>Đọc ô đổi màu</h2><p class="muted">Đọc màu đúng thời điểm trên hướng dẫn của giấy thử. Chụp rõ ô màu, tránh ánh đèn phản chiếu.</p>${colorLimit()}${btn('livePhoto',icon('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')+'Chụp ô đổi màu')}${btn('uploadReal','Chọn ảnh có sẵn','outline')}${btn('manual','Tự chọn màu','textbtn')}<p class="shortnote">DropFresh chỉ lưu màu, không lưu ảnh của bạn.</p>`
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
 const list=Object.values(drafts).filter(p=>p.conflict||!registry[p.code]&&!usedCodes.has(p.code))
 if(!list.length)return
 const host=$('.heading')||$('#codeInput').closest('article')
 host.insertAdjacentHTML('afterend','<details open class="draftBox"><summary>Đang nhập · '+list.length+' phiếu</summary><p class="draftScope">Bản nháp chỉ mở lại trong tab này, trước khi đóng tab.</p>'+
 list.map(p=>btn('link:'+p.code,(p.conflict?'Cần xem lại · ':'')+esc(catalog[p.type][0])+' · '+p.code+' ›','textbtn')).join('')+'</details>')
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
 clearQuickEntry()
 if(drafts[tag]&&($('#paper')||$('.confirm52'))){
  drafts[tag].conflict=true;syncDrafts()
 }
 showConflict()
 toast('Phiếu đã thay đổi ở tab khác. Hãy kiểm tra lại.')
}
function showConflict(){
 if(!conflict)return
 const host=$('#meta-title,[data-act=deleteOne]')?.closest('.popup')||$('#paper')||$('.confirm52')||$('.active16')
 if(!host||host.querySelector('.tabConflict'))return
 const action=host.querySelector('[data-act=bind],[data-act=applyMeta],[data-act=deleteOne],[data-act=seal]')
 if(action)action.disabled=true
 const warning=document.createElement('div')
 warning.className='tabConflict note';warning.setAttribute('role','alert')
 warning.innerHTML='Phiếu đã được sửa hoặc xóa ở tab khác. Thông tin bạn đang nhập chưa được lưu vào tủ. '+(host.matches('form,.form')?'Sao chép phần vừa nhập nếu bạn muốn giữ lại.':'Hãy xem lại phiếu trong tủ trước khi tiếp tục.')+btn('discardLocal','Bỏ phần đang nhập và xem lại tủ','textbtn')
 if(action)action.before(warning)
 else host.prepend(warning)
}
function saveFromTab(action,button){
 if(writeTask)return
 const id=tag,creating=action==='bind',p=creating?pending:packages[index]
 if(!p||p.code!==id)return
 const apply=()=>{
  if(!button.isConnected||tag!==id||!personal)return
  if(conflict)return warnConflict()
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
 if(!durable||!navigator.locks)return apply()
 writeTask=navigator.locks.request(prefix+id,apply).finally(()=>{writeTask=null})
}
window.addEventListener('storage',e=>{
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
 clearQuickEntry()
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
 if(!saveDraftValues(copyForm())){e.preventDefault();e.returnValue=''}
})
