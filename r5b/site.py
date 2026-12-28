"""Opt-in presentation on top of the exact R5a HTTPS loopback composition."""
from hashlib import sha256
from pathlib import Path
from r3b1.site import local_site as ram_site
from r5a.site import present as pantry

HERE = Path(__file__).parent
PINS = {
    '/page.js': 'bba27cb85468fb31da5d45b2a638cb706fda2583f8568770e24def6e7228a075',
    '/paper.js': '5b1ea78422e01b04f7b9f1c39e84264c7c41943334580d74acbdf5f02cf5275f',
    '/app.css': 'd04078eb00de1fb78fbc96c01d6158d5078c5dbd833c4a4e7e5daf397165975b',
}


def present(files):
    pantry(files)
    for path,expected in PINS.items():
        if sha256(files[path][1]).hexdigest()!=expected:
            raise ValueError('Review R5b composition: '+path)

    def edit(path,old,new):
        mime,raw=files[path]
        if raw.count(old.encode())!=1:
            raise ValueError('Review R5b attachment: '+path)
        files[path]=mime,raw.replace(old.encode(),new.encode())

    page='/page.js'
    paper='/paper.js'
    # Move the existing decorated control, retaining the original click handler.
    edit(page,'family?.decorate(stage,user)',"""family?.decorate(stage,user)
  if(stage==='start'&&$('#signIn')&&$('#manual')){
   const login=$('#signIn')
   login.textContent='Vào tủ · Đăng nhập thử'
   $('.bar').append(login)
  }""")
    edit(page,"layout('login','Chọn tài khoản thử'",
         "layout('login',sid?'Đăng nhập thử để mở giấy thử này':'Chọn tài khoản thử'")
    edit(page,"$('h1').insertAdjacentHTML('afterend',priority)",
         "$('.bag').insertAdjacentHTML('afterend',priority)")
    edit(page,"function details(data){","function details(data,summary=false){")
    edit(page,"   let value=data[k]","""   if(summary&&(!data[k]||['name','alias','grams','expiry'].includes(k)))return ''
   let value=data[k]""")
    edit(paper," const intro='<p class=\"dish\">'+name+'</p>'",""" const {alias,grams,expiry}=info.food
 const mark=[esc(alias),grams?esc(grams)+' g':''].filter(Boolean).join(' · ')
 const intro='<p class="dish">'+name+(mark?' · '+mark:'')+'</p>'
 const bag='<div class="bag">'+(mark?'<b>'+mark+'</b>':'')+
  '<p>HSD trên bao bì · '+(expiry?esc(expiry.split('-').reverse().join('/')):'Chưa ghi')+'</p></div>'
 const more=details(info.food,true)
 const rest=more==='<dl></dl>'?'':'<details><summary>Thông tin gói</summary>'+more+'</details>'""")
    edit(paper,"layout('summary',name,'<p role=", "layout('summary',name,bag+'<p role=")
    edit(paper,"    details(info.food)+btn","    rest+btn")
    edit(paper,"name,state+details(info.food)+btn","name,bag+state+rest+btn")
    edit(paper," function choose(){"," function choose(denied=false){")
    edit(paper,"  $('#shoot').onclick=camera","""  if(denied===true){
   const pick=$('#choose'),shoot=$('#shoot')
   pick.className='primary'
   shoot.className=''
   shoot.textContent='Thử mở lại camera'
   shoot.before(pick)
   $('.stack').before($('[role=alert]'))
   $('article .dish + p').remove()
  }
  $('#shoot').onclick=camera""")
    edit(paper,"if(alive()){choose();note('Chưa mở được camera.", "if(alive()){choose(true);note('Chưa mở được camera.")
    edit(paper,"screen('Màu giấy ghi nhận',color(value)", "screen('Xem lại màu',color(value)")
    edit(paper,"btn('seal','Lưu màu giấy thử'", "btn('seal','Chốt màu'")
    edit(paper, "Chỉ lưu một lần, không thể sửa. '+limit+'</p>",
         "Chỉ lưu một lần, không thể sửa. Màu không cho biết độ tươi hay an toàn.</p>")
    css,style=files['/app.css']
    files['/app.css']=css,style+b'\n'+(HERE/'paper.css').read_bytes()


def local_site(backend):
    return ram_site(backend,extend=present)
