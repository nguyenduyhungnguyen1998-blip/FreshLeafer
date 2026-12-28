"""Real cross-document traversal. No route interception, synthetic lifecycle or cache overrides."""
import json
import time
from playwright.sync_api import Error
from .headers import check_header
from r2b.browser import open_browser,private_clear
from r2d.check import issue,join
from r3a.rotations import post


def second(tab,action):
    # Run inside a second same-origin tab. Only status codes leave that tab.
    status=tab.evaluate("""async action=>{
      const {csrf}=await (await fetch('/bootstrap',{cache:'no-store'})).json()
      const body=action==='logout'?{}:{persona:action==='home'?'an':'mai'}
      return (await fetch(action==='logout'?'/logout':'/login',{method:'POST',cache:'no-store',
        headers:{'X-CSRF':csrf,'Content-Type':'application/json'},body:JSON.stringify(body)})).status
    }""",action)
    assert status==200


def histories(b,f,app,root,sid,out,watch,save):
    handler=app.RequestHandlerClass
    original=handler.do_GET
    fault=None
    def bootstrap(self):
        if self.path=='/bootstrap' and fault:
            if fault=='captive':
                return self.reply(200,('text/html',b'portal'))
            time.sleep(.24)  # expose the neutral frame for capture, never accelerate response
        return original(self)
    handler.do_GET=bootstrap
    owner=f.bff.login('','mai')
    modes=['control','home','same','revoke','logout','captive','offline']
    for i,mode in enumerate(modes):
        for forward in (False,True):
            direction='forward' if forward else 'back'
            width=390 if forward else 320
            rec=dict(id='history-'+mode+'-'+direction,mode=mode,width=width,events=[])
            with open_browser(b,width,720) as ctx,open_browser(b,390,844) as admin:
                p=ctx.new_page()
                p.add_init_script(watch)
                p.on('console',lambda m:rec['events'].append(json.loads(m.text[5:])) if m.text.startswith('gate ') else None)
                detail=(forward if mode not in ('home','same') else not forward)
                target=root+('/r2/v1/'+sid if detail else '/')
                # A restored image document swallowed the departing target's console via CDP.
                # Use the existing public JSON error response as the forward precursor.
                away=root+('/not-found' if forward else '/food.webp')
                rec['precursor']='public-404' if forward else 'image'
                p.on('requestfailed',lambda r:rec.update(network_error=r.failure) if r.is_navigation_request() else None)
                rec['detail']=detail
                try:
                    if mode=='revoke':
                        join(f.bff,f.bff.login('','ha'),issue(f.bff,owner))
                        post(admin,root,'/login',dict(persona='mai'))
                        q=admin.new_page()
                        q.goto(root+'/')
                        q.click('#family')
                        q.wait_for_selector('#invite')
                    post(ctx,root,'/login',dict(persona='ha' if mode=='revoke' else 'mai'))
                    other=ctx.new_page()
                    other.goto(root+'/')
                    other.wait_for_selector('[data-open]')
                    p.bring_to_front()
                    if forward:
                        p.goto(away)
                    p.goto(target)
                    p.wait_for_selector('#savedTime' if detail else '[data-open]')
                    assert 'R3B-OLD' in p.inner_text('main')
                    p.wait_for_function('audit.oldFrame')
                    if forward:
                        p.go_back(wait_until='commit')
                    else:
                        p.goto(away)
                    p.wait_for_function('u=>location.href===u',arg=away)
                    assert any(e[1]=='after-hide' and e[3]=='neutral' for e in rec['events'])
                    if mode=='revoke':
                        q.get_by_role('button',name='Gỡ · Hà').click()
                        q.click('#confirmFamily')
                        q.wait_for_selector('#invite')
                        assert not q.get_by_role('button',name='Gỡ · Hà').count()
                    elif mode!='control':
                        second(other,mode if mode in ('logout','same') else 'home')
                    fault='captive' if mode=='captive' else 'pause'
                    if mode=='offline':
                        ctx.set_offline(True)
                    p.bring_to_front()
                    rec['return_index']=len(rec['events'])
                    try:
                        (p.go_forward if forward else p.go_back)(wait_until='commit')
                    except Error as exc:
                        if mode!='offline' or 'ERR_INTERNET_DISCONNECTED' not in str(exc):
                            raise
                    p.wait_for_timeout(120)
                    if mode=='offline' and not p.locator('main').count():
                        # A browser network error is not a successful application restoration.
                        assert not p.locator('dl,.stats,#savedTime').count()
                        rec['no_document']=True
                        ctx.set_offline(False)
                        assert rec.get('network_error')=='net::ERR_INTERNET_DISCONNECTED'
                        rec['reopen_index']=len(rec['events'])
                        p.goto(target,wait_until='commit')
                    p.wait_for_url(target,wait_until='commit')
                    if mode in ('control','home','same') and not forward:
                        p.screenshot(path=out/(rec['id']+'-return.png'))
                    if mode in ('captive','offline') and not rec.get('no_document'):
                        expect='#retry'
                    elif mode in ('logout','revoke'):
                        expect='#manual,#login,#safe'
                    elif mode in ('home','offline') and detail:
                        expect='#entry'
                    else:
                        expect='#savedTime' if detail else '[data-open]'
                    p.wait_for_selector(expect)
                    p.wait_for_timeout(130)
                    events=rec['events'][rec['return_index']:]
                    shows=[e for e in events if e[1:3]==['life','pageshow']]
                    assert shows and all(e[6]!='protected' for e in shows)
                    rec['persisted']=not rec.get('no_document') and any(e[4] for e in shows)
                    a=p.evaluate("()=>{headerMark('terminal');return audit}")
                    rec['headerWindow']='online-reopen' if rec.get('no_document') else 'return'
                    rec['audit']=a
                    expected=('A' if mode in ('control','same') else 'B' if mode=='home' or rec.get('no_document') else '')
                    check_header(a,expected)
                    first=next(e for e in events if e[1]=='first-visible' and e[3]!='empty')
                    assert first[3]!='protected'
                    rec['first']=first[3]
                    seen=0
                    for e in events:
                        if e[1]=='network' and e[4]=='/pantry' and e[5]=='epoch-same':
                            seen=1
                        if e[1]=='network' and e[4]=='/context' and e[5]=='epoch-same' and seen:
                            seen=2
                        if e[1] in ('insert','old-frame'):
                            assert seen==2 and mode in ('same','control','home','offline')
                            if mode in ('home','offline'):
                                assert e[1]=='insert' and not e[3]
                    if mode not in ('control','same'):
                        assert 'R3B-OLD' not in p.inner_text('main')
                    if mode=='home' and not detail:
                        assert 'Nhà Sen' in p.inner_text('.bar') and 'Nhà Lá' not in p.inner_text('.bar')
                        assert 'R3B-NEW' in p.inner_text('main')
                    if mode in ('same','control'):
                        assert 'Nhà Lá' in p.inner_text('.bar') and 'R3B-OLD' in p.inner_text('main')
                    ctx.set_offline(False)
                    private_clear(p)
                    p.screenshot(path=out/(rec['id']+'-final.png'))
                except Exception as exc:
                    save(rec,exc)
                else:
                    save(rec)
                finally:
                    fault=None
    handler.do_GET=original
