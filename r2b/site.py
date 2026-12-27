"""Static allowlist and temporary TLS for a disposable loopback origin."""
import ssl
import subprocess
import tempfile
from pathlib import Path
from . import api

HERE=Path(__file__).resolve().parent
BASE=HERE.parent


def local_site(backend,extend=None):
    with tempfile.TemporaryDirectory() as tmp:
        cert=Path(tmp)/'loopback.pem'
        key=Path(tmp)/'private.pem'
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
                        '-keyout',key,'-out',cert,'-subj','/CN=127.0.0.1',
                        '-addext','subjectAltName=IP:127.0.0.1'],check=True,stderr=subprocess.DEVNULL)
        tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert,key)
    logo=(BASE/'index.html').read_text().split('<header>',1)[1].split('</svg>',1)[0]+'</svg>'
    files={'/':('text/html; charset=utf-8',(HERE/'page.html').read_bytes()),
           '/brand.svg':('image/svg+xml',logo.encode()),
           '/app.css':('text/css',(HERE/'app.css').read_bytes()),
           '/page.js':('text/javascript',(HERE/'page.js').read_bytes()),
           '/qr.js':('text/javascript',(BASE/'vendor/jsQR.js').read_bytes())}
    for file in ('manrope.woff','manrope-bold.woff','lora-bold.woff','food.webp'):
        files['/'+file]=('font/woff' if file.endswith('woff') else 'image/webp',
                         (BASE/'assets'/file).read_bytes())
    if extend:
        extend(files)
    return api.server(backend,files,tls=tls)
