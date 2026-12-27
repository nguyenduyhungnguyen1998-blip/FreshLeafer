from r2b.site import local_site as fixture_site
from .backend import HERE,module


def assets(files):
    html,body=files['/']
    files['/']=(html,body.replace(b'<script src="/page.js"',b'<script type="module" src="/page.js"'))
    js,page=files['/page.js']
    files['/page.js']=(js,b"import {paperFlow} from '/paper.js'\n"+page)
    files['/reader.mjs']=(js,module)
    files['/paper.js']=(js,(HERE/'paper.js').read_bytes())
    css,style=files['/app.css']
    files['/app.css']=(css,style+b'\n'+(HERE/'paper.css').read_bytes())


def local_site(backend):
    return fixture_site(backend,assets)
