"""Disposable database only. Neither proofs nor request IDs go into receipts."""
import json
import time
from pathlib import Path
from r2c.p1 import blocked,enter
from r2b.browser import open_browser,private_clear
from r2c.check import claimed,counts

OUT=Path('dist/r3a')


def pending(b,f,root,login,search,shot):
    for width in (320,390):
        sid=claimed(f)
        before=counts(f)
        events=[]
        start=time.monotonic()
        def mark(event):
            events.append([round(1000*(time.monotonic()-start)),event])
            (OUT/f'seal-{width}.json').write_text(json.dumps(events,ensure_ascii=False))
            print('R3a seal',width,events[-1])
        with open_browser(b,width,720) as ctx,open_browser(b,390,844) as peer:
            p=ctx.new_page()
            ops=[]
            p.on('request',lambda r:ops.append(r.post_data_json['op']) if r.url.endswith('/seal') else None)
            login(p,root,'mai')
            search(p,sid)
            p.click('[data-open]')
            p.click('#read')
            p.click('#manualColor')
            p.click('#tone1')
            if width==390:
                q=peer.new_page()
                enter(q,p.url,'lan')
                q.click('#read')
                q.click('#manualColor')
                q.click('#tone0')
            with f.db.transaction():
                assert f.db.execute('SELECT 1 FROM df.label WHERE serial=%s FOR UPDATE',(sid,)).fetchone()
                p.click('#seal')
                blocked(f.db,1)
                mark('PG label blocks seal')
                if width==390:
                    q.click('#seal')
                    blocked(f.db,2)
                    mark('second writer blocked')
                for _ in range(2):
                    if width==320:
                        p.go_back()
                    else:
                        p.keyboard.press('Escape')
                    p.wait_for_selector('#back' if not _ else '[data-open]')
                assert p.input_value('#query')==sid
                mark(p.inner_text('li .unread')+' / '+p.inner_text('[data-open]'))
                assert p.inner_text('li .unread')=='Chờ xác nhận lưu màu'
                assert p.inner_text('[data-open]')=='Mở phiếu'
                shot(p,f'{width}-held-list')
                p.click('[data-open]')
                p.wait_for_selector('#back')
                mark(dict(read=p.locator('#read').count(),check=p.locator('#checkSeal').count(),unread='Chưa đọc màu' in p.inner_text('article')))
                assert p.is_visible('#checkSeal') and not p.locator('#read,canvas,video,#proof').count()
                assert 'Chưa đọc màu' not in p.inner_text('article')
                p.click('#checkSeal')
                p.wait_for_selector('#checkSeal')
                assert len(ops)==1 and counts(f)==before
                shot(p,f'{width}-held-detail')
                private_clear(p)
            mark('released')
            for _ in range(100):
                if counts(f)!=before:
                    break
                p.wait_for_timeout(10)
            p.click('#checkSeal')
            p.wait_for_selector('#savedTime')
            assert len(ops)==1 and counts(f)==tuple(n+1 for n in before)
            assert 'Hồng san hô' in p.inner_text('.reading') and 'Bạn tự chọn' in p.inner_text('.reading')
            if width==390:
                q.wait_for_selector('#savedTime')
                assert q.inner_text('#savedTime')==p.inner_text('#savedTime') and q.inner_text('.reading')==p.inner_text('.reading')
                private_clear(q)
            private_clear(p)
            mark('confirmed 1/1/1')


def disconnects(b,f,root,login,search,shot):
    from .rotations import post
    for mode,width in [('lost',320),('resend',390),('epoch',320)]:
        sid,other=claimed(f),claimed(f)
        before=counts(f)
        with open_browser(b,width,720) as ctx:
            p=ctx.new_page()
            login(p,root,'mai')
            search(p,sid)
            p.click('[data-open]')
            p.click('#read')
            p.click('#manualColor')
            p.click('#tone1')
            held=[]
            attempts=[]
            p.route('**/seal',lambda route:held.append(route),times=1)
            p.on('request',lambda r:attempts.append(r.post_data_json) if r.url.endswith('/seal') else None)
            p.click('#seal')
            p.go_back()
            p.wait_for_selector('#checkSeal')
            p.click('#back')
            p.wait_for_selector('[data-open]')
            assert len(held)==1 and len(attempts)==1
            if mode=='lost':
                assert held[0].fetch().status==200
            with p.expect_event('requestfailed',predicate=lambda r:r.url.endswith('/seal')):
                held[0].abort()
            search(p,other)
            p.click('[data-open]')
            p.wait_for_selector('#read')
            assert p.url.endswith('/'+other)
            p.click('#back')
            p.wait_for_selector('[data-open]')
            search(p,sid)
            if mode=='epoch':
                post(ctx,root,'/login',dict(persona='mai'))
            p.click('[data-open]')
            if mode=='epoch':
                p.wait_for_selector('#read')
                assert not p.locator('#checkSeal,#retrySeal').count() and counts(f)==before
            else:
                if mode=='resend':
                    p.click('#retrySeal')
                    assert len(attempts)==1 and p.is_disabled('#again')
                    p.click('#seal')
                p.wait_for_selector('#savedTime')
                assert 'Hồng san hô' in p.inner_text('.reading') and 'Bạn tự chọn' in p.inner_text('.reading')
                assert counts(f)==tuple(n+1 for n in before)
                shot(p,mode+'-confirmed')
            assert len(attempts)==(2 if mode=='resend' else 1) and attempts[0]==attempts[-1]
            private_clear(p)
            print('PASS seal',mode,width,'other serial independent, no storage, requests',len(attempts),'delta',tuple(x-y for x,y in zip(counts(f),before)))
