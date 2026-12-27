"""Use only with the repository's existing disposable PostgreSQL guard."""
import json
import os
import threading
import time
import traceback
from pathlib import Path

from playwright.sync_api import sync_playwright
from r2b.browser import open_browser,private_clear,errors
from r2b.check import payload
from r2c import backend as paper,site as standalone
from r2c.check import data_for
from r3a import backend as pantry,site as composed
from .headers import check_header,previous
from r3a.rotations import post,held_response

OUT=Path('dist/r3b0')
WATCH=Path(__file__).with_name('watch.js').read_text()
FAIL=[]


def save(record,error=None):
    if error:
        record['failure']=[type(error).__name__,[(Path(t.filename).name,t.lineno)
                            for t in traceback.extract_tb(error.__traceback__)]]
        FAIL.append(record['id'])
    else:
        record['passed']=True
    print(record['id'],record.get('failure','PASS'))
    with (OUT/'cases.jsonl').open('a') as file:
        print(json.dumps(record),file=file)


def launch(pw,history):
    opts=dict(channel='chromium',ignore_default_args=['--disable-back-forward-cache']) if history else {}
    b=pw.chromium.launch(env={k:v for k,v in os.environ.items() if not k.startswith('PG')},**opts)
    session=b.new_browser_cdp_session()
    flags=session.send('Browser.getBrowserCommandLine')['arguments']
    session.detach()
    flags=[arg for arg in flags if arg.startswith('--') and not arg.startswith('--user-data-dir')]
    assert ('--disable-back-forward-cache' in flags)!=history
    (OUT/('history' if history else 'default')).with_suffix('.json').write_text(
        json.dumps(dict(chromium=b.version,flags=flags),indent=2))
    return b


def seed(f):
    data=payload(f.sample())
    data['food']=dict(data['food'],name='R3B-OLD')
    token=f.bff.login('','mai')
    f.bff.claim(token,data)
    f.bff.seal(token,data_for(f.bff,token,data['serial']))
    return data['serial']


def rotate_db(f,mode):
    if mode=='expire':
        assert f.db.execute("UPDATE household.sessions SET expires=now()-interval '1 minute' WHERE actor=1").rowcount
    if mode=='revoke':
        assert f.db.execute("UPDATE household.member SET enabled=false WHERE actor=1").rowcount==1
    if mode=='grant':
        assert f.db.execute("""WITH g AS (INSERT INTO household.history(actor,home,version,permission)
          SELECT actor,home,version+1,'owner' FROM household.member WHERE actor=1 RETURNING *)
          UPDATE household.member m SET grant_id=g.grant_id,version=g.version FROM g
          WHERE m.actor=g.actor""").rowcount==1


def restore(f,mode):
    if mode=='revoke':
        f.db.execute('UPDATE household.member SET enabled=true WHERE actor=1')


def delay(b,f,root,sid,kind,index,mode,control=False):
    detail=kind=='r2c' or index%2
    path='context' if detail else 'pantry'
    url=root+('/r2/v1/'+sid if detail else '/')
    width=320 if index%2 else 390
    rec=dict(id=f'{kind}-{index}-{mode}',mode=mode,width=width,held=path)
    start=time.monotonic()
    def ms():
        return round(1000*(time.monotonic()-start),2)
    with open_browser(b,width,720) as ctx:
        p=ctx.new_page()
        p.add_init_script(('window.paperOnly=true;' if kind=='r2c' else '')+WATCH)
        if control:
            rec['id']='positive-278669f'
            p.route('**/pantry.js',previous)
        try:
            post(ctx,root,'/login',dict(persona='mai'))
            initial=post(ctx,root,'/context',dict(serial=''))
            if mode=='logout':
                other=ctx.new_page()
                other.goto(root+'/')
                other.wait_for_selector('#logout')
            route,r=held_response(p,path,url)
            p.evaluate("headerMark('held')")
            old=r.json()
            assert old['epoch']==initial['epoch']
            assert (old['food'] if detail else old['items'][0])['name']=='R3B-OLD'
            rec['held_ms']=ms()
            p.wait_for_function('audit.first!==null')
            if index<2:
                p.screenshot(path=OUT/(rec['id']+'-neutral.png'))
            p.evaluate("headerMark('rotating')")
            rotate_db(f,mode)
            expected='#retry'
            if mode in ('same','home','grant'):
                post(ctx,root,'/login',dict(persona='an' if mode=='home' else 'mai'))
                new=post(ctx,root,'/context',dict(serial=''))
                rec['epoch_changed']=old['epoch']!=new['epoch']
                rec['identity_equal']=all(initial[k]==new[k] for k in ('house','actor','role'))
                assert rec['epoch_changed'] and rec['identity_equal']==(mode!='home')
            elif mode=='logout':
                other.press('#logout','Enter')
                other.wait_for_selector('#manual')
                expected='#manual,#login,#safe'
            elif mode in ('expire','revoke'):
                expected='#login,#manual,#safe,#retry'
            elif mode in ('401','403','captive','disconnected'):
                def fault(item):
                    if mode=='disconnected':
                        item.abort('internetdisconnected')
                    elif mode=='captive':
                        item.fulfill(status=200,content_type='text/html',body='portal')
                    else:
                        item.fulfill(status=int(mode),json={'error':'fixture'})
                p.route('**/context',fault,times=1)
                expected='#login,#manual,#safe,#retry,#again'
            elif mode=='double':
                cdp=ctx.new_cdp_session(p)
                requests=[]
                cdp.on('Fetch.requestPaused',lambda e:requests.append(e['requestId']))
                cdp.send('Fetch.enable',{'patterns':[{'urlPattern':root+'/bootstrap'}]})
                expected='#retry,#again'
            p.evaluate("headerMark('rotated')")
            rec['changed_ms']=ms()
            if mode=='home' and path=='pantry':
                # The previous household label is private even if the result region is empty.
                rec['old_label_frames']=p.evaluate("""async()=>{
                  let stale=0
                  for(let i=0;i<5;i++){
                    await new Promise(requestAnimationFrame)
                    if(document.querySelector('.bar small')&&document.querySelector('.bar').innerText.includes('Nhà Lá'))stale++
                  }
                  return stale
                }""")
                p.screenshot(path=OUT/(rec['id']+'-after-switch.png'))
            route.fulfill(response=r)
            p.evaluate("headerMark('delivered')")
            rec['delivered_ms']=ms()
            if mode in ('same','home','grant'):
                p.get_by_text('Phiên đã thay đổi',exact=True).wait_for()
            else:
                p.wait_for_selector(expected)
            rec['settled_ms']=ms()
            p.wait_for_timeout(100)
            a=p.evaluate("()=>{headerMark('terminal');return audit}")
            check_header(a,'',start='held',control=control)
            if control:
                assert rec['old_label_frames']==5
            else:
                assert rec.get('old_label_frames',0)==0
            if not detail:
                assert not p.locator('.bar small').count() and 'Nhà Lá' not in p.inner_text('.bar')
            assert a['visible'] and a['first'][1]=='neutral' and a['added']==a['exposed']==0
            assert not p.locator('dl,.stats,#savedTime,[data-open]').count()
            assert not any(e[3] in ('/claim','/seal') for e in a['net'])
            if mode=='double':
                assert len(requests)==2 and sum(e[4]=='AbortError' for e in a['net'])==2
                cdp.send('Fetch.disable')
                cdp.detach()
            if mode in ('expire','revoke','401','403'):
                assert any(e[4]==(403 if mode=='403' else 401) for e in a['net'])
            if index<2 or mode=='double':
                p.screenshot(path=OUT/(rec['id']+'-final.png'))
            private_clear(p)
            if control:
                # Detached calibration after terminal. No paint or app assertion depends on this.
                rec['transientControl']=p.evaluate("""async()=>{
                  const el=document.querySelector('.bar span'),start=audit.header.length
                  const node=el.firstChild,prev=node.data
                  node.data='Nhà Sen · An';node.data=prev
                  const role=document.createElement('small')
                  role.textContent='Cùng quản lý';el.append(role);role.remove()
                  await Promise.resolve()
                  return audit.header.slice(start)
                }""")
                assert any(r[2:4]==['previous','B'] for r in rec['transientControl'])
                assert any(r[2:4]==['part','C'] for r in rec['transientControl'])
        except Exception as e:
            rec['audit']=p.evaluate('audit')
            save(rec,e)
        else:
            rec['audit']=a
            save(rec)
        finally:
            restore(f,mode)


def run():
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'cases.jsonl').write_text('')
    with sync_playwright() as pw:
        b=launch(pw,False)
        for kind,backend,site in [('r2c',paper,standalone),('r3a',pantry,composed)]:
            with backend.cluster() as f,site.local_site(f.bff) as app:
                root='https://127.0.0.1:'+str(app.server_port)
                threading.Thread(target=app.serve_forever,daemon=True).start()
                try:
                    sid=seed(f)
                    if kind=='r3a':
                        delay(b,f,root,sid,kind,2,'home',control=True)
                    matrix=['same','grant','home','expire','revoke','logout','same','grant','home','same','grant',
                            '401','403','captive','disconnected','double']
                    for i,mode in enumerate(matrix[:11]+matrix):
                        delay(b,f,root,sid,kind,i,mode)
                    print(kind,'claims',f.counts(),'seal',paper.counts(f))
                    assert f.counts()==(1,)*4 and paper.counts(f)==(1,)*3
                    if kind=='r3a':
                        from .history import histories
                        second=payload(f.sample())
                        second['food']=dict(second['food'],name='R3B-NEW')
                        f.bff.claim(f.bff.login('','an'),second)
                        natural=launch(pw,True)
                        try:
                            histories(natural,f,app,root,sid,OUT,WATCH,save)
                        finally:
                            natural.close()
                        assert f.counts()==(2,)*4 and paper.counts(f)==(1,)*3
                        from .pending import pending
                        pending(b,f,root,WATCH,OUT,save)
                finally:
                    app.shutdown()
        b.close()
    assert not errors and not FAIL,(errors,FAIL)


if __name__=='__main__':
    run()
