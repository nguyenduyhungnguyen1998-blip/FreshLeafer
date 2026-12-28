"""R5b navigation with an outstanding seal. The R2c runner keeps its original route."""
import time
from r2b.browser import open_browser,private_clear
from r2c.backend import counts
from r2c.p1 import new,ready,enter,blocked,shot


def pending(b,f,root):
    # Keep the second writer, receipt and explicit retry cases.
    for other,width,height in [(False,320,568),(True,390,844)]:
        url=new(f,root)
        before=counts(f)
        with open_browser(b,width,height) as ctx,open_browser(b,390,844) as owner:
            p=ctx.new_page()
            enter(p,url)
            ready(p)
            if other:
                q=owner.new_page()
                enter(q,url,'mai')
                ready(q,0)
            requests=[]
            p.on('request',lambda r:requests.append(1) if r.url.endswith('/seal') else None)
            with f.db.transaction():
                f.db.execute('SELECT serial FROM df.label WHERE serial=%s FOR UPDATE',(url.split('/')[-1],))
                p.click('#seal')
                blocked(f.db,1)
                if other:
                    p.keyboard.press('Escape')
                    q.click('#seal')
                    blocked(f.db,2)
                else:
                    p.go_back()
                p.wait_for_selector('#checkSeal')
                p.click('#checkSeal')
                p.wait_for_selector('#checkSeal')
                assert 'Chưa đọc màu' not in p.inner_text('body') and not p.locator('#read').count()
                assert counts(f)==before and len(requests)==1
                shot(p,'pending-return')
            for _ in range(100):
                if counts(f)!=before:
                    break
                time.sleep(.01)
            assert counts(f)==tuple(n+1 for n in before)
            if other:
                q.wait_for_selector('#savedTime')
                assert q.inner_text('.reading strong')=='Hồng san hô'
            p.click('#checkSeal')
            p.wait_for_selector('#savedTime')
            date=p.inner_text('#savedTime')
            assert p.inner_text('.reading strong')=='Hồng san hô' and len(requests)==1
            assert date==f.db.execute("""SELECT to_char(saved_at AT TIME ZONE 'Asia/Ho_Chi_Minh',
              '"Lưu lúc "HH24:MI" · "DD/MM/YYYY') FROM paper.observation WHERE serial=%s""",
              (url.split('/')[-1],)).fetchone()[0]
            assert not other or q.inner_text('#savedTime')==date
            shot(p,'saved-date')
            times=p.evaluate("""async()=>{
             const m=await import('/paper.js')
             return ['2026-12-31T16:59:59Z','2026-12-31T17:00:00Z'].map(m.savedTime)
            }""")
            assert times==['Lưu lúc 23:59 · 31/12/2026','Lưu lúc 00:00 · 01/01/2027']
            private_clear(p)
            print('PASS blocked precommit','Esc + second writer' if other else 'Back',
                  width,'delta 1/1/1, authoritative saved time',date,times)

    # A first, definite refusal can return to the selection screen.
    with open_browser(b,320,568) as ctx:
        p=ctx.new_page()
        enter(p,new(f,root))
        before=counts(f)
        ready(p)
        def refuse(route):
            import json
            data=route.request.post_data_json
            data['epoch']=''
            route.continue_(post_data=json.dumps(data))
        p.route('**/seal',refuse,times=1)
        p.click('#seal')
        p.wait_for_selector('#read')
        assert counts(f)==before
        print('PASS definite denial, fresh context permits selection, no writes')

    for lost in (False,True):
        url=new(f,root)
        before=counts(f)
        with open_browser(b,390,844) as ctx:
            p=ctx.new_page()
            enter(p,url)
            ready(p)
            held=[]
            def hold(route):
                held.append(route)
            p.route('**/seal',hold,times=1)
            attempts=[]
            p.on('request',lambda r:attempts.append(r.post_data_json) if r.url.endswith('/seal') else None)
            p.click('#seal')
            p.click('#abort')
            p.wait_for_selector('#checkSeal')
            assert len(held)==1 and len(attempts)==1
            if lost:
                assert held[0].fetch().status==200
            with p.expect_event('requestfailed',predicate=lambda r:r.url.endswith('/seal')):
                held[0].abort()
            p.click('#checkSeal')
            if not lost:
                p.click('#retrySeal')
                assert len(attempts)==1 and not p.locator('#read').count()
                shot(p,'retry-explicit')
                p.click('#seal')
            p.wait_for_selector('#savedTime')
            assert len(attempts)==(1 if lost else 2) and attempts[0]==attempts[-1]
            assert counts(f)==tuple(n+1 for n in before)
            print('PASS left and lost ACK' if lost else 'PASS explicit exact retry after disconnect',
                  'attempts',len(attempts),'delta 1/1/1')

    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        enter(p,new(f,root))
        ready(p)
        held=[]
        p.route('**/seal',lambda r:held.append(r),times=1)
        p.click('#seal')
        p.go_back()
        p.click('#back')
        p.wait_for_selector('#newPaper')
        assert not p.locator('.reading,#read,#checkSeal').count()
        p.click('#newPaper')
        p.wait_for_selector('#manual')
        assert held[0].fetch().status==200
        held[0].abort()
        p.wait_for_timeout(120)
        assert p.is_visible('#manual') and not p.locator('.reading,#read,#checkSeal').count()
        print('PASS late outcome after route exit, no repaint')
