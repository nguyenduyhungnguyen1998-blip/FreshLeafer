"""Pair both servers against the same database, including generated full IDs."""
from hashlib import sha256
from pathlib import Path
from time import monotonic
from r5c import screens as view, warnings as gate
from r5c.site import local_site as parent
from r5c.browser import paper, pantry, quick, OUT, record
from .site import PINS, EDITS


def assets(p, old, root):
    assert len(PINS) == 19
    for path, pin in PINS.items():
        prior, now = [p.request.get(host+path) for host in (old, root)]
        assert prior.ok and now.ok and sha256(prior.body()).hexdigest() == pin
        data = prior.body()
        for target, anchor, value in EDITS:
            if target == path:
                assert data.count(anchor.encode()) == 1
                data = data.replace(anchor.encode(), value.encode())
        if path == '/app.css':
            data += b'\n'+Path(__file__).with_name('polish.css').read_bytes()
        assert now.body() == data
        record('pins', path=path, before=pin, after=sha256(data).hexdigest())


def compare(b, root):
    # Only B drops the final CSS block, in the test response before first paint.
    def plain(route):
        response = route.fetch()
        data = response.body()
        assert data.count(b'/* Serial mark */') == 1
        route.fulfill(response=response, body=data.split(b'/* Serial mark */')[0])
    for w, h in paper.CONFIGS[:2]:
        pair = []
        for mode in ('A','B'):
            with paper.profile(b,w,h,1,True) as p:
                if mode == 'B':
                    p.route('**/app.css', plain)
                pantry.login(p,root,'lan')
                pantry.search(p,'cá trùng',10)
                p.evaluate('document.fonts.ready.then(()=>true)')
                key = f'{mode}-{w}'
                p.screenshot(path=OUT/(key+'.png'))
                cards = p.locator('li:has([data-open])').evaluate_all("""els=>els.map(el=>{
                  const code=el.querySelector('code'),b=el.getBoundingClientRect()
                  return [code.textContent,b.y,b.height,code.offsetHeight,el.querySelector('button').offsetHeight]
                })""")
                icon = p.locator('li code').first.evaluate("e=>getComputedStyle(e,'::before').content")
                record('comparison', key=key, cards=cards, icon=icon)
                assert len(cards)==10 and (icon!='none')==(mode=='A')
                pair.append(cards)
        assert pair[0]==pair[1]
        print('A/B',w,pair[0][0][1:])


def profiles():
    for w,h in paper.CONFIGS:
        for z in (1,2):
            for reduce in (False,True):
                yield w,h,z,reduce,f'{w}-{z}-'+('reduced' if reduce else 'full')


def detail(p,base,key,sid):
    # Start from the settled same-name search left by walk, without changing product scroll.
    sizes = {}
    def inspect(stage, selectors, buttons):
        p.evaluate('document.fonts.ready.then(()=>true)')
        for selector in selectors:
            el = p.locator(selector).first
            el.wait_for()
            sizes[selector] = el.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
            assert el.evaluate('e=>!e.clientWidth || e.scrollWidth<=e.clientWidth'), (key,selector)
        for selector in buttons:
            el = p.locator(selector).first
            el.scroll_into_view_if_needed()
            hits = el.evaluate(view.HITS)
            record('targets',key=key,stage=stage,selector=selector,hits=hits,rect=el.bounding_box())
            assert all(hits[2]), (key,selector,hits)
        p.screenshot(path=OUT/key/(stage+'-scroll.png'))
    inspect('matches',['li code','li h2','li b','.labelDay','.stats b','#query','[data-open]'],
            ['#query','#storage','#reset']+['[data-group='+g+']' for g in ('label','storage','unread','saved')]+['[data-open]'])
    p.goto(base+'/r2/v1/'+sid)
    p.wait_for_selector('#read')
    inspect('identity',['aside code','.bag b','.bag p','h1','#read','.state'],['#read'])
    assert p.inner_text('aside code')==sid
    record('type',key=key,sizes=sizes)
    return sizes


def screens(b, root, f, bag):
    fresh = f.sample()[0]
    with paper.serve(parent, f) as old:
        with paper.profile(b,320,568,1,True) as p:
            p.goto(root+"/")
            assets(p,old,root)
        compare(b,root)
        for w,h,z,reduce,suffix in profiles():
            for label, base in [('before',old),('after',root)]:
                key = label+'-'+suffix
                start = monotonic()
                with paper.profile(b,w,h,z,reduce) as p:
                    view.walk(p,base,OUT/key,bag(9),bag(1),fresh,w,h,z,reduce,base==root)
                    sizes = detail(p,base,key,bag(9))
                    if base==old:
                        baseline = sizes
                    else:
                        assert all(v>=baseline[k] for k,v in sizes.items()), (key,baseline,sizes)
                print(key, round(monotonic()-start,2))


def decisions(b, root, f, bag):
    (OUT/'warnings').mkdir(parents=True, exist_ok=True)
    sid,secret = f.sample()
    saved = bag(1)
    source,stamp = f.db.execute("""SELECT source, to_char(saved_at AT TIME ZONE 'Asia/Ho_Chi_Minh',
        '"Lưu lúc "HH24:MI" · "DD/MM/YYYY') FROM paper.observation WHERE serial=%s""",(saved,)).fetchone()
    before = f.counts(), paper.counts(f)
    for w,h,z,reduced,key in profiles():
        with paper.profile(b,w,h,z,reduced) as p:
            writes = []
            p.on('request',lambda r: writes.append(r.method) if r.url.endswith(('/claim','/seal')) else None)
            p.add_init_script("""document.addEventListener('keydown',e=>{
               if(e.key==='Enter')window.enterTrusted=e.isTrusted&&e.target.tagName==='H1'
            },true)""")
            quick.enter(p,root+'/r2/v1/'+sid,'lan')
            p.fill('[name=name]','Cá trùng')
            p.locator('summary').click()
            p.fill('[name=alias]','Túi cá mới')
            p.fill('[name=grams]','350')
            quick.submit(p,secret)
            assert secret not in p.inner_text('body') and not p.locator('#proof').count()
            gate.decision(p,key,'confirm',gate.DELTA['/page.js'][1],h,z)
            p.keyboard.press('Escape') if reduced else p.go_back()
            p.wait_for_selector('#entry')
            assert not p.input_value('#proof') and p.input_value('[name=grams]')=='350'
            p.goto(root+'/r2/v1/'+bag(9))
            p.get_by_role('button',name='Đọc ô đổi màu',exact=True).click()
            with p.expect_file_chooser() as fc:
                p.press('#choose','Enter')
            fc.value.set_files(paper.SAMPLE.absolute())
            p.locator('#aim canvas').click()
            p.wait_for_selector('#ring')
            p.wait_for_selector('#lens')
            p.evaluate(view.ARM)
            p.click('#use')
            raw = p.evaluate('samples')
            record('warning-motion',key=key,frames=raw)
            assert all(focus=='H1' and trusted and note[1]<=cta[0] and False not in note[2]+cta[2]
                       for _,note,cta,_,focus,trusted in raw)
            assert len({tuple(a[:2]+c[:2]) for _,a,c,*_ in raw})==1
            assert bool(max(r[3] for r in raw)) == (not reduced)
            assert 'Từ ảnh bạn chọn' in p.inner_text('.reading') and p.inner_text('#seal')=='Chốt màu'
            gate.decision(p,key,'seal','Chỉ lưu một lần, không thể sửa. '+gate.DELTA['/paper.js'][1],h,z)
            p.go_back() if reduced else p.keyboard.press('Escape')
            p.wait_for_selector('#read')
            p.goto(root+'/r2/v1/'+saved)
            p.wait_for_selector('#savedTime')
            assert p.inner_text('.state')=='Đã lưu màu' and source=='manual'
            assert p.inner_text('#savedTime')==stamp and 'Bạn tự chọn' in p.inner_text('.reading')
            assert p.inner_text('#savedTime + p')==gate.LIMIT and not p.locator('#seal,#read').count()
            after = f.counts(),paper.counts(f)
            record('warning-state',key=key,before=before,after=after,source=source,stamp=stamp,
                   claim_or_seal=writes,confirm_exit='Escape' if reduced else 'Back',
                   seal_exit='Back' if reduced else 'Escape',trusted_enter=True,tab=['confirm','seal'])
            assert before==after and not writes
            print('Warnings',key,'OK',before,after)
