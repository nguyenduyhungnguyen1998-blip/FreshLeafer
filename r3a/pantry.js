import {decisionView} from './calendar.js'
import {taskFor} from './task.mjs'
import {savedTime,awaitingSeal} from './paper.js'
import {hueFamily,names,tones} from './reader.mjs'

const task=(row,day)=>taskFor(decisionView,row,day)
const blank=()=>({query:'',status:'all',storage:'all'})
const labels={label:'Xem hạn',storage:'Xem chỗ cất',unread:'Chưa đọc',saved:'Đã lưu màu'}
const readingState=(row,epoch)=>awaitingSeal(row.first_serial,epoch,row.observation)?'Chờ xác nhận lưu màu':row.observation?'Đã lưu màu':'Chưa đọc màu'
const date=s=>s?s.split('-').reverse().join('/'):'Chưa ghi'
const status=t=>t.expiry===null?'Chưa ghi hạn':t.expiry<0?'Đã qua hạn':t.expiry===0?'Đến hạn hôm nay':date(t.labelDate)
export function pantryUI({main,$,esc,send,layout,move,openPage,verifySession,current,changed}){
 let epoch='',filter=blank(),anchor='',offset=0,seq=0,timer
 function stop(){++seq;clearTimeout(timer);main.classList.remove('pantry')}
 function clear(){stop();epoch='';filter=blank();anchor='';offset=0}
 function accept(value){
  const rotated=!!epoch&&epoch!==value
  if(rotated)clear()
  epoch=value
  return rotated
 }
 async function read(query,user,live){
  const data=await send('/pantry',query)
  if(!live())return
  if(data.epoch!==user.epoch){changed();return}
  if(!await verifySession(user,live)||!live())return
  return data
 }
 function detail(row,day){
  const t=task(row,day)
  const message=t.label?status(t):t.storage?t.location:t.unread&&awaitingSeal(row.first_serial,epoch)?'':readingState(row,epoch)
  return '<section class="priority"><b>'+(t.priority<2?t.action:t.location)+'</b>'+(message?' · '+message:'')+
   '<br>Đối chiếu mã trên giấy với mã trên phiếu.</section>'
 }
 function rowHTML(row,day){
  const t=task(row,day),o=t.observed
  const name=esc(row.name),alias=esc(row.alias),code=esc(row.first_serial)
  const action='Mở phiếu',state=readingState(row,epoch)
  return '<li><div><h2>'+name+(row.grams?' · '+esc(row.grams)+' g':'')+'</h2>'+
   (alias?'<b>'+alias+'</b>':'')+'<code>'+code+'</code>'+
   '<p>'+t.location+(row.shop?' · '+esc(row.shop):'')+(row.bought?' · Mua '+date(row.bought):'')+'</p>'+
   '<p class="labelDay">HSD trên bao bì · '+status(t)+(t.label?' · '+date(row.expiry):'')+'</p>'+
   (o?'<p class="pantryTone"><i></i>'+esc(o.source==='manual'?names[tones.indexOf(o.hex.toLowerCase())]:hueFamily(o.hex))+' · '+(o.source==='manual'?'Bạn tự chọn':'Từ ảnh')+'<br>'+esc(savedTime(o.saved_at))+'</p>':'<span class="unread">'+state+'</span>')+
   (t.priority<2?'<p>'+t.action+'</p>':'')+'</div>'+
   '<button type="button" data-open="'+code+'" aria-label="'+action+' · '+name+' · '+code+'">'+action+'</button></li>'
 }
 function show(user){
  layout('start','Việc cần làm',`<button class="primary" id="newPaper">Mở giấy thử</button>
   <form id="find" autocomplete="off"><label>Tìm trong tủ<input type="search" maxlength="96" placeholder="Tên, biệt danh hoặc cả mã D1" id="query"></label>
    <input type="hidden" id="status">
    <div class="filters"><label><select aria-label="Bảo quản" id="storage"><option value="all">Mọi nơi cất</option><option value="cool">Ngăn mát</option><option value="frozen">Ngăn đông</option><option value="room">Nhiệt độ phòng</option><option value="other">Nơi khác</option><option value="missing">Chưa ghi</option></select></label>
    <button type="button" id="reset" class="text">Bỏ lọc</button></div></form>
    <div id="matches"></div>`)
  main.classList.add('pantry')
  const g=current(),box=$('#matches')
  // The household and role are private too. Reuse them only after this list's fence.
  const label=$('.bar span'),identity=[...label.childNodes]
  $('#newPaper').onclick=()=>move('/',{scan:true})
  for(const [k,v] of Object.entries(filter))$('#'+k).value=v
  function refresh(delay=0,restore=false,focusGroup=null){
   clearTimeout(timer)
   const ticket=++seq,live=()=>ticket===seq&&g===current()&&!document.hidden&&box.isConnected
   filter=Object.fromEntries(Object.keys(filter).map(k=>[k,$('#'+k).value]))
   if(!restore){anchor='';offset=0}
   $('#reset').hidden=!filter.query&&filter.status==='all'&&filter.storage==='all'
   label.replaceChildren()
   box.innerHTML='<p role="status">Đang xem tủ…</p>'
   timer=setTimeout(async()=>{
    try{
     const data=await read(filter,user,live)
     if(!data||!live())return
     label.replaceChildren(...identity)
     const {items,counts,total_household:total,matched_total:n,returned,has_more}=data
     if(!total){box.innerHTML='<h2>Tủ nhà mình còn trống</h2><p>'+(user.role==='viewer'?'Khi gia đình thêm món, bạn sẽ thấy phiếu ở đây.':'Chọn “Mở giấy thử” để gắn giấy với món đầu tiên.')+'</p>';return}
     const stats=Object.entries(labels).map(([k,v])=>'<button type="button" data-group="'+k+'" aria-pressed="'+(filter.status===k)+'"><b>'+counts[k]+'</b> '+v+'</button>').join('')
     box.innerHTML='<div class="stats">'+stats+'</div><p>Cả nhà · '+total+' món. Các nhóm có thể trùng nhau.</p>'+
      '<p role="status">'+(!n?'Không tìm thấy món. Thử bỏ bộ lọc hoặc nhập đủ mã trên giấy.':has_more?'Đang hiện '+returned+' trong '+n+' món. Tìm cụ thể hơn để thu gọn danh sách.':'Tìm thấy '+n+' món')+'</p>'+
      '<ul>'+items.map(r=>rowHTML(r,data.day)).join('')+'</ul>'
     box.querySelectorAll('[data-group]').forEach(b=>{
      if(!restore&&focusGroup===b.dataset.group)b.focus({preventScroll:true})
      b.onclick=()=>{
       $('#status').value=filter.status===b.dataset.group?'all':b.dataset.group
       refresh(0,false,b.dataset.group)
      }
     })
     box.querySelectorAll('[data-open]').forEach((button,i)=>{
      const chip=button.parentElement.querySelector('i')
      if(chip)chip.style.backgroundColor=items[i].observation.hex
      button.onclick=()=>{
       anchor=button.dataset.open;offset=scrollY
       move('/r2/v1/'+anchor,{fromPantry:true})
      }
      if(restore&&anchor===button.dataset.open){button.focus({preventScroll:true});scrollTo(0,offset)}
     })
    }catch(e){
     if(!live())return
     if(['401','403','400'].includes(e.message))return changed()
     box.innerHTML='<p>Chưa mở được tủ. Kiểm tra kết nối rồi thử lại.</p><button id="again">Thử lại</button>'
     $('#again').onclick=openPage
    }
   },delay)
  }
  $('#query').oninput=()=>refresh(180)
  $('#find').onsubmit=e=>{e.preventDefault();refresh()}
  $('#storage').onchange=()=>refresh()
  $('#reset').onclick=()=>{for(const [k,v] of Object.entries(blank()))$('#'+k).value=v;$('#query').focus();refresh()}
  refresh(0,true)
 }
 return {show,clear,stop,accept,read,detail}
}
