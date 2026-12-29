import {vnDay,formatDay,overview,charts,expiryNote} from './summary.mjs';
import {tones,names,hueFamily,extractColor} from './reader.mjs';
import {propose,limit} from './parse.mjs';
const main=document.querySelector('main');
const $=q=>main.querySelector(q);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
const places={cool:'Ngăn mát',frozen:'Ngăn đông',room:'Bên ngoài tủ',other:'Nơi khác','':'Chưa ghi'};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function day(n){return formatDay(vnDay()+n)}
const stamp=()=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric',hourCycle:'h23'}).format(new Date());
const code=n=>'MẪU-'+String(n).padStart(2,'0');
const thumb=(r,cls='sampleThumb')=>r.photo?'<img class="'+cls+'" src="../assets/'+r.photo+'" alt="Ảnh thực hành '+esc(r.name)+'">':'';
function seed(){return [
 {id:code(1),name:'Tôm sú',alias:'Túi nấu canh',grams:300,place:'cool',expiry:day(0),photo:'dish-shrimp.webp'},
 {id:code(2),name:'Tôm sú',alias:'Túi để dành',grams:500,place:'frozen',expiry:day(6),photo:'dish-shrimp.webp',saved:{hex:'#9861B1',source:'manual',seeded:true,time:'Dữ liệu có sẵn'}},
 {id:code(3),name:'Thịt ba chỉ',alias:'Bữa tối',grams:400,place:'cool',expiry:day(1),photo:'dish-pork.webp'},
 {id:code(4),name:'Ức gà',alias:'Túi nhỏ',grams:350,place:'',expiry:'',photo:'dish-chicken.webp'},
 {id:code(5),name:'Cá hồi',alias:'Phần hai người',grams:500,place:'frozen',expiry:day(7),photo:'dish-salmon.webp',saved:{hex:'#D66A86',source:'manual',seeded:true,time:'Dữ liệu có sẵn'}}
]}
let rows=seed(),entryDraft={},selected='',query='',group='all',storage='all',turn=0,media=null,photo=null,candidate=null,route='home';
const safety='Màu để theo dõi; độ tươi, hạn dùng và an toàn cần đánh giá riêng.';
function clean(){clearTimeout(midnight);stopWatching?.();stopWatching=null;++turn;media?.getTracks().forEach(t=>t.stop());media=null;photo=null;candidate=null}
function row(){return rows.find(r=>r.id===selected)}
function guide(){return '<div class="stripGuide"><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 17V6h11m16 0h11v11M5 31v11h11m16 0h11V31M1 24h46"/><path d="M14 17v-3h5m10 0h5v3M14 30v4h5m10 0h5v-4"/></svg>QR ngoài túi</span><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M24 3C15 13 6 22 6 30a18 15 0 0 0 36 0C42 22 33 13 24 3Z"/><circle cx="24" cy="29" r="7"/></svg>Ô màu trong túi</span></div>'}
function paperArt(){return '<div class="paperArt" role="img" aria-label="Sơ đồ giấy thử: mã QR dán ngoài túi; giấy xanh hình giọt nước có ô đổi màu tròn ở bên trong túi."><svg viewBox="0 0 142 84" role="presentation" aria-hidden="true"><path d="M24 8h103l7 63q0 6-7 6H25q-7 0-7-6z" fill="#f3f6ed" stroke="#7f9d87" stroke-width="2"/><path d="M23 16h105" stroke="#7f9d87" stroke-dasharray="3 3" stroke-width="2"/><path d="M91 19c-13 14-29 22-29 34a29 21 0 0 0 58 0c0-12-16-20-29-34Z" fill="#77aa75" stroke="#467d50" stroke-width="1.5" data-paper-inside=""/><circle cx="91" cy="52" r="14" fill="#9861b1" data-color-spot=""/><rect x="9" y="24" width="44" height="40" rx="5" fill="#fffdf6" stroke="#526b58" stroke-width="2" data-qr-outside=""/><path d="M16 37v-6h7m17 0h6v6m0 13v7h-6m-17 0h-7v-7M24 38h6v6h-6zm10 9h6v6h-6z" fill="none" stroke="#244c3a" stroke-width="2.3"/><path d="M9 68h45" stroke="#668573" stroke-width="1.5" stroke-dasharray="2 2"/></svg><small>Sơ đồ giấy thử</small></div>'}
function packageIdentity(r,showName=true){return '<div class="packageIdentity">'+(r.photo?thumb(r,'identityThumb'):'<span class="identityNeutral" aria-hidden="true">○</span>')+'<div>'+(showName?'<strong>'+esc(r.name)+'</strong>':'')+'<b>'+esc(r.alias||'Gói thực hành')+(r.grams?' · '+esc(r.grams)+' g':'')+'</b><span>'+esc(places[r.place]||'Chưa ghi')+' · <code>'+esc(r.id)+'</code></span></div></div>'}
function rebase(){let h=location.hash.slice(1);if(h==='tu'){selected='';pantry()}else if(/^mau-0[1-6]$/.test(h)){selected=code(Number(h.at(-1)));detail()}else if(h==='huong-dan'){selected='';help()}else{selected='';home()}}
function go(h){if(location.hash.slice(1)!==h)history.pushState(null,'',h?'#'+h:location.pathname);rebase()}
function on(id,fn){const el=$('#'+id);if(el)el.onclick=fn}
function alert(msg){const el=$('[role=alert]');if(el){el.textContent=msg;el.scrollIntoView({block:'nearest'})}}
function sidePackage(r){return '<div class="sidePackage">'+(r.photo?thumb(r,'sideThumb'):'')+'<strong>Gói đang xem</strong><h2>'+esc(r.name)+'</h2><p>'+esc(r.alias||'Gói thực hành')+(r.grams?' · '+esc(r.grams)+' g':'')+'</p><p>'+esc(places[r.place]||'Chưa ghi')+'</p><code>'+esc(r.id)+'</code><p class="sideExpiry">Hạn bao bì · '+esc(r.expiry||'Chưa ghi')+'</p></div>'}
const brand=document.querySelector('header');
const paths={
 label:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
 box:'M3 8h18v13H3zM2 3h20v5H2zM9 12h6',
 unread:'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v6h-6',
 saved:'M21 11v1a9 9 0 1 1-5-8M8 11l4 4 9-10',
 chart:'M4 20V10m8 10V4m8 16v-7',
 search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
 camera:'M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 0 .01 0',
 photo:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h.1',
 arrow:'M20 12H4m6-6-6 6 6 6',
 pen:'M4 16L16 4l4 4L8 20H4zM13 7l4 4'
};
paths.storage=paths.box;
function icon(key){
 return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
function steps(saved){
 const stage=route==='review'||saved?2:route==='detail'?0:1;
 return '<ol class="steps" aria-label="Các bước">'+['Thông tin','Đọc giấy','Kết quả'].map((t,i)=>'<li'+(i===stage?' aria-current="step"':'')+'><b>'+(i+1)+'</b> '+t+'</li>').join('')+'</ol>';
}
function layout(title,body,{pantryMode=false,identity='',focus=true,klass=''}={}){
 const context=identity&&rows.find(r=>r.id===identity);
 main.className=(pantryMode?'pantry ': '')+'view-'+route;
 main.innerHTML=`<div class="bar"><nav aria-label="Điều hướng" class="demoNav">${btn('home','Trang đầu','text')+btn('shelf','Tủ','text')+btn('help','Hướng dẫn','text')}</nav></div>
 <div class="frame">${context?'<aside class="hasPackage">'+sidePackage(context)+guide()+'</aside>':''}
 <article class="${klass}">${context?steps(context.saved):''}<h1 tabindex="-1">${esc(title)}</h1>${body}<div role="alert"></div></article></div>
 <p class="demoFooter">Tủ trải nghiệm · Lưu trong tab này. <a href="../#my">Tủ của tôi</a></p>`;
 $('.bar').prepend(brand);
 if(context&&route!=='detail')$('.steps').before($('.packageIdentity'));
 if(route==='choose')$('.stack').before($('[role=alert]'));
 on('home',()=>go(''));on('shelf',()=>go('tu'));on('help',()=>go('huong-dan'));
 const active=route==='home'?'home':route==='help'?'help':'shelf';$('#'+active)?.setAttribute('aria-current','page');
 if(focus){$('h1').focus({preventScroll:true});scrollTo(0,0)}
}
function home(){
 clean();route='home';const r=rows[0];
 layout('Mở một phiếu thử',`
 <p class="homeLead">Quét QR để tìm đúng gói. Đọc ô đổi màu trên giấy thử bên trong túi.</p>
 <div class="homeFeature">
  <div class="featureVisual">${thumb(r,'heroPhoto')}${paperArt()}</div>
  <div class="featureMeta"><div><strong>${esc(r.name)} · ${r.grams} g</strong><p>${esc(r.alias)} · ${r.id}</p></div>
  <span class="featureState">${r.saved?'Đã lưu màu':'Chưa đọc màu'}</span></div>
 </div>
 <div class="homePaths"><a class="link primary" href="../#home">${icon('unread')}Mở giấy thử của bạn</a>
 ${btn('example',r.saved?'Xem phiếu thực hành':'Thử thao tác','secondary')}</div>
 <ol class="how"><li>${icon('unread')}<b>1. Mở phiếu</b><span>Đối chiếu mã ngoài túi</span></li>
 <li>${icon('camera')}<b>2. Đọc màu</b><span>Chọn ô tròn trên giấy</span></li>
 <li>${icon('saved')}<b>3. Lưu vào tủ</b><span>Xem lại trước khi lưu</span></li></ol>
 <div class="more">${btn('seePantry','Xem tủ trải nghiệm')}
 <details class="sampleLookup"><summary>Nhập mã thực hành</summary><form id="manual"><label for="sampleCode">Mã MẪU-01 đến MẪU-06<input id="sampleCode" maxlength="20" placeholder="MẪU-01" autocomplete="off"></label><button type="submit">Mở phiếu thực hành</button></form></details></div>`,{klass:'demoHome'});
 on('example',()=>go('mau-01'));on('seePantry',()=>go('tu'));$('#manual').onsubmit=e=>{e.preventDefault();let v=$('#sampleCode').value.trim().toUpperCase();if(!/^MẪU-0[1-6]$/.test(v))return alert('Chọn mã thực hành MẪU-01 đến MẪU-06. Giấy thật mở ở Trang đầu.');go('mau-'+v.slice(-2))};
}
function help(){
 clean();route='help';
 const next=rows.find(r=>!r.saved);
 layout('3 bước đọc giấy thử',
 '<div class="guideIntro">'+paperArt()+'<div><strong>Một giấy · Một gói</strong><p>Mã QR mở phiếu (ngoài túi). Ô màu ở trong.</p></div></div>'+
 '<ol class="guideSteps"><li><span aria-hidden="true">1</span><div><strong>Mở đúng phiếu</strong><p>Quét QR ngoài túi hoặc chọn phiếu thực hành.</p></div></li>'+
 '<li><span aria-hidden="true">2</span><div><strong>Đọc ô màu</strong><p>Chụp/chọn ảnh, chạm giữa ô hoặc đối chiếu màu.</p></div></li>'+
 '<li><span aria-hidden="true">3</span><div><strong>Ghi kết quả</strong><p>Xem lại đúng gói và nguồn màu rồi chốt.</p></div></li></ol>'+
 (next?'<p class="guideNext">Thử với '+esc(next.name)+' · <code>'+esc(next.id)+'</code></p>'+btn('start','Mở phiếu chưa đọc màu','primary'):btn('start','Về tủ trải nghiệm','primary'))+
 '<p class="resultLimit">'+safety+' Hạn dùng lấy từ bao bì.</p>'+
 '<div class="guideActions"><a class="link" href="../#home">Mở giấy thử của bạn</a></div><p class="demoTag">Đặt lại tủ thực hành sẽ xóa các thay đổi trong tab này.</p>'+btn('resetDemo','Đặt lại tủ thực hành','text'),{klass:'selfGuide'});
 on('start',()=>go(next?'mau-'+next.id.slice(-2):'tu'));
 on('resetDemo',()=>{rows=seed();entryDraft={};query='';group='all';storage='all';go('tu')})
}
const groups={label:'Xem hạn',storage:'Xem chỗ cất',unread:'Chưa đọc',saved:'Đã lưu màu'};
const matches=(r,g,day)=>g==='all'||g==='label'&&!!expiryNote(r.expiry,day)||g==='storage'&&!r.place||g==='unread'&&!r.saved||g==='saved'&&!!r.saved;
const colour=s=>s.source==='manual'?names[tones.indexOf(s.hex.toLowerCase())]:hueFamily(s.hex);
const sourceLabel=s=>s==='manual'?'Đối chiếu trực tiếp':s==='sample'?'Từ ảnh thực hành':'Đọc màu từ ảnh';
const rowSource=s=>s.seeded?'Đối chiếu trực tiếp':s.source==='manual'?'Đối chiếu trực tiếp':s.source==='sample'?'Ảnh thực hành':'Đọc màu từ ảnh';
const recordSource=s=>s.seeded?'Đối chiếu trực tiếp':sourceLabel(s.source);
function badge(r,day){
 const note=expiryNote(r.expiry,day);
 return note?'<span class="due">'+note+'</span>':'';
}
function listCard(r,day){
 const s=r.saved;
 const hue=s?colour(s):'';
 const tone=s?`<span class="hue"><i style="background:${s.hex}"></i>${esc(hue==='Hồng san hô'?'Hồng':hue)}</span><span class="origin">${rowSource(s)} · <span>${esc(s.time.replace(/^Đã lưu lúc | · Trong tab$/g,''))}</span></span>`:'<span class="unread">Chưa đọc</span>';
 return `<li class="sampleCard" role="row">
  <div class="item" role="rowheader">${r.photo?thumb(r):'<span class="sampleThumb neutralThumb">'+icon('box')+'</span>'}
   <div><h2>${esc(r.name)}${r.grams?' <span>· '+esc(r.grams)+' g</span>':''}</h2><p>${r.alias?esc(r.alias)+' · ':''}<code>${esc(r.id)}</code></p></div>
  </div>
  <div class="facts" role="presentation"><div class="loc" role="cell">${icon('box')}${esc(r.place?places[r.place]:'Chưa ghi nơi cất')}</div>
  <div class="expiry" role="cell"><span>${r.expiry?'<span class="compact">Hạn </span>'+esc(r.expiry):'Chưa ghi hạn'}</span>${badge(r,day)}</div></div>
  <div class="colorCell" role="cell">${tone}</div>
  <div class="action" role="cell"><button type="button" data-open="${r.id}" aria-label="${s?'Xem phiếu đã lưu của ':'Mở phiếu '}${esc(r.name)} ${r.id}">${s?'Xem phiếu':'Mở phiếu'}</button></div>
 </li>`;
}
let midnight,stopWatching;
function pantry(){
 clean();route='pantry';
 const options={all:'Mọi nơi cất',cool:places.cool,frozen:places.frozen,room:'Ngoài tủ',other:places.other,missing:'Chưa ghi'};
 layout('Tủ trải nghiệm',`
  ${btn('newPaper',rows.some(r=>r.id===code(6))?'Mở MẪU-06':'Thêm gói','primary')}
  <div class="stats" role="group" aria-label="Lọc theo việc, mỗi gói có thể thuộc nhiều nhóm"></div>
  <div class="countLine"><div><strong></strong><small>Nhóm có thể trùng</small></div><button type="button" id="chartToggle" aria-expanded="false" aria-controls="charts">${icon('chart')}<span>Xem thống kê</span></button></div>
  <div id="charts"></div>
  <form id="find" autocomplete="off">
   <div class="resultTitle"><h2>Danh sách thực phẩm</h2><p role="status" id="result"></p></div>
   <label class="search">${icon('search')}<input type="search" id="query" aria-label="Tìm theo tên, biệt danh hoặc mã thực hành" placeholder="Tìm gói"></label>
   <select aria-label="Nơi cất" id="storage">${Object.entries(options).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select>
   <button type="button" id="reset" class="text" hidden>Bỏ lọc</button>
  </form>
  <div class="records" role="table" aria-label="Danh sách gói">
   <div class="columns" role="row">${['Gói thực phẩm','Nơi cất','Hạn bao bì','Màu giấy','Thao tác'].map(t=>'<span role="columnheader">'+t+'</span>').join('')}</div>
   <ul id="rows" role="rowgroup"></ul>
  </div><p id="empty" hidden>0 gói phù hợp. Đổi bộ lọc hoặc mã tìm kiếm.</p>`,{pantryMode:true});
 $('#query').value=query;$('#storage').value=storage;on('newPaper',()=>go('mau-06'));
 const stats=$('.stats');
 stats.innerHTML=Object.entries(groups).map(([k,v])=>`<button type="button" data-group="${k}">${icon(k)}<span class="statLabel">${v}</span><span class="statCheck" aria-hidden="true">✓</span><b></b></button>`).join('');
 const toggle=$('#chartToggle');
 // Keyboard order follows compact (inputs, toggle) and wide (charts, inputs) layouts.
 const line=$('.countLine'),find=$('#find'),plot=$('#charts');
 function order(){
  if(!line.isConnected)return;
  if(line.offsetWidth){
   if(find.nextElementSibling!==line)line.before(find);
  }else if(plot.nextElementSibling!==find)plot.after(find);
 }
 order();
 const responsive=new ResizeObserver(order);
 responsive.observe(line);
 stopWatching=()=>responsive.disconnect();
 toggle.onclick=()=>{
  const show=$('#charts').classList.toggle('expanded');
  toggle.setAttribute('aria-expanded',String(show));
  toggle.querySelector('span').textContent=show?'Ẩn thống kê':'Xem thống kê';
 };
 let day;
 function refresh(){
  query=$('#query').value;storage=$('#storage').value;
  const groupOnly=group!=='all'&&!query&&storage==='all';
  $('#reset').hidden=!query&&storage==='all';
  const key=query.trim().toLocaleLowerCase('vi');
  const filtered=rows.filter(r=>matches(r,group,day)&&(storage==='all'||storage==='missing'&&!r.place||r.place===storage)&&[r.name,r.alias,r.id].join(' ').toLocaleLowerCase('vi').includes(key));
  for(const el of stats.children){
   const k=el.dataset.group;
   el.setAttribute('aria-pressed',String(k===group));
   el.querySelector('.statLabel').innerHTML=groups[k]+(groupOnly&&k===group?'<small class="clearGroup">Bỏ lọc</small>':'');
  }
  $('#rows').innerHTML=filtered.map(r=>listCard(r,day)).join('');
  $('.countLine strong').textContent=filtered.length===rows.length?rows.length+' gói trong tủ':filtered.length+' / '+rows.length+' gói';
  $('#result').textContent=filtered.length+' / '+rows.length+' gói · Nhóm có thể trùng';
  $('#empty').hidden=!!filtered.length;
  main.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>go('mau-'+el.dataset.open.slice(-2)));
 }
 for(const el of stats.children)el.onclick=()=>{group=group===el.dataset.group?'all':el.dataset.group;refresh();el.focus({preventScroll:true})};
 $('#find').onsubmit=e=>{e.preventDefault();refresh()};
 $('#query').oninput=refresh;$('#storage').onchange=refresh;
 on('reset',()=>{group='all';$('#query').value='';$('#storage').value='all';refresh();$('#query').focus()});
 function calendar(){
  if(!stats.isConnected)return;
  const opener=document.activeElement?.dataset.open;
  const y=scrollY,rollover=day!==undefined;
  const now=new Date();
  day=vnDay(now);
  for(const el of stats.children){
   el.querySelector('b').textContent=rows.filter(r=>matches(r,el.dataset.group,day)).length;
  }
  $('#charts').innerHTML=charts(overview(rows,day),places);
  refresh();
  if(opener)(main.querySelector('[data-open="'+opener+'"]')||$('#query')).focus({preventScroll:true});
  if(rollover)scrollTo({top:y,behavior:'instant'});
  midnight=setTimeout(calendar,Math.max(100,(day+1)*86400000-7*3600000-Date.now()+50));
 }
 calendar();
}
function detail(){
 clean();route='detail';const r=row();if(!r)return activate();
 const data='<div class="bag">'+packageIdentity(r,false)+'<p class="packExpiry">Hạn trên bao bì <b>'+esc(r.expiry||'Chưa ghi')+'</b></p></div>';
 const state=r.saved?`<p class="state saved">${icon('saved')} Đã lưu màu giấy</p>
 <div class="reading"><i style="background:${r.saved.hex}"></i><div><strong>${esc(colour(r.saved))}</strong><p>${esc(recordSource(r.saved))}</p>
 <p id="savedTime">${esc(r.saved.time)}</p></div></div>`:
 `<div class="diagram">${paperArt()}</div><div class="desktopNext"><span class="unread">Chưa đọc màu</span><p>Đối chiếu mã trên túi với mã phiếu.</p></div>${btn('read','Đọc ô đổi màu','primary')}`;
 layout(r.name,data+state+btn('back','Về tủ',r.saved?'primary':'text')+(r.saved?'<p class="resultLimit">Đối chiếu nơi cất và hạn trên bao bì. '+safety+'</p>':''),{identity:r.id,klass:'detailStage'});
 on('read',choose);on('back',()=>go('tu'));
}
function activate(){
 route='activate';layout('Thêm gói thực hành','<div class="entryIntro">'+icon('unread')+'<div><b>'+esc(selected)+' · Thông tin gói</b><p>Nhập tên món. Với giấy thử thật, mở mã FL tại Trang đầu.</p></div></div><details id="quick"><summary>Nhập nhanh từ một câu</summary><label for="phrase">Gõ một câu dưới 240 ký tự<textarea id="phrase" rows="2" maxlength="239" placeholder="Tôm 300g, để ngăn mát"></textarea></label>'+btn('suggest','Xem gợi ý')+'<p id="quickStatus" role="status"></p>'+btn('apply','Điền vào ô trống')+'</details><form id="entry"><label>Món gì? *<input placeholder="Ví dụ: Tôm sú" name="name" required maxlength="60"></label><label>Tên gọi riêng<input placeholder="Ví dụ: Túi nấu canh" name="alias" maxlength="60"></label><label>Khối lượng (g)<input name="grams" placeholder="Ví dụ: 300" type="number" min="1" max="100000"></label><label>Nơi cất<select name="place"><option value="">Chưa ghi</option><option value="cool">Ngăn mát</option><option value="frozen">Ngăn đông</option><option value="room">Ngoài tủ</option><option value="other">Nơi khác</option></select></label><label>Hạn trên bao bì<input name="expiry" type="date"></label><button type="submit" class="primary">Xem lại gói thực hành</button></form>'+btn('back','Về tủ','text'),{identity:selected});
 let suggestions=null;for(const [k,v] of Object.entries(entryDraft)){if(k==='phrase')$('#phrase').value=v;else if($('#entry').elements[k])$('#entry').elements[k].value=v}$('#apply').hidden=true;$('#phrase').oninput=()=>{suggestions=null;$('#apply').hidden=true;$('#quickStatus').textContent=''};
 on('suggest',()=>{const raw=$('#phrase').value;if(raw.length>=limit)return alert('Rút gọn còn một gói, dưới 240 ký tự.');suggestions=propose(raw,today());const f=suggestions.fields||{};$('#quickStatus').textContent=[...Object.entries(f).filter(([k])=>['name','grams','place'].includes(k)).map(([k,v])=>k==='place'?places[v]:String(v)),...(suggestions.hints||[])].join(' · ')||'Tiếp tục điền từng ô thông tin.';$('#apply').hidden=!!suggestions.blocked||!Object.keys(f).some(k=>['name','grams','place'].includes(k))});
 on('apply',()=>{if(!suggestions||suggestions.blocked)return;const form=$('#entry');for(const [k,v] of Object.entries(suggestions.fields)){if(['name','grams','place'].includes(k)&&!form.elements[k].value)form.elements[k].value=v}$('#apply').hidden=true;$('#quickStatus').textContent='Đã điền gợi ý vào ô trống. Kiểm tra trước khi tiếp tục.'});
 $('#entry').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);entryDraft={...Object.fromEntries(f),phrase:$('#phrase').value};const draft={id:selected,name:String(f.get('name')).trim(),alias:String(f.get('alias')).trim(),grams:Number(f.get('grams'))||null,place:String(f.get('place')),expiry:f.get('expiry')?String(f.get('expiry')).split('-').reverse().join('/'):''};if(!draft.name)return alert('Nhập tên món để tiếp tục.');layout('Xem lại gói thực hành','<div class="bag"><b>'+esc(draft.name)+' · '+esc(draft.alias||'Gói thực hành')+'</b><p>'+esc(places[draft.place]||'Chưa ghi')+' · '+esc(draft.grams?draft.grams+' g':'Chưa ghi khối lượng')+'</p><p>Hạn trên bao bì · '+esc(draft.expiry||'Chưa ghi')+'</p></div><p class="note">Mỗi giấy gắn một gói. Đổi hoặc chia gói cần giấy mới. Phiếu thực hành lưu riêng trong tab này.</p>'+btn('commit','Lưu gói thực hành','primary')+btn('back','Quay lại','text'),{identity:selected});on('commit',()=>{if(row())return detail();rows.push(draft);entryDraft={};detail()});on('back',activate)};
 on('back',()=>go('tu'))
}
function paper(title,body){const r=row();layout(title,packageIdentity(r)+body,{identity:selected,klass:'paperStage'})}
function choose(denied=false){
 denied=denied===true;clean();route='choose';paper('Đọc ô đổi màu','<div class="readerIntro">'+paperArt()+'<p>Chọn ảnh thấy rõ ô tròn, ánh sáng đều. Ảnh được xử lý trên thiết bị.</p></div><div class="stack">'+(denied?btn('choose','Chọn ảnh có sẵn','primary')+btn('shoot','Thử mở lại camera')+btn('samplePhoto','Dùng ảnh thực hành'):btn('samplePhoto','Dùng ảnh thực hành','primary')+'<div class="row">'+btn('shoot','Chụp ô màu')+btn('choose','Chọn ảnh của bạn')+'</div>')+btn('manualColor','Đối chiếu màu')+'<input type="file" id="image" accept="image/jpeg,image/png,image/webp,image/avif,image/bmp" hidden></div>'+btn('abort','Quay lại','text'));
 on('shoot',camera);on('manualColor',manual);on('abort',detail);on('choose',()=>$('#image').click());on('samplePhoto',sampleImage);
 const g=turn;$('#image').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(!f.size||f.size>16*1024*1024)return alert('Chọn ảnh tối đa 16 MB.');let bm;try{bm=await createImageBitmap(f);if(g!==turn)return;aim(bm,bm.width,bm.height,'photo')}catch{if(g===turn)alert('Không mở được ảnh. Chọn JPEG, PNG hoặc WebP.')}finally{bm?.close()}}
 for(const [id,key] of Object.entries({samplePhoto:'photo',shoot:'camera',choose:'photo',manualColor:'pen'}))$('#'+id).insertAdjacentHTML('afterbegin',icon(key));
 if(denied)alert('Chưa mở được camera. Chọn ảnh có sẵn hoặc đối chiếu màu.')
}
function manual(){
 clean();route='manual';paper('Đối chiếu màu','<p>Chọn màu gần nhất với ô đổi màu trên giấy.</p><div class="stack">'+names.slice(1).map((n,i)=>btn('tone'+i,'<i style="background:'+tones[i+1]+'"></i>'+esc(n),'tone')).join('')+'</div>'+btn('unknown','Không rõ màu','text')+btn('again','Chọn cách khác','text'));names.slice(1).forEach((n,i)=>on('tone'+i,()=>review({hex:tones[i+1].toUpperCase(),source:'manual'})));on('unknown',detail);on('again',choose)
}
async function camera(){
 clean();route='camera';paper('Chụp ô màu','<video muted playsinline autoplay></video>'+btn('snap','Chụp ảnh','primary')+btn('abort','Quay lại','text'));const v=$('video'),g=turn;$('#snap').disabled=true;on('abort',choose);
 try{const m=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(g!==turn){m.getTracks().forEach(t=>t.stop());return}media=m;v.srcObject=m;await v.play();if(g!==turn)return;$('#snap').disabled=false;on('snap',()=>aim(v,v.videoWidth,v.videoHeight,'photo'))}catch{if(g===turn)choose(true)}
}
function sampleImage(){
 const c=document.createElement('canvas');c.width=320;c.height=220;const x=c.getContext('2d');x.fillStyle='#f8f6ee';x.fillRect(0,0,320,220);x.fillStyle='#78A978';x.beginPath();x.moveTo(160,43);x.bezierCurveTo(126,73,77,109,77,133);x.bezierCurveTo(77,194,243,194,243,133);x.bezierCurveTo(243,109,194,73,160,43);x.fill();x.fillStyle='#9861B1';x.beginPath();x.arc(160,126,35,0,Math.PI*2);x.fill();x.fillStyle='#334b3d';x.font='14px sans-serif';x.fillText('Sơ đồ giấy thử · Ảnh thực hành',14,25);aim(c,320,220,'sample')
}
function aim(src,w,h,source){
 if(!w||!h)return alert('Ảnh chưa sẵn sàng.');
 const c=document.createElement('canvas'),s=Math.min(1,1200/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0,c.width,c.height);
 clean();route='aim';photo=c;paper('Chọn ô đổi màu','<p class="guide">Chạm vào giữa ô tròn. '+(source==='sample'?'Ảnh thực hành.':'Ảnh xử lý trên thiết bị.')+'</p><div class="stage"><div id="aim" tabindex="0" aria-label="Vùng ảnh, dùng phím mũi tên để dịch vùng chọn"><i class="ring" hidden></i></div></div><p class="liveObservation"><i id="liveSwatch" aria-hidden="true" hidden></i><span role="status" id="observed">Chưa chọn vùng màu.</span></p>'+btn('use','Xem lại màu','primary')+'<div class="row">'+btn('again','Đổi ảnh')+btn('abort','Quay lại','text')+'</div>');
 const aimEl=$('#aim');aimEl.prepend(c);aimEl.style.setProperty('--ratio',c.width/c.height);const ring=aimEl.querySelector('.ring');let x=.5,y=.5;$('#use').disabled=true;
 function sample(){const radius=Math.max(4,Math.round(Math.min(c.width,c.height)*.025));let cx=Math.round(x*c.width),cy=Math.round(y*c.height);cx=Math.max(radius,Math.min(c.width-radius,cx));cy=Math.max(radius,Math.min(c.height-radius,cy));x=cx/c.width;y=cy/c.height;ring.hidden=false;ring.style.left=x*100+'%';ring.style.top=y*100+'%';let data;try{data=extractColor(ctx.getImageData(cx-radius,cy-radius,radius*2,radius*2).data)}catch{data={error:'Vùng ảnh quá nhỏ. Chọn ảnh khác.'}}candidate=data.hex?{hex:data.hex,source}:null;$('#use').disabled=!candidate;$('#observed').textContent=candidate?hueFamily(candidate.hex):data.error;const swatch=$('#liveSwatch');swatch.hidden=!candidate;if(candidate)swatch.style.backgroundColor=candidate.hex;else swatch.style.removeProperty('background-color');ring.classList.toggle('sampleValid',!!candidate)}
 c.onclick=e=>{const box=c.getBoundingClientRect();x=(e.clientX-box.left)/box.width;y=(e.clientY-box.top)/box.height;sample()};aimEl.onkeydown=e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;e.preventDefault();if(e.key==='ArrowUp')y-=.025;if(e.key==='ArrowDown')y+=.025;if(e.key==='ArrowLeft')x-=.025;if(e.key==='ArrowRight')x+=.025;sample()};
 on('use',()=>{if(candidate)review(candidate)});on('abort',choose);
 on('again',()=>{
  const editor=$('article'),prior=candidate;
  choose();
  const ticket=turn;
  $('#abort').textContent='Giữ ảnh cũ';
  on('abort',()=>{
   if(ticket!==turn||route!=='choose')return;
   clean();route='aim';photo=c;candidate=prior;
   main.className='view-aim';
   $('article').replaceWith(editor);
   aimEl.focus();
  });
 })
}
function review(result){
 clean();route='review';const r=row();if(!r||r.saved)return detail();
 const name=result.source==='manual'?names[tones.indexOf(result.hex.toLowerCase())]:hueFamily(result.hex);
 paper('Xem lại màu','<div class="reading"><i style="background:'+result.hex+'"></i><div><small>Màu trên giấy</small><strong>'+esc(name)+'</strong>'+esc(result.source==='manual'?'Đối chiếu trực tiếp':result.source==='sample'?'Từ ảnh thực hành':'Đọc màu từ ảnh')+'</div></div><div class="reviewMeta"><p>Nơi cất <b>'+esc(places[r.place]||'Chưa ghi')+'</b></p><p>Hạn trên bao bì <b>'+esc(r.expiry||'Chưa ghi')+'</b></p></div><p class="note">Mỗi giấy lưu màu một lần. Kết quả cố định sau khi lưu. Kiểm tra trước khi lưu. '+safety+'</p>'+btn('seal','Lưu màu này','primary')+'<div class="row">'+btn('again','Chọn lại')+btn('abort','Quay lại','text')+'</div>');
 on('seal',()=>{if(row()===r&&!r.saved){r.saved={hex:result.hex,source:result.source,time:'Đã lưu lúc '+stamp()+' · Trong tab'};detail()}});on('again',choose);on('abort',detail)
}
window.addEventListener('popstate',rebase);window.addEventListener('pagehide',clean);document.addEventListener('visibilitychange',()=>{if(document.hidden&&route==='camera'){clean();choose(true)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&['choose','manual','camera','aim','review'].includes(route)){e.preventDefault();detail()}});
rebase();
