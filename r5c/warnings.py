"""Narrow decision checks. No change to the sandbox or to the existing gates."""
from hashlib import sha256
import json
from .browser import paper, quick, OUT, record
from .screens import ARM, HITS
from .site import PINS

# SHA-256 over the sorted path -> SHA-256 JSON from the 9406dbc HTTP capture.
BASE = '484f099aa8348e39acca262eca9152d99ccace8a644febb16482f669b355774c'
PACKAGE = 'Kiểm tra đúng nhà, đúng gói. Đổi hoặc chia gói cần giấy mới.'
DELTA = {
    '/page.js': (PACKAGE, 'Mỗi giấy chỉ gắn một gói. '+PACKAGE),
    '/paper.js': ('Màu không xác định hạn dùng hay độ an toàn.',
                  'Màu không cho biết độ tươi, hạn dùng hay độ an toàn.'),
}
LIMIT = 'Màu chỉ để đối chiếu, không xác định độ tươi, hạn dùng hay độ an toàn.'


def verify(ctx, root, previous):
    prior = {}
    for path in PINS:
        response = ctx.request.get(root+path)
        assert response.ok
        data = response.body()
        old = data
        if path in DELTA:
            a, b = (s.encode() for s in DELTA[path])
            assert data.count(b) == 1
            old = data.replace(b, a)
            assert old.count(a) == 1 and old.replace(a, b) == data
        if previous:
            control = ctx.request.get(previous+path)
            assert control.ok and control.body() == old
        prior[path] = sha256(old).hexdigest()
        record('warning-assets', path=path, before=prior[path], after=sha256(data).hexdigest())
    assert len(prior) == 19 and sha256(json.dumps(prior, sort_keys=True).encode()).hexdigest() == BASE


# Keep the existing hit pattern. Only this test scrolls to frame both controls.
SAMPLE = """async id=>{
 const note=document.querySelector('.note'),cta=document.getElementById(id),hit=HITS
 const a=note.getBoundingClientRect(),b=cta.getBoundingClientRect()
 if(a.top<0 || b.bottom>innerHeight)scrollBy(0,(a.top+b.bottom-innerHeight)/2)
 const frames=[],start=performance.now()
 do {
   await new Promise(requestAnimationFrame)
   frames.push([performance.now()-start,hit(note),hit(cta)])
 }while(performance.now()-start<240||frames.length<3)
 return frames
}""".replace('HITS', HITS)


def decision(p, key, button, text, h, z):
    p.wait_for_selector('#'+button)
    assert p.inner_text('.note') == text
    assert p.evaluate("document.activeElement.tagName==='H1'")
    p.evaluate("document.fonts.ready.then(()=>true)")
    p.keyboard.press('Enter')
    assert p.evaluate("document.activeElement.tagName==='H1' && window.enterTrusted===true")
    geom = p.evaluate(paper.MEASURE)
    assert not geom['overflow'] and geom['top'] == 0
    assert all(min(c['w'],c['h']) >= 48*z for c in geom['controls'])
    for selector in ('.note', '#'+button):
        assert p.locator(selector).evaluate('e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight')
    prefix = OUT/'warnings'/(key+'-'+button)
    p.screenshot(path=str(prefix)+'-fold.png')
    p.screenshot(path=str(prefix)+'-full.png', full_page=True)
    samples = p.evaluate(SAMPLE, button)
    record('warning-hits', key=key, button=button, text=text, geometry=geom, samples=samples)
    p.screenshot(path=str(prefix)+'-decision.png')
    assert all(0 <= a[0] < a[1] <= b[0] < b[1] <= h and all(a[2]+b[2])
               for _,a,b in samples), (key, button, samples[0])
    assert len({tuple(a[:2]+b[:2]) for _,a,b in samples}) == 1
    p.keyboard.press('Tab')
    assert p.evaluate('document.activeElement.id') == button
    p.keyboard.press('Shift+Tab')
    p.keyboard.press('Tab')
    assert p.evaluate('document.activeElement.id') == button


def paired(b, root, f, bag, previous=None):
    (OUT/'warnings').mkdir(parents=True, exist_ok=True)
    with paper.profile(b,320,568,1,True) as p:
        p.goto(root+"/")
        verify(p.context, root, previous)
    sid, secret = f.sample()
    saved = bag(1)
    source, stamp = f.db.execute("""SELECT source, to_char(saved_at AT TIME ZONE 'Asia/Ho_Chi_Minh',
        '"Lưu lúc "HH24:MI" · "DD/MM/YYYY') FROM paper.observation WHERE serial=%s""",(saved,)).fetchone()
    assert source == 'manual'
    before = (f.counts(), paper.counts(f))
    for w,h in paper.CONFIGS:
        for z in (1,2):
            for reduced in (False,True):
                for i,host in enumerate((previous, root)):
                    if not host:
                        continue
                    key = f'{"after" if i else "before"}-{w}-{z}-{"reduced" if reduced else "full"}'
                    with paper.profile(b,w,h,z,reduced) as p:
                        writes = []
                        p.on('request',lambda r: writes.append(r.method) if r.url.endswith(('/claim','/seal')) else None)
                        p.add_init_script("""document.addEventListener('keydown',e=>{
                          if(e.key==='Enter')window.enterTrusted=e.isTrusted&&e.target.tagName==='H1'
                        },true)""")
                        quick.enter(p,host+'/r2/v1/'+sid,'lan')
                        p.fill('[name=name]','Cá trùng')
                        p.locator('summary').click()
                        p.fill('[name=alias]','Túi cá mới')
                        p.fill('[name=grams]','350')
                        quick.submit(p,secret)
                        assert secret not in p.inner_text('body') and not p.locator('#proof').count()
                        decision(p,key,'confirm',DELTA['/page.js'][i],h,z)
                        p.keyboard.press('Escape') if reduced else p.go_back()
                        p.wait_for_selector('#entry')
                        assert not p.input_value('#proof') and p.input_value('[name=grams]')=='350'
                        p.goto(host+'/r2/v1/'+bag(9))
                        p.wait_for_selector('#read')
                        assert 'Túi cá 9 · 900 g' in p.inner_text('.bag')
                        p.click('#read')
                        with p.expect_file_chooser() as fc:
                            p.press('#choose','Enter')
                        fc.value.set_files(paper.SAMPLE.absolute())
                        p.locator('#aim canvas').click()
                        p.wait_for_selector('#ring')
                        p.wait_for_selector('#lens')
                        p.evaluate(ARM)
                        p.click('#use')
                        raw = p.evaluate('samples')
                        record('warning-motion',key=key, frames=raw)
                        assert all(focus=='H1' and trusted and note[1]<=cta[0] and False not in note[2]+cta[2]
                                   for _,note,cta,_,focus,trusted in raw)
                        assert len({tuple(a[:2]+c[:2]) for _,a,c,*_ in raw})==1
                        assert bool(max(r[3] for r in raw)) == (not reduced)
                        assert 'Từ ảnh bạn chọn' in p.inner_text('.reading') and p.inner_text('#seal')=='Chốt màu'
                        decision(p,key,'seal','Chỉ lưu một lần, không thể sửa. '+DELTA['/paper.js'][i],h,z)
                        p.go_back() if reduced else p.keyboard.press('Escape')
                        p.wait_for_selector('#read')
                        p.goto(host+'/r2/v1/'+saved)
                        p.wait_for_selector('#savedTime')
                        assert p.inner_text('#savedTime')==stamp and 'Bạn tự chọn' in p.inner_text('.reading')
                        assert p.inner_text('#savedTime + p')==LIMIT and not p.locator('#seal,#read').count()
                        p.screenshot(path=OUT/'warnings'/(key+'-saved.png'), full_page=True)
                        after = (f.counts(), paper.counts(f))
                        record('warning-state',key=key, before=before, after=after, source=source, stamp=stamp,
                               claim_or_seal=writes, confirm_exit='Escape' if reduced else 'Back',
                               seal_exit='Back' if reduced else 'Escape', trusted_enter=True, tab=['confirm','seal'])
                        assert before==after and not writes
                        print('Warnings',key,'OK',before,after,flush=True)
