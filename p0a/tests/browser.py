"""Only the issuer harness chooses subjects. All UI logins use the actual callback."""
import os
import sys
import time
from urllib.parse import urlsplit
from pathlib import Path
from types import SimpleNamespace
from contextlib import contextmanager

import qrcode
from playwright.sync_api import sync_playwright
from r5c import warnings as gate, screens as view
from r5c.browser import paper,quick,pantry,record,OUT
from r3a.check import ALL
from r3b1.tabs import until
from r2b.browser import private_clear
from dist.p0a.web.app import SESSION
from .core import Client,op
from .harness import LOG,fixture


@contextmanager
def browser():
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('P0_BROWSER'),args=['--disable-gpu'])
        print('Chromium',b.version)
        try:
            yield b
        finally:
            b.close()


def setup(f):
    a=Client(f)
    a.login(0)
    owner=a.jar[SESSION]
    f.bff=f.app.core
    pantry.fixture(f,owner)
    rows=f.bff.pantry(owner,dict(ALL,query='cá trùng'))['items']
    def bag(n):
        return next(r['first_serial'] for r in rows if r['alias']=='Túi cá '+str(n))
    paper.OUT.mkdir(exist_ok=True,parents=True)
    paper.labels(bag(9))
    qrcode.make(f.root+'/r2/v1/'+bag(9)).save(paper.QR)
    return owner,bag


def enter(p,f,sid,index,mode='direct'):
    f.p.who=index
    used=f.p.opens
    target=f.root+('/r2/v1/'+sid if sid else '/')
    p.goto(target if mode=='direct' else f.root+'/')
    if not sid:
        p.click('#signIn')
    elif mode=='file':
        with p.expect_file_chooser() as fc:p.click('#upload')
        fc.value.set_files(paper.QR.absolute())
    elif mode=='manual':
        p.click('#camera')
        p.wait_for_selector('#upload.primary')
        p.fill('#serial',sid)
        p.press('#serial','Enter')
    p.wait_for_selector('#login')
    assert p.url==target and not p.locator('#login select,.bag,li').count()
    p.click('#login button')
    p.wait_for_selector('#entry,.stats,.bag')
    assert p.url==target and f.p.opens==used+1


def shot(p,key,stage,selector,z):
    p.wait_for_selector(selector)
    p.evaluate('document.fonts.ready.then(()=>true)')
    p.evaluate('scrollTo(0,0)')
    m=p.evaluate(paper.MEASURE)
    el=p.locator(selector).first
    if stage=='pantry':
        m['first']=p.locator('li').first.bounding_box()
        if key.startswith('320-1'):
            print('Pantry 320',m['first'],flush=True)
            assert m['first']['y']<350
    prefix=LOG/(key+'-'+stage)
    p.screenshot(path=str(prefix)+'-fold.jpg')
    p.screenshot(path=str(prefix)+'-full.jpg',full_page=True)
    el.scroll_into_view_if_needed()
    m['hit']=el.evaluate(view.HITS)
    record('adapter',key=key,stage=stage,**m)
    assert m['overflow']==0 and all(m['hit'][2]),(key,stage)
    assert all(min(c['w'],c['h'])>=48*z for c in m['controls'])


def observe(p,writes):
    p.on('request',lambda r:writes.append('write') if urlsplit(r.url).path in
         ('/claim','/seal','/family/accept','/family/issue') else None)
    p.add_init_script("""document.addEventListener('keydown',e=>{
      if(e.key==='Enter')window.enterTrusted=e.isTrusted&&e.target.tagName==='H1'
    },true)""")


def run(f,b,w,h,z):
    owner,bag=setup(f)
    before=f.counts()
    assert before==(120,2,2)
    writes=[]
    sid=bag(9)
    key=f'{w}-{z}'
    from r5d.site import local_site as baseline
    from r3b1.backend import Backend as Control
    control=Control(f.bff.connect,f.bff.public,f.keys)
    with paper.serve(baseline,SimpleNamespace(bff=control)) as previous:
        for reduced in (False,True):
            for name,url in [('before',previous),('after',f.root)]:
                with paper.profile(b,w,h,z,reduced) as p:
                    p.goto(url+'/r2/v1/'+sid)
                    k=key+('-reduced' if reduced else '-full')
                    shot(p,k,name+'-login','#login button',z)
                    assert p.inner_text('aside code')==sid
                    assert p.locator('#login select').count()==int(name=='before')
    for mode in ('direct','file','manual','cook','photo'):
        with paper.profile(b,w,h,z,z==2) as p:
            observe(p,writes)
            start=time.monotonic()
            if mode=='cook':
                enter(p,f,'',2)
                shot(p,key,'pantry','[data-open]',z)
                assert len(pantry.compare(p,f,owner))==100
                pantry.search(p,'cá trùng',10)
                assert len(pantry.compare(p,f,owner,'cá trùng'))==10
                p.select_option('#storage','cool')
                until(p,"document.querySelectorAll('[data-open]').length===5")
                p.click('[data-group=unread]')
                assert len(pantry.compare(p,f,owner,'cá trùng','unread','cool'))==5
                for n in (7,9):
                    btn=p.get_by_role('button',name='Mở phiếu · Cá trùng · '+bag(n),exact=True)
                    text=btn.locator('..').inner_text()
                    assert all(s in text for s in (bag(n),'Túi cá '+str(n),str(n*100)+' g','Ngăn mát','HSD trên bao bì'))
                    btn.press('Enter')
                    p.wait_for_selector('.bag')
                    assert p.inner_text('aside code')==bag(n) and not p.locator('#seal,#read').count()
                    p.go_back()
                    p.wait_for_selector('.stats')
                    assert p.evaluate('document.activeElement.dataset.open')==bag(n)
                p.click('#reset')
                pantry.search(p,bag(1))
                p.click('[data-open]')
                shot(p,key,'saved','#savedTime + p',z)
                assert 'Bạn tự chọn' in p.inner_text('.reading') and p.inner_text('#savedTime + p')==gate.LIMIT
            else:
                enter(p,f,sid,1,mode if mode!='photo' else 'direct')
                assert p.inner_text('aside code')==sid and 'Túi cá 9 · 900 g' in p.inner_text('.bag')
                if mode=='direct':shot(p,key,'paper','#read',z)
                if mode=='photo':
                    p.click('#read')
                    p.click('#shoot')
                    p.wait_for_selector('#choose.primary')
                    with p.expect_file_chooser() as fc:p.press('#choose','Enter')
                    fc.value.set_files(paper.SAMPLE.absolute())
                    p.locator('#aim canvas').click()
                    p.wait_for_selector('#ring')
                    p.wait_for_selector('#lens')
                    p.click('#use')
                    p.wait_for_selector('#seal')
                    assert 'Từ ảnh bạn chọn' in p.inner_text('.reading')
                    p.go_back()
                    p.wait_for_selector('#read')
                    p.click('#read')
                    p.get_by_role('button',name='Tự chọn màu').click()
                    p.get_by_role('button',name='Tím',exact=True).click()
                    assert 'Bạn tự chọn' in p.inner_text('.reading')
                    p.keyboard.press('Escape')
                    p.wait_for_selector('#read')
            assert f.counts()==before and not writes
            record('journeys',key=key,mode=mode,script_ms=round((time.monotonic()-start)*1000),db=before,writes=writes)
            print('PASS journey',key,mode)
    (OUT/'warnings').mkdir(exist_ok=True)
    fresh,secret=f.sample()
    for reduced in (False,True):
        k=key+('-reduced' if reduced else '-full')
        with paper.profile(b,w,h,z,reduced) as p:
            observe(p,writes)
            enter(p,f,fresh,1)
            p.click('#expand')
            traffic=[]
            def watch(req):traffic.append(req.method)
            p.on('request',watch)
            for n in (239,240,257):
                p.fill('#phrase','')
                p.keyboard.insert_text('Tôm 300g'.ljust(n))
                p.click('#suggest')
                assert len(p.input_value('#phrase'))==min(n,240)
                if n==239:assert p.input_value('[data-field=grams]')=='300'
                else:
                    assert not p.locator('#applyQuick').count()
                    assert p.inner_text('#quickStatus')=='Quá dài. Rút gọn còn một gói, dưới 240 ký tự.'
            p.remove_listener('request',watch)
            assert not traffic
            p.fill('#phrase','')
            p.click('#expand')
            p.fill('[name=name]','Cá trùng')
            quick.submit(p,secret)
            gate.decision(p,k,'confirm',gate.DELTA['/page.js'][1],h,z)
            p.keyboard.press('Escape')
            p.wait_for_selector('#entry')
            assert not p.input_value('#proof')
            p.goto(f.root+'/r2/v1/'+sid)
            p.click('#read')
            with p.expect_file_chooser() as fc:p.press('#choose','Enter')
            fc.value.set_files(paper.SAMPLE.absolute())
            p.locator('#aim canvas').click()
            p.wait_for_selector('#ring')
            p.evaluate(view.ARM)
            p.click('#use')
            raw=p.evaluate('samples')
            record('motion',key=k,frames=raw)
            assert all(focus=='H1' and trusted and a[1]<=c[0] and False not in a[2]+c[2]
                       for _,a,c,_,focus,trusted in raw)
            assert len({tuple(a[:2]+c[:2]) for _,a,c,*_ in raw})==1
            assert bool(max(r[3] for r in raw))==(not reduced)
            gate.decision(p,k,'seal','Chỉ lưu một lần, không thể sửa. '+gate.DELTA['/paper.js'][1],h,z)
            p.go_back()
            p.wait_for_selector('#read')
            assert not writes and before==f.counts()
            print('PASS decisions, cap, motion',k)


def invitation(f,b):
    a=Client(f)
    a.login(0)
    invite=a.call('/family/issue',op(person=104,role='viewer'))['invite']
    with paper.profile(b,390,844,1,True) as p:
        f.p.who=4
        p.goto(f.root+'/invite#'+invite)
        p.wait_for_selector('#login')
        assert p.url==f.root+'/' and invite not in p.content()
        p.click('#login button')
        p.wait_for_selector('#accept')
        assert p.url==f.root+'/' and invite not in p.content()
        assert not f.db.execute('SELECT FROM household.member WHERE actor=104').fetchone()
        p.click('#accept')
        p.wait_for_selector('#continue')
        assert f.db.execute('SELECT home FROM household.member WHERE actor=104').fetchone()==(81,)
    with paper.profile(b,390,844,1,False) as p:
        f.p.who=0
        p.goto(f.root+'/')
        p.click('#signIn')
        p.click('#login button')
        p.wait_for_selector('.stats,#query')
        p.click('#family')
        p.wait_for_selector('#invite')
        assert '<b>Kiểm tra</b>' in p.inner_text('main') and not p.locator('.kinRow b b').count()
    print('PASS fragment scrub, bound preview, explicit accept, roster escaping')


if __name__=='__main__':
    with fixture() as f,browser() as b:
        if sys.argv[1]=='invite':invitation(f,b)
        else:
            w,z=map(int,sys.argv[1:])
            run(f,b,w,dict(paper.CONFIGS)[w],z)
