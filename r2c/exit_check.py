"""Focused probe for cross-tab cleanup, manual swatch and single append."""
import os
import threading
from playwright.sync_api import sync_playwright
from r2b.browser import open_browser,sign,private_clear,errors
from r2b.check import payload
from .backend import cluster,counts
from .site import local_site
from .browser import upload


def probe(b,f,root):
    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        d=payload(f.sample())
        f.bff.claim(f.bff.login('','mai'),d)
        p.goto(root+'/r2/v1/'+d['serial'])
        p.wait_for_selector('#login')
        sign(p,'mai')
        p.click('#read')
        upload(p,'#9861b1')
        p.press('#aim canvas','Enter')
        p.wait_for_selector('#lens')
        handle=p.query_selector('#aim canvas')
        other=ctx.new_page()
        other.goto(root+'/')
        other.click('#logout')
        p.wait_for_selector('#login')
        assert handle.evaluate('node=>node.width===0 && !node.isConnected')
        assert not p.locator('canvas,.reading,video,.dish').count()
        private_clear(p)
        assert counts(f)==(0,)*3
        print('PASS second-tab logout during ROI, detached and cleared canvas, no writes')
        sign(p,'lan')
        p.click('#read')
        p.click('#manualColor')
        p.click('#tone2')
        p.wait_for_selector('#seal')
        readings=p.evaluate("""async()=>{
         const card=document.querySelector('.reading'),dot=card.querySelector('i')
         const start=performance.now(), frames=[]
         do {
          frames.push([getComputedStyle(card).opacity,getComputedStyle(dot).backgroundColor])
          await new Promise(requestAnimationFrame)
         }while(performance.now()-start<220)
         return frames
        }""")
        assert len(readings)>1 and all(v==['1','rgb(230, 148, 70)'] for v in readings)
        print('PASS manual swatch unchanged, frames',len(readings))
        p.click('#seal')
        p.wait_for_selector('#back')
        other.goto(p.url)
        other.wait_for_selector('.reading')
        assert p.inner_text('.reading')==other.inner_text('.reading') and counts(f)==(1,)*3
        assert not errors
        print('PASS same result in two tabs after relogin, delta 1/1/1')


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-gpu'],
                            env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            probe(b,f,root)
        finally:
            b.close()
            app.shutdown()
