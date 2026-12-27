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
from r2b.browser import fixture,SERIAL,PRIVATE,rotate,errors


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
        def trace(route,*a,**kw):
            def record(label):
                events.append([label,round((time.monotonic()-t)*1000,2),kw['response'].status])
            record('epoch inequality asserted, scheduled')
            result=original(route,*a,**kw)
            record('fulfill returned')
            return result
        try:
            with patch.object(Route,'fulfill',trace):
                rotate(b,f,root)
            assert len(events)==4 and not errors
            events.append(['original assertions passed'])
        finally:
            print('R2c original delivery ms',events)
            Path('dist/r3a/legacy.json').write_text(json.dumps(events))
            b.close()
            app.shutdown()


if __name__=='__main__':
    run()
