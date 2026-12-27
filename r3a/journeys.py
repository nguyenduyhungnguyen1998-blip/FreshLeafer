"""Independent test profiles. Never save, print or capture the activation proof."""
import time
from pathlib import Path
import qrcode

from r2a import service
from r2b.browser import open_browser,sign,submit,private_clear
from r2d.browser import make,recipient,remove,page


def journeys(b,f,root,login,search,shot):
    serial,secret=f.sample()
    alias="Bữa tối <b>Hà</b> O'Brien"
    shop="Chợ <img src=x> 'mẫu'"
    target=root+service.PATH+serial
    label=Path('dist/fixture.png')
    qrcode.make(service.ORIGIN+service.PATH+serial).save(label)
    with open_browser(b,390,844) as buyer,open_browser(b,320,568) as cook:
        a,c=buyer.new_page(),cook.new_page()
        login(a,root,'mai')
        login(c,root,'lan')
        t=time.monotonic()
        a.click('#newPaper')
        a.fill('#serial',serial)
        a.press('#serial','Enter')
        a.wait_for_selector('#entry')
        assert a.url==target
        a.fill('[name=name]','Cá trùng')
        a.select_option('[name=place]','cool')
        a.click('summary')
        for key,value in [('alias',alias),('shop',shop),('grams','417')]:
            a.fill('[name='+key+']',value)
        submit(a,secret)
        a.click('#confirm')
        a.wait_for_selector('#read')
        assert not a.locator('article img').count()
        search(c,alias)
        assert c.inner_text('[data-open]')=='Mở phiếu' and c.inner_text('li .unread')=='Chưa đọc màu'
        assert alias in c.inner_text('li') and shop in c.inner_text('li') and c.inner_text('li code')==serial
        c.press('[data-open]','Enter')
        c.wait_for_selector('#read')
        assert c.url==target and not c.locator('#entry').count() and c.inner_text('#read')=='Đọc ô màu'
        a.click('#read')
        a.click('#manualColor')
        a.click('#tone1')
        a.click('#seal')
        a.wait_for_selector('#savedTime')
        expected=a.inner_text('.reading'),a.inner_text('#savedTime')
        shot(a,'buyer-saved')
        c.goto(root+'/')
        search(c,'Cá trùng',11)
        assert c.locator('li code').all_inner_texts().count(serial)==1
        for term in (alias,serial):
            search(c,term)
            assert c.inner_text('li code')==serial
        c.click('[data-open]')
        def same():
            c.wait_for_selector('#savedTime')
            assert c.url==target and expected==(c.inner_text('.reading'),c.inner_text('#savedTime'))
            assert c.inner_text('h1')=='Cá trùng' and not c.locator('#read,#entry,article img').count()
        same()
        print('PASS buyer and cook, claim through verification, Playwright ms',round((time.monotonic()-t)*1000))
        shot(c,'cook-saved')
        c.goto(target)
        same()
        for way in ('file','video','denied'):
            c.goto(root+'/')
            c.click('#newPaper')
            if way=='file':
                c.set_input_files('#file',str(label))
            elif way=='video':
                import base64
                c.evaluate("""async data=>{
                 const img=new Image()
                 img.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],{type:'image/png'}))
                 await img.decode()
                 const cv=document.createElement('canvas')
                 cv.width=img.width;cv.height=img.height
                 navigator.mediaDevices.getUserMedia=async()=>{
                  const stream=window.testStream=cv.captureStream(12)
                  const timer=setInterval(()=>stream.active?cv.getContext('2d').drawImage(img,0,0):clearInterval(timer),85)
                  return stream
                 }
                }""",base64.b64encode(label.read_bytes()).decode())
                c.click('#camera')
            else:
                c.evaluate("()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('test denial')}}")
                c.click('#camera')
                c.wait_for_selector('#cancel')
                c.fill('#serial',serial)
                c.press('#serial','Enter')
            same()
            if way=='video':
                assert c.evaluate("!testStream.active")
            print('PASS canonical',way)
        private_clear(a)
        private_clear(c)
    with open_browser(b,768,1024) as viewer:
        p=viewer.new_page()
        login(p,root,'minh')
        search(p,'Cá trùng',11)
        assert set(p.locator('[data-open]').all_inner_texts())=={'Mở phiếu'}
        p.click('[data-open="'+serial+'"]')
        p.wait_for_selector('#savedTime')
        assert (p.inner_text('.reading'),p.inner_text('#savedTime'))==expected
        assert not p.locator('#read,#seal,#confirm').count()
        p.click('#family')
        p.wait_for_selector('#return')
        assert not p.locator('#invite').count()
        print('PASS viewer read only, same color, source and time')

    with open_browser(b,390,844) as owner,open_browser(b,390,844) as guest:
        a,c=page(owner),page(guest)
        login(a,root,'mai')
        a.click('#family')
        url=make(a,6,'viewer')
        recipient(c,root,url)
        c.click('#accept')
        c.click('#continue')
        search(c,serial)
        c.click('[data-open]')
        c.wait_for_selector('#savedTime')
        assert not c.locator('#read').count()
        c.evaluate("window.denyOld=true;dispatchEvent(new Event('blur'))")
        # The old roster is a snapshot. Re-open it after acceptance in the guest profile.
        a.reload()
        a.get_by_role('button',name='Gỡ · Hà').wait_for()
        remove(a)
        c.evaluate("dispatchEvent(new Event('focus'))")
        c.wait_for_selector('#safe')
        assert c.evaluate('checked>0 && leaked===0') and 'Cá trùng' not in c.inner_text('body')
        print('PASS invited viewer and revoked while covered (synthetic blur/focus)')


def edges(b,root,login,search,shot):
    with open_browser(b,390,844) as ctx:
        p=ctx.new_page()
        login(p,root,'an')
        p.get_by_text('Tủ nhà mình còn trống').wait_for()
        shot(p,'empty')
    with open_browser(b,683,384) as ctx:
        p=ctx.new_page()
        login(p,root,'mai')
        p.wait_for_selector('[data-open]')
        p.click('[data-group=label]')
        p.select_option('#storage','missing')
        p.locator("[data-open]").nth(2).wait_for()
        assert p.locator("[data-open]").count()==3
        p.fill('#query','zzzz')
        p.press('#query','Enter')
        p.get_by_text('Không tìm thấy món.',exact=False).wait_for()
        shot(p,'no-results')
        p.click('#reset')
        p.locator("[data-open]").nth(99).wait_for()
        assert p.locator("[data-open]").count()==100
        p.evaluate("document.documentElement.style.zoom=2")
        shot(p,'zoom200')
        p.evaluate("document.documentElement.style.zoom=1")
        p.route('**/pantry',lambda r:r.abort(),times=1)
        p.press('#query','Enter')
        p.wait_for_selector('#again')
        shot(p,'offline')
        p.click('#again')
        p.wait_for_selector('[data-open]')
        held=[]
        p.route('**/pantry',lambda r:held.append(r),times=1)
        p.press('#query','Enter')
        for _ in range(100):
            if held:
                break
            p.wait_for_timeout(25)
        old=held[0].fetch()
        p.click('#newPaper')
        p.wait_for_selector('#manual')
        held[0].fulfill(response=old)
        p.wait_for_timeout(120)
        assert not p.locator('.stats,[data-open]').count()
        p.go_back()
        p.wait_for_selector('[data-open]')
        for status in (401,403):
            p.route('**/pantry',lambda r:r.fulfill(status=status,json={'message':'denied'}),times=1)
            p.fill('#query','Cá trùng')
            p.press('#query','Enter')
            p.wait_for_selector('#retry')
            assert not p.locator('.stats,[data-open],#query').count()
            p.click('#retry')
            p.wait_for_selector('[data-open]')
            assert p.input_value('#query')==''
        print('PASS empty, AND+reset, no results, CSS zoom, error, pending navigation, 401/403 purge')
