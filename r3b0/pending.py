"""One committed seal across a lost ACK, a superseded query and a read-only retry."""
from .headers import check_header
from r2b.browser import open_browser,private_clear
from r2b.check import payload
from r2c.backend import counts
from r3a.rotations import post


def pending(b,f,root,watch,out,save):
    from r3a.browser import search
    before=f.counts()+counts(f)
    data=payload(f.sample())
    sid=data['serial']
    f.bff.claim(f.bff.login('','mai'),data)
    record=dict(id='pending-retry',width=320)
    with open_browser(b,320,568) as ctx:
        post(ctx,root,'/login',dict(persona='mai'))
        p=ctx.new_page()
        p.add_init_script(watch)
        try:
            p.goto(root+'/')
            search(p,sid)
            p.press('[data-open]','Enter')
            p.click('#read')
            p.click('#manualColor')
            p.click('#tone1')
            seal=[]
            # Keep interception active when Playwright removes the last one-shot
            # pantry handler. Disabling Fetch would otherwise release the parked seal.
            p.route('**/seal',lambda r:seal.append(r))
            p.click('#seal')
            p.go_back()
            p.wait_for_selector('#checkSeal')
            p.keyboard.press('Escape')
            p.wait_for_selector('[data-open]')
            assert len(seal)==1
            late=[]
            p.route('**/pantry',lambda r:late.append(r),times=1)
            p.fill('#query','ZERO-SENTINEL')
            p.press('#query','Enter')
            for _ in range(100):
                if late:
                    break
                p.wait_for_timeout(20)
            snapshot=late[0].fetch()
            assert snapshot.json()['matched_total']==0
            search(p,sid)
            p.evaluate("""()=>{
              audit.stale=0
              new MutationObserver(ms=>{
                for(const m of ms)for(const n of m.addedNodes)
                  if(n.textContent.includes('Không tìm thấy món'))audit.stale++
              }).observe(document.querySelector('main'),{childList:true,subtree:true})
            }""")
            p.evaluate("headerMark('superseded')")
            late[0].fulfill(response=snapshot)
            p.wait_for_timeout(150)
            assert p.inner_text('.unread')=='Chờ xác nhận lưu màu'
            record['still_held_after_query']=counts(f)==before[4:]
            assert record['still_held_after_query'] and len(seal)==1
            # First bootstrap loads the route. Stall only the next verification GET.
            cdp=ctx.new_cdp_session(p)
            hits=[]
            def pause(e):
                hits.append(e['requestId'])
                if len(hits)!=2:
                    cdp.send('Fetch.continueRequest',{'requestId':e['requestId']})
            cdp.on('Fetch.requestPaused',pause)
            cdp.send('Fetch.enable',{'patterns':[{'urlPattern':root+'/bootstrap'}]})
            p.press('[data-open]','Enter')
            p.wait_for_selector('#checkSeal')
            cdp.send('Fetch.disable')
            cdp.detach()
            assert not p.locator('#read,#proof,canvas,video').count()
            assert 'Chưa đọc màu' not in p.inner_text('article')
            assert p.evaluate('audit.stale')==0
            p.screenshot(path=out/'pending.png')
            record['still_held_after_retry']=counts(f)==before[4:]
            assert record['still_held_after_retry'] and len(seal)==1
            assert seal[0].fetch().status==200
            with p.expect_event('requestfailed',predicate=lambda r:r.url.endswith('/seal')):
                seal[0].abort()
            p.press('#checkSeal','Enter')
            p.wait_for_selector('#savedTime')
            assert 'Hồng san hô' in p.inner_text('.reading')
            p.screenshot(path=out/'confirmed.png')
            p.wait_for_function("audit.header.some(r=>r[2]==='frame'&&r[3]==='A'&&r[1]===audit.net.length) && !!document.querySelector('#savedTime')")
            a=p.evaluate('audit')
            check_header(a,'A')
            assert sum(e[3:5]==['/bootstrap','deadline'] for e in a['net'])>=1
            assert sum(e[3:5]==['/seal','sent'] for e in a['net'])==1
            record['delta']=[x-y for x,y in zip(f.counts()+counts(f),before)]
            assert record['delta']==[1]*7
            private_clear(p)
        except Exception as exc:
            record['audit']=p.evaluate('audit')
            save(record,exc)
        else:
            record['audit']=a
            save(record)
