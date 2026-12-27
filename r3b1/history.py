"""Separate natural-history run. Only lifecycle flags leave the browser."""
import json
import os
import time
from playwright.sync_api import Error
from r2b.browser import open_browser,private_clear
from r3a.rotations import post


# Installed before application scripts. Keep booleans, never URLs or text.
COLD = """(()=>{
 window.cold={frames:0,exposed:0}
 const sample=(n=document.querySelector('main'))=>{
  if(n&&(/Nhà Lá|Cá trùng|D1-|100\\/120|Bản cập nhật lúc/.test(n.textContent)||
     n.querySelector?.('li,#drop,#reveal,.stats')))cold.exposed++
 }
 new MutationObserver(list=>{
  sample()
  for(const r of list)for(const n of r.addedNodes)if(n.nodeType===1)sample(n)
 }).observe(document,{childList:true,subtree:true,characterData:true})
 requestAnimationFrame(function loop(){cold.frames++;sample();requestAnimationFrame(loop)})
})()"""


def monitor(ctx,page,root,log):
    dev=ctx.new_cdp_session(page)
    dev.send('Page.enable')
    def committed(e):
        f=e['frame']
        if 'parentId' not in f:
            log['commits'].append(dict(loader=f['loaderId'],frame=f['id'],
                error=f['url'].startswith('chrome-error:'),target=f.get('unreachableUrl')==root+'/'))
    dev.on('Page.frameNavigated',committed)
    dev.on('Page.backForwardCacheNotUsed',lambda e:log.update(
        reasons=[r['reason'] for r in e['notRestoredExplanations']]))
    page.on('requestfailed',lambda r:log['failures'].append(r.failure)
            if r.is_navigation_request() and r.frame==page.main_frame and r.url==root+'/' else None)
    page.on('pageerror',lambda e:log['errors'].append(type(e).__name__))
    return dev


def sample(page,dev):
    f=dev.send('Page.getFrameTree')['frameTree']['frame']
    return dict(loader=f['loaderId'],frame=f['id'],**page.evaluate("""()=>({
     origin:performance.timeOrigin,error:document.documentURI.startsWith('chrome-error:'),
     main:!!document.querySelector('main'),snapshot:window.meter?.snapshot,
     clean:!document.querySelector('li,#drop,#reveal,.stats,.bar small,#keep')&&
      !/Nhà Lá|Cá trùng|D1-|100\\/120|Bản cập nhật lúc/.test(document.body?.innerText||''),
     meter:window.cold})"""))


def error_commit(log):
    last=log['commits'][-1]
    doc=log['after']
    return ('net::ERR_INTERNET_DISCONNECTED' in log['failures'] and
            last['error'] and last['target'] and last['loader']==doc['loader'] and
            doc['error'] and doc['clean'] and not doc['main'] and doc['snapshot']==0 and
            doc['meter']['frames']>0 and not doc['meter']['exposed'] and not log['errors'])


def prove_replacement(ctx,p,dev,root,watch,record,old,write):
    p.wait_for_timeout(300)
    late=record['late']=sample(p,dev)
    try:
        record['oldStillCurrent']=old.evaluate('d=>d===document')
    except Error as exc:
        # Transport loss, general JS errors and timeouts do not prove destruction.
        record['destroyed']=any(x in str(exc).lower() for x in (
            'execution context was destroyed',
            'context has been destroyed','cannot find context with specified id'))
        if not record['destroyed']:
            print('Unclassified old handle failure')
    write()
    before,after=record['before'],record['after']
    assert before['main'] and before['snapshot']==1 and record.get('destroyed')
    assert before['loader']!=after['loader']==late['loader']
    assert before['origin']!=after['origin']==late['origin']
    assert before['frame']==after['frame']==late['frame']
    assert error_commit(record) and late['error'] and not late['main'] and late['clean']
    assert late['snapshot']==0 and not late['meter']['exposed']
    cold=ctx.new_page()
    log=record['cold']=dict(commits=[],failures=[],errors=[])
    cd=monitor(ctx,cold,root,log)
    cold.add_init_script(watch+'\n;'+COLD)
    try:
        cold.goto(root+'/',wait_until='commit')
    except Error as exc:
        if 'ERR_INTERNET_DISCONNECTED' not in str(exc):
            raise
    cold.wait_for_timeout(200)
    log['after']=sample(cold,cd)
    write()
    assert error_commit(log)
    # Browser controls the first reconnect. Keep the genuine bootstrap pending.
    held=[]
    cold.route('**/bootstrap',lambda r:held.append(r),times=1)
    ctx.set_offline(False)
    cold.goto(root+'/',wait_until='commit')
    deadline=time.monotonic()+5
    while not held and time.monotonic()<deadline:
        cold.wait_for_timeout(10)
    cold.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    pre=log['beforeAuth']=sample(cold,cd)
    write()
    assert len(held)==1 and pre['main'] and pre['clean'] and not pre['error']
    assert pre['meter']['frames'] and not pre['meter']['exposed'] and pre['snapshot']==0
    held[0].continue_()
    cold.wait_for_selector('#matches h2')
    end=log['reauth']=sample(cold,cd)
    write()
    assert 'Nhà Sen' in cold.inner_text('.bar') and not end['meter']['exposed']
    assert end['snapshot']==0 and not log['errors']
    private_clear(cold)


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
                failures=[]
                record=dict(kind=kind,life=evidence,chromium=b.version,disable_bfcache=False,
                            failures=failures,commits=[],errors=[])
                def write():
                    (out/('nav-'+kind+'.json')).write_text(json.dumps(record))
                dev=monitor(ctx,p,root,record)
                p.on('console',lambda msg:evidence.append(json.loads(msg.text[5:])) if msg.text.startswith('life ') else None)
                p.add_init_script(watch+"""
                  // Synchronous receipt after the module's own cover handler, before unload.
                  addEventListener('load',()=>addEventListener('pagehide',e=>{
                   if(!document.querySelector('main'))return
                   const clean=!document.querySelector('#reveal,#drop,li,.stats,.bar small')&&
                     !/Bản cập nhật lúc|100\\/120|Cá trùng/.test(document.body.innerText)
                   console.debug('life '+JSON.stringify(['hide',performance.now(),e.persisted,clean]))
                  }))
                  addEventListener('pageshow',e=>console.debug('life '+JSON.stringify(['show',performance.now(),e.persisted])))
                """)
                p.add_init_script(COLD)
                if kind=='forward':
                    p.goto(root+'/not-found')
                p.goto(root+'/')
                p.click('#keep')
                p.wait_for_selector('#drop')
                record['before']=sample(p,dev)
                old=p.evaluate_handle('document')
                if kind=='forward':
                    p.go_back()
                elif kind.endswith('back'):
                    p.goto(root+'/food.webp')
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
                print('RAM history events',kind,evidence,failures)
                record['after']=sample(p,dev)
                write()
                assert all(x[-1] for x in hides) and not record['errors']
                if not hides:
                    assert kind=='offline-reload' and error and error_commit(record)
                    prove_replacement(ctx,p,dev,root,watch,record,old,write)
                    record['verified_error_replacement']=True
                    assert all(x[-1] for x in evidence if x[0]=='hide')
                write()
                if offline and (error or 'net::ERR_INTERNET_DISCONNECTED' in failures) and not p.locator('main').count():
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
