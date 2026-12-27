"""Separate natural-history run. Only lifecycle flags leave the browser."""
import json
import os
from playwright.sync_api import Error
from r2b.browser import open_browser,private_clear
from r3a.rotations import post


def histories(pw,root,watch,out):
    b=pw.chromium.launch(ignore_default_args=['--disable-back-forward-cache'],
                         env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
    try:
        flags=b.new_browser_cdp_session().send('Browser.getBrowserCommandLine')['arguments']
        assert '--disable-back-forward-cache' not in flags
        for kind in ('back','forward','reload','offline-back','offline-reload'):
            with open_browser(b,320,568) as ctx:
                post(ctx,root,'/login',dict(persona='mai'))
                p=ctx.new_page()
                evidence=[]
                p.on('console',lambda msg:evidence.append(json.loads(msg.text[5:])) if msg.text.startswith('life ') else None)
                p.add_init_script(watch+"""
                  addEventListener('pagehide',e=>queueMicrotask(()=>{
                   const clean=!document.querySelector('#reveal,#drop,li,.stats,.bar small')&&
                     !/Bản cập nhật lúc|100\\/120|Cá trùng/.test(document.body.innerText)
                   console.log('life '+JSON.stringify(['hide',performance.now(),e.persisted,clean]))
                  }))
                  addEventListener('pageshow',e=>console.log('life '+JSON.stringify(['show',performance.now(),e.persisted])))
                """)
                if kind=='forward':
                    p.goto(root+'/not-found')
                p.goto(root+'/')
                p.click('#keep')
                p.wait_for_selector('#drop')
                if kind=='forward':
                    p.go_back()
                elif kind.endswith('back'):
                    p.goto(root+'/not-found')
                post(ctx,root,'/login',dict(persona='an'))
                offline=kind.startswith('offline')
                if offline:
                    ctx.set_offline(True)
                nav=p.go_forward if kind=='forward' else p.go_back if kind.endswith('back') else p.reload
                error=False
                try:
                    nav(wait_until='commit')
                except Error as e:
                    if not offline or 'ERR_INTERNET_DISCONNECTED' not in str(e):
                        raise
                    error=True
                p.wait_for_timeout(200)
                hides=[x for x in evidence if x[0]=='hide']
                assert hides and all(x[-1] for x in hides)
                record=dict(kind=kind,life=evidence,chromium=b.version,disable_bfcache=False)
                if offline and error and not p.locator('main').count():
                    record['no_document']=True
                else:
                    if not offline:
                        p.wait_for_selector('#matches h2')
                        assert 'Nhà Sen' in p.inner_text('.bar')
                    assert not p.locator('li,#drop,#reveal').count()
                    record['persisted']=p.evaluate('meter.history.at(-1)')
                    assert p.evaluate('meter.snapshot')==0
                    private_clear(p)
                with (out/'history.jsonl').open('a') as stream:
                    print(json.dumps(record),file=stream)
                print('RAM history',kind,record.get('persisted','no app DOM'))
    finally:
        b.close()
