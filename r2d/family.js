const names=['','Mai','Lan','Minh','An','Bảo','Hà','Tuấn']
const roles={owner:'Chủ hộ',editor:'Cùng quản lý',viewer:'Chỉ xem'}
const home=id=>id===1?'Nhà Lá':'Nhà Sen'
const hint=role=>role==='editor'?'Được xem món, kích hoạt giấy và lưu màu.':'Được xem món và màu đã lưu.'
const invalid='Không mở được lời mời. Nếu liên kết không còn hiệu lực, hãy xin lời mời mới.'
const expires=value=>new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value))

export function household({main,$,layout,send,btn,note,current,who,openPage,logout,choose,rotate}){
 let invite=takeInvitation(),guest=0,memberSeen=false,op=null,joinAttempt=false
 const people=Object.fromEntries(['mai','lan','minh','an','bao','ha','tuan'].map((key,i)=>[key,names[i+1]]))
 const post=(action,data={})=>send('/family/'+action,data)
 const text=(id,label)=>btn(id,label,'text')
 const primary=(id,label)=>btn(id,label,'primary')
 function reset(){invite=null;op=null;guest=0;memberSeen=false;joinAttempt=false}
 function screen(title,html){
  layout('family',title,html)
  const g=current(),route=location.href
  return ()=>g===current()&&route===location.href&&!document.hidden
 }
 function title(u,stage){
  if(invite!==null&&u&&stage==='family')return 'Lời mời gia đình'
  if(u)return home(u.house)+' · '+names[u.actor]
  if(guest)return 'Tài khoản thử · '+names[guest]
  return invite!==null?'Lời mời gia đình':stage==='family'?'Gia đình':'Giấy thử màu'
 }
 function decorate(stage,u){
  main.classList.toggle('kin',stage==='family'||(stage==='login'&&invite!==null))
  if(!u&&guest&&stage==='family'){
   $('.bar').insertAdjacentHTML('beforeend',text('logout','Đăng xuất'))
   $('#logout').onclick=logout
  }
  if(stage==='start'&&!u){
   $('article').insertAdjacentHTML('beforeend',text('signIn','Đăng nhập thử'))
   $('#signIn').onclick=choose
  }
  if(!u||!['start','summary','viewer','edit'].includes(stage))return
  $('.bar span').insertAdjacentHTML('beforeend','<small>'+roles[u.role]+'</small>')
  $('.bar span').after(Object.assign(document.createElement('button'),{id:'family',textContent:'Gia đình',className:'text'}))
  $('#family').onclick=()=>{
   history.pushState({family:true},'',location.pathname)
   openPage()
  }
 }
 function loginCopy(){
  if(invite!==null){
   $('article p').textContent='Chọn đúng người được mời để xem lời mời. Đây là tài khoản thử.'
   $('#back').textContent='Bỏ qua'
  }else if(location.pathname==='/'){
   $('article p').textContent='Chỉ dùng tài khoản và món ăn giả định.'
   $('#back').textContent='Quay lại'
  }
 }
 function leave(){
  invite=null;op=null;joinAttempt=false
  if(history.state?.family)history.back()
  else openPage()
 }
 function back(stage){
  if(stage==='family'||(stage==='login'&&location.pathname==='/')){
   if(stage==='family'&&guest&&invite===null)return false
   leave();return true
  }
  return false
 }
 function problem(message){
  const signedIn=Boolean(who()||guest)
  const guide='Sau khi đăng xuất, mở lại liên kết đã nhận và đăng nhập đúng tài khoản.'
  screen('Kiểm tra lời mời','<p>'+message+'</p>'+(signedIn?
   '<p>'+guide+'</p>'+text('dismiss','Đóng'):primary('dismiss','Đóng')))
  if(signedIn){
   // Move the existing sign-out action so there is one keyboard target.
   const signOut=$('#logout')
   signOut.className='primary'
   $('#dismiss').before(signOut)
   $('.bar span').textContent='Lời mời gia đình'
  }
  $('#dismiss').onclick=leave
 }
 function revoked(){
  reset()
  screen('Bạn không còn quyền mở tủ này','<p>Hãy nhờ chủ hộ gửi lời mời mới nếu bạn cần vào lại.</p>'+primary('safe','Về trang mở giấy'))
  $('#safe').onclick=logout
 }
 async function anonymous(g){
  if(memberSeen){revoked();return true}
  try{
   const result=await post('guest')
   if(g!==current())return true
   guest=result.guest
  }catch(e){
   if(g!==current())return true
   if(e.message!=='400'){
    screen('Chưa có kết nối',primary('retry','Thử lại'))
    $('#retry').onclick=openPage
    return true
   }
   guest=0
   if(invite===null)return false
   choose();return true
  }
  if(invite===null){
   screen('Chưa tham gia gia đình','<p>Hãy mở liên kết chủ hộ gửi cho bạn để xem lời mời.</p>')
   return true
  }
  if(!invite){problem(invalid);return true}
  try{
   const preview=await post('preview',{invite})
   const check=await post('guest')
   if(g!==current())return true
   if(check.guest!==guest)throw Error('400')
   previewInvite(preview)
  }catch(e){
   if(g!==current())return true
   if(e.message==='400')problem(invalid)
   else{
    screen('Chưa xem được lời mời',primary('retry','Thử lại')+text('dismiss','Bỏ qua'))
    $('#retry').onclick=openPage
    $('#dismiss').onclick=leave
   }
  }
  return true
 }
 function previewInvite(data){
  const live=screen('Tham gia '+home(data.home)+'?','<p class="badge">'+roles[data.role]+'</p><p>'+hint(data.role)+
   '</p><p>Dùng lời mời trước '+expires(data.expires)+' (giờ Việt Nam).</p>'+
   primary('accept','Tham gia gia đình')+text('dismiss','Để sau'))
  $('#dismiss').onclick=leave
  $('#accept').onclick=async()=>{
   const button=$('#accept')
   if(button.disabled)return
   button.disabled=true;button.textContent='Đang tham gia…'
   if(!op)op=crypto.randomUUID()
   joinAttempt={actor:guest,home:data.home,role:data.role}
   try{
    const result=await post('accept',{invite,op})
    if(!live())return
    if(!result.joined||!result.csrf)throw Error()
    rotate(result.csrf)
    openPage()
   }catch(e){
    if(!live())return
    if(e.message==='400'){problem(invalid);return}
    screen('Chưa nhận được xác nhận','<p>Kiểm tra lại tài khoản. Nếu đã tham gia, bạn sẽ thấy gia đình của mình.</p>'+
     primary('retry','Kiểm tra lại')+text('dismiss','Để sau'))
    $('#retry').onclick=openPage
    $('#dismiss').onclick=leave
   }
  }
 }
 function member(u){
  memberSeen=true
  if(invite!==null){
   const completed=joinAttempt&&joinAttempt.actor===u.actor&&joinAttempt.home===u.house&&joinAttempt.role===u.role
   guest=0
   if(!completed){problem(invalid);return true}
   invite=null;op=null;joinAttempt=false
   screen('Bạn đã tham gia '+home(u.house),'<p>'+roles[u.role]+' · '+hint(u.role)+'</p>'+primary('continue','Mở giấy thử'))
   $('#continue').onclick=openPage
   return true
  }
  if(!history.state?.family)return false
  if(u.role==='owner')roster(u)
  else{
   screen(home(u.house),'<p class="badge">'+roles[u.role]+'</p><p>'+hint(u.role)+'</p>'+text('return','Quay lại'))
   $('#return').onclick=leave
  }
  return true
 }
 async function roster(u){
  const live=screen('Gia đình','<p role="status">Đang xem danh sách…</p>'+text('return','Quay lại'))
  $('#return').onclick=leave
  try{
   const data=await post('roster')
   const fence=await send('/context',{serial:''})
   if(!live())return
   if(u.epoch!==fence.epoch)return openPage()
   list(data)
  }catch(e){
   if(!live())return
   if(e.message==='400'||e.message==='401')return openPage()
   note('Chưa tải được danh sách. Kiểm tra kết nối rồi mở lại.')
  }
 }
 function list(data){
  const items=[]
  function row(item,isMember){
   const title=names[item.person]
   const detail=roles[item.role]+(isMember?'':' · Đến '+expires(item.expires))
   const label=isMember?'Gỡ':'Thu hồi'
   const index=items.push({item,isMember})-1
   return '<div class="kinRow"><div><b>'+title+'</b><small>'+detail+'</small></div>'+
     (item.role==='owner'?'':text('manage'+index,label))+'</div>'
  }
  screen('Gia đình','<p>'+home(who().house)+' · Chủ hộ</p>'+primary('invite','Mời người nhà')+
   data.members.map(i=>row(i,true)).join('')+
   (data.open.length?'<h2>Đang chờ tham gia</h2>'+data.open.map(i=>row(i,false)).join(''):'')+text('return','Quay lại'))
  $('#return').onclick=leave
  $('#invite').onclick=()=>create(data)
  items.forEach(({item,isMember},i)=>{
   const button=$('#manage'+i)
   if(!button)return
   button.setAttribute('aria-label',button.textContent+' · '+names[item.person])
   button.onclick=()=>confirm(item,isMember)
  })
 }
 function create(data){
  const options=[6,7,1,2,3,4,5].filter(i=>!data.members.some(m=>m.person===i))
   .map(i=>'<option value="'+i+'">'+names[i]+'</option>').join('')
  screen('Mời người nhà','<label>Người nhận thử<select id="person">'+options+'</select></label>'+
   '<label>Quyền trong nhà<select id="permission"><option value="viewer">Chỉ xem</option><option value="editor">Cùng quản lý</option></select></label>'+
   '<p id="rights"></p><p>Liên kết chỉ dùng một lần, trong 15 phút.</p>'+primary('issue','Tạo lời mời')+text('return','Hủy'))
  const role=$('#permission')
  role.onchange=()=>{$('#rights').textContent=hint(role.value)}
  role.onchange()
  $('#return').onclick=openPage
  $('#issue').onclick=()=>submitOwner('issue',{person:Number($('#person').value),role:role.value},$('#issue'))
 }
 function confirm(item,isMember){
  const title=isMember?'Gỡ '+names[item.person]+' khỏi nhà?':'Thu hồi lời mời của '+names[item.person]+'?'
  screen(title,'<p>'+(isMember?'Người này sẽ mất quyền xem tủ. Món và màu đã lưu vẫn còn.':'Liên kết này sẽ không dùng được nữa.')+
   '</p>'+primary('confirmFamily',isMember?'Gỡ khỏi gia đình':'Thu hồi lời mời')+text('return','Hủy'))
  $('#return').onclick=openPage
  $('#confirmFamily').onclick=()=>submitOwner(isMember?'remove':'cancel',{id:item.grant||item.id},$('#confirmFamily'))
 }
 function submitOwner(action,fields,button){
  const payload={...fields,op:crypto.randomUUID()},g=current()
  async function submit(){
   if(button.disabled)return
   button.disabled=true;button.textContent='Đang xử lý…'
   main.querySelectorAll('select').forEach(el=>el.disabled=true)
   try{
    const out=await post(action,payload)
    if(g!==current())return
    if(action!=='issue')return openPage()
    const fence=await send('/context',{serial:''})
    if(g!==current())return
    if(fence.epoch!==who()?.epoch)return openPage()
    if(!out.invite){
     screen('Lời mời đã tạo','<p>Không thể lấy lại liên kết. Hãy thu hồi lời mời này trước khi tạo lời mời khác.</p>'+primary('return','Xem danh sách'))
    }else{
     const live=screen('Đã tạo lời mời','<p>'+names[fields.person]+' · '+roles[fields.role]+'</p><p>Chỉ gửi cho đúng người nhận. Liên kết hết hạn lúc '+expires(out.expires)+'.</p>'+
      primary('copy','Sao chép liên kết')+'<div role="status"></div>'+text('return','Xong'))
     $('#copy').onclick=async()=>{
      const button=$('#copy')
      button.disabled=true
      try{
       await navigator.clipboard.writeText(location.origin+'/invite#'+out.invite)
       if(live()){$('[role=status]').textContent='Đã sao chép liên kết.';button.hidden=true}
       out.invite=null
      }catch{
       if(live()){button.disabled=false;note('Chưa sao chép được. Hãy cho phép sao chép rồi thử lại.')}
      }
     }
    }
    $('#return').onclick=openPage
   }catch(e){
    if(g!==current())return
    if(e.message==='401')return openPage()
    if(e.message==='400'){
     note('Không thực hiện được. Hãy kiểm tra người nhận và quyền của bạn.')
     button.hidden=true
    }else{
     note('Chưa có xác nhận. Bấm lại để kiểm tra cùng yêu cầu.')
     button.disabled=false;button.textContent='Kiểm tra lại'
     button.onclick=submit
    }
   }
  }
  submit()
 }
 return {people,title,decorate,loginCopy,anonymous,member,reset,back}
}
