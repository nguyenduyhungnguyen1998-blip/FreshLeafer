import {tones,names,hueFamily,extractColor} from './reader.mjs';
import {propose,limit} from './parse.mjs';
const main=document.querySelector('main');
const $=q=>main.querySelector(q);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
const places={cool:'Ngăn mát',frozen:'Ngăn đông',room:'Bên ngoài tủ',other:'Nơi khác','':'Chưa ghi'};
const label=(d)=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'}).format(d);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function day(n){const d=new Date();d.setDate(d.getDate()+n);return label(d)}
const stamp=()=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric',hourCycle:'h23'}).format(new Date());
const code=n=>'MẪU-'+String(n).padStart(2,'0');
const thumb=(r,cls='sampleThumb')=>r.photo?'<img class="'+cls+'" src="../assets/'+r.photo+'" alt="Ảnh minh họa '+esc(r.name)+'">':'';
function seed(){return [
 {id:code(1),name:'Tôm sú',alias:'Túi nấu canh',grams:300,place:'cool',expiry:day(0),attention:true,photo:'dish-shrimp.webp'},
 {id:code(2),name:'Tôm sú',alias:'Túi để dành',grams:500,place:'frozen',expiry:day(6),photo:'dish-shrimp.webp',saved:{hex:'#9861B1',source:'manual',seeded:true,time:'Mốc minh họa'}},
 {id:code(3),name:'Thịt ba chỉ',alias:'Bữa tối',grams:400,place:'cool',expiry:day(1),attention:true,photo:'dish-pork.webp'},
 {id:code(4),name:'Ức gà',alias:'Túi nhỏ',grams:350,place:'',expiry:'',photo:'dish-chicken.webp'},
 {id:code(5),name:'Cá hồi',alias:'Phần hai người',grams:500,place:'frozen',expiry:day(7),photo:'dish-salmon.webp',saved:{hex:'#D66A86',source:'manual',seeded:true,time:'Mốc minh họa'}}
]}
let rows=seed(),entryDraft={},selected='',query='',group='all',storage='all',turn=0,media=null,photo=null,candidate=null,route='home';
const safety='Màu không cho biết độ tươi, hạn dùng hay độ an toàn.';
function clean(){++turn;media?.getTracks().forEach(t=>t.stop());media=null;photo=null;candidate=null}
function row(){return rows.find(r=>r.id===selected)}
function guide(){return '<div class="stripGuide"><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 17V6h11m16 0h11v11M5 31v11h11m16 0h11V31M1 24h46"/><path d="M14 17v-3h5m10 0h5v3M14 30v4h5m10 0h5v-4"/></svg>QR ngoài túi</span><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M24 3C15 13 6 22 6 30a18 15 0 0 0 36 0C42 22 33 13 24 3Z"/><circle cx="24" cy="29" r="7"/></svg>Ô màu trong túi</span></div>'}
function paperArt(){return '<div class="paperArt" role="img" aria-label="Sơ đồ minh họa: mã QR dán ngoài túi; giấy xanh hình giọt nước có ô đổi màu tròn ở bên trong túi."><svg viewBox="0 0 142 84" role="presentation" aria-hidden="true"><path d="M24 8h103l7 63q0 6-7 6H25q-7 0-7-6z" fill="#f3f6ed" stroke="#7f9d87" stroke-width="2"/><path d="M23 16h105" stroke="#7f9d87" stroke-dasharray="3 3" stroke-width="2"/><path d="M91 19c-13 14-29 22-29 34a29 21 0 0 0 58 0c0-12-16-20-29-34Z" fill="#77aa75" stroke="#467d50" stroke-width="1.5" data-paper-inside=""/><circle cx="91" cy="52" r="14" fill="#9861b1" data-color-spot=""/><rect x="9" y="24" width="44" height="40" rx="5" fill="#fffdf6" stroke="#526b58" stroke-width="2" data-qr-outside=""/><path d="M16 37v-6h7m17 0h6v6m0 13v7h-6m-17 0h-7v-7M24 38h6v6h-6zm10 9h6v6h-6z" fill="none" stroke="#244c3a" stroke-width="2.3"/><path d="M9 68h45" stroke="#668573" stroke-width="1.5" stroke-dasharray="2 2"/></svg><small>Sơ đồ minh họa</small></div>'}
function packageIdentity(r,showName=true){return '<div class="packageIdentity">'+(r.photo?thumb(r,'identityThumb'):'<span class="identityNeutral" aria-hidden="true">○</span>')+'<div>'+(showName?'<strong>'+esc(r.name)+'</strong>':'')+'<b>'+esc(r.alias||'Gói mẫu')+(r.grams?' · '+esc(r.grams)+' g':'')+'</b><span>'+esc(places[r.place]||'Chưa ghi')+' · <code>'+esc(r.id)+'</code></span></div></div>'}
function rebase(){let h=location.hash.slice(1);if(h==='tu'){selected='';pantry()}else if(/^mau-0[1-6]$/.test(h)){selected=code(Number(h.at(-1)));detail()}else if(h==='huong-dan'){selected='';help()}else{selected='';home()}}
function go(h){if(location.hash.slice(1)!==h)history.pushState(null,'',h?'#'+h:location.pathname);rebase()}
function on(id,fn){const el=document.getElementById(id);if(el)el.onclick=fn}
function alert(msg){const el=$('[role=alert]');if(el){el.textContent=msg;el.scrollIntoView({block:'nearest'})}}
function sidePackage(r){return '<div class="sidePackage">'+(r.photo?thumb(r,'sideThumb'):'')+'<strong>Gói đang xem</strong><h2>'+esc(r.name)+'</h2><p>'+esc(r.alias||'Gói mẫu')+(r.grams?' · '+esc(r.grams)+' g':'')+'</p><p>'+esc(places[r.place]||'Chưa ghi')+'</p><code>'+esc(r.id)+'</code><p class="sideExpiry">HSD bao bì · '+esc(r.expiry||'Chưa ghi')+'</p></div>'}
function layout(title,body,{pantryMode=false,identity='',focus=true,klass=''}={}){
 const context=identity&&rows.find(r=>r.id===identity);
 main.className=(pantryMode?'pantry ': '')+'view-'+route;
 const heading='<h1 tabindex="-1">'+esc(title)+'</h1>';
 const phase=identity?(route==='detail'?(context?.saved?3:1):route==='activate'?1:route==='review'?3:2):0;
 const step=phase?'<div class="stepHeading">'+heading+'<span class="workflowStep" aria-label="Bước '+phase+' trên 3">'+phase+'/3</span></div>':heading;
 const homeAside='<aside class="hero homeContext"><div class="homeIllustration"><img src="../assets/dish-shrimp.webp" alt="Ảnh minh họa tôm sú">'+paperArt()+'</div><section><strong>QR ngoài túi · Mở phiếu</strong><p>Ô màu bên trong · Ghi nhận màu giấy thử</p></section></aside>';
 const side=pantryMode?'':identity?'<aside class="'+(context?'hasPackage':'')+'"><section>'+(context?sidePackage(context):'<strong>Mã mẫu</strong><code>'+esc(identity)+'</code>')+guide()+'</section></aside>':route==='home'?homeAside:'';
 main.innerHTML='<div class="frame">'+side+'<article class="'+klass+'">'+step+body+'<div role="alert"></div></article></div><p class="demoFooter">Dữ liệu trải nghiệm chỉ lưu trong tab này. <a href="../">Về DropFresh 1.0</a></p>';
 on('home',()=>go(''));on('shelf',()=>go('tu'));on('help',()=>go('huong-dan'));
 const active=route==='home'?'home':route==='help'?'help':'shelf';document.querySelectorAll('#siteHeader [aria-current]').forEach(b=>b.removeAttribute('aria-current'));document.getElementById(active)?.setAttribute('aria-current','page');
 if(focus){$('h1').focus({preventScroll:true});scrollTo(0,0)}
}
function home(){
 clean();route='home';const r=rows[0];layout('Theo dõi đúng gói thực phẩm','<p class="homeLead">Nhớ gói nào, cất ở đâu; ghi nhận màu giấy thử.</p><div class="homeFeature"><div class="featureVisual"><img src="../assets/dish-shrimp.webp" alt="Ảnh minh họa tôm sú">'+paperArt()+'</div><p class="paperLegend">QR ngoài túi mở phiếu · Ô màu ở bên trong.</p><div class="featureMeta"><div><strong>'+esc(r.name)+'</strong><span>'+esc(r.alias)+' · '+r.grams+' g</span></div><code>'+esc(r.id)+'</code></div><p class="featureState">'+(r.saved?'Đã lưu màu giấy mẫu':'Gói mẫu · Chưa đọc màu')+'</p></div><div class="homeEntry"><button type="button" id="example" class="primary">Thử với gói mẫu</button><a id="realPaper" class="realPaperLink" href="../#home">Tôi có giấy thử<small>Mở bản 1.0</small></a></div><div class="homeSecondary">'+btn('seePantry','Xem tủ trải nghiệm','text')+'</div><details class="sampleLookup"><summary>Nhập mã mẫu</summary><form id="manual"><label for="sampleCode">Mã MẪU-01 đến MẪU-06<input id="sampleCode" maxlength="20" placeholder="MẪU-01" autocomplete="off"></label><button type="submit">Mở mã mẫu</button></form></details>',{klass:'demoHome'});
 on('example',()=>go('mau-01'));on('seePantry',()=>go('tu'));$('#manual').onsubmit=e=>{e.preventDefault();let v=$('#sampleCode').value.trim().toUpperCase();if(!/^MẪU-0[1-6]$/.test(v))return alert('Chọn một mã mẫu MẪU-01 đến MẪU-06. Giấy thật mở ở bản 1.0.');go('mau-'+v.slice(-2))};
}
function help(){
 clean();route='help';
 const next=rows.find(r=>!r.saved);
 layout('3 bước đọc giấy thử',
 '<div class="guideIntro">'+paperArt()+'<div><strong>Một giấy · Một gói</strong><p>Mã QR mở phiếu (ngoài túi). Ô màu ở trong.</p></div></div>'+
 '<ol class="guideSteps"><li><span aria-hidden="true">1</span><div><strong>Mở đúng phiếu</strong><p>Quét QR ngoài túi hoặc chọn phiếu mẫu.</p></div></li>'+
 '<li><span aria-hidden="true">2</span><div><strong>Đọc ô màu</strong><p>Chụp/chọn ảnh, chạm giữa ô; hoặc tự chọn.</p></div></li>'+
 '<li><span aria-hidden="true">3</span><div><strong>Ghi kết quả</strong><p>Xem lại đúng gói và nguồn màu, rồi lưu.</p></div></li></ol>'+
 (next?'<p class="guideNext">Thử với '+esc(next.name)+' · <code>'+esc(next.id)+'</code></p>'+btn('start','Mở phiếu chưa đọc màu','primary'):btn('start','Về tủ trải nghiệm','primary'))+
 '<p class="resultLimit">'+safety+' HSD lấy từ bao bì.</p>'+
 '<div class="guideActions"><a class="link" href="../#home">Mở giấy thử của bạn · 1.0</a></div><p class="demoTag">Đặt lại sẽ xóa các thay đổi mẫu trong tab này.</p>'+btn('resetDemo','Đặt lại tủ mẫu','text'),{klass:'selfGuide'});
 on('start',()=>go(next?'mau-'+next.id.slice(-2):'tu'));
 on('resetDemo',()=>{rows=seed();entryDraft={};query='';group='all';storage='all';go('tu')})
}
const groups={label:'Xem hạn',storage:'Xem chỗ cất',unread:'Chưa đọc',saved:'Đã lưu màu'};
const matches=(r,g)=>g==='all'||g==='label'&&r.attention||g==='storage'&&!r.place||g==='unread'&&!r.saved||g==='saved'&&!!r.saved;
const colour=s=>s.source==='manual'?names[tones.indexOf(s.hex.toLowerCase())]:hueFamily(s.hex);
const sourceLabel=s=>s==='manual'?'Bạn tự chọn':s==='sample'?'Từ ảnh minh họa':'Từ ảnh bạn chọn';
const recordSource=s=>s.seeded?'Chọn tay · Dữ liệu mẫu':sourceLabel(s.source);
const colourText=s=>esc(colour(s))+' · '+recordSource(s);
function listCard(r){return '<li class="sampleCard">'+(r.photo?thumb(r):'<span class="sampleThumb neutralThumb" aria-hidden="true">○</span>')+'<div><h2>'+esc(r.name)+(r.grams?' · '+esc(r.grams)+' g':'')+'</h2>'+(r.alias?'<b>'+esc(r.alias)+'</b>':'')+'<p class="pantryMeta"><code>'+esc(r.id)+'</code><span> · '+esc(places[r.place]||'Chưa ghi')+'</span></p><p class="labelDay">HSD bao bì · '+esc(r.expiry||'Chưa ghi')+'</p>'+(r.saved?'<p class="pantryTone"><i style="background:'+r.saved.hex+'"></i>'+colourText(r.saved)+'<br>'+esc(r.saved.time)+'</p>':'<span class="unread">Chưa đọc màu</span>')+'</div><button type="button" data-open="'+r.id+'" aria-label="'+(r.saved?'Xem màu đã lưu của ':'Mở phiếu ')+esc(r.name)+' '+r.id+'">'+(r.saved?'Xem màu':'Mở phiếu')+'</button></li>'}
function pantry(){
 clean();route='pantry';layout('Tủ trải nghiệm',btn('newPaper',rows.some(r=>r.id===code(6))?'Mở MẪU-06':'Gắn giấy mẫu','primary')+'<form id="find" autocomplete="off"><label><input type="search" id="query" aria-label="Tìm theo tên, biệt danh hoặc mã mẫu" placeholder="Tìm món/mã"></label><div class="filters"><label><select aria-label="Nơi cất" id="storage"><option value="all">Mọi nơi cất</option><option value="cool">Ngăn mát</option><option value="frozen">Ngăn đông</option><option value="room">Ngoài tủ</option><option value="other">Nơi khác</option><option value="missing">Chưa ghi</option></select></label><button type="button" id="reset" class="text" hidden>Bỏ lọc</button></div></form><div id="matches"><div class="pantrySummary"><span id="scope" class="scope"></span><span role="status" id="result"></span><span class="overlapNote">· Nhóm có thể trùng</span></div><div id="rows"></div></div>',{pantryMode:true});
 $('#query').value=query;$('#storage').value=storage;on('newPaper',()=>go('mau-06'));
 function refresh(){
  query=$('#query').value;storage=$('#storage').value;const groupOnly=group!=='all'&&!query&&storage==='all';$('#reset').hidden=!query&&storage==='all';
  const key=query.trim().toLocaleLowerCase('vi');const filtered=rows.filter(r=>matches(r,group)&&(storage==='all'||storage==='missing'&&!r.place||r.place===storage)&&[r.name,r.alias,r.id].join(' ').toLocaleLowerCase('vi').includes(key));
  const stats=Object.entries(groups).map(([k,v])=>'<button type="button" data-group="'+k+'" aria-pressed="'+(k===group)+'"><b>'+rows.filter(r=>matches(r,k)).length+'</b><span class="statLabel">'+v+(groupOnly&&k===group?'<span class="clearGroup">Bỏ lọc</span>':'')+'</span><span class="statCheck" aria-hidden="true">✓</span></button>').join('');
  $('#scope').textContent=rows.length+' gói mẫu ·';$('#rows').innerHTML='<div class="stats" role="group" aria-label="Lọc theo việc, các nhóm có thể trùng">'+stats+'</div><ul>'+filtered.map(listCard).join('')+'</ul>';
  $('#result').textContent=filtered.length+' kết quả'+(!filtered.length?' · Thử bỏ lọc.':'');
  main.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{const k=el.dataset.group;group=group===k?'all':k;refresh();main.querySelector('[data-group="'+k+'"]')?.focus({preventScroll:true})});
  main.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>go('mau-'+el.dataset.open.slice(-2)));
 }
 $('#find').onsubmit=e=>{e.preventDefault();refresh()};$('#query').oninput=refresh;$('#storage').onchange=refresh;on('reset',()=>{group='all';$('#query').value='';$('#storage').value='all';refresh();$('#query').focus()});refresh()
}
function detail(){
 clean();route='detail';const r=row();if(!r)return activate();
 const data='<div class="bag">'+packageIdentity(r,false)+'<p class="packExpiry">HSD trên bao bì <b>'+esc(r.expiry||'Chưa ghi')+'</b></p></div>';
 const state=r.saved?'<p class="state">Đã lưu màu giấy</p><div class="reading"><i style="background:'+r.saved.hex+'"></i><div><strong>'+esc(colour(r.saved))+'</strong><br>'+esc(recordSource(r.saved))+'</div></div><p id="savedTime">'+esc(r.saved.time)+'</p>': '<p class="state">Chưa đọc màu giấy</p><div class="desktopNext"><strong>Trước khi đọc màu</strong><ol><li>Đối chiếu mã trên túi với mã phiếu.</li><li>Chụp hoặc chọn ảnh rõ ô đổi màu.</li></ol></div>'+btn('read','Đọc ô đổi màu','primary');
 layout(r.name,data+state+btn('back','Về tủ',r.saved?'primary':'text')+(r.saved?'<p class="resultLimit">Đối chiếu nơi cất và hạn trên bao bì. '+safety+'</p>':'<p class="resultLimit unreadHint">Đối chiếu mã trên giấy với mã trên phiếu.</p>'),{identity:r.id,klass:'detailStage'});on('read',choose);on('back',()=>go('tu'));
}
function activate(){
 route='activate';layout('Gắn giấy mẫu','<p>Thử nhập thông tin cho một gói minh họa. Không nhập mã kích hoạt hoặc dữ liệu riêng.</p><details id="quick"><summary>Nhập nhanh (không bắt buộc)</summary><label for="phrase">Gõ một câu dưới 240 ký tự<textarea id="phrase" rows="2" maxlength="239" placeholder="Tôm 300g, để ngăn mát"></textarea></label>'+btn('suggest','Xem gợi ý')+'<p id="quickStatus" role="status"></p>'+btn('apply','Điền vào ô trống')+'</details><form id="entry"><label>Món gì?<input name="name" required maxlength="60"></label><label>Tên gọi riêng<input name="alias" maxlength="60"></label><label>Khối lượng (g)<input name="grams" type="number" min="1" max="100000"></label><label>Nơi cất<select name="place"><option value="">Chưa ghi</option><option value="cool">Ngăn mát</option><option value="frozen">Ngăn đông</option><option value="room">Ngoài tủ</option><option value="other">Nơi khác</option></select></label><label>HSD trên bao bì<input name="expiry" type="date"></label><button type="submit" class="primary">Xem lại gói mẫu</button></form>'+btn('back','Về tủ','text'),{identity:selected});
 let suggestions=null;for(const [k,v] of Object.entries(entryDraft)){if(k==='phrase')$('#phrase').value=v;else if($('#entry').elements[k])$('#entry').elements[k].value=v}$('#apply').hidden=true;$('#phrase').oninput=()=>{suggestions=null;$('#apply').hidden=true;$('#quickStatus').textContent=''};
 on('suggest',()=>{const raw=$('#phrase').value;if(raw.length>=limit)return alert('Rút gọn còn một gói, dưới 240 ký tự.');suggestions=propose(raw,today());const f=suggestions.fields||{};$('#quickStatus').textContent=[...Object.entries(f).filter(([k])=>['name','grams','place'].includes(k)).map(([k,v])=>k==='place'?places[v]:String(v)),...(suggestions.hints||[])].join(' · ')||'Chưa có gợi ý, bạn có thể điền từng ô.';$('#apply').hidden=!!suggestions.blocked||!Object.keys(f).some(k=>['name','grams','place'].includes(k))});
 on('apply',()=>{if(!suggestions||suggestions.blocked)return;const form=$('#entry');for(const [k,v] of Object.entries(suggestions.fields)){if(['name','grams','place'].includes(k)&&!form.elements[k].value)form.elements[k].value=v}$('#apply').hidden=true;$('#quickStatus').textContent='Đã điền gợi ý vào ô trống. Kiểm tra trước khi tiếp tục.'});
 $('#entry').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);entryDraft={...Object.fromEntries(f),phrase:$('#phrase').value};const draft={id:selected,name:String(f.get('name')).trim(),alias:String(f.get('alias')).trim(),grams:Number(f.get('grams'))||null,place:String(f.get('place')),expiry:f.get('expiry')?String(f.get('expiry')).split('-').reverse().join('/'):'',attention:false};if(!draft.name)return alert('Nhập tên món mẫu.');layout('Xem lại gói mẫu','<div class="bag"><b>'+esc(draft.name)+' · '+esc(draft.alias||'Gói mẫu')+'</b><p>'+esc(places[draft.place]||'Chưa ghi')+' · '+esc(draft.grams?draft.grams+' g':'Chưa ghi khối lượng')+'</p><p>HSD trên bao bì · '+esc(draft.expiry||'Chưa ghi')+'</p></div><p class="note">Mỗi giấy chỉ gắn một gói. Đổi hoặc chia gói cần giấy mới. Đây là thao tác mẫu, không kích hoạt giấy thật.</p>'+btn('commit','Gắn gói mẫu','primary')+btn('back','Quay lại','text'),{identity:selected});on('commit',()=>{if(row())return detail();rows.push(draft);entryDraft={};detail()});on('back',activate)};
 on('back',()=>go('tu'))
}
function paper(title,body){const r=row();layout(title,packageIdentity(r)+body,{identity:selected,klass:'paperStage'})}
function choose(denied=false){
 denied=denied===true;clean();route='choose';paper('Đọc ô đổi màu','<div class="readerIntro">'+paperArt()+'<p>Đặt ô màu trong ánh sáng đều. Ảnh chỉ xử lý trên thiết bị này.</p></div><div class="stack">'+(denied?btn('choose','Chọn ảnh có sẵn','primary')+btn('shoot','Thử mở lại camera')+btn('samplePhoto','Dùng ảnh minh họa'):btn('samplePhoto','Dùng ảnh minh họa','primary')+'<div class="row">'+btn('shoot','Chụp ô màu')+btn('choose','Chọn ảnh của bạn')+'</div>')+btn('manualColor','Tự chọn màu')+'<input type="file" id="image" accept="image/jpeg,image/png,image/webp,image/avif,image/bmp" hidden></div>'+btn('abort','Quay lại','text'));
 on('shoot',camera);on('manualColor',manual);on('abort',detail);on('choose',()=>$('#image').click());on('samplePhoto',sampleImage);
 const g=turn;$('#image').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(!f.size||f.size>16*1024*1024)return alert('Chọn ảnh tối đa 16 MB.');let bm;try{bm=await createImageBitmap(f);if(g!==turn)return;aim(bm,bm.width,bm.height,'photo')}catch{if(g===turn)alert('Không mở được ảnh. Chọn JPEG, PNG hoặc WebP.')}finally{bm?.close()}}
 if(denied)alert('Chưa mở được camera. Chọn ảnh có sẵn hoặc tự chọn màu.')
}
function manual(){
 clean();route='manual';paper('Tự chọn màu','<p>Chọn màu gần nhất với ô đổi màu trên giấy.</p><div class="stack">'+names.slice(1).map((n,i)=>btn('tone'+i,'<i style="background:'+tones[i+1]+'"></i>'+esc(n),'tone')).join('')+'</div>'+btn('unknown','Không rõ màu','text')+btn('again','Chọn cách khác','text'));names.slice(1).forEach((n,i)=>on('tone'+i,()=>review({hex:tones[i+1].toUpperCase(),source:'manual'})));on('unknown',detail);on('again',choose)
}
async function camera(){
 clean();route='camera';paper('Chụp ô màu','<video muted playsinline autoplay></video>'+btn('snap','Chụp ảnh','primary')+btn('abort','Quay lại','text'));const v=$('video'),g=turn;$('#snap').disabled=true;on('abort',choose);
 try{const m=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(g!==turn){m.getTracks().forEach(t=>t.stop());return}media=m;v.srcObject=m;await v.play();if(g!==turn)return;$('#snap').disabled=false;on('snap',()=>aim(v,v.videoWidth,v.videoHeight,'photo'))}catch{if(g===turn)choose(true)}
}
function sampleImage(){
 const c=document.createElement('canvas');c.width=320;c.height=220;const x=c.getContext('2d');x.fillStyle='#f8f6ee';x.fillRect(0,0,320,220);x.fillStyle='#78A978';x.beginPath();x.moveTo(160,43);x.bezierCurveTo(126,73,77,109,77,133);x.bezierCurveTo(77,194,243,194,243,133);x.bezierCurveTo(243,109,194,73,160,43);x.fill();x.fillStyle='#9861B1';x.beginPath();x.arc(160,126,35,0,Math.PI*2);x.fill();x.fillStyle='#334b3d';x.font='14px sans-serif';x.fillText('Sơ đồ minh họa · Không phải phép đo',14,25);aim(c,320,220,'sample')
}
function aim(src,w,h,source){
 if(!w||!h)return alert('Ảnh chưa sẵn sàng.');
 const c=document.createElement('canvas'),s=Math.min(1,1200/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0,c.width,c.height);
 clean();route='aim';photo=c;paper('Chọn ô đổi màu','<p class="guide">Chạm giữa ô đổi màu. '+(source==='sample'?'Ảnh minh họa, không phải phép đo.':'Tránh viền. Ảnh không tải lên.')+'</p><div id="aim" tabindex="0" aria-label="Vùng ảnh, dùng phím mũi tên để dịch vùng chọn"><i class="ring" hidden></i></div><p class="liveObservation"><i id="liveSwatch" aria-hidden="true" hidden></i><span role="status" id="observed">Chưa chọn vùng màu.</span></p>'+btn('use','Xem lại màu','primary')+'<div class="row">'+btn('again','Đổi ảnh')+btn('abort','Quay lại','text')+'</div>');
 const aimEl=$('#aim');aimEl.prepend(c);const ring=aimEl.querySelector('.ring');let x=.5,y=.5;$('#use').disabled=true;
 function sample(){const radius=Math.max(4,Math.round(Math.min(c.width,c.height)*.025));let cx=Math.round(x*c.width),cy=Math.round(y*c.height);cx=Math.max(radius,Math.min(c.width-radius,cx));cy=Math.max(radius,Math.min(c.height-radius,cy));x=cx/c.width;y=cy/c.height;ring.hidden=false;ring.style.left=x*100+'%';ring.style.top=y*100+'%';let data;try{data=extractColor(ctx.getImageData(cx-radius,cy-radius,radius*2,radius*2).data)}catch{data={error:'Vùng ảnh quá nhỏ. Chọn ảnh khác.'}}candidate=data.hex?{hex:data.hex,source}:null;$('#use').disabled=!candidate;$('#observed').textContent=candidate?hueFamily(candidate.hex):data.error;const swatch=$('#liveSwatch');swatch.hidden=!candidate;if(candidate)swatch.style.backgroundColor=candidate.hex;else swatch.style.removeProperty('background-color');ring.classList.toggle('sampleValid',!!candidate)}
 c.onclick=e=>{const box=c.getBoundingClientRect();x=(e.clientX-box.left)/box.width;y=(e.clientY-box.top)/box.height;sample()};aimEl.onkeydown=e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;e.preventDefault();if(e.key==='ArrowUp')y-=.025;if(e.key==='ArrowDown')y+=.025;if(e.key==='ArrowLeft')x-=.025;if(e.key==='ArrowRight')x+=.025;sample()};
 on('use',()=>{if(candidate)review(candidate)});on('again',choose);on('abort',choiceBack);function choiceBack(){choose()}
}
function review(result){
 clean();route='review';const r=row();if(!r||r.saved)return detail();
 const name=result.source==='manual'?names[tones.indexOf(result.hex.toLowerCase())]:hueFamily(result.hex);
 paper('Xem lại màu','<div class="reading"><i style="background:'+result.hex+'"></i><div><strong>'+esc(name)+'</strong><br>'+esc(result.source==='manual'?'Bạn tự chọn':result.source==='sample'?'Từ ảnh minh họa':'Từ ảnh bạn chọn')+'</div></div><p class="note">Chỉ lưu một lần trong lượt trải nghiệm, không thể sửa. '+safety+'</p>'+btn('seal','Lưu màu này','primary')+'<div class="row">'+btn('again','Chọn lại')+btn('abort','Quay lại','text')+'</div>');
 on('seal',()=>{if(row()===r&&!r.saved){r.saved={hex:result.hex,source:result.source,time:'Đã lưu lúc '+stamp()+' · Trong tab'};detail()}});on('again',choose);on('abort',detail)
}
window.addEventListener('popstate',rebase);window.addEventListener('pagehide',clean);document.addEventListener('visibilitychange',()=>{if(document.hidden&&route==='camera'){clean();choose(true)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&['choose','manual','camera','aim','review'].includes(route)){e.preventDefault();detail()}});
rebase();
