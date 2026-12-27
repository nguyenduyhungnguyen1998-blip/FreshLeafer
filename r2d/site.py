"""R2d assets exist only in this HTTPS loopback composition."""
import base64
import hashlib

from r2b.site import local_site as fixture_site
from r2c.site import assets as paper_assets
from .backend import HERE

# Synchronous first script. No cookie access or subresource needed to clean the URL.
ENTRY=b"""const takeInvitation=(()=>{
 let value=null
 if(location.pathname==='/invite'){
  const fragment=location.hash
  const clean=!location.search
  history.replaceState(null,'','/')
  value=clean&&/^#[a-f0-9]{64}$/.test(fragment)?fragment.slice(1):''
 }
 return ()=>{const result=value;value=null;return result}
})()"""


def local_site(backend,extend=None):
    backend.script_hash=base64.b64encode(hashlib.sha256(ENTRY).digest()).decode('ascii')
    def assets(files):
        paper_assets(files)
        html,body=files['/']
        body=body.replace(b'<meta name="viewport"',b'<script>'+ENTRY+b'</script>\n<meta name="viewport"')
        files['/']=files['/invite']=(html,body)
        js,page=files['/page.js']
        files['/page.js']=(js,b"import {household} from '/family.js'\n"+page)
        files['/family.js']=(js,(HERE/'family.js').read_bytes())
        css,style=files['/app.css']
        files['/app.css']=(css,style+b'\n'+(HERE/'family.css').read_bytes())
        if extend:
            extend(files)
    return fixture_site(backend,assets)
