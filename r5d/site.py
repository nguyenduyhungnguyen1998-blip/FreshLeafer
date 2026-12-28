"""Sandbox presentation applied to the exact served R5c decision build."""
from hashlib import sha256
from pathlib import Path
from r3b1.site import local_site as ram_site
from r5c.site import present as parent

PINS = {
    "/": "7c987adc9bafdf58d75e5a0968ab29d57e9ca71da678e7d5fe3f9eb7ffa515f0",
    "/invite": "7c987adc9bafdf58d75e5a0968ab29d57e9ca71da678e7d5fe3f9eb7ffa515f0",
    "/page.js": "dc417402e1a7c719c87b1090f8aa87796738f828d7641abb272d734f3ad0d635",
    "/app.css": "f2051e5e8dfb77b9572930cde9f9a5306cb0b0ee6284a30776c05f7046fbde05",
    "/pantry.js": "4f3b537b5beaf293207498c42f7514ffbee4a67ebe7e9e035fdc8dcec6e135d0",
    "/paper.js": "54044feafb6b229375fac7ef7eef661642f36cfe3d05f05f369553058422d58f",
    "/quick.js": "65ffb1171ec12f454dad22ff8fa85f10f62c3f3ce455a437a59e0ba47715d6bb",
    "/family.js": "d82e840ba21999f1a44328efb6d429f225de39ef42b829d2b898354397e25c6e",
    "/temporary.js": "f127d35b43087e63bfdfeff14fe7e7a4b3e4501bdf18d831f0e9fa2a642f3830",
    "/parse.mjs": "41fcc0a32d8bb9b84734889503afe3f71eb85eab10994e5f8c37fa0f140bfd85",
    "/reader.mjs": "e24ff5591180bc4e6526676b7832ed68dfd7f56b68d6d9bb5493c5928f057e25",
    "/calendar.js": "293d6a254655837f870936c506bccc01c7f82d53555d9f53d154e47f49449d53",
    "/task.mjs": "b9dec1a1cb28adc490c07d6daaba7a77cb8c49de067adc6bef917137c59f6682",
    "/qr.js": "3325b0888fa4745c4e6940897d8c4f426fbaae76901fcbfe1871a04e90a51655",
    "/brand.svg": "847f24a18627d9cb0c8c38b7dfdf2a069279da541909c72d3e21f9a04f89f641",
    "/food.webp": "280c4e80b5cb8615d36214538246e9ce3aa995942f879447c481b3942396f90d",
    "/lora-bold.woff": "ae3950b26bdef56052d7e2327f0a7e464090fc80bdb4445772344c0b209c7ba6",
    "/manrope-bold.woff": "f6e731a89bd78d6b1121288cf5ccc1e95303f3e9012f102756695a3cc2dbf94f",
    "/manrope.woff": "c392cdd0238dc333721c23e8f6d5ac68fd71d2e0418fd4aa582906b5b707bc73",
}

# Abstract framing corners and a single uncoloured well. No encoded payload.
GUIDE = (
    '<div class="stripGuide">'
    '<span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5">'
    '<path d="M5 17V6h11m16 0h11v11M5 31v11h11m16 0h11V31M1 24h46"/>'
    '<path d="M14 17v-3h5m10 0h5v3M14 30v4h5m10 0h5v-4"/></svg>QR mở phiếu</span>'
    '<span><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5">'
    '<rect x="3" y="12" width="42" height="24" rx="4"/>'
    '<path d="M10 20h8m-8 7h5"/><circle cx="32" cy="24" r="7"/></svg>Ô đổi màu</span>'
    '</div>'
)
EDITS = (
    ('/page.js', "'+esc(sid)+'</code>'", "'+esc(sid)+'</code>"+GUIDE+"'"),
    ('/page.js', "'Đọc ô màu'", "'Đọc ô đổi màu'"),
    ('/paper.js', 'Đã lưu · Màu giấy ghi nhận', 'Đã lưu màu'),
)


def present(files):
    parent(files)
    if set(files) != set(PINS) or len(PINS) != 19:
        raise ValueError('R5d asset list changed')
    for path, pin in PINS.items():
        if sha256(files[path][1]).hexdigest() != pin:
            raise ValueError('R5d parent mismatch '+path)
    for path, old, new in EDITS:
        mime, data = files[path]
        if data.count(old.encode()) != 1:
            raise ValueError('R5d anchor mismatch '+old)
        files[path] = mime, data.replace(old.encode(), new.encode())
    mime, css = files['/app.css']
    files['/app.css'] = mime, css+b'\n'+Path(__file__).with_name('polish.css').read_bytes()


def local_site(backend):
    return ram_site(backend, extend=present)
