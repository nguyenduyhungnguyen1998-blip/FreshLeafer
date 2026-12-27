from r3b1.backend import cluster
from r3b1.site import local_site as original_site
from .site import local_site,BASE
from r3b1.browser import WATCH,acquire,disconnect
from hashlib import sha256
from r3a.browser import search
from r3a.browser import login,open_browser,seed
from r2b.browser import private_clear,errors
from playwright.sync_api import sync_playwright
import threading,json,os
from pathlib import Path
from unittest.mock import patch
from r3a import check
out=Path("dist/r5a")
out.mkdir(parents=True,exist_ok=True)
def fixture(f,a):
    def claim(token,data):
        if data['food']['name']=='Cá trùng':
            i=next(index)
            data['food'].update(alias='Túi cá '+str(i),grams=str(i*100))
        return original(token,data)
    original=f.bff.claim
    index=iter(range(1,11))
    with patch.object(f.bff,'claim',claim):
        seed(f,a)

def capture(p,w,z,out):
    key=f'{w}-{z}'
    p.evaluate('(z)=>document.body.style.zoom=z',z)
    p.evaluate('document.fonts.ready.then(()=>true)')
    p.wait_for_timeout(160)
    metrics=p.evaluate("""()=>{
      const rect=e=>{let {x,y,width,height}=e.getBoundingClientRect()
        return [x,y,width,height,e.contains(document.elementFromPoint(x+width/2,y+height/2))]}
      return {scrollY,overflow:document.documentElement.scrollWidth-innerWidth,
        fields:Object.fromEntries(['header','.bar','h1','#newPaper','#query','#storage','.stats','#keep','li','[data-open]'].map(s=>[s,rect(document.querySelector(s))])),
        controls:[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetWidth).map(e=>[e.id||e.dataset.group||e.dataset.open,...rect(e),e.offsetHeight,e.offsetWidth]),
        reduced:matchMedia('(prefers-reduced-motion:reduce)').matches, text:document.querySelector('li').innerText,dom:document.querySelector('#matches').outerHTML.slice(0,2200)}
    }""")
    print(key,metrics['fields'],metrics['overflow'])
    (out/(key+'.json')).write_text(json.dumps(metrics,ensure_ascii=False))
    p.screenshot(path=out/(key+'.png'))
    if p.evaluate("document.documentElement.scrollHeight")>62000:
        p.screenshot(path=out/(key+"-full.png"),full_page=True)
    else:
        p.screenshot(path=out/(key+"-full.jpg"),quality=80,full_page=True)
    return metrics

def log(case,**details):
    with (out/'cases.jsonl').open('a') as stream:
        print(json.dumps(dict(case=case,**details),ensure_ascii=False),file=stream)
    print('PASS',case)

def new(ctx):
    p=ctx.new_page()
    if os.getenv('R5A_CHROMIUM'):
        # Packaged headless shell has no default font mapping here.
        ctx.new_cdp_session(p).send("Page.setFontFamilies",{"fontFamilies":{
            "fixed":"DejaVu Sans Mono","standard":"DejaVu Sans",
            "sansSerif":"DejaVu Sans","serif":"DejaVu Serif"}})
    p.add_init_script(WATCH)
    return p

def compare(p,f,a,q='',group='all',storage='all'):
    ref=f.bff.pantry(a,dict(query=q,status=group,storage=storage))
    p.wait_for_selector('.stats')
    values=p.evaluate("""()=>({
        totals:document.querySelector('.scope').innerText,
        result:document.querySelector('#result').innerText,
        counts:Object.fromEntries([...document.querySelectorAll('[data-group]')].map(b=>[b.dataset.group,+b.querySelector('b').innerText])),
        ids:[...document.querySelectorAll('li code')].map(c=>c.innerText),
        focus:document.activeElement.id||document.activeElement.dataset.group
    })""")
    assert len(values['ids'])==ref['returned']
    assert values['ids']==[r['first_serial'] for r in ref['items']]
    assert values['counts']==ref['counts'] and ref['counts']['unread']==118
    assert '120 món' in values['totals'] and values['result'].startswith('Kết quả lọc · '+str(ref['matched_total'])+' món')
    assert ('Hiện 100' in values['result'])==ref['has_more']
    assert p.locator('[aria-pressed=true][data-group]').count()==int(group!='all')
    log('PG',query=q,group=group,storage=storage,matched=ref['matched_total'],returned=ref['returned'],**values)
    return ref['items']

def actions(p,f,a,root):
    compare(p,f,a)
    p.evaluate("""()=>{
      window.report=document.querySelector('#result')
      window.trusted=[]
      document.addEventListener('click',e=>trusted.push([e.target.id,e.isTrusted,e.detail]),true)
    }""")
    p.get_by_role('button',name='Mở giấy thử',exact=True).focus()
    p.keyboard.press('Tab')
    assert p.get_by_role('searchbox',name='Tìm theo tên, biệt danh hoặc cả mã D1').evaluate('e=>e===document.activeElement')
    p.keyboard.press('Shift+Tab')
    p.keyboard.press('Enter')
    p.wait_for_selector('#camera')
    assert p.evaluate("trusted.at(-1)[0]==='newPaper'&&trusted.at(-1)[1]")
    p.go_back()
    p.wait_for_selector('.stats')
    p.evaluate("window.report=document.querySelector('#result')")
    search(p,'cá trùng',10)
    rows=compare(p,f,a,'cá trùng')
    assert len(rows)==10
    p.screenshot(path=out/'same-name.png')
    for item in rows[:2]:
        code=item['first_serial']
        button=p.get_by_role('button',name='Mở phiếu · Cá trùng · '+code,exact=True)
        card=button.locator('..').inner_text()
        assert item['alias'] in card and str(item['grams'])+' g' in card and code in card
    p.select_option('#storage','cool')
    compare(p,f,a,'cá trùng','all','cool')
    p.press('[data-group=unread]','Enter')
    filtered=compare(p,f,a,'cá trùng','unread','cool')
    assert len(filtered)==5
    assert p.evaluate("document.activeElement.dataset.group==='unread'&&report===document.querySelector('#result')")
    p.screenshot(path=out/'intersection.png')
    for key in ('Escape','Back'):
        sid=filtered[-1]['first_serial']
        button=p.locator('[data-open="'+sid+'"]')
        button.scroll_into_view_if_needed()
        button.focus()
        y=p.evaluate('scrollY')
        button.press('Enter')
        p.wait_for_selector('#read')
        assert p.url==root+'/r2/v1/'+sid
        if key=='Back':p.go_back()
        else:p.keyboard.press(key)
        p.wait_for_selector('.stats')
        assert p.evaluate('document.activeElement.dataset.open')==sid
        assert p.input_value('#storage')=='cool' and p.input_value('#query')=='cá trùng'
        assert abs(p.evaluate('scrollY')-y)<=1
        log(key,sid=sid,scroll=y,restored=p.evaluate('scrollY'),clicks=p.evaluate('trusted'))
    p.click('#reset')
    compare(p,f,a)
    assert p.evaluate("document.activeElement.id==='query'")
    item=next(r for r in rows if r['alias']=='Túi cá 3')
    for q in (item['first_serial'].lower(),'Túi cá 3'):
        p.fill('#query',q)
        compare(p,f,a,q)
        assert p.locator('[data-open="'+item['first_serial']+'"]').count()==1
    for q in (item['first_serial'][-6:],'không có món nào như vậy'):
        search(p,q,0)
        assert not compare(p,f,a,q)
    p.screenshot(path=out/'none.png')
    p.click('#reset')
    p.wait_for_selector('.stats')
    p.click('[data-group=saved]')
    compare(p,f,a,'','saved')
    assert all(s in p.inner_text('#matches') for s in ('Bạn tự chọn','Từ ảnh','Lưu lúc','HSD trên bao bì'))
    p.screenshot(path=out/'sources.png')
    held=[]
    p.route('**/context',lambda r:held.append(r),times=1)
    p.click('#reset')
    for _ in range(150):
        p.wait_for_timeout(20)
        if held:break
    assert held and not p.locator('.stats,li,.bar small,#keep').count() and not p.inner_text('#result')
    p.screenshot(path=out/'verifying.png')
    response=held[0].fetch()
    assert response.status==200 and not p.inner_text('#result')
    held[0].fulfill(response=response)
    compare(p,f,a)
    assert not p.evaluate('meter.snapshot||meter.writes')
    private_clear(p)
    log('held',audit=p.evaluate('meter'))

def variants(b,root,f,a):
    for who,role in [('minh','Chỉ xem'),('lan','Cùng quản lý'),('an','Chủ hộ')]:
        with open_browser(b,390,844) as ctx:
            p=new(ctx)
            login(p,root,who)
            p.wait_for_selector('.bar small')
            assert p.inner_text('.bar small')==role
            if who=='an':
                assert 'Tủ nhà mình còn trống' in p.inner_text('main') and not p.locator('li,#keep').count()
            else:
                p.click('[data-group=unread]')
                p.wait_for_selector('[aria-pressed=true]')
                p.locator('[data-open]').first.click()
                p.wait_for_selector('.state')
                assert p.locator('#read').count()==int(who=='lan')
            private_clear(p)
            p.screenshot(path=out/(who+'.png'))
            log(who,role=role)
    for status in (400,401,403):
        with open_browser(b,390,844) as ctx:
            p=new(ctx)
            login(p,root,'mai')
            p.wait_for_selector('.stats')
            p.route('**/pantry',lambda r:r.fulfill(status=status,json={'message':'fixture'}),times=1)
            p.fill('#query','cá')
            p.wait_for_selector('#retry')
            assert not p.locator('#result,.stats,li,.bar small,#keep').count()
            log(str(status))
    with open_browser(b,320,568) as ctx:
        p=new(ctx)
        login(p,root,'mai')
        p.wait_for_selector('#keep')
        p.evaluate('meter.writes=0')
        acquire(p)
        disconnect(ctx,p)
        assert '100/120' in p.inner_text('main') and 'Chưa có màu trong bản này' in p.inner_text('main')
        assert not p.locator('#result,#find').count()
        p.screenshot(path=out/'partial.png')
        private_clear(p)
        assert not p.evaluate('meter.writes||meter.errors.length')
        log('eligible',audit=p.evaluate('meter'))

    from r2c.backend import counts
    start=(f.counts(),counts(f))
    with open_browser(b,390,844) as ctx:
        p=new(ctx)
        login(p,root,'mai')
        p.wait_for_selector('.stats')
        p.click('[data-group=unread]')
        p.wait_for_selector('[aria-pressed=true]')
        button=p.locator('[data-open]').first
        code=button.get_attribute('data-open')
        button.click()
        for key in ('read','manualColor','tone0'):
            p.click('#'+key)
        p.route('**/seal',lambda r:r.abort(),times=1)
        p.click('#seal')
        p.wait_for_selector('[role=alert]:not(:empty)')
        p.go_back()
        p.wait_for_selector('#checkSeal')
        p.go_back()
        card=p.locator('[data-open="'+code+'"]').locator('..')
        assert card.locator('.unread').inner_text()=='Chờ xác nhận lưu màu'
        card.scroll_into_view_if_needed()
        p.screenshot(path=out/'pending.png')
        assert p.evaluate('meter.writes')==1
        private_clear(p)
        log('pending',text=card.inner_text())
    with open_browser(b,390,844) as ctx:
        p=new(ctx)
        login(p,root,'an')
        p.wait_for_selector('#matches h2')
        views=[]
        for code in (f.bff.pantry(a,check.ALL)['items'][0]['first_serial'],f.sample()[0]):
            p.goto(root+'/r2/v1/'+code)
            p.wait_for_selector('#proof')
            views.append(p.inner_text('article'))
        assert views[0]==views[1]
        log('foreign and unbound')
    assert start==(f.counts(),counts(f))
    log('PG invariant',before=start,after=(f.counts(),counts(f)))

def run():
    with cluster() as f,original_site(f.bff) as base,local_site(f.bff) as app,sync_playwright() as pw:
        for server in (base,app):
            threading.Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('R5A_CHROMIUM'),args=['--disable-gpu'],
                             env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            a=f.bff.login('','mai')
            fixture(f,a)
            log('fixture',pg=f.db.execute('show server_version').fetchone()[0],chromium=b.version,
                rows=f.db.execute('select count(*) from household.food').fetchone()[0])
            for site,server in [('before',base),('after',app)]:
                folder=out/site
                folder.mkdir(exist_ok=True)
                root='https://127.0.0.1:'+str(server.server_port)
                with open_browser(b,320,568) as ctx:
                    modules={s:ctx.request.get(root+'/'+s).body() for s in ['pantry.js','page.js','temporary.js','app.css']}
                    if site=='before':
                        control=modules
                        assert sha256(control['pantry.js']).hexdigest()==BASE
                    else:
                        from .site import present
                        expected={'/'+k:('',v) for k,v in control.items()}
                        present(expected)
                        assert all(expected['/'+k][1]==v for k,v in modules.items())
                    log(site,sha={s:sha256(v).hexdigest() for s,v in modules.items()})
                for w,h in [(320,568),(390,844),(768,1024),(1366,936)]:
                    with open_browser(b,w,h) as ctx:
                        p=new(ctx)
                        login(p,root,'mai')
                        p.wait_for_selector('[data-open]')
                        for z in (1,2):
                            m=capture(p,w,z,folder)
                            if site=='before':continue
                            assert m['overflow']==m['scrollY']==0
                            assert all(min(c[-2:])>=48 for c in m['controls'])
                            if z==1:
                                assert all(m['fields'][k][-1] for k in ('#newPaper','[data-open]','#query','#storage'))
                                if w==320:assert m['fields']['li'][1]<350
                        private_clear(p)
            with open_browser(b,320,568) as ctx:
                p=new(ctx)
                login(p,root,'mai')
                p.wait_for_selector('.stats')
                p.evaluate('meter.writes=0')
                actions(p,f,a,root)
            variants(b,root,f,a)
            assert not errors,errors
        finally:
            b.close()
            for server in (base,app):server.shutdown()

if __name__=='__main__':
    run()
