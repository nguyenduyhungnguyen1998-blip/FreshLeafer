"""Run original assertions against R5c on a fresh synthetic cluster per suite."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from r5b import browser as paper
from r5a import browser as pantry
from r4 import browser as quick
from r3b1 import browser as ram
from r3a.rotations import rotations
from .site import local_site, CAP

OUT = Path('dist/r5c')
OUT.mkdir(exist_ok=True, parents=True)


def record(name, **data):
    with (OUT/(name+'.jsonl')).open('a') as stream:
        print(json.dumps(data, ensure_ascii=False), file=stream)


def proxy(b, root, f, a, bag):
    from r5b.pending import pending
    sid = bag(9)
    paper.matrix(b, root, f, sid, 'after')
    before = f.counts(), paper.counts(f)
    paper.reader.parity(b, root)
    paper.permissions(b, root, f, sid)
    paper.camera(b, root, f, sid)
    assert before == (f.counts(), paper.counts(f))
    paper.handoff(b, root, f, sid, bag(7))
    pending(b, f, root)


def delayed(b, root, f, a):
    for width, height in paper.CONFIGS:
        with paper.profile(b, width, height, 1, False) as p:
            pantry.login(p, root, 'mai')
            p.wait_for_selector('.stats')
            held = []
            p.route('**/pantry', lambda r: held.append(r), times=1)
            p.fill('#query', 'cá trùng')
            for _ in range(120):
                if held:
                    break
                p.wait_for_timeout(25)
            route, = held
            response = route.fetch()
            assert response.json()['matched_total'] == 10
            assert p.inner_text('#result') == '' and not p.locator('.stats,li').count()
            p.evaluate("""()=>{
              window.late={frames:0,bad:0,added:0}
              const old=n=>/Cá trùng|Kết quả lọc · 10 món/.test(n.textContent)
              new MutationObserver(ms=>{
                for(const m of ms) for(const n of m.addedNodes) if(old(n)) late.added++
              }).observe(document.querySelector('main'),{childList:true,subtree:true})
              requestAnimationFrame(function sample(){
                late.frames++
                if(old(document.querySelector('main')))late.bad++
                requestAnimationFrame(sample)
              })
            }""")
            pantry.search(p, 'Đậu phụ Huế')
            route.fulfill(response=response)
            p.wait_for_timeout(400)
            pantry.compare(p, f, a, 'Đậu phụ Huế')
            data = p.evaluate('late')
            record('query', width=width, **data)
            assert data['frames'] and data['bad'] == data['added'] == 0
            print('Delayed query', width, data)


def security(b, root, f, a, bag):
    with pantry.open_browser(b, 320, 568) as ctx:
        p = pantry.new(ctx)
        pantry.login(p, root, 'mai')
        p.wait_for_selector('.stats')
        p.evaluate('meter.writes=0')
        pantry.actions(p, f, a, root)
    pantry.variants(b, root, f, a)
    delayed(b, root, f, a)
    sid = f.bff.pantry(a, dict(paper.ALL, query='Đậu phụ Huế'))['items'][0]['first_serial']
    rotations(b, f, root, sid, a)
    ram.overlap_cases(b, f, root, ram.OUT)
    ram.late_cases(b, f, root, ram.OUT)


def entry(b, root, f):
    from r4.fence import fences
    quick.OUT.mkdir(exist_ok=True, parents=True)
    sid, secret = f.sample()
    quick.matrix(b, root, sid, False)
    for w, h in paper.CONFIGS:
        for z in (1, 2):
            with paper.profile(b, w, h, z, z == 2) as p:
                quick.enter(p, root+'/r2/v1/'+sid)
                p.click('#expand')
                traffic = []
                p.on('request', lambda req: traffic.append(req.method))
                for n in (240, 239, 257):
                    p.fill('#phrase', '')
                    p.keyboard.insert_text('Tôm 300g'.ljust(n))
                    assert len(p.input_value('#phrase')) == min(n, 240)
                    if n >= 240:
                        assert p.inner_text('#quickStatus') == CAP
                        rect = p.locator('#quickStatus').bounding_box()
                        record('cap', width=w, zoom=z, n=n, rect=rect)
                        assert rect['y'] >= 0 and rect['y'] + rect['height'] <= h, rect
                        p.screenshot(path=OUT/f'cap-{w}-{z}-{n}.png')
                    p.click('#suggest')
                    if n >= 240:
                        assert not p.locator('#applyQuick').count()
                        assert p.inner_text('#quickStatus') == CAP
                        p.focus('#phrase')
                        p.keyboard.press('Control+End')
                        p.keyboard.press('Backspace')
                        assert len(p.input_value('#phrase')) == 239 and not p.inner_text('#quickStatus')
                        p.click('#suggest')
                    assert p.input_value('[data-field=grams]') == '300'
                p.press('#applyQuick', 'Enter')
                assert p.evaluate("document.activeElement.id==='quickStatus'")
                assert p.is_visible('#quickStatus') and not traffic
                print('Cap recovery and focus', w, z)
    assert f.counts() == (0,)*4
    quick.claim(b, root, sid, secret, f)
    assert f.counts() == (1,)*4
    fences(b, root, *f.sample(), f, quick.OUT)
    assert f.counts() == (1,)*4


def run(suite):
    with paper.cluster() as f, paper.serve(local_site, f) as root, sync_playwright() as pw:
        b = pw.chromium.launch(args=['--disable-gpu'], env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            print(suite, b.version, f.db.execute('show server_version').fetchone()[0])
            if suite == "family":
                from .family import invitations
                invitations(b, f, root)
                assert not pantry.errors
                return
            if suite == 'entry':
                return entry(b, root, f)
            a = f.bff.login('', 'mai')
            if suite == 'ram':
                ram.seed(f, a)
                ram.run(b, root)
                ram.tab_cases(b, f, root, ram.OUT)
                ram.histories(pw, root, ram.WATCH, ram.OUT)
                return
            paper.fixture(f, a)
            rows = f.bff.pantry(a, dict(paper.ALL, query='cá trùng'))['items']
            def bag(n):
                return next(r['first_serial'] for r in rows if r['alias']=='Túi cá '+str(n))
            paper.OUT.mkdir(parents=True, exist_ok=True)
            paper.reader.OUT = paper.OUT
            if suite == 'screens':
                paper.QR = OUT/'screens-qr.png'
                paper.SAMPLE = OUT/'screens-patch.png'
            if suite in ('proxy', 'screens'):
                paper.labels(bag(9))
            if suite == 'screens':
                from .screens import screens
                screens(b, root, f, a, bag)
            else:
                {'proxy': proxy, 'security': security}[suite](b, root, f, a, bag)
            assert not pantry.errors
        finally:
            b.close()


if __name__ == '__main__':
    run(os.environ["R5C_SUITE"])
