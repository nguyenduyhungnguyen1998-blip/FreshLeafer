"""Online layout for the disposable #29 composition only."""
from hashlib import sha256
from pathlib import Path
from r3b1.site import local_site as ram_site

BASE = '742172bc0af953db5c22a3ccc48e2eb45d52852ac135fb6e1fa74a212198b7e2'


def present(files):
    mime, source = files['/pantry.js']
    if sha256(source).hexdigest() != BASE:
        raise ValueError('Unexpected composed R3b1 module')
    code = source.decode()

    def replace(old, new):
        nonlocal code
        if code.count(old) != 1:
            raise ValueError('Review R5a presentation attachment')
        code = code.replace(old, new)

    replace("'Việc cần làm'", "'Tủ nhà mình'")
    replace('<label>Tìm trong tủ<input', '<label><input aria-label="Tìm theo tên, biệt danh hoặc cả mã D1"')
    replace('placeholder="Tên, biệt danh hoặc cả mã D1"', 'placeholder="Tên, biệt danh, mã"')
    replace('<div id="matches"></div>', '<div id="matches"><p role="status" id="result"></p><div id="rows"></div></div>')
    replace("box=$('#matches')", "box=$('#rows'),result=$('#result')")
    replace('   label.replaceChildren()', "   result.textContent=''\n   label.replaceChildren()")
    start = "     box.innerHTML='<div class=\"stats\">"
    end = "     box.querySelectorAll('[data-group]')"
    if code.count(start) != 1 or code.count(end) != 1:
        raise ValueError('Review R5a list boundaries')
    replace(code[code.index(start):code.index(end)], """
     box.innerHTML='<p class="scope">Cả nhà · '+total+' món. Các nhóm có thể trùng.</p>'+
      '<div class="stats">'+stats+'</div><ul>'+items.map(r=>rowHTML(r,data.day)).join('')+'</ul>'
     result.textContent='Kết quả lọc · '+n+' món'+(has_more?' · Hiện '+returned+' món đầu':'')
     if(!n)result.textContent+=' · Không tìm thấy món. Thử bỏ lọc hoặc nhập đủ mã trên giấy.'
     // Move the original opt-in and its warning together. No second event handler.
     const offer=$('#keep')?.parentElement
     if(offer){
      const list=box.querySelector('ul')
      if(items.length){
       const entry=document.createElement('li')
       entry.setAttribute('role','none')
       entry.className='offer'
       entry.append(offer)
       ;(list.children[1]||list.firstElementChild).after(entry)
      }else list.after(offer)
     }
""")
    files['/pantry.js'] = mime, code.encode()
    css, style = files['/app.css']
    files['/app.css'] = css, style + b'\n' + Path(__file__).with_name('online.css').read_bytes()


def local_site(backend):
    return ram_site(backend, extend=present)
