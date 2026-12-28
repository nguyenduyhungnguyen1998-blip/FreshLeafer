"""Auth and scoped roster only. Preserve #34's session rotation and freshness checks."""
from .build import edit,span

CALLBACK = """const takeCallback=(()=>{
 let value=null
 if(location.pathname==='/auth/callback'){
  const q=new URLSearchParams(location.search)
  value=location.hash?{}:{state:q.get('state'),code:q.get('code')}
  history.replaceState(null,'','/')
 }
 return ()=>{const result=value;value=null;return result}
})()
"""
RESUME = """   const reply=takeCallback()
   if(reply){
    const result=await send('/auth/finish',reply)
    if(g!==generation)return
    purge();csrf=result.csrf
    family.resume(result.invitation)
    history.replaceState(null,'',result.destination)
    return openPage()
   }
"""


def adapt(files):
    for key in ('/','/invite'):
        mime,html=files[key]
        files[key]=mime,edit(html.decode(),'const takeInvitation=',CALLBACK+'const takeInvitation=').encode()
    mime,page=files['/page.js']
    s=edit(page.decode(),"'https://r2.example.invalid'",'location.origin')
    s=span(s,' const people=',' const places=')
    s=edit(s,' if(family)Object.assign(people,family.people)','')
    s=span(s,'  const top=family?', '  main.innerHTML=\'<div class="bar"', '  const top=family.title(user,stage)\n')
    s=edit(s,"household({main,$,layout","household({esc,main,$,layout")
    s=edit(s,"'/login','/logout'","'/auth/finish','/logout'")
    s=edit(s,"'Vào tủ · Đăng nhập thử'","'Vào tủ · Đăng nhập'")
    s=span(s,"  layout('login',","  family?.loginCopy()", """  layout('login',sid?'Đăng nhập để mở giấy thử này':'Đăng nhập',
   '<p>Mã trên giấy sẽ được giữ nguyên.</p><form id="login"><button class="primary">Đăng nhập</button></form>'+backButton())
  $('#back').onclick=back
""")
    s=edit(s,"""    const result=await send('/login',{persona:$('select').value})
    if(g!==generation)return
    purge();csrf=result.csrf
    notifyLegacy()
    openPage()""","""    const result=await send('/auth/start',{serial:sid,invite:family.pendingInvite()})
    if(g===generation)location.assign(result.authorize)""")
    s=edit(s,'   csrf=init.csrf\n','   csrf=init.csrf\n'+RESUME)
    files['/page.js']=mime,s.encode()
    mime,f=files['/family.js']
    s=span(f.decode(),'const names=','const roles=')
    s=edit(s,"const home=id=>id===1?'Nhà Lá':'Nhà Sen'","const home=id=>'Nhà '+Number(id)")
    s=edit(s,'household({main,$','household({esc,main,$')
    s=span(s,' const people=', ' const post=')
    s=edit(s,"names[u.actor]","'Thành viên '+Number(u.actor)")
    s=edit(s,"'Tài khoản thử · '+names[guest]","'Thành viên '+Number(guest)")
    s=edit(s,"'Đăng nhập thử'","'Đăng nhập'")
    s=edit(s,'Chọn đúng người được mời để xem lời mời. Đây là tài khoản thử.','Đăng nhập đúng tài khoản được mời.')
    s=edit(s,'Chỉ dùng tài khoản và món ăn giả định.','Chỉ dùng tài khoản đã được cấp quyền.')
    # Scope names to the checked roster's closures. Never retain a global directory.
    s=edit(s,' function list(data){',""" function list(data){
  const names=Object.fromEntries(Object.entries(data.labels).map(([k,v])=>[k,esc(v)]))""")
    s=edit(s,'()=>create(data)','()=>create(data,names)')
    s=edit(s,'function create(data)','function create(data,names)')
    s=edit(s,'()=>confirm(item,isMember)','()=>confirm(item,isMember,names)')
    s=edit(s,'function confirm(item,isMember)','function confirm(item,isMember,names)')
    s=edit(s,"role:role.value},$('#issue'))","role:role.value},$('#issue'),names)")
    s=edit(s,'function submitOwner(action,fields,button)','function submitOwner(action,fields,button,names)')
    s=edit(s,"button.textContent+' · '+names[item.person]","button.textContent+' · '+data.labels[item.person]")
    s=edit(s,'[6,7,1,2,3,4,5].filter','data.contacts.filter')
    s=edit(s,'Người nhận thử','Người nhận')
    s=edit(s,'return {people,title,','return {pendingInvite:()=>invite,resume:value=>{invite=value},title,')
    files['/family.js']=mime,s.encode()
