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
function guide(){return '<div class="stripGuide"><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 17V6h11m16 0h11v11M5 31v11h11m16 0h11V31M1 24h46"/><path d="M14 17v-3h5m10 0h5v3M14 30v4h5m10 0h5v-4"/></svg>QR mở phiếu</span><span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="12" width="42" height="24" rx="4"/><path d="M10 20h8m-8 7h5"/><circle cx="32" cy="24" r="7"/></svg>Ô đổi màu</span></div>'}
function paperArt(){return '<div class="paperArt" aria-hidden="true"><svg viewBox="0 0 142 84" role="presentation"><rect x="7" y="13" width="128" height="58" rx="10" fill="#fffdf6" stroke="#d6dcd0" stroke-width="2"/><path d="M20 28v-6h7m15 0h7v6m0 14v7h-7m-15 0h-7v-7M27 29h6v6h-6zm11 9h6v6h-6z" fill="none" stroke="#244c3a" stroke-width="2.6"/><rect x="20" y="56" width="38" height="4" rx="2" fill="#c6cfc3"/><circle cx="99" cy="42" r="21" fill="#9861b1"/><circle cx="99" cy="42" r="25" fill="none" stroke="#d7c0e3" stroke-width="2" stroke-dasharray="3 3"/></svg><small>Minh họa giấy thử</small></div>'}
function packageIdentity(r,showName=true){return '<div class="packageIdentity">'+(r.photo?thumb(r,'identityThumb'):'<span class="identityNeutral" aria-hidden="true">○</span>')+'<div>'+(showName?'<strong>'+esc(r.name)+'</strong>':'')+'<b>'+esc(r.alias||'Gói mẫu')+(r.grams?' · '+esc(r.grams)+' g':'')+'</b><span>'+esc(places[r.place]||'Chưa ghi')+' · <code>'+esc(r.id)+'</code></span></div></div>'}
function rebase(){let h=location.hash.slice(1);if(h==='tu'){selected='';pantry()}else if(/^mau-0[1-6]$/.test(h)){selected=code(Number(h.at(-1)));detail()}else if(h==='huong-dan'){selected='';help()}else{selected='';home()}}
function go(h){if(location.hash.slice(1)!==h)history.pushState(null,'',h?'#'+h:location.pathname);rebase()}
function on(id,fn){const el=$('#'+id);if(el)el.onclick=fn}
function alert(msg){const el=$('[role=alert]');if(el){el.textContent=msg;el.scrollIntoView({block:'nearest'})}}
function layout(title,body,{pantryMode=false,identity='',focus=true,klass=''}={}){
 main.className=(pantryMode?'pantry ': '')+'view-'+route;
 main.innerHTML='<div class="bar"><span>DOPFRESH · Trải nghiệm</span><div class="demoNav">'+btn('home','Trang đầu','text')+btn('shelf','Tủ','text')+btn('help','Hướng dẫn','text')+'</div></div><div class="frame">'+(pantryMode?'':'<aside class="'+(identity?'':'hero')+'">'+(identity?'':'<img alt="Ảnh minh họa thực phẩm" src="../assets/food.webp">')+'<section>'+(identity?'<strong>Mã mẫu</strong><code>'+esc(identity)+'</code>'+guide():'<p>QR mở phiếu; ô đổi màu ghi nhận màu giấy thử. Hai thao tác khác nhau.</p>')+'</section></aside>')+'<article class="'+klass+'"><h1 tabindex="-1">'+esc(title)+'</h1>'+body+'<div role="alert"></div></article></div><p class="demoFooter">Dữ liệu minh họa · Chỉ trong tab này. <a href="../">Về DOPFRESH 1.0</a></p>';
 on('home',()=>go(''));on('shelf',()=>go('tu'));on('help',()=>go('huong-dan'));
 const active=route==='home'?'home':route==='help'?'help':'shelf';$('#'+active)?.setAttribute('aria-current','page');
 if(focus){$('h1').focus({preventScroll:true});scrollTo(0,0)}
}
function home(){
 clean();route='home';const r=rows[0];layout('Mở một phiếu thử','<p class="homeLead">Theo dõi đúng gói thực phẩm bằng giấy thử màu.</p><div class="homeFeature"><div class="featureVisual"><img src="../assets/dish-shrimp.webp" alt="Ảnh minh họa tôm sú">'+paperArt()+'</div><div class="featureMeta"><div><strong>'+esc(r.name)+'</strong><span>'+esc(r.alias)+' · '+r.grams+' g</span></div><code>'+esc(r.id)+'</code></div><p class="featureState">'+(r.saved?'Đã ghi màu mẫu':'Chưa đọc màu giấy')+'</p>'+btn('example',r.saved?'Xem phiếu mẫu':'Mở phiếu &amp; đọc màu','primary')+'</div><div class="homePaths">'+btn('seePantry','Xem tủ trải nghiệm')+'<a class="link" href="../#home">Mở giấy thử của bạn · 1.0</a></div><details class="sampleLookup"><summary>Nhập mã mẫu</summary><form id="manual"><label for="sampleCode">Mã MẪU-01 đến MẪU-06<input id="sampleCode" maxlength="20" placeholder="MẪU-01" autocomplete="off"></label><button type="submit">Mở mã mẫu</button></form></details>',{klass:'demoHome'});
 on('example',()=>go('mau-01'));on('seePantry',()=>go('tu'));$('#manual').onsubmit=e=>{e.preventDefault();let v=$('#sampleCode').value.trim().toUpperCase();if(!/^MẪU-0[1-6]$/.test(v))return alert('Chọn một mã mẫu MẪU-01 đến MẪU-06. Giấy thật mở ở bản 1.0.');go('mau-'+v.slice(-2))};
}
function help(){
 clean();route='help';
 const next=rows.find(r=>!r.saved);
 layout('Dùng DOPFRESH trong 3 bước',
 '<div class="guideIntro">'+paperArt()+'<div><strong>Một giấy, một gói thực phẩm</strong><p>Mã QR mở đúng phiếu. Ô đổi màu được đọc riêng.</p></div></div>'+
 '<ol class="guideSteps"><li><span aria-hidden="true">1</span><div><strong>Mở đúng phiếu</strong><p>Chọn mã mẫu hoặc mở giấy thật qua bản 1.0.</p></div></li>'+
 '<li><span aria-hidden="true">2</span><div><strong>Đọc ô đổi màu</strong><p>Chọn ảnh, chạm giữa ô màu; hoặc tự chọn màu.</p></div></li>'+
 '<li><span aria-hidden="true">3</span><div><strong>Xem lại và ghi màu</strong><p>Kiểm tra đúng gói và nguồn màu trước khi chốt.</p></div></li></ol>'+
 (next?'<p class="guideNext">Thử với '+esc(next.name)+' · <code>'+esc(next.id)+'</code></p>'+btn('start','Mở phiếu chưa đọc màu','primary'):btn('start','Về tủ trải nghiệm','primary'))+
 '<p class="resultLimit">'+safety+' HSD lấy từ bao bì.</p>'+
 '<div class="guideActions"><a class="link" href="../#home">Mở giấy thử của bạn · 1.0</a>'+btn('resetDemo','Đặt lại tủ mẫu','text')+'</div><p class="demoTag">Đặt lại sẽ xóa các thay đổi mẫu trong tab này.</p>',{klass:'selfGuide'});
 on('start',()=>go(next?'mau-'+next.id.slice(-2):'tu'));
 on('resetDemo',()=>{rows=seed();entryDraft={};query='';group='all';storage='all';go('tu')})
}
const groups={label:'Xem hạn',storage:'Xem chỗ cất',unread:'Chưa đọc',saved:'Đã lưu màu'};
const matches=(r,g)=>g==='all'||g==='label'&&r.attention||g==='storage'&&!r.place||g==='unread'&&!r.saved||g==='saved'&&!!r.saved;
const colour=s=>s.source==='manual'?names[tones.indexOf(s.hex.toLowerCase())]:hueFamily(s.hex);
const sourceLabel=s=>s==='manual'?'Bạn tự chọn':s==='sample'?'Từ ảnh minh họa':'Từ ảnh bạn chọn';
const recordSource=s=>s.seeded?'Chọn tay · Dữ liệu mẫu':sourceLabel(s.source);
const colourText=s=>esc(colour(s))+' · '+recordSource(s);
function listCard(r){return '<li class="sampleCard">'+(r.photo?thumb(r):'<span class="sampleThumb neutralThumb" aria-hidden="true">○</span>')+'<div><h2>'+esc(r.name)+(r.grams?' · '+esc(r.grams)+' g':'')+'</h2>'+(r.alias?'<b>'+esc(r.alias)+'</b>':'')+'<code>'+esc(r.id)+'</code><p>'+esc(places[r.place]||'Chưa ghi')+'</p><p class="labelDay">HSD bao bì · '+esc(r.expiry||'Chưa ghi')+'</p>'+(r.saved?'<p class="pantryTone"><i style="background:'+r.saved.hex+'"></i>'+colourText(r.saved)+'<br>'+esc(r.saved.time)+'</p>':'<span class="unread">Chưa đọc màu</span>')+'</div><button type="button" data-open="'+r.id+'" aria-label="Mở phiếu '+esc(r.name)+' '+r.id+'">Mở phiếu</button></li>'}
function pantry(){
 clean();route='pantry';layout('Tủ trải nghiệm',btn('newPaper',rows.some(r=>r.id===code(6))?'Mở MẪU-06':'Gắn giấy mẫu','primary')+'<form id="find" autocomplete="off"><label><input type="search" id="query" aria-label="Tìm theo tên, biệt danh hoặc mã mẫu" placeholder="Tên, biệt danh, mã"></label><div class="filters"><label><select aria-label="Nơi cất" id="storage"><option value="all">Mọi nơi cất</option><option value="cool">Ngăn mát</option><option value="frozen">Ngăn đông</option><option value="room">Ngoài tủ</option><option value="other">Nơi khác</option><option value="missing">Chưa ghi</option></select></label><button type="button" id="reset" class="text" hidden>Bỏ lọc</button></div></form><div id="matches"><p role="status" id="result"></p><div id="rows"></div></div>',{pantryMode:true});
 $('#query').value=query;$('#storage').value=storage;on('newPaper',()=>go('mau-06'));
 function refresh(){
  query=$('#query').value;storage=$('#storage').value;$('#reset').hidden=!query&&storage==='all'&&group==='all';
  const key=query.trim().toLocaleLowerCase('vi');const filtered=rows.filter(r=>matches(r,group)&&(storage==='all'||storage==='missing'&&!r.place||r.place===storage)&&[r.name,r.alias,r.id].join(' ').toLocaleLowerCase('vi').includes(key));
  const stats=Object.entries(groups).map(([k,v])=>'<button type="button" data-group="'+k+'" aria-pressed="'+(k===group)+'"><b>'+rows.filter(r=>matches(r,k)).length+'</b> '+v+'</button>').join('');
  $('#rows').innerHTML='<p class="scope">'+rows.length+' gói mẫu · Nhóm lọc có thể trùng.</p><div class="stats">'+stats+'</div><ul>'+filtered.map(listCard).join('')+'</ul>';
  $('#result').textContent='Kết quả lọc · '+filtered.length+' gói'+(!filtered.length?' · Thử bỏ lọc hoặc nhập mã mẫu.':'');
  main.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{const k=el.dataset.group;group=group===k?'all':k;refresh();main.querySelector('[data-group="'+k+'"]')?.focus({preventScroll:true})});
  main.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>go('mau-'+el.dataset.open.slice(-2)));
 }
 $('#find').onsubmit=e=>{e.preventDefault();refresh()};$('#query').oninput=refresh;$('#storage').onchange=refresh;on('reset',()=>{group='all';$('#query').value='';$('#storage').value='all';refresh();$('#query').focus()});refresh()
}
function detail(){
 clean();route='detail';const r=row();if(!r)return activate();
 const data='<div class="bag">'+packageIdentity(r,false)+'<p class="packExpiry">HSD trên bao bì <b>'+esc(r.expiry||'Chưa ghi')+'</b></p></div>';
 const state=r.saved?'<p class="state">Đã ghi màu mẫu</p><div class="reading"><i style="background:'+r.saved.hex+'"></i><div><strong>'+esc(colour(r.saved))+'</strong><br>'+esc(recordSource(r.saved))+'</div></div><p id="savedTime">'+esc(r.saved.time)+'</p>': '<p class="state">Chưa đọc màu giấy</p>'+btn('read','Đọc ô đổi màu','primary');
 layout(r.name,data+state+btn('back','Về tủ',r.saved?'primary':'text')+(r.saved?'<p class="resultLimit">Đối chiếu nơi cất và hạn trên bao bì. '+safety+'</p>':'<p class="resultLimit">Đối chiếu mã trên giấy với mã trên phiếu.</p>'),{identity:r.id,klass:'detailStage'});on('read',choose);on('back',()=>go('tu'));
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
 const c=document.createElement('canvas');c.width=320;c.height=220;const x=c.getContext('2d');x.fillStyle='#f8f6ee';x.fillRect(0,0,320,220);x.fillStyle='#fff';x.fillRect(34,55,252,110);x.strokeStyle='#bbb7aa';x.lineWidth=2;x.strokeRect(34,55,252,110);x.fillStyle='#9861B1';x.beginPath();x.arc(160,110,48,0,Math.PI*2);x.fill();x.fillStyle='#334b3d';x.font='14px sans-serif';x.fillText('Minh họa giấy thử · không phải ảnh đo',14,25);aim(c,320,220,'sample')
}
function aim(src,w,h,source){
 if(!w||!h)return alert('Ảnh chưa sẵn sàng.');
 const c=document.createElement('canvas'),s=Math.min(1,1200/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0,c.width,c.height);
 clean();route='aim';photo=c;paper('Chọn ô đổi màu','<p class="guide">Chạm giữa ô màu, tránh viền. '+(source==='sample'?'Ảnh minh họa, không phải phép đo.':'Ảnh không tải lên.')+'</p><div id="aim" tabindex="0" aria-label="Vùng ảnh, dùng phím mũi tên để dịch vùng chọn"><i class="ring" hidden></i></div><p role="status" id="observed">Chưa chọn vùng màu.</p>'+btn('use','Xem lại màu','primary')+'<div class="row">'+btn('again','Đổi ảnh')+btn('abort','Quay lại','text')+'</div>');
 const aimEl=$('#aim');aimEl.prepend(c);const ring=aimEl.querySelector('.ring');let x=.5,y=.5;$('#use').disabled=true;
 function sample(){const radius=Math.max(4,Math.round(Math.min(c.width,c.height)*.025));let cx=Math.round(x*c.width),cy=Math.round(y*c.height);cx=Math.max(radius,Math.min(c.width-radius,cx));cy=Math.max(radius,Math.min(c.height-radius,cy));x=cx/c.width;y=cy/c.height;ring.hidden=false;ring.style.left=x*100+'%';ring.style.top=y*100+'%';let data;try{data=extractColor(ctx.getImageData(cx-radius,cy-radius,radius*2,radius*2).data)}catch{data={error:'Vùng ảnh quá nhỏ. Chọn ảnh khác.'}}candidate=data.hex?{hex:data.hex,source}:null;$('#use').disabled=!candidate;$('#observed').textContent=candidate?hueFamily(candidate.hex):data.error}
 c.onclick=e=>{const box=c.getBoundingClientRect();x=(e.clientX-box.left)/box.width;y=(e.clientY-box.top)/box.height;sample()};aimEl.onkeydown=e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;e.preventDefault();if(e.key==='ArrowUp')y-=.025;if(e.key==='ArrowDown')y+=.025;if(e.key==='ArrowLeft')x-=.025;if(e.key==='ArrowRight')x+=.025;sample()};
 on('use',()=>{if(candidate)review(candidate)});on('again',choose);on('abort',choiceBack);function choiceBack(){choose()}
}
function review(result){
 clean();route='review';const r=row();if(!r||r.saved)return detail();
 const name=result.source==='manual'?names[tones.indexOf(result.hex.toLowerCase())]:hueFamily(result.hex);
 paper('Xem lại màu','<div class="reading"><i style="background:'+result.hex+'"></i><div><strong>'+esc(name)+'</strong><br>'+esc(result.source==='manual'?'Bạn tự chọn':result.source==='sample'?'Từ ảnh minh họa':'Từ ảnh bạn chọn')+'</div></div><p class="note">Chỉ lưu một lần, không thể sửa trong lượt trải nghiệm này. '+safety+'</p>'+btn('seal','Chốt màu mô phỏng','primary')+'<div class="row">'+btn('again','Chọn lại')+btn('abort','Quay lại','text')+'</div>');
 on('seal',()=>{if(row()===r&&!r.saved){r.saved={hex:result.hex,source:result.source,time:'Lưu mô phỏng lúc '+stamp()};detail()}});on('again',choose);on('abort',detail)
}
window.addEventListener('popstate',rebase);window.addEventListener('pagehide',clean);document.addEventListener('visibilitychange',()=>{if(document.hidden&&route==='camera'){clean();choose(true)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&['choose','manual','camera','aim','review'].includes(route)){e.preventDefault();detail()}});
rebase();
