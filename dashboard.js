
const photo='assets/salmon.webp',main=document.querySelector('main'),overlay=document.getElementById('overlay');
const foods=[['Cá hồi phi lê',500,2,0],['Ba chỉ heo',400,1,2],['Ức gà',350,-1,0],['Thăn bò',600,6,1],['Tôm sú',300,5,0],['Sườn non',450,4,1]]
const tones=['#becdc5','#9861b1','#d66a86','#e69446'],names=['Chưa đọc','Tím','Hồng san hô','Cam nhạt'],notes=['','Gần màu ban đầu','Có thay đổi màu','Thay đổi rõ hơn']
const icon=d=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',scan=icon('M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m-1-3h20'),dot=c=>'<i class="dot" style="--c:'+c+'"></i>'
let filter=0,index=-1,timer,focusEl,position=0,locked=false
// Only the stable food ID selects a photo. Free text never changes it.
const dishArt={
 'pork.cut':'pork','beef.cut':'beef','pork.ground':'pork-ground','beef.ground':'beef-ground',
 chicken:'chicken',salmon:'salmon','fish.other':'fish',shrimp:'shrimp',squid:'squid',
 pork:'pork',beef:'beef','meat.other':'meat','seafood.other':'seafood','poultry.other':'poultry',
 'egg.chicken':'egg-chicken','egg.duck':'egg-duck','egg.other':'eggs',bread:'bread',
 pastry:'pastry','bakery.other':'bakery',other:'other',unknown:'unknown'
}
function thumb(i,big=false){
 if(personal)return '<span class="food thumb" data-dish="'+dishArt[packages[i].foodId]+'"></span>'
 if(i===6)i=added.kind
 let cls=big?'big':'thumb'
 if(!personal&&!i&&big)return '<img class="big" src="'+photo+'" alt="Khay cá hồi có giấy thử trong trải nghiệm">'
 return '<span class="food '+cls+'" style="background-position:'+((i%3)*50)+'% '+(i>2?100:0)+'%"></span>'
}
function status(d){if(d===null)return '<span class="noDate">Chưa ghi hạn</span>';return '<span class="badge '+(d<0?'late':d>2?'ok':'')+'">'+(d<0?'Đã quá hạn':d===0?'Hôm nay':'Còn '+d+' ngày')+'</span>'}
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
let group=-1,day=-1,query='',sort=0
const demoTypes=['Thịt','Hải sản','Gia cầm'],cats=[1,0,2,0,1,0],pal=['#087d66','#4888cb','#eda642','#9463a3','#cb7341','#65737f']
let types=demoTypes
const metricLabels=['Tổng số gói','Còn trên 2 ngày','Sắp đến hạn','Đã quá hạn'],glyphs=['M3 7l9-5 9 5-9 5zM3 7v10l9 5 9-5V7M12 12v10M7 5l10 5','M12 2a10 10 0 1 0 .1 0M7 12l3 3 7-7','M12 2a10 10 0 1 0 .1 0M12 6v6l4 2','M12 2 1 21h22zM12 9v5m0 3v.2']
const bucket=d=>d===null?-1:d<0?3:d<=2?2:1
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
const opt=a=>a.map((v,k)=>'<option value="'+k+'">'+v+'</option>').join('')
function stats(){counts=metricLabels.map((_,k)=>foods.filter(f=>!k||bucket(f[2])===k).length)
days=Array.from({length:7},(_,i)=>foods.filter(f=>f[2]===i).length)
sizes=types.map((n,k)=>cats.filter(c=>c===k).length)
}
let days,counts,sizes
function dayBars(){return days.map((v,i)=>`<button data-act="d${i}" aria-label="${date(i).slice(0,5)}, ${v} gói đến hạn"><span>${v}</span><i style="--size:${v?Math.round(75*v/Math.max(...days)):4}%;--bg:${!v?'#dce6e2':i<=2?'#f1aa49':'#129678'}"></i><small>${date(i).slice(0,5).replace('/','<wbr>/')}</small><em>${date(i).slice(0,5)} · ${v} gói</em></button>`).join('')}
function dash(){
 stats()
 const visible=types.map((_,i)=>i).filter(i=>i<3||sizes[i]),unknown=foods.filter(f=>f[2]===null).length
 index=-1
 main.innerHTML=`<div class="heading"><div><h1>${personal?'Tủ của tôi':'Tủ trải nghiệm'}</h1><small>${personal?(durable?'Cá nhân · '+date(0):'Có dữ liệu tạm'):'Ngày trải nghiệm: 23/12'+btn('examples','Mã thực hành ›','sampleMenu')}</small></div><div class="dashActions">
 ${personal?btn('demoShelf','Xem tủ trải nghiệm','miniAction'):btn('quickScan','Thử đọc màu','miniAction')}
 ${btn('customer',scan+'Đọc giấy thử','primary')}</div></div>
 ${personal?'':'<div class="sampleIntro"><img src="'+photo+'" alt="Khay cá hồi có mã QR và ô đổi màu"><div><b>Theo dõi chất lượng với giấy thử màu</b><p>Quét mã để mở phiếu. Chụp ô đổi màu để ghi nhận màu giấy.</p></div></div>'}
 <div class="metrics">${metricLabels.map((n,k)=>`<button data-act="f${k}" style="--ink:${['#124e42','#08785c','#995107','#b43850'][k]};--wash:${['#e0f3ea','#e5f8ef','#fff2d8','#ffe9ed'][k]}"><span class="long">${n}</span><span class="compact">${["Tất cả","> 2 ngày","0–2 ngày","Quá hạn"][k]}</span><strong>${counts[k]}</strong><i>${icon(glyphs[k])}</i><small>${['Trong tủ','Theo hạn trên bao bì','Còn 0–2 ngày','Theo hạn trên bao bì'][k]}</small></button>`).join('')}</div>
 <p class="expiryScope">Các mốc ngày dựa trên hạn trên bao bì.${unknown?' <strong>'+unknown+' gói chưa ghi hạn.</strong>':''}</p>
 <div class="graphs ${group>=0?'byGroup':''}"><article class="mix"><section><h2>Nhóm thực phẩm</h2><small>Toàn tủ</small>${btn('graphSwitch','Xem hạn ›','swapGraph')}</section>
 <div class="distribution ${visible.length>3?'extended':''}"><div class="wheel"><svg viewBox="0 0 120 120" aria-hidden="true">${visible.map(k=>`<circle data-part="${k}" cx="60" cy="60" r="48"  fill="none" stroke="${pal[k]}" stroke-width="17" stroke-dasharray="${Math.max(0,sizes[k]*301.59/Math.max(1,foods.length)-2)} 302" stroke-dashoffset="${-sizes.slice(0,k).reduce((a,b)=>a+b,0)*301.59/Math.max(1,foods.length)}"/>`).join('')}</svg><div><b id="total">${foods.length}</b><small id="unit">gói</small></div></div>
 <div class="keys">${visible.map(k=>`<button data-act="g${k}">${dot(pal[k])}${types[k]}<b>${sizes[k]}</b><small>${Math.round(100*sizes[k]/Math.max(1,foods.length))}%</small></button>`).join('')}</div></div></article>
 <article class="deadlines"><section><h2>Đến hạn theo ngày</h2><small class="deadlineScope">${personal?'Hôm nay và 6 ngày tiếp theo':'Ngày trải nghiệm: 23/12 · 7 ngày'}</small>${btn('graphSwitch','Theo nhóm ›','swapGraph')}</section>
 <div class="hist">${dayBars()}</div></article></div>
 <article class="inventory${personal?' ownShelf':''}"><div class="tools"><h2 id="inventoryTitle" tabindex="-1">Thực phẩm <small id="count" aria-live="polite"></small></h2>
 <label>${icon('M10 3a7 7 0 1 0 .01 0M15 15l6 6')}<input id="q" type="search" aria-label="${personal?'Tìm tên món, tên bạn đặt, mã, nhóm, mô tả, nơi mua hoặc vị trí':'Tìm tên món, tên bạn đặt, mã hoặc vị trí'}" placeholder="${personal?'Tên, mã, mô tả, nơi mua':'Tìm tên hoặc mã QR'}"></label>
 <select id="type" aria-label="Nhóm thực phẩm">${opt(['Tất cả nhóm',...types])}</select>
 <select id="expiry" aria-label="Hạn trên bao bì">${opt(['Tất cả hạn',...metricLabels.slice(1)])}</select></div>
 <div id="reset"></div>
 <table aria-label="Thực phẩm trong tủ"><thead><tr><th scope="col">Tên thực phẩm</th><th scope="col">Mã QR</th><th scope="col">Khối lượng</th><th scope="col">Bảo quản</th><th scope="col" id="sortcol"><button data-act="sort">Hạn trên bao bì <span id="arrow"></span></button></th><th scope="col">Màu giấy thử</th><th scope="col">Còn lại</th><th scope="col" aria-label="Chi tiết"></th></tr></thead><tbody id="rows"></tbody></table></article>`
 if(personal)showDrafts()
 if(personal&&!foods.length){
  const actions=$('.dashActions')
  actions.parentElement.classList.add('emptyHeading')
  const read=actions.querySelector('[data-act=customer]')
  $('.inventory').outerHTML=`<article class="emptyShelf firstPaper surface">
   <div class="firstPhoto"><img src="${photo}" alt="Ảnh trải nghiệm trên khay cá hồi, mã QR cạnh ô màu tím"><small>Ảnh trải nghiệm</small></div>
   <div class="firstCopy"><h2>Theo dõi chất lượng thực phẩm với giấy thử màu</h2>
   <ol><li>Quét mã</li><li>Kích hoạt</li><li>Đọc màu</li></ol>
   <p>Mã QR mở phiếu. Gắn giấy với món, rồi chụp ô đổi màu khi đến lúc đọc.</p></div></article>`
  $('.firstCopy').appendChild(read)
  all('.metrics,.graphs,.expiryScope').forEach(el=>el.remove())
  return
 }
 $('#q').value=query
 $('#q').oninput=e=>{query=e.target.value;rows()}
 $('#type').onchange=e=>{group=+e.target.value-1;rows()}
 $('#expiry').onchange=e=>{filter=+e.target.value;day=-1;rows()}
 all('.keys button,.wheel circle').forEach((b,i)=>{
 const k=visible[i%visible.length]
 b.onmouseenter=b.onfocus=()=>highlight(k)
 b.onmouseleave=b.onblur=()=>highlight(group)
 if(b.tagName.toLowerCase()==='circle')b.onclick=()=>toggleGroup(k)
 })
 rows()
}
function refreshShelfDay(){
 if(!main.querySelector('.heading'))return
 if(durable)main.querySelector('.heading small').textContent='Cá nhân · '+date(0)
 if(!main.querySelector('.inventory'))return
 stats()
 all('.metrics strong').forEach((el,i)=>el.textContent=counts[i])
 $('.hist').innerHTML=dayBars()
 rows()
}
function highlight(k){
 $('#total').textContent=k<0?foods.length:sizes[k];$('#unit').textContent=k<0?'gói':types[k]
 all('.wheel circle').forEach((c,i)=>c.style.opacity=k<0||k===+c.dataset.part?1:.26)
}
function toggleGroup(i){group=group===i?-1:i;rows()}
// Retain the selected calendar date even when its bar moves at midnight.
function rows(){
 const selectedDay=day===-1?null:(day-base)/dayms
 $('#type').value=group+1;$('#expiry').value=filter
 highlight(group)
 for(let [sel,k] of [['.metrics button',day<0?filter:-1],['.keys button',group],['.hist button',selectedDay]]){
 all(sel).forEach((b,i)=>b.setAttribute('aria-pressed',(sel==='.keys button'?+b.dataset.act.slice(1):i)===k))
 }
 let ids=foods.map((_,i)=>i).filter(i=>{
 const f=foods[i];return (group<0||cats[i]===group)&&(!filter||bucket(f[2])===filter)&&(day<0||f[2]===selectedDay)&&normal(f[0]+' '+(personal?[packages[i].description,originLabel(packages[i]),types[cats[i]]].join(' '):'')+' '+field(i,'title')+' '+field(i,'slot')+' '+short(i)+' '+short(i).replace('-','')).includes(normal(query.trim()))
 })
 if(sort)ids.sort((a,b)=>foods[a][2]===null?(foods[b][2]===null?0:1):foods[b][2]===null?-1:sort*(foods[a][2]-foods[b][2]))
 $('#sortcol').setAttribute('aria-sort',sort===1?'ascending':sort?'descending':'none')
 $('#arrow').textContent=sort===1?'↑':sort?'↓':'⇅'
 $('#count').textContent=ids.length+' / '+foods.length+' gói'
 $('#reset').innerHTML=filter||group>=0||day>=0||query||sort?`<span>${[group>=0?types[group]:'',day>=0?'Hạn '+date(selectedDay).slice(0,5):filter?metricLabels[filter]:'',ids.length+' gói'].filter(Boolean).join(' · ')}</span><button data-act="reset">Xóa bộ lọc ×</button>`:''
 $('#rows').innerHTML=ids.map(i=>{
 let [n,g,d,l]=foods[i]
 const care=personal?paperDecision(i,false):null
 const hint=care?'<span class="careHint" data-priority="'+care.priority+'">'+care.state+'</span>':''
 n=esc(n);return `<tr data-item="${i}"${personal?' data-food="'+packages[i].foodId+'" data-group="'+packages[i].groupId+'"':''}><th scope="row"><button data-act="p${i}" aria-label="Xem ${n}${personal?' · '+esc([packages[i].description||field(i,'title'),short(i)].filter(Boolean).join(' · ')):''}">${thumb(i)}<span>${n}${alias(i)}${personal&&packages[i].description?'<span class="nickname">'+esc(packages[i].description)+'</span>':''}<small>${short(i)}${personal&&!packages[i].result?' · Chưa đọc màu':''} · ${g?g+' g':'—'} · ${date(d).slice(0,5)}</small>${hint}</span></button></th><td>${short(i)}</td><td>${g?g+' g':'—'}</td><td>${personal?cold(i):"Ngăn "+cold(i)}${shelfSlot(i)}</td><td>${date(d)}</td><td>${personal?colorBadge(care.observed):dot(tones[l])+names[l]+(l?'<small>'+sampleSource(i)+'</small>':'')}</td><td>${personal?'<small class="expiryLabel">Hạn trên bao bì</small>':''}${status(d)}</td><td>${icon('M9 6l6 6-6 6')}</td></tr>`
 }).join('')||'<tr><td colspan="8" class="nothing">Chưa tìm thấy món phù hợp. Thử đổi nhóm, hạn hoặc từ khóa, hoặc xóa bộ lọc.</td></tr>'
 all('[data-item]').forEach(r=>r.onclick=e=>{if(!e.target.closest('button'))r.querySelector('button').click()})
}
function action(a){
 if(a==='sort')sort=sort===0?1:sort===1?-1:0
 else if(a==='reset'||a==='f0'){query='';$('#q').value='';filter=sort=0;day=group=-1}
 else if(a[0]==='g')return toggleGroup(+a[1])
 else if(a[0]==='d'){const stamp=base+Number(a[1])*dayms;day=day===stamp?-1:stamp;filter=0}
 else if(a[0]==='f'){day=-1;filter=filter===+a[1]?0:+a[1]}
 rows()
 if(a==='reset')$('#inventoryTitle').focus({preventScroll:true})
}
