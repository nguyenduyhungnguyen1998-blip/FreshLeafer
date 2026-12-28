"""Pilot-only collision checks on an isolated origin with disposable records."""
import http.server, json, os, threading
from playwright.sync_api import sync_playwright
from resume import A, row, write, check, setup, frames, done, t

Y='FL-83480003'
def exercise(browser,w,h,view,event):
    temp=view in ('viewer','preview','meta')
    parked=view in ('shelf','home')
    ctx,p,other=setup(browser,w,h,'form' if parked or temp else 'sealed')
    name=view+'-'+event
    if parked:
        for code in (A,Y):
            if code==Y:
                t.tap(p,'customer')
                p.wait_for_selector('.draftBox')
                p.evaluate("go('"+Y+"')")
            p.click('#paper summary')
            p.fill('#description','Nháp '+code)
            t.tap(p,'draft')
            p.wait_for_selector('.dashActions')
        if view=='home':
            t.tap(p,'customer')
            p.wait_for_selector('.draftBox')
    if temp:
        p.click('#paper summary')
        p.fill('#description','TEMP_A')
        p.evaluate("durable=false")
        p.click('#paper [type=submit]')
        t.tap(p,'bind')
        p.wait_for_selector('.readStep')
        check(p,"temporary.has(tag)&&!localStorage.getItem(prefix+tag)")
        p.evaluate("window.tempCopy=registry[tag];true")
    if view=='meta':
        t.tap(p,'metadata')
        p.fill('#meta-title','Đang sửa')
        p.evaluate("window.kept=$('#meta-title');kept.setSelectionRange(1,4)")
    if view in ('preview','aim'):
        with p.expect_file_chooser() as f:t.tap(p,'uploadReal')
        f.value.set_files('assets/salmon.webp')
        canvas=p.locator('#aim .sourcePhoto')
        canvas.wait_for()
        canvas.scroll_into_view_if_needed()
        r=canvas.bounding_box()
        canvas.click(position=dict(x=r['width']*.618,y=r['height']*.44))
        p.wait_for_function("!!candidate")
        p.evaluate("window.kept=$('#aim .sourcePhoto');window.roi=$('#ring').style.cssText;kept.focus()")
        if view=='preview':
            t.tap(p,'takeColor')
            p.wait_for_selector('.sealNotice')
            p.wait_for_timeout(600)
    p.wait_for_timeout(180)
    p.evaluate("""window.originalMain=main.firstElementChild;window.initialY=scrollY
      audit.writes=[];dispatchEvent(new Event('offline'))""")
    p.wait_for_selector('#pause[open]')
    frames(p)
    obj=row(A,'NEW_A')
    if event=='deleted':obj=dict(code=A,deleted=True)
    if event=='sealed':obj['result']=dict(hex='#AB70AC',manual=True,time=1700000000000)
    write(other,A,obj)
    before=t.state(p)
    p.evaluate("dispatchEvent(new Event('online'))")
    p.wait_for_function("$('#pause button').textContent==='Tiếp tục'")
    p.locator('#pause button').focus()
    p.keyboard.press('Enter')
    p.wait_for_function("!dopPilot.paused")
    done(p,name)
    assert before==t.state(p)
    if view=='shelf':
        check(p,"$('.draftBox').innerText.includes('"+A+"')&&$('.draftBox').innerText.includes('Cần xem lại')")
        t.tap(p,'customer')
        p.wait_for_selector('.draftBox')
    info=p.evaluate("""()=>({conflict,issue:dopPilot.issue,writes:audit.writes,
      draft:$('.draftBox')?.innerText,alert:$('.tabConflict')?.innerText,
      inDialog:!!$('.read52 .tabConflict'),focus:document.activeElement.id,
      samePhoto:!!window.kept&&(kept===activePhoto||kept===$('#aim .sourcePhoto'))})""")
    print(w,name,json.dumps(info,ensure_ascii=False),flush=True)
    if parked:
        check(p,"$('.draftBox').innerText.includes('Cần xem lại · ')&&$('.draftBox').innerText.includes('"+A+"')")
        t.shot(p,str(w)+'-'+name)
        t.tap(p,'link:'+A)
        p.wait_for_selector('#paper .tabConflict')
        check(p,"conflict&&$('#description').value==='Nháp '+tag&&tag==='FL-83480001'&&!audit.writes.length")
        assert before==t.state(p)
        p.once('dialog',lambda d:d.dismiss())
        t.tap(p,'discardLocal')
        check(p,"!!$('#paper')&&!audit.writes.length")
        t.tap(p,'leaveForm')
        p.wait_for_selector('.draftBox')
        t.tap(p,'link:'+Y)
        p.wait_for_selector('#paper')
        check(p,"!conflict&&!$('.tabConflict')&&$('#description').value==='Nháp '+tag&&tag==='FL-83480003'")
        assert before==t.state(p)
        p.click('#paper [type=submit]')
        check(p,"!$('[data-act=bind]').disabled")
        p.evaluate("go('"+A+"')")
        p.wait_for_selector('#paper .tabConflict')
        p.click('#paper [type=submit]')
        check(p,"$('[data-act=bind]').disabled")
        assert p.evaluate("localStorage.getItem(prefix+tag)")==json.loads(before)[0]['freshleaf-user52:'+A]
    else:
        check(p,"conflict&&dopPilot.issue==='"+('deleted' if event=='deleted' else 'changed')+"'")
        if view=='aim':
            check(p,"kept===$('#aim .sourcePhoto')&&roi===$('#ring').style.cssText&&!!$('.read52 [role=alert].tabConflict')")
            check(p,"$('.read52').contains(document.activeElement)")
            check(p,"(()=>{const r=$('.read52 .tabConflict').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()")
            t.shot(p,str(w)+'-'+name)
            p.locator('.read52 [data-act=cancel]').scroll_into_view_if_needed()
            check(p,"(()=>{const b=$('.read52 [data-act=cancel]'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()")
            if event=='deleted':
                p.locator('.read52 [data-act=cancel]').focus()
                p.keyboard.press('Enter')
                p.wait_for_selector('.active16 .tabConflict')
                check(p,"!$('#aim')&&conflict&&!audit.writes.length")
                assert before==t.state(p)
                ctx.close()
                return
            p.locator('[data-act=takeColor]').focus()
            p.keyboard.press('Enter')
            p.wait_for_selector('.sealNotice')
        if view in ('preview','aim'):
            check(p,"kept===activePhoto&&$('[data-act=seal]').disabled")
        if view=='meta':
            check(p,"kept===document.activeElement&&kept.value==='Đang sửa'&&kept.selectionStart===1&&kept.selectionEnd===4&&$('[data-act=applyMeta]').disabled")
        if temp:
            check(p,"tempCopy.description==='TEMP_A'&&!!$('.tabConflict')")
            p.locator('.tabConflict').first.scroll_into_view_if_needed()
            t.shot(p,str(w)+'-'+name)
            p.once('dialog',lambda d:d.dismiss())
            t.tap(p,'discardLocal')
            check(p,"conflict&&!!$('.tabConflict')")
            if view=='viewer':
                t.tap(p,'shelf')
                p.wait_for_selector('.dashActions')
                check(p,"!$('#rows').innerText.includes('TEMP_A')")
                t.tap(p,'link:'+A)
                p.wait_for_selector('.tabConflict')
                check(p,"registry[tag]===tempCopy&&conflict&&!$('[data-act=uploadReal]')")
            p.once('dialog',lambda d:d.accept())
            t.tap(p,'discardLocal')
            p.wait_for_selector('.dashActions')
            check(p,"!temporary.has('FL-83480001')&&!main.innerText.includes('TEMP_A')")
            if event!='deleted':check(p,"main.innerText.includes('NEW_A')")
        check(p,"!audit.writes.length")
        assert before==t.state(p)
    ctx.close()

if __name__=='__main__':
    t.build()
    with http.server.ThreadingHTTPServer(('127.0.0.1',48731),t.Server) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--disable-gpu'])
        for w,h in [(320,568),(390,844)]:
            for view in ('home','shelf','viewer','meta','preview','aim'):
                for event in ('registered','sealed','deleted'):
                    if view=='aim' and event=='registered':continue
                    exercise(browser,w,h,view,event)
        browser.close()
        server.shutdown()
        assert not t.errors,t.errors
        print('PASS 34 cases, no pageerrors')
