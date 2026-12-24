"""Build the offline demo and isolated browser test fixture. Python 3.9+."""
from pathlib import Path
import base64,re,sys
root=Path(__file__).resolve().parent
def read(p):return (root/p).read_text(encoding='utf-8')
def pack():
    s=read('index.html')
    s=s.replace('</html>','<!-- jsQR 1.4.0, https://github.com/cozmo/jsQR · '+read('vendor/jsQR-LICENSE.txt').replace('--','- -')+' -->\n</html>')
    s=re.sub(r'<link rel="stylesheet" href="(.*?)">',lambda m:'<style>'+read(m[1])+'</style>',s)
    s=re.sub(r'<script src="(.*?)"></script>',lambda m:'<script>'+read(m[1])+'</script>',s)
    for p in (root/'assets').iterdir():
        mime='font/woff' if p.suffix=='.woff' else 'image/webp'
        s=s.replace('assets/'+p.name,'data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode())
    return s
if __name__=='__main__':
    s=pack()
    out=root/'dist'
    out.mkdir(exist_ok=True)
    (out/'Freshleaf-R1-B5.html').write_text(s,encoding='utf-8')
    isolated=s.replace("freshleaf-drafts","freshleaf-test-drafts").replace("freshleaf-user52","freshleaf-qa52").replace("let durable=true","let durable=false").replace("const recordStore=window.localStorage","const recordStore=null").replace("freshleaf-demo-51","freshleaf-test-51").replace("freshleaf-preferences-v5","freshleaf-test-prefs").replace('let saveOK=true','let saveOK=false').replace('JSON.parse(localStorage.getItem(KEY))','null')
    (out/'qa.html').write_text(isolated.replace('</html>','<script>'+read('tests/regression.js')+'</script></html>'),encoding='utf-8')
