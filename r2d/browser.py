"""Two isolated Chromium profiles. Clipboard writes are intercepted in RAM."""
import os
import threading
import traceback
from pathlib import Path

from playwright.sync_api import sync_playwright
from r2b.browser import open_browser,private_clear,sign,submit,via,fixture,PRIVATE,SERIAL,PATH,errors
from r2b.check import payload
from r2c.backend import counts as colors
from .site import local_site
from .backend import cluster
from .check import counts

OUT=Path('dist/r2d')
OUT.mkdir(exist_ok=True,parents=True)


def shot(p,tag):
    assert p.evaluate("""async()=>{
     await document.fonts.ready
     return !location.hash&&!location.search&&!document.querySelector('#proof')&&
       !/[a-f0-9]{64}/.test(document.body.innerText+JSON.stringify(history.state))&&
       document.body.scrollWidth<=innerWidth&&[...document.querySelectorAll('button,select')].every(b=>{
        const r=b.getBoundingClientRect()
        return !r.width||r.height>=47.9})
    }""")
    p.screenshot(path=OUT/f'{p.viewport_size["width"]}-{tag}.png',full_page=True)


def page(ctx):
    p=ctx.new_page()
    p.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async value=>{window.testClip=value}
    }})
    window.leaked=0;window.checked=0
    window.restored=[]
    addEventListener('pageshow',e=>restored.push(e.persisted))
    const tick=()=>{
      if(window.denyOld)checked++
      if(window.denyOld&&/Cá hồi Nhà Lá|Hồng san hô|Lưu lúc/.test(document.body?.innerText||''))leaked++
      requestAnimationFrame(tick)
    }
    tick()""")
    def network(req):
        if any('#' in v or '?' in v for v in (req.url,req.headers.get('referer',''))):
            errors.append('url')
    p.on('request',network)
    return p


def make(p,person,role):
    p.click('#invite')
    p.select_option('#person',str(person))
    p.select_option('#permission',role)
    shot(p,'create-'+role)
    p.click('#issue')
    p.wait_for_selector('#copy')
    shot(p,'copy')
    p.click('#copy')
    p.get_by_text('Đã sao chép liên kết.',exact=True).wait_for()
    link=p.evaluate('()=>{const value=testClip;delete window.testClip;return value}')
    assert link.startswith('https://127.0.0.1:') and len(link.split('#')[-1])==64
    p.click('#return')
    p.wait_for_selector('#invite')
    return link


def recipient(p,root,url,who='ha'):
    p.goto(url)
    p.wait_for_selector('#login')
    assert p.url==root+'/' and not p.evaluate('location.hash')
    sign(p,who)


def remove(p):
    p.get_by_role('button',name='Gỡ · Hà').click()
    shot(p,'remove')
    p.click('#confirmFamily')
    p.wait_for_selector('#invite')
    assert not p.get_by_role('button',name='Gỡ · Hà').count()


def summary(p):
    p.wait_for_selector('#savedTime')
    assert p.inner_text('h1')==PRIVATE
    return p.inner_text('.reading'),p.inner_text('#savedTime')


def activate(p,secret):
    p.fill('[name=name]',PRIVATE)
    submit(p,secret)
    p.click('#confirm')
    p.click('#read')
    p.click('#manualColor')
    p.click('#tone1')
    p.click('#seal')
    return summary(p)


def refusal(p,tag):
    p.wait_for_selector('article #logout')
    assert p.get_by_role('button',name='Đăng xuất',exact=True).count()==1
    assert p.inner_text('#dismiss')=='Đóng' and not p.locator('#accept').count()
    assert 'Sau khi đăng xuất, mở lại liên kết đã nhận và đăng nhập đúng tài khoản.' in p.inner_text('article')
    assert all(home not in p.inner_text('body') for home in ('Nhà Lá','Nhà Sen'))
    assert p.evaluate("""()=>['logout','dismiss'].every(id=>{
     const el=document.getElementById(id),r=el.getBoundingClientRect()
     return r.width>=48&&r.height>=48&&r.top>=0&&r.bottom<=innerHeight&&
      [2,r.height/2,r.height-2].every(y=>document.elementFromPoint(r.x+r.width/2,r.y+y)===el)
    })""")
    shot(p,tag)
    return p.inner_text('main')


def clean_link(p):
    history=p.context.new_cdp_session(p).send('Page.getNavigationHistory')['entries']
    assert all('#' not in x['url'] and '?' not in x['url'] for x in history)
    assert not p.evaluate("location.hash||location.search||/[a-f0-9]{64}/.test(JSON.stringify(history.state)+document.body.innerHTML)")
    private_clear(p)


def recover(p,f,root,link,width):
    before=counts(f)
    p.goto(root+'/')
    p.wait_for_selector('#signIn')
    p.goto(link)
    p.wait_for_selector('#login')
    assert not p.locator('#logout').count()
    sign(p,'an' if width==320 else 'tuan')
    message=refusal(p,'wrong-account')
    clean_link(p)
    p.keyboard.press('Escape')
    p.wait_for_selector('#manual' if width==320 else '.kin #logout')
    p.goto(link)
    assert refusal(p,'reopened')==message
    p.focus('#logout')
    p.keyboard.press('Enter')
    p.wait_for_selector('#signIn')
    p.go_back()
    p.wait_for_selector('#signIn')
    assert not p.locator('#logout,#accept,#dismiss').count()
    clean_link(p)
    assert counts(f)==before
    print('PASS wrong identity, Esc, reopen, one 48px signout, Enter, Back, clean history, zero mutation',width)
    return message


def expired(b,f,root,reference):
    from .backend import verifier
    with open_browser(b,390,844) as ctx,open_browser(b,390,844) as recipient_ctx:
        owner=page(ctx)
        via(owner,root,'link')
        sign(owner,'mai')
        summary(owner)
        owner.click('#family')
        link=make(owner,7,'viewer')
        assert f.db.execute("UPDATE family.invitation SET expires=clock_timestamp()-interval '1 s' WHERE verifier=%s",
                            (verifier(link.split('#')[1]),)).rowcount==1
        before=counts(f)
        user=page(recipient_ctx)
        recipient(user,root,link,'tuan')
        assert refusal(user,'expired')==reference
        user.click('#dismiss')
        user.get_by_text('Chưa tham gia gia đình',exact=True).wait_for()
        user.goto(root+'/invite#'+'0'*64)
        assert refusal(user,'invalid')==reference
        clean_link(user)
        assert counts(f)==before
        print('PASS expired, invalid and wrong account identical, no new receipt or audit')


def walk(b,f,root):
    reference=None
    secret=fixture(f)
    for width,height in [(320,568),(390,844),(768,1024),(1366,936)]:
        with open_browser(b,width,height) as first,open_browser(b,width,height) as second:
            owner=page(first)
            via(owner,root,'link')
            sign(owner,'mai')
            original=activate(owner,secret) if width==320 else summary(owner)
            owner.focus('#family')
            owner.keyboard.press('Enter')
            owner.wait_for_selector('#invite')
            shot(owner,'members')
            owner.keyboard.press('Escape')
            assert summary(owner)==original
            owner.click('#family')
            role='editor' if width in (320,768) else 'viewer'
            url=make(owner,6,role)
            shot(owner,'waiting')
            before=counts(f)
            user=page(second)
            if width in (320,390):
                message=recover(user,f,root,url,width)
                assert reference is None or message==reference
                reference=message
            recipient(user,root,url)
            user.wait_for_selector('#accept')
            shot(user,'preview-'+role)
            user.click('#dismiss')
            user.get_by_text('Chưa tham gia gia đình',exact=True).wait_for()
            assert counts(f)==before
            user.goto(url)
            user.click('#accept')
            user.wait_for_selector('#continue')
            assert tuple(x-y for x,y in zip(counts(f),before))==(1,)*5
            shot(user,'joined')
            user.click('#continue')
            user.wait_for_selector('#family')
            if width in (320,390):
                joined=counts(f)
                user.goto(url)
                assert refusal(user,'used')==reference
                clean_link(user)
                assert counts(f)==joined
                print('PASS same original link correct identity once, used generic, delta 1/1/1/1/1',width)
            user.goto(root+PATH)
            assert summary(user)==original
            shot(user,'summary-'+role)
            user.click('#family')
            user.wait_for_selector('#return')
            assert not user.locator('#invite,.kinRow').count()
            user.click('#return')
            assert summary(user)==original
            if width in (320,390):
                data=payload(f.sample())
                user.goto(root+'/r2/v1/'+data['serial'])
                if role=='editor':
                    assert activate(user,data['proof'])[0]==original[0]
                else:
                    user.wait_for_selector('#back')
                    assert not user.locator('#entry,#read,#seal').count()
                user.goto(root+PATH)
                assert summary(user)==original
            owner.reload()
            owner.get_by_role('button',name='Gỡ · Hà').wait_for()
            shot(owner,'active')
            user.evaluate("""()=>{
             Object.defineProperty(document,'hidden',{value:true,configurable:true})
             document.dispatchEvent(new Event('visibilitychange'))
             window.denyOld=true
            }""")
            assert PRIVATE not in user.inner_text('body')
            remove(owner)
            user.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            user.wait_for_selector('#safe')
            user.wait_for_timeout(130)
            assert user.evaluate('checked>0 && leaked===0') and PRIVATE not in user.inner_text('body')
            shot(user,'revoked')
            restored=user.evaluate('restored')
            user.click('#safe')
            user.wait_for_selector('#manual')
            restored+=user.evaluate('restored')
            restored=list(set(restored))
            restored.sort()
            print('PASS',width,role,'dismiss, join, same color/time, remove, simulated hide/resume, stale frames 0 of',user.evaluate('checked'),'persisted flags',restored)
            private_clear(owner)
            private_clear(user)
            owner.click('#return')
            assert summary(owner)==original
    assert colors(f)==(2,2,2)
    expired(b,f,root,reference)


def extras(b,f,root):
    with open_browser(b,390,844) as ctx,open_browser(b,390,844) as second:
        owner=page(ctx)
        via(owner,root,'link')
        sign(owner,'mai')
        previous=summary(owner)
        owner.click('#family')
        owner.click('#invite')
        owner.select_option('#person','6')
        before=counts(f)
        ops=[]
        def uncertain(route):
            ops.append(route.request.post_data_json['op'])
            if len(ops)==1:
                owner.wait_for_timeout(230)
                assert owner.is_disabled('#issue')
                shot(owner,'pending')
                route.fulfill(status=200,content_type='text/html',body='Wi-Fi')
            elif len(ops)==2:
                assert route.fetch().status==200
                route.abort()
            else:
                route.continue_()
        owner.route('**/family/issue',uncertain)
        for _ in range(2):
            owner.click('#issue')
            owner.wait_for_selector('#issue:enabled')
        owner.click('#issue')
        owner.wait_for_selector('#return')
        owner.get_by_text('Lời mời đã tạo',exact=True).wait_for()
        assert not owner.locator('#copy').count() and len(ops)==3 and len(set(ops))==1
        assert counts(f)[-2:]==tuple(n+1 for n in before[-2:])
        shot(owner,'lost-issue')
        owner.unroute('**/family/issue')
        owner.click('#return')
        owner.get_by_role('button',name='Thu hồi · Hà').click()
        shot(owner,'cancel-review')
        owner.click('#confirmFamily')
        owner.wait_for_selector('#invite')
        assert not owner.get_by_role('button',name='Thu hồi · Hà').count()
        link=make(owner,6,'editor')
        with open_browser(b,390,844) as separate:
            wrong=page(separate)
            recipient(wrong,root,link,'an')
            wrong.wait_for_selector('#dismiss')
            assert 'Nhà Lá' not in wrong.inner_text('body') and not wrong.locator('#accept').count()
            shot(wrong,'wrong')
        user=page(second)
        recipient(user,root,link)
        user.wait_for_selector('#accept')
        old=second.cookies()
        history=second.new_cdp_session(user).send('Page.getNavigationHistory')['entries']
        assert all('#' not in x['url'] for x in history)
        def lose(route):
            assert route.fetch().status==200
            second.clear_cookies()
            second.add_cookies(old)
            route.abort()
        user.route('**/family/accept',lose,times=1)
        pre=counts(f)
        user.click('#accept')
        user.wait_for_selector('#retry')
        shot(user,'lost-accept')
        user.click('#retry')
        user.wait_for_selector('#login')
        sign(user,'ha')
        user.click('#continue')
        user.wait_for_selector('#family')
        assert tuple(x-y for x,y in zip(counts(f),pre))==(1,)*5
        user.goto(root+PATH)
        assert summary(user)==previous
        assert user.evaluate('location.hash')==''
        # Exercise the old cookie directly on actual claim and seal requests.
        data=payload(f.sample())
        calls={}
        def remember(request):
            if request.url.endswith(('/claim','/seal')):
                calls[request.url.split('/')[-1]]=request.post_data_json
        user.on('request',remember)
        user.goto(root+'/r2/v1/'+data['serial'])
        activate(user,data['proof'])
        assert set(calls)=={'claim','seal'}
        def retry():
            for name,body in calls.items():
                status=user.evaluate("""async ([name,body])=>{
                 const csrf=(await (await fetch('/bootstrap')).json()).csrf
                 return (await fetch('/'+name,{method:'POST',headers:{'X-CSRF':csrf,
                  'Content-Type':'application/json'},body:JSON.stringify(body)})).status
                }""",[name,body])
                assert status==400
        user.evaluate("window.dispatchEvent(new Event('blur'));window.denyOld=true")
        assert user.locator('main').is_hidden()
        owner.reload()
        remove(owner)
        retry()
        user.evaluate("window.dispatchEvent(new Event('focus'))")
        user.wait_for_selector('#safe')
        assert user.evaluate('leaked')==0
        user.click('#safe')
        user.wait_for_selector('#manual')
        new_link=make(owner,6,'editor')
        recipient(user,root,new_link)
        user.click('#accept')
        user.click('#continue')
        user.wait_for_selector('#family')
        retry()
        user.goto(root+PATH)
        assert summary(user)==previous
        shot(user,'rejoined')
        private_clear(user)
        print('PASS issue captive + lost ACK, one op, no second copy, cancel, foreign refusal, clean history')
        print('PASS accept lost ACK, login recovery, simulated focus, revoke/G2 old HTTP claim + seal refused, unchanged result')


def logout_race(b,root):
    with open_browser(b,390,844) as ctx:
        p=page(ctx)
        via(p,root,'link')
        sign(p,'mai')
        p.wait_for_selector('#savedTime')
        other=page(ctx)
        other.goto(root+'/')
        other.wait_for_selector('#logout')
        prior=ctx.cookies()[0]['value']
        held=[]
        ctx.route('**/bootstrap',lambda r:held.append(r))
        other.click('#logout')
        for _ in range(120):
            if len(held)==2:
                break
            p.wait_for_timeout(25)
        assert len(held)==2
        # Freeze the cookie each actual request had before delivering either response.
        responses=[r.fetch(headers={'Cookie':r.request.all_headers().get('cookie','')}) for r in held]
        assert all('set-cookie' not in r.headers for r in responses)
        for r,resp in zip(held,responses):
            r.fulfill(response=resp)
        p.wait_for_selector('#login')
        other.wait_for_selector('#manual')
        assert ctx.cookies()[0]['value']!=prior and PRIVATE not in p.inner_text('body')
        assert not p.is_visible('#retry') and not other.is_visible('#retry')
        print('PASS simultaneous bootstrap after logout, rotated anonymous cookie, two neutral screens')


if __name__=='__main__':
    with cluster() as f,local_site(f.bff) as app,sync_playwright() as pw:
        root='https://127.0.0.1:'+str(app.server_port)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-gpu'],
                            env={k:v for k,v in os.environ.items() if not k.startswith('PG')},
                            ignore_default_args=['--disable-back-forward-cache'])
        print('Chrome',b.version)
        try:
            walk(b,f,root)
            extras(b,f,root)
            logout_race(b,root)
            assert not errors
            print('PASS no page errors or query/fragment in requests, no Web Storage, IDB, SW or CacheStorage')
        except Exception as exc:
            print(type(exc).__name__,[(t.name,t.lineno) for t in traceback.extract_tb(exc.__traceback__)])
            for context in b.contexts:
                for p in context.pages:
                    if not p.is_closed():
                        print('controls',p.evaluate("Array.from(document.querySelectorAll('button'),e=>e.id)"))
            raise SystemExit(1) from None
        finally:
            b.close()
            app.shutdown()
