
const photo='assets/salmon.webp',main=document.querySelector('main'),overlay=document.getElementById('overlay');
const foods=[['Cá hồi phi lê',500,2,0],['Ba chỉ heo',400,1,2],['Ức gà',350,-1,0],['Thăn bò',600,6,1],['Tôm sú',300,5,0],['Sườn non',450,4,1]]
const tones=['#becdc5','#9861b1','#d66a86','#e69446'],names=['Chưa đọc','Tím','Hồng san hô','Cam nhạt'],notes=['','Gần màu ban đầu','Có thay đổi màu','Thay đổi rõ hơn']
const icon=d=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',scan=icon('M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m-1-3h20'),dot=c=>'<i class="dot" style="--c:'+c+'"></i>'
let filter=0,index=-1,timer,focusEl,position=0,locked=false
function thumb(i,big=false){if(personal)i=packages[i].kind;else if(i===6)i=added.kind;
 let cls=big?'big':'thumb'
 if(!personal&&!i&&big)return '<img class="big" src="'+photo+'" alt="Khay cá hồi gắn tem">'
 return '<span class="food '+cls+'" style="background-position:'+((i%3)*50)+'% '+(i>2?100:0)+'%"></span>'
}
function status(d){if(d===null)return '<span class="noDate">Chưa ghi hạn</span>';return '<span class="badge '+(d<0?'late':d>2?'ok':'')+'">'+(d<0?'Đã quá hạn':d===0?'Hôm nay':'Còn '+d+' ngày')+'</span>'}
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
let group=-1,day=-1,query='',sort=0
const types=['Thịt đỏ','Hải sản','Gia cầm'],cats=[1,0,2,0,1,0],pal=['#087d66','#4888cb','#eda642']
const metricLabels=['Tổng số gói','Còn trên 2 ngày','Sắp đến hạn','Đã quá hạn'],glyphs=['M3 7l9-5 9 5-9 5zM3 7v10l9 5 9-5V7M12 12v10M7 5l10 5','M12 2a10 10 0 1 0 .1 0M7 12l3 3 7-7','M12 2a10 10 0 1 0 .1 0M12 6v6l4 2','M12 2 1 21h22zM12 9v5m0 3v.2']
const bucket=d=>d===null?-1:d<0?3:d<=2?2:1
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
const opt=a=>a.map((v,k)=>'<option value="'+k+'">'+v+'</option>').join('')
function stats(){counts=metricLabels.map((_,k)=>foods.filter(f=>!k||bucket(f[2])===k).length)
days=Array.from({length:7},(_,i)=>foods.filter(f=>f[2]===i).length)
sizes=types.map((n,k)=>cats.filter(c=>c===k).length)
}
let days,counts,sizes
function dash(){
 stats()
 index=-1
 main.innerHTML=`<div class="heading"><div><h1>${personal?'Tủ của tôi':'Tủ mẫu'}</h1><small>${personal?(durable?'Cá nhân · '+date(0):'Có dữ liệu tạm'):'Minh họa · 23/12/2026'}</small></div><div class="dashActions">
 ${personal?btn('demoShelf','Tủ mẫu','miniAction'):btn('quickScan',scan+'Quét thử','miniAction')}
 ${btn('customer',icon('M12 5v14M5 12h14')+'Thêm<span>&nbsp;thực phẩm</span>','primary')}</div></div>
 <div class="metrics">${metricLabels.map((n,k)=>`<button data-act="f${k}" style="--ink:${['#124e42','#08785c','#995107','#b43850'][k]};--wash:${['#e0f3ea','#e5f8ef','#fff2d8','#ffe9ed'][k]}"><span class="long">${n}</span><span class="compact">${["Tất cả","> 2 ngày","0–2 ngày","Quá hạn"][k]}</span><strong>${counts[k]}</strong><i>${icon(glyphs[k])}</i><small>${['Trong tủ','Theo hạn trên nhãn','Còn 0–2 ngày','Cần kiểm tra'][k]}</small></button>`).join('')}</div>
 <div class="graphs ${group>=0?'byGroup':''}"><article class="mix"><section><h2>Nhóm thực phẩm</h2><small>Toàn tủ</small>${btn('graphSwitch','Xem hạn ›','swapGraph')}</section>
 <div class="distribution"><div class="wheel"><svg viewBox="0 0 120 120" aria-hidden="true">${[0,1,2].map(k=>`<circle data-part="${k}" cx="60" cy="60" r="48"  fill="none" stroke="${pal[k]}" stroke-width="17" stroke-dasharray="${Math.max(0,sizes[k]*301.59/Math.max(1,foods.length)-2)} 302" stroke-dashoffset="${-sizes.slice(0,k).reduce((a,b)=>a+b,0)*301.59/Math.max(1,foods.length)}"/>`).join('')}</svg><div><b id="total">${foods.length}</b><small id="unit">gói</small></div></div>
 <div class="keys">${types.map((n,k)=>`<button data-act="g${k}">${dot(pal[k])}${n}<b>${sizes[k]}</b><small>${Math.round(100*sizes[k]/Math.max(1,foods.length))}%</small></button>`).join('')}</div></div></article>
 <article class="deadlines"><section><h2>Số gói đến hạn</h2><small>7 ngày tới</small>${btn('graphSwitch','Theo nhóm ›','swapGraph')}</section>
 <div class="hist">${days.map((v,i)=>`<button data-act="d${i}" aria-label="${date(i).slice(0,5)}, ${v} gói đến hạn"><span>${v}</span><i style="--size:${v?Math.round(75*v/Math.max(...days)):4}%;--bg:${!v?'#dce6e2':i<=2?'#f1aa49':'#129678'}"></i><small>${date(i).slice(0,5).replace('/','<wbr>/')}</small><em>${date(i).slice(0,5)} · ${v} gói</em></button>`).join('')}</div></article></div>
 <article class="inventory"><div class="tools"><h2>Thực phẩm <small id="count" aria-live="polite"></small></h2>
 <label>${icon('M10 3a7 7 0 1 0 .01 0M15 15l6 6')}<input id="q" type="search" aria-label="Tìm tên hoặc mã tem" placeholder="Tìm tên hoặc mã tem"></label>
 <select id="type" aria-label="Nhóm thực phẩm">${opt(['Tất cả nhóm',...types])}</select>
 <select id="expiry" aria-label="Hạn trên nhãn">${opt(['Mọi thời hạn',...metricLabels.slice(1)])}</select></div>
 <div id="reset"></div>
 <table aria-label="Thực phẩm trong tủ"><thead><tr><th scope="col">Tên thực phẩm</th><th scope="col">Mã tem</th><th scope="col">Khối lượng</th><th scope="col">Bảo quản</th><th scope="col" id="sortcol"><button data-act="sort">Hạn trên nhãn <span id="arrow"></span></button></th><th scope="col">Màu tem</th><th scope="col">Còn lại</th><th scope="col" aria-label="Chi tiết"></th></tr></thead><tbody id="rows"></tbody></table></article>`
 if(personal)showDrafts()
 if(personal&&!foods.length){
  $('.inventory').innerHTML=`<div class="emptyShelf"><div><h2>Chưa có thực phẩm trong tủ</h2>
  <p>Thêm giấy thử đầu tiên hoặc mở tủ mẫu để thử các biểu đồ và bộ lọc.</p></div>
  ${btn('demoShelf','Xem tủ mẫu · '+demoSnapshot.foods.length+' gói','outline')}</div>`
  for(const b of all('.metrics button,.keys button,.hist button'))b.disabled=true
  $('.wheel').classList.add('emptyRing')
  return
 }
 if(personal){const unknown=foods.filter(f=>f[2]===null).length;if(unknown)$('#count').parentNode.insertAdjacentHTML('afterend','<small>'+unknown+' chưa ghi hạn</small>')}
 $('#q').value=query
 $('#q').oninput=e=>{query=e.target.value;rows()}
 $('#type').onchange=e=>{group=+e.target.value-1;rows()}
 $('#expiry').onchange=e=>{filter=+e.target.value;day=-1;rows()}
 all('.keys button,.wheel circle').forEach((b,i)=>{
 b.onmouseenter=b.onfocus=()=>highlight(i%3)
 b.onmouseleave=b.onblur=()=>highlight(group)
 if(b.tagName.toLowerCase()==='circle')b.onclick=()=>toggleGroup(i)
 })
 rows()
}
function highlight(k){
 $('#total').textContent=k<0?foods.length:sizes[k];$('#unit').textContent=k<0?'gói':types[k]
 all('.wheel circle').forEach((c,i)=>c.style.opacity=k<0||k===i?1:.26)
}
function toggleGroup(i){group=group===i?-1:i;rows()}
function rows(){
 $('#type').value=group+1;$('#expiry').value=filter
 highlight(group)
 for(let [sel,k] of [['.metrics button',day<0?filter:-1],['.keys button',group],['.hist button',day]]){
 all(sel).forEach((b,i)=>b.setAttribute('aria-pressed',i===k))
 }
 let ids=foods.map((_,i)=>i).filter(i=>{
 const f=foods[i];return (group<0||cats[i]===group)&&(!filter||bucket(f[2])===filter)&&(day<0||f[2]===day)&&normal(f[0]+' '+field(i,'title')+' '+field(i,'slot')+' '+short(i)+' '+short(i).replace('-','')).includes(normal(query.trim()))
 })
 if(sort)ids.sort((a,b)=>foods[a][2]===null?(foods[b][2]===null?0:1):foods[b][2]===null?-1:sort*(foods[a][2]-foods[b][2]))
 $('#sortcol').setAttribute('aria-sort',sort===1?'ascending':sort?'descending':'none')
 $('#arrow').textContent=sort===1?'↑':sort?'↓':'⇅'
 $('#count').textContent=ids.length+' / '+foods.length+' gói'
 $('#reset').innerHTML=filter||group>=0||day>=0||query||sort?`<span>${day>=0?'Đến hạn ngày '+date(day).slice(0,5):'Đang xem '+ids.length+' gói'}</span><button data-act="reset">Xóa bộ lọc ×</button>`:''
 $('#rows').innerHTML=ids.map(i=>{
 let [n,g,d,l]=foods[i]
 n=esc(n);return `<tr data-item="${i}"><th scope="row"><button data-act="p${i}" aria-label="Xem ${n}">${thumb(i)}<span>${n}${alias(i)}<small>${short(i)}${personal&&!packages[i].result?' · Chưa đo':''} · ${g?g+' g':'—'} · ${date(d).slice(0,5)}</small></span></button></th><td>${short(i)}</td><td>${g?g+' g':'—'}</td><td>${personal?cold(i):"Ngăn "+cold(i)}${shelfSlot(i)}</td><td>${date(d)}</td><td>${personal?colorBadge(i):dot(tones[l])+names[l]}</td><td>${status(d)}</td><td>${icon('M9 6l6 6-6 6')}</td></tr>`
 }).join('')||'<tr><td colspan="8" class="nothing">Không có gói phù hợp. Thử đổi hoặc xóa bộ lọc.</td></tr>'
 all('[data-item]').forEach(r=>r.onclick=e=>{if(!e.target.closest('button'))r.querySelector('button').click()})
}
function action(a){
 if(a==='sort')sort=sort===0?1:sort===1?-1:0
 else if(a==='reset'||a==='f0'){query='';$('#q').value='';filter=sort=0;day=group=-1}
 else if(a[0]==='g')return toggleGroup(+a[1])
 else if(a[0]==='d'){day=day===+a[1]?-1:+a[1];filter=0}
 else if(a[0]==='f'){day=-1;filter=filter===+a[1]?0:+a[1]}
 rows()
}
