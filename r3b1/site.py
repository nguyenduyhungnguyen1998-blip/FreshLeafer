"""Only the disposable R3b1 test site installs the tab-local viewer."""
from hashlib import sha256
from pathlib import Path
from r3a.site import local_site as pantry_site


def local_site(backend, *, extend=None):
    def add(files):
        mime,page=files['/page.js']
        files['/page.js']=(mime,b'const temporarySession=true;\n'+page)
        js,src=files['/pantry.js']
        # Preserve the exact R3a module used by the independent R3b0 control.
        if sha256(src).hexdigest()!='3a1a1a28666e8332a4b13b973d2714a50557cb893b3eeb1e38e5f010bc2d9707':
            raise ValueError('Review temporary-view attachment points')
        code=src.decode()
        for old,new in [
            ('function stop(){++seq;', """const ram=temporaryView({main,$,send,verifySession,changed,openPage,rowHTML})
 function stop(){ram.clear();++seq;"""),
            ('function rowHTML(row,day)','function rowHTML(row,day,temporary=false)'),
            ("status(t)+(t.label?' · '+date(row.expiry):'')",
             "(temporary?date(row.expiry):status(t)+(t.label?' · '+date(row.expiry):''))"),
            ('state=readingState(row,epoch)',"""state=temporary&&!o?(awaitingSeal(row.first_serial,epoch)?
    'Chờ xác nhận lưu màu':'Chưa có màu trong bản này'):readingState(row,epoch)"""),
            ('   const ticket=++seq','   ram.clear();const ticket=++seq'),
            ('     if(!total)', '     if(total)ram.attach(user,live,box)\n     if(!total)')]:
            if code.count(old)!=1:
                raise ValueError('Ambiguous attachment point')
            code=code.replace(old,new)
        files['/pantry.js']=(js,b"import {temporaryView} from '/temporary.js'\n"+code.encode())
        files['/temporary.js']=(js,Path(__file__).with_name('temporary.js').read_bytes())
        if extend is not None:
            extend(files)
    return pantry_site(backend,add)
