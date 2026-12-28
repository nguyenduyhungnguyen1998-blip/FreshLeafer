"""Scripted fake household only. Timings include the test driver and captures."""
from time import monotonic
from r5b.pending import pending
from r5c.browser import paper, quick, record


def read(p, root, sid, j):
    p.goto(root+'/r2/v1/'+sid)
    quick.sign(p,'lan')
    def tap(name):
        p.get_by_role('button',name=name,exact=True).click()
        j['actions'].append(name)
    tap('Đọc ô đổi màu')
    tap('Chụp ô màu')
    p.locator('[role=alert]').filter(has_text='Chọn ảnh có sẵn').wait_for()
    assert p.is_visible('#choose.primary') and not p.locator('#shoot.primary').count()
    assert p.evaluate("document.querySelector('[role=alert]').getBoundingClientRect().bottom<=document.querySelector('#choose').getBoundingClientRect().top")
    paper.capture(p,j,'color-denied')
    with p.expect_file_chooser() as fc:
        tap('Chọn ảnh có sẵn')
    fc.value.set_files(paper.SAMPLE.absolute())
    p.locator('#aim canvas').click()
    p.wait_for_selector('#lens')
    assert p.is_visible('#ring')
    paper.capture(p,j,'roi')
    p.click('#use')
    paper.title(p,'Xem lại màu')
    assert 'Từ ảnh bạn chọn' in p.inner_text('.reading')
    paper.capture(p,j,'review')
    p.go_back()
    p.wait_for_selector('#read')
    tap('Đọc ô đổi màu')
    tap('Tự chọn màu')
    tap('Tím')
    assert 'Bạn tự chọn' in p.inner_text('.reading')
    tap('Quay lại')
    paper.title(p,'Cá trùng')


def journeys(b,root,f,rows,bag):
    sid = bag(9)
    before = f.counts(),paper.counts(f)
    for w,h in paper.CONFIGS:
        for z in (1,2):
            reduced = (w==320)==(z==1)
            for task in paper.TASKS:
                key = f'after-{w}-{z}-{task}'
                j = dict(id=key, task=task, width=w, height=h, zoom=z, reduce=reduced,
                         version='after', actions=[], screens={})
                with paper.profile(b,w,h,z,reduced) as p:
                    writes = []
                    p.on('request',lambda r: writes.append(r.method) if r.url.endswith(('/claim','/seal')) else None)
                    p.add_init_script("""addEventListener('click',e=>{
                       if(e.isTrusted)window.firstClick??=performance.now()
                    },true)""")
                    start = monotonic()
                    if task == 'color-preview':
                        read(p,root,sid,j)
                    else:
                        paper.journey(p,root,sid,j)
                    if task=='cook-home':
                        j['bags'] = []
                        for n in (7,9):
                            row = next(r for r in rows if r['first_serial']==bag(n))
                            card = p.locator('li').filter(has_text=row['alias']).inner_text()
                            assert row['place']=='cool'
                            assert all(s in card for s in (bag(n),str(n*100)+' g','Ngăn mát',
                                       '/'.join(row['expiry'].split('-')[::-1])))
                            j['bags'].append(card)
                    j.update(first_trusted_click_ms=p.evaluate('window.firstClick'),
                             elapsed_ms=round((monotonic()-start)*1000),db_before=before,
                             db_after=(f.counts(),paper.counts(f)),claim_or_seal=writes)
                    assert j['first_trusted_click_ms'] and j['db_after']==before and not writes
                    record('proxy',**j)
                    print(key,j['elapsed_ms'])
    paper.reader.parity(b,root)
    paper.permissions(b,root,f,sid)
    paper.camera(b,root,f,sid)
    assert before == (f.counts(),paper.counts(f))
    paper.handoff(b,root,f,sid,bag(7))
    pending(b,f,root)
