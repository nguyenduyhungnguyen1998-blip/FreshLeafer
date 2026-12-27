"""Explicit, isolated loopback build. Never invoked by the Pages or single-file build."""
from pathlib import Path
from hashlib import sha256
from base64 import b64encode
import json, re, sys

src = Path(__file__).resolve().parent
repo = src.parent
out = repo / 'dist/sandbox/r1'
origin = 'http://127.0.0.1:48731/r1/'
scripts = ['dashboard.js','experience.js','reader.js','customer.js','vendor/jsQR.js','camera.js','app.js']
styles = ['theme.css','phase5.css','reader.css']
images = 'bakery beef-ground beef bread chicken egg-chicken egg-duck eggs fish meat other pastry pork-ground pork poultry salmon seafood shrimp squid unknown'.split()
assets = ['assets/dish-'+v+'.webp' for v in images] + ['assets/'+v for v in
          ['food.webp','salmon.webp','lora-bold.woff','manrope-bold.woff','manrope.woff']]
icons = ['180.png','192.png','512.png','maskable.png']
def digest(data):
    return 'sha256-'+b64encode(sha256(data).digest()).decode()
def build():
    files = {v:(repo/v).read_bytes() for v in scripts+styles+assets}
    files.update({v:(src/v).read_bytes() for v in icons+['manifest.webmanifest']})
    html = (repo/'index.html').read_text()
    assert re.findall(r'<script src="(.*?)"></script>', html)==scripts
    html = html.split('<script src=')[0]
    for v in styles:
        html = html.replace('href="'+v+'"','integrity="'+digest(files[v])+'" href="'+v+'"')
    html = html.replace('<header>',(src/'shell.html').read_text()+'<header>')
    entry = (src/'pilot.js').read_text().replace('SHELL_ROOT',json.dumps(origin)).replace('SCRIPT_LIST',json.dumps([[v,digest(files[v])] for v in scripts]))
    files['index.html'] = (html+'<script>'+entry+'</script></html>').encode()
    table = {v:digest(data) for v,data in files.items()}
    sw = (src/'worker.js').read_text().replace('SHELL_ROOT',json.dumps(origin)).replace('SHELL_TABLE',json.dumps(table,sort_keys=True))
    version = sha256(sw.encode()).hexdigest()
    core = sum(len(files[v]) for v in scripts+styles+['index.html'])
    total = sum(map(len,files.values()))
    assert len(assets)==25 and core<=650000 and total<=1.6*2**20
    print(json.dumps(dict(version=version,core=core,total=total,files={v:len(data) for v,data in files.items()})))
    files['probe.txt']=b'DOPFRESH-R1-OK'
    files['sw.js']=sw.replace('VERSION_ID',version).encode()
    for v,data in files.items():
        dest=out/v
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(data)
if __name__=='__main__':
    if sys.argv[1:]==['--loopback','--retire']:
        # Serve this directory as /r1/ instead of the app. Never overwrite its build.
        stop=out.parent/'retire'
        stop.mkdir(parents=True,exist_ok=True)
        script=(src/'retire.js').read_text().replace('SHELL_ROOT',json.dumps(origin))
        (stop/'sw.js').write_text(script)
        (stop/'index.html').write_text('<!doctype html><html lang="vi"><meta charset="utf-8"><title>DOPFRESH</title><p>Bản thử đã dừng. Bạn có thể đóng tab này.</p></html>')
        sys.exit(0)
    if sys.argv[1:]!=['--loopback']:
        sys.exit('Use --loopback for a local sandbox only')
    build()
