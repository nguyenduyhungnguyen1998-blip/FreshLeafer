"""Opt-in HTTPS loopback only. Fail before serving a changed parent."""
from hashlib import sha256
from pathlib import Path
from r3b1.site import local_site as ram_site
from r5b.site import present as paper

HERE = Path(__file__).parent
PINS = {
    '/page.js': '05de1e4c381586e3f1fccb9c651a54fe7d0353257bd49ac12bdb62b0cd59cb5c',
    '/app.css': 'deeabe4881737a904e92082bd6b0b8213ae66dbd81873f9b58ff3ab8344ed85e',
}


def present(files):
    paper(files)
    for path, pin in PINS.items():
        if sha256(files[path][1]).hexdigest() != pin:
            raise ValueError('Review R4 attachment '+path)
    js, page = files['/page.js']
    for old, new in [
        ('let disposePaper', 'let disposePaper, disposeQuick'),
        ('function stop(){', 'function stop(){disposeQuick?.();disposeQuick=null'),
        ('function purge(){', 'function purge(){disposeQuick?.();disposeQuick=null'),
        ("const form=$('#entry')", """const form=$('#entry')
  const ticket=generation
  disposeQuick=quickEntry(form,vnToday,fields,places,()=>ticket===generation&&
    page==='edit'&&!!sid&&!!user&&!waiting()&&!main.classList.contains('rechecking'))"""),
        ('Chỉ cần tên món và mã kích hoạt. Bạn có thể bỏ trống thông tin chưa rõ.',
         'Gõ vài thông tin hoặc điền từng ô. Chỉ cần tên món và mã kích hoạt.')]:
        if page.count(old.encode()) != 1:
            raise ValueError('Review R4 hook '+old)
        page = page.replace(old.encode(),new.encode())
    files['/page.js'] = js, b"import {quickEntry} from '/quick.js'\n"+page
    for name in ('quick.js','parse.mjs'):
        files['/'+name] = js, (HERE/name).read_bytes()
    css, style = files['/app.css']
    files['/app.css'] = css, style+b'\n'+(HERE/'quick.css').read_bytes()


def local_site(backend):
    return ram_site(backend,extend=present)
