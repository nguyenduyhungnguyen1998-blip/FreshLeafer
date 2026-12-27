// Disposable composition only. An offline signal alone is not a failed transport.
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(' ')===keys
const stamp=()=>[Date.now(),performance.now()]
function valid(x,epoch){
 if(!shape(x,'day duration_ms epoch has_more issued_at items returned total_household')||
    x.epoch!==epoch||!Number.isInteger(x.duration_ms)||x.duration_ms<1||x.duration_ms>300000||
    !Number.isFinite(Date.parse(x.issued_at))||new Date(Date.parse(x.issued_at)+25200000).toISOString().slice(0,10)!==x.day||
    !Number.isSafeInteger(x.total_household)||x.total_household<1||x.returned!==Math.min(x.total_household,100)||
    x.has_more!==(x.total_household>100)||!Array.isArray(x.items)||x.items.length!==x.returned)return false
 const seen=new Set()
 return x.items.every(r=>{
  if(!shape(r,'alias bought expiry first_serial grams name observation place shop')||
    ![r.name,r.first_serial,r.shop,r.alias,r.place].every(s=>typeof s==='string')||
    !r.name||!/^D1[A-Z0-9-]+$/.test(r.first_serial)||seen.has(r.first_serial)||
    !['','room','cool','frozen','other'].includes(r.place)||
    ![r.bought,r.expiry].every(s=>s===null||/^\d{4}-\d\d-\d\d$/.test(s))||
    !(r.grams===null||Number.isInteger(r.grams)))return false
  seen.add(r.first_serial)
  const o=r.observation
  return o===null||shape(o,'hex saved_at source')&&['manual','photo'].includes(o.source)&&
   /^#[\da-f]{6}$/i.test(o.hex)&&Number.isFinite(Date.parse(o.saved_at))
 })
}

export function temporaryView({main,$,send,verifySession,changed,openPage,rowHTML}){
 let version=0,lease,slot,phase='',timer,probe,frame
 function clear(){
  ++version
  lease=null;phase=''
  cancelAnimationFrame(frame);clearTimeout(timer);probe?.abort();probe=null
  slot?.remove();slot=null
 }
 function alive(){
  if(!lease||document.hidden)return false
  const [w,m]=stamp(),[w0,m0]=lease.start
  const wall=w-w0,elapsed=m-m0
  if(!Number.isFinite(wall+elapsed)||w<lease.last[0]||m<lease.last[1]||
    Math.abs(wall-elapsed)>1000||m-lease.last[1]>3000)return false
  lease.last=[w,m]
  return Math.max(wall,elapsed)<lease.data.duration_ms
 }
 function screen(title,content){
  main.innerHTML='<article><h1 tabindex="-1"></h1>'+content+'</article>'
  $('h1').textContent=title
  $('h1').focus({preventScroll:true});scrollTo(0,0)
 }
 function neutral(){
  clear();phase='closed'
  const online=navigator.onLine
  screen(online?'Bản tạm không còn khả dụng':'Kết nối mạng để mở lại tủ',
   '<p>'+(online?'Kiểm tra lại quyền xem tủ.':'Không thể mở thêm mã giấy khi chưa có mạng.')+
   '</p><button id="recheck">'+(online?'Mở lại tủ':'Thử kết nối lại')+'</button>')
  $('#recheck').onclick=openPage
 }
 function guard(){
  if(!alive()){neutral();return false}
  return true
 }
 function watch(){
  if(!guard())return
  if(navigator.onLine&&phase!=='ready'){clear();openPage();return}
  frame=requestAnimationFrame(watch)
 }
 function tick(){
  if(!guard())return
  const [w,m]=lease.last
  timer=setTimeout(tick,Math.min(500,lease.data.duration_ms-Math.max(w-lease.start[0],m-lease.start[1])))
 }
 function render(index=-1){
  if(!guard()||navigator.onLine||!['offer','list','detail'].includes(phase))return
  const {issued_at,items,day,returned,total_household}=lease.data
  const detail=index>=0,rows=detail?[items[index]]:items
  if(!rows[0])return neutral()
  const time=new Date(Date.parse(issued_at)+25200000).toISOString()
  const title='Đang mất mạng · Chỉ xem'
  const html='<p>Bản cập nhật lúc '+time.slice(11,16)+', '+day.slice(8)+'/'+day.slice(5,7)+
   '/'+day.slice(0,4)+' · '+returned+'/'+total_household+' món'+
   (returned<total_household?' · Chỉ một phần tủ':'')+'</p><button id="leave">'+(detail?'Về danh sách':'Đóng bản tạm')+
   '</button><ul>'+rows.map(r=>rowHTML(r,day,true)).join('')+'</ul>'
  if(!guard())return
  phase=detail?'detail':'list'
  screen(title,html)
  $('#leave').onclick=()=>detail?render():neutral()
  main.querySelectorAll('li').forEach((li,i)=>{
   const swatch=li.querySelector('i')
   if(swatch)swatch.style.backgroundColor=rows[i].observation.hex
   const button=li.querySelector('button')
   if(detail){
    button.remove()
    li.insertAdjacentHTML('beforeend','<p>Đối chiếu mã trên giấy. Màu ghi nhận không cho biết hạn dùng hay món có an toàn để ăn.</p>')
   }else button.onclick=()=>render(i)
  })
 }
 async function lost(){
  if(!phase||phase==='closed'||navigator.onLine)return
  if(phase!=='ready'||!alive())return neutral()
  phase='checking'
  screen('Đang kiểm tra kết nối…','')
  const id=version,controller=probe=new AbortController()
  const deadline=setTimeout(()=>controller.abort(),2000)
  try{
   await fetch('/brand.svg',{cache:'no-store',credentials:'omit',redirect:'manual',signal:controller.signal})
   if(id===version)neutral()
  }catch(e){
   if(id!==version)return
   if(e.name!=='TypeError'||controller.signal.aborted||navigator.onLine||!alive())return neutral()
   phase='offer'
   screen('Chưa kết nối được · Chỉ xem','<p>Thay đổi ở nhà có thể chưa đến.</p><button class="primary" id="reveal">Xem bản đã đồng bộ</button><button id="discard">Đóng bản tạm</button>')
   $('#reveal').onclick=()=>render()
   $('#discard').onclick=neutral
  }finally{clearTimeout(deadline)}
 }
 function attach(user,live,box){
  if(!navigator.onLine)return neutral()
  phase='available'
  slot=document.createElement('div')
  slot.innerHTML='<p>Chỉ xem trên tab này tối đa 5 phút. Khi mất mạng, thay đổi ở nhà hoặc việc thu hồi quyền có thể chưa đến. Rời tủ sẽ xóa bản tạm.</p><button id="keep">Giữ bản tạm khi mất mạng</button>'
  box.before(slot)
  const button=$('#keep'),id=version
  button.onclick=async()=>{
   const ok=()=>id===version&&live()&&navigator.onLine
   if(!ok()||phase!=='available')return
   phase='loading';button.disabled=true
   // No old household header, rows or search terms while a lease is in flight.
   box.replaceChildren()
   slot.innerHTML='<p role="status">Đang kiểm tra quyền xem tủ…</p><button id="cancelKeep">Hủy và về tủ</button>'
   main.replaceChildren(slot,box)
   $('#cancelKeep').onclick=openPage
   const start=stamp()
   try{
    const data=await send('/pantry',{snapshot:true,epoch:user.epoch})
    if(!ok())return
    if(!valid(data,user.epoch))return changed()
    if(!await verifySession(user,ok)||!ok())return
    lease={start,last:start,data}
    if(!guard())return
    phase='ready'
    slot.innerHTML='<p role="status">Đã giữ '+data.returned+'/'+data.total_household+' món'+(data.has_more?' (chỉ một phần tủ)':'')+' trên tab này, tối đa 5 phút. Giữ trang này mở. Khi mất mạng, bạn có thể chọn xem bản tạm.</p><button id="drop">Xóa bản tạm và về tủ</button>'
    $('#drop').onclick=openPage
    tick();watch()
   }catch{if(id===version)neutral()}
  }
 }
 addEventListener('offline',lost)
 addEventListener('online',()=>{if(phase){clear();openPage()}})
 addEventListener('pagehide',clear,true)
 addEventListener('keydown',e=>{
  if(e.key==='Escape'&&['detail','list','offer'].includes(phase)){
   e.stopImmediatePropagation()
   if(phase==='detail')render()
   else neutral()
  }
 },true)
 for(const event of ['focus','click','keydown','visibilitychange','freeze','pointerdown']){
  document.addEventListener(event,e=>{
   if(lease&&(event==='freeze'||!alive())){
    if(event!=='visibilitychange'){e.stopImmediatePropagation();e.preventDefault()}neutral()
   }
  },true)
 }
 return {clear,attach}
}
