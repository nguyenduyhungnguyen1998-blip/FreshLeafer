"""Instrument the unchanged R2c supplementary fixture in a separate disposable database."""
import json
import os
import threading
import time
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright,Route
from r2c.backend import cluster
from r2c.site import local_site
from r2b.check import payload
from r2b.browser import fixture,SERIAL,PRIVATE,rotate,errors,open_browser


def run():
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        req=payload((SERIAL,fixture(f)))
        req['food']=dict(req['food'],name=PRIVATE)
        f.bff.claim(f.bff.login('','mai'),req)
        b=pw.chromium.launch(env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        original=Route.fulfill
        events=[]
        t=time.monotonic()
        def observe(*args,**kwargs):
            ctx=open_browser(*args,**kwargs)
            ctx.add_init_script("""window.events=[]
            function stamp(action){events.push([Math.round(performance.now()),action])}
            for(const name of ['pageshow','pagehide','popstate','error','focus','blur','visibilitychange'])
             addEventListener(name,()=>stamp(name))
            const original=window.fetch
            let first,session
            window.fetch=async function(url,...args){
             const path=url.startsWith('/r2/')?'public':url
             stamp(path)
             try{
              const response=await original.call(this,url,...args)
              stamp(path+' '+response.status)
              if(path==='/context'||path==='/bootstrap')response.clone().json().then(row=>{
               if(row.epoch){stamp(first?first===row.epoch?'epoch same':'epoch changed':'epoch initial');first=row.epoch}
               if(row.csrf){stamp(session?session===row.csrf?'session same':'session changed':'session initial');session=row.csrf}
              })
              return response
             }catch(e){stamp(e.name);throw e}
            }
            new MutationObserver(()=>{const h=document.querySelector('h1')
             if(h)stamp(['Phiên đã thay đổi','Chưa kết nối được','Chọn tài khoản thử'].includes(h.innerText)?h.innerText:'other screen')
            }).observe(document,{childList:true,subtree:true})""")
            return ctx
        def trace(route,*a,**kw):
            def record(label):
                events.append([label,round((time.monotonic()-t)*1000,2),kw['response'].status])
            record('epoch inequality asserted, scheduled')
            result=original(route,*a,**kw)
            record('fulfill returned')
            return result
        try:
            from playwright.sync_api import Locator
            wait=Locator.wait_for
            def checked(locator,*args,**kwargs):
                try:
                    return wait(locator,*args,**kwargs)
                finally:
                    if locator.page.url.startswith(root):
                        p=locator.page
                        events.append(p.evaluate('window.events'))
                        print('R2c page timeline',events[-1])
            with patch('r2b.browser.open_browser',observe),patch.object(Route,'fulfill',trace),patch.object(Locator,'wait_for',checked):
                rotate(b,f,root)
            assert sum(e[0]=="fulfill returned" for e in events if e)==2 and not errors
            events.append(['original assertions passed'])
        finally:
            print('R2c original delivery ms',events)
            Path('dist/r3a/legacy-'+str(iteration)+'.json').write_text(json.dumps(events))
            b.close()
            app.shutdown()


if __name__=='__main__':
    for iteration in range(3):
        run()
