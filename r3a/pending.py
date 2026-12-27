"""Disposable database only. Neither proofs nor request IDs go into receipts."""
import json
import time
from pathlib import Path
import psycopg as pg
from r2b.browser import open_browser,private_clear
from r2b.check import base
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
        with open_browser(b,width,720) as ctx:
            p=ctx.new_page()
            ops=[]
            p.on('request',lambda r:ops.append(r.post_data_json['op']) if r.url.endswith('/seal') else None)
            login(p,root,'mai')
            search(p,sid)
            p.click('[data-open]')
            p.click('#read')
            p.click('#manualColor')
            p.click('#tone1')
            with pg.connect(dbname=base.database) as lock:
                assert lock.execute('SELECT 1 FROM df.label WHERE serial=%s FOR UPDATE',(sid,)).fetchone()
                p.click('#seal')
                for _ in range(80):
                    if lock.execute('SELECT EXISTS(SELECT FROM pg_stat_activity WHERE pg_backend_pid()=ANY(pg_blocking_pids(pid)))').fetchone()[0]:
                        break
                    p.wait_for_timeout(20)
                else:
                    raise AssertionError('missing PG blocker')
                mark('PG label blocks seal')
                for _ in range(2):
                    if width==320:
                        p.go_back()
                    else:
                        p.keyboard.press('Escape')
                    p.wait_for_selector('#back' if not _ else '[data-open]')
                assert p.input_value('#query')==sid
                mark(p.inner_text('li .unread')+' / '+p.inner_text('[data-open]'))
                shot(p,f'{width}-held-list')
                p.click('[data-open]')
                p.wait_for_selector('#back')
                mark(dict(read=p.locator('#read').count(),check=p.locator('#checkSeal').count(),unread='Chưa đọc màu' in p.inner_text('article')))
                shot(p,f'{width}-held-detail')
                private_clear(p)
            mark('released')
            p.wait_for_function("document.querySelector('#checkSeal,#read')")
            if p.locator('#checkSeal').count():
                p.click('#checkSeal')
            else:
                p.reload()
            p.wait_for_selector('#savedTime')
            assert len(ops)==1 and counts(f)==tuple(n+1 for n in before)
            mark('confirmed 1/1/1')
