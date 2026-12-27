"""Paired profiles of one fixture. All instrumentation lives in the test page only."""
from hashlib import sha256
from pathlib import Path
from time import monotonic
from r4.site import local_site as parent
from .browser import paper, quick, OUT, record
from .site import PINS, EDITS

HITS = """e=>{
 const b=e.getBoundingClientRect(),points=[]
 // Sample 3px from straight edges. Stay within the rounded corners at both zooms.
 const inset=6*Number(getComputedStyle(document.body).zoom)
 for(const dx of [-1,0,1]) for(const dy of [-1,0,1]){
   const d=dx&&dy?inset:3
   const x=b.left+b.width/2+dx*(b.width/2-d)
   const y=b.top+b.height/2+dy*(b.height/2-d)
   points.push(y<0||y>=innerHeight?null:e.contains(document.elementFromPoint(x,y)))
 }
 return [b.top,b.bottom,points]
}"""
ARM = """()=>{
 const hit=HITS
 window.samples=new Promise(resolve=>{
  document.querySelector('#use').addEventListener('click',e=>{
   const start=performance.now(),raw=[]
   requestAnimationFrame(function tick(){
    const card=document.querySelector('.reading')
    raw.push([performance.now()-start,hit(document.querySelector('.note')),
     hit(document.querySelector('#seal')),card.getAnimations().length,
     document.activeElement.tagName,e.isTrusted])
    if(performance.now()-start>240&&raw.length>=3)resolve(raw)
    else requestAnimationFrame(tick)
   })
  },{once:true})
 })
}""".replace('HITS', HITS)


def assets(p, old, root):
    assert len(PINS) == 19
    for path, pin in PINS.items():
        before, after = [p.request.get(base+path) for base in (old, root)]
        assert before.ok and after.ok and sha256(before.body()).hexdigest() == pin
        expected = before.body()
        for key, anchor, copy, _ in EDITS:
            if key == path:
                assert expected.count(anchor.encode()) == 1
                expected = expected.replace(anchor.encode(), copy.encode())
        if path == '/app.css':
            expected += b'\n'+Path(__file__).with_name('presentation.css').read_bytes()
        assert after.body() == expected
        record('assets', path=path, before=pin, after=sha256(expected).hexdigest())


def walk(p, base, folder, sid, saved, fresh, w, h, z, reduce, candidate):
    folder.mkdir(parents=True, exist_ok=True)
    key = folder.name
    def shot(stage, selector):
        p.wait_for_selector(selector)
        p.evaluate('document.fonts.ready.then(()=>true)')
        p.evaluate('scrollTo(0,0)')
        p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
        m = p.evaluate(paper.MEASURE)
        lead = p.locator(selector).first
        box = lead.bounding_box()
        m.update(lead=box, selector=selector)
        if stage == 'pantry':
            m['first'] = p.locator('li').first.bounding_box()
            m['next'] = p.locator('li').nth(1).bounding_box()
            m['row'] = p.locator('li').first.inner_text()
            assert p.locator('[data-open]').count() == 100
            if candidate and w == 320 and z == 1:
                assert m['first']['y'] < 350 and m['next']['y'] < h
        p.screenshot(path=folder/(stage+'.jpg'), quality=86)
        if p.evaluate('document.documentElement.scrollHeight') > 62000:
            p.screenshot(path=folder/(stage+'-full.png'), full_page=True)
        else:
            p.screenshot(path=folder/(stage+'-full.jpg'), quality=82, full_page=True)
        lead.scroll_into_view_if_needed()
        m['test'] = lead.evaluate(HITS)
        record('geometry', case=key, stage=stage, **m)
        if candidate:
            assert m['overflow'] == m['top'] == 0, (key, stage, m['overflow'], m['top'])
            for item in m['controls']:
                assert min(item['w'], item['h']) >= 48*z, (key, stage, item)
            assert all(m['test'][2]), (key, stage, m['test'])
            if stage == 'home' and z == 1:
                assert all(c['hit'] for c in m['controls'])
    p.goto(base+'/')
    shot('home', '#camera')
    p.goto(base+'/r2/v1/'+sid)
    shot('login', '#login button')
    quick.sign(p, 'lan')
    shot('paper', '#read')
    p.click('#read')
    shot('reader', '#choose')
    with p.expect_file_chooser() as fc:
        p.click('#choose')
    fc.value.set_files(paper.SAMPLE.absolute())
    p.locator('#aim canvas').click()
    p.wait_for_selector('#ring')
    p.wait_for_selector('#lens')
    shot('roi', '#use')
    p.evaluate(ARM)
    p.click('#use')
    raw = p.evaluate('samples')
    record('motion', case=key, frames=raw)
    assert all(focus == 'H1' and trusted and note[1] <= btn[0] and
               False not in note[2]+btn[2] and (not reduce or active == 0)
               for _, note, btn, active, focus, trusted in raw)
    assert len({tuple(note[:2]+btn[:2]) for _, note, btn, *_ in raw}) == 1
    p.keyboard.press('Enter')
    p.wait_for_selector('#seal')
    assert p.evaluate("document.activeElement.tagName==='H1'")
    shot('preview', '#seal')
    if candidate:
        paper.check_frames(p, dict(id=key, height=h, reduce=reduce))
        for sel in ('#seal', '.note'):
            assert all(p.locator(sel).evaluate(HITS)[2])
    p.goto(base+'/r2/v1/'+saved)
    shot('saved', '#back')
    p.goto(base+'/r2/v1/'+fresh)
    shot('entry', '#expand')
    quick.propose(p, quick.TEXT)
    shot('quick', '#applyQuick')
    p.goto(base+'/')
    shot('pantry', '[data-open]')
    p.fill('#query', 'cá trùng')
    p.wait_for_function("()=>document.querySelectorAll('[data-open]').length===10")
    shot('bags', '[data-open]')


def screens(b, root, f, a, bag):
    before = (f.counts(), paper.counts(f))
    fresh = f.sample()[0]
    with paper.serve(parent, f) as old:
        with paper.profile(b, 320, 568, 1, True) as p:
            p.goto(root+'/')
            assets(p, old, root)
        for w, h in paper.CONFIGS:
            for z in (1, 2):
                for reduce in (False, True):
                    for label, base in [('before', old), ('after', root)]:
                        key = f'{label}-{w}-{z}-'+('reduced' if reduce else 'full')
                        start = monotonic()
                        with paper.profile(b, w, h, z, reduce) as p:
                            walk(p, base, OUT/key, bag(9), bag(1), fresh, w, h, z, reduce, base==root)
                        print(key, round(monotonic()-start, 2))
                        assert before == (f.counts(), paper.counts(f))
    from .warnings import paired
    paired(b, root, f, bag)
