"""Two tabs, disposable records only. Run from repo root with CHROME set."""
import json, os, threading, http.server, hashlib
import pilot as t
from playwright.sync_api import sync_playwright

A='FL-83480001'
B='FL-83480002'
def row(code,title):
    return dict(version=2,type=0,storage=0,code=code,bought='2026-12-23',description=title,fields={})
def write(p,code,obj):
    p.evaluate("([code,r])=>r?localStorage.setItem('freshleaf-user52:'+code,JSON.stringify(r)):localStorage.removeItem('freshleaf-user52:'+code)",[code,obj])
def check(p,expr):
    assert p.evaluate(expr),expr
def frames(p):
    return p.evaluate("""()=>{audit.frames=[];audit.running=true
      requestAnimationFrame(function tick(){
        const m=document.body.innerText
        audit.frames.push([Math.round(performance.now()),!!document.querySelector('#pause[open]'),m.includes('OLD_A'),m.includes('NEW_A'),m.includes('đã được xóa')])
        if(audit.running)requestAnimationFrame(tick)
      })}""")
def done(p,case):
    p.wait_for_timeout(60)
    log=p.evaluate("""()=>{audit.running=false;return {...audit,initialY,scrollY,sameView:originalMain.isConnected,
      sameInput:!!window.kept&&kept===$('#description'),focus:document.activeElement.id,
      caret:[$('#description')?.selectionStart,$('#description')?.selectionEnd],
      photoRetained:!!window.kept&&kept===activePhoto,measurement,conflict,
      sealDisabled:window.heldButton?.disabled,scans:window.scans}}""")
    assert not log['writes'] and len(log['frames'])>0,log
    assert not any(f[1] and (f[2] or f[3]) for f in log['frames'])
    if case in ['remove','tombstone','clear','changed','race','generation','shelf']:
        assert not any(f[2] for f in log['frames']),log
    t.evidence.joinpath(case+'-'+str(p.viewport_size['width'])+'.json').write_text(json.dumps(log))
    return log
def setup(browser,w,h,case):
    ctx=browser.new_context(viewport=dict(width=w,height=h))
    other=t.page(ctx,w,h)
    other.goto(t.root+'probe.txt')
    if case not in ('form','new','temporary'):write(other,A,row(A,'OLD_A'))
    write(other,B,row(B,'OLD_B'))
    p=t.page(ctx,w,h)
    p.add_init_script("""window.audit={writes:[],frames:[],pages:[],events:0}
      addEventListener('pageshow',e=>audit.pages.push({persisted:e.persisted,cover:document.body.classList.contains('paused')}))
      addEventListener('storage',()=>audit.events++)
      for(const name of ['setItem','removeItem','clear']){
       const fn=Storage.prototype[name]
       Storage.prototype[name]=function(...args){audit.writes.push(name);return fn.apply(this,args)}
      }""")
    p.goto(t.root+'#'+('my' if case=='shelf' else A))
    t.shell(p)
    p.wait_for_function("!dopPilot.paused")
    return ctx,p,other
def exercise(browser,w,h,case):
    ctx,p,other=setup(browser,w,h,case)
    if case in ('form','new'):
        p.click('#paper summary')
        p.fill('#description','Nháp chưa xong')
        p.evaluate("window.kept=$('#description');kept.setSelectionRange(2,6);kept.scrollIntoView({block:'center',behavior:'instant'})")
    elif case in ('sealed','other','previewDelete'):
        with p.expect_file_chooser() as picker:t.tap(p,'uploadReal')
        picker.value.set_files('assets/salmon.webp')
        p.wait_for_selector('#aim canvas')
        p.locator('#aim canvas').first.evaluate("""c=>{const r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+r.width*.618,clientY:r.y+r.height*.44}))}""")
        t.tap(p,'takeColor')
        p.wait_for_selector('.sealNotice')
        p.wait_for_timeout(550)
        p.evaluate("window.kept=activePhoto;window.heldButton=$('[data-act=seal]');heldButton.scrollIntoView({block:'center',behavior:'instant'})")
    elif case=='temporary':
        p.evaluate("""async()=>{durable=false;$('#paper').requestSubmit();$('[data-act=bind]').click();await writeTask}""")
        p.wait_for_selector('.readStep')
        check(p,"temporary.has(tag)&&!localStorage.getItem(prefix+tag)")
    p.wait_for_timeout(90)
    p.evaluate("""window.originalMain=main.firstElementChild;window.initialY=scrollY
      audit.writes=[];dispatchEvent(new Event('offline'))""")
    p.wait_for_selector('#pause[open]')
    frames(p)
    if case in ('remove','previewDelete'):write(other,A,None)
    elif case=='tombstone':write(other,A,dict(code=A,deleted=True))
    elif case=='clear':other.evaluate('localStorage.clear()')
    elif case in ('changed','shelf','new'):write(other,A,row(A,'NEW_A'))
    elif case=='sealed':write(other,A,dict(row(A,'SEALED_A'),result=dict(hex='#AB70AC',manual=True,time=1700000000000)))
    elif case=='other':write(other,B,row(B,'NEW_B'))
    elif case=='access':
        p.evaluate("""window.readFn=Storage.prototype.key;Storage.prototype.key=()=>{throw new DOMException('blocked','SecurityError')};true""")
        p.click('#pause button')
        p.wait_for_function("$('#pausedTitle').textContent.includes('Chưa đọc')")
        check(p,"dopPilot.paused&&originalMain.isConnected")
        t.shot(p,str(w)+'-read-error')
        p.evaluate("Storage.prototype.key=readFn;true")
    elif case=='generation':
        # Hold a real successful probe, then supersede it with a failed one and a route change.
        p.evaluate('''window.realFetch=window.fetch
          window.fetch=async(...args)=>{
           window.fetch=realFetch
           const r=await realFetch(...args)
           await new Promise(resolve=>window.releaseOld=resolve)
           return r
          };true''')
        p.click('#pause button')
        p.wait_for_function('!!window.releaseOld')
        good=t.files['probe.txt']
        t.files['probe.txt']=b'captive'
        p.evaluate("location.hash='my'")
        p.wait_for_function("$('#pause p').textContent.includes('Wi-Fi')")
        p.evaluate('releaseOld()')
        p.wait_for_timeout(100)
        check(p,"dopPilot.paused&&location.hash==='#FL-83480001'&&originalMain.isConnected")
        t.files['probe.txt']=good
        write(other,A,row(A,'NEW_A'))
    elif case=='race':
        # A queued event between reads invalidates the first pass. Change storage from the sibling.
        p.evaluate("""window.readFn=Storage.prototype.key;window.scans=0;Storage.prototype.key=function(i){
          if(i===0&&++scans===1)dispatchEvent(new StorageEvent('storage',{key:prefix+tag}))
          return readFn.call(this,i)
        };true""")
        write(other,A,row(A,'NEW_A'))
    elif case=='form':
        p.go_back(wait_until='commit')
        p.wait_for_timeout(100)
        check(p,"$('#pause').open&&kept.isConnected")
        ok=t.files['probe.txt']
        t.files['probe.txt']=b'captive'
        p.evaluate("dispatchEvent(new Event('online'));dispatchEvent(new Event('focus'))")
        p.wait_for_function("$('#pause p').textContent.includes('Wi-Fi')")
        t.files['probe.txt']=ok
    before=t.state(p)
    p.evaluate("dispatchEvent(new Event('online'));dispatchEvent(new Event('focus'))")
    p.wait_for_function("$('#pause button').textContent==='Tiếp tục'")
    p.locator('#pause button').focus()
    p.keyboard.press('Enter')
    p.wait_for_function("!dopPilot.paused")
    log=done(p,case)
    assert t.state(p)==before
    if case in ('remove','clear','tombstone'):
        check(p,"!registry[tag]&&!$('#paper')&&main.innerText.includes('đã được xóa')")
    if case in ('changed','race','generation','shelf'):check(p,"main.innerText.includes('NEW_A')")
    if case=='race':check(p,'scans>=4')
    if case in ('form','new'):
        check(p,"kept===$('#description')&&kept===document.activeElement&&kept.selectionStart===2&&kept.selectionEnd===6&&initialY===scrollY&&kept.value==='Nháp chưa xong'")
        assert p.evaluate('conflict')==(case=='new')
    if case in ('temporary','access'):check(p,'originalMain.isConnected&&!conflict')
    if case in ('sealed','previewDelete','other'):
        check(p,"kept===activePhoto&&measurement==='#A871AB'&&heldButton.isConnected&&initialY===scrollY")
        assert p.evaluate('heldButton.disabled')==(case!='other')
        if case=='other':check(p,"!conflict&&registry['FL-83480002'].description==='NEW_B'")
    if case in ('new','sealed','previewDelete'):
        p.wait_for_selector('.tabConflict')
        p.locator('.tabConflict').first.scroll_into_view_if_needed()
        t.shot(p,str(w)+'-'+case)
        p.once('dialog',lambda d:d.dismiss())
        t.tap(p,'discardLocal')
        check(p,"originalMain.isConnected&&!!$('.tabConflict')")
        assert before==t.state(p)
    if case in ('remove','changed','form'):t.shot(p,str(w)+'-'+case)
    print('RESUME',w,case,'writes',len(log['writes']),'frames',len(log['frames']),'storage SHA256',hashlib.sha256(before.encode()).hexdigest())
    ctx.close()
class HistoryServer(t.Server):
    allow_history=False
    def send_header(self,name,value):
        # Only vary the public shell header on the second real history traversal.
        if self.allow_history and name=='Cache-Control' and self.path in ('/r1/','/r1/index.html'):
            value='no-cache'
        super().send_header(name,value)

def history(browser,allow):
    HistoryServer.allow_history=allow
    ctx,p,other=setup(browser,390,844,'history')
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    p.reload()
    t.shell(p)
    c=ctx.new_cdp_session(p)
    c.on('Page.backForwardCacheNotUsed',lambda e:print('BFCache diagnostics',e.get('notRestoredExplanations')))
    c.send('Page.enable')
    p.evaluate("""window.addEventListener('pageshow',e=>{if(e.persisted){
        audit.restored=true;audit.frames=[]
        requestAnimationFrame(()=>audit.first=[dopPilot.paused,document.body.innerText.includes('OLD_A'),document.body.innerText.includes('NEW_A')])
    }})""")
    frames(p)
    p.goto(t.root+'probe.txt')
    write(other,A,row(A,'NEW_A'))
    p.evaluate('history.back()')
    p.wait_for_url(t.root+'#'+A,wait_until='commit')
    p.wait_for_function("document.querySelector('main')?.innerText.includes('NEW_A')&&!dopPilot.paused")
    p.wait_for_timeout(100)
    data=p.evaluate("""()=>({first:audit.first,pages:audit.pages,persisted:!!audit.restored,reasons:performance.getEntriesByType('navigation')[0]?.notRestoredReasons?.toJSON()||null,frames:audit.frames,writes:audit.writes})""")
    print('BFCache','no-cache' if allow else 'no-store',json.dumps(data,ensure_ascii=False))
    assert not data['writes']
    if data['persisted']:
        assert data['pages'][-1]['cover']
        assert data['first'][1] is False and not any(f[2] for f in data['frames'])
    ctx.close()
if __name__=='__main__':
    t.build()
    with http.server.ThreadingHTTPServer(('127.0.0.1',48731),HistoryServer) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--disable-gpu'],ignore_default_args=['--disable-back-forward-cache'])
        print('Chromium',browser.version)
        for w,h in [(320,568),(390,844)]:
            for case in ['remove','tombstone','clear','changed','shelf','form','new','access','race','generation','temporary','sealed','other','previewDelete']:
                exercise(browser,w,h,case)
        history(browser,False)
        history(browser,True)
        browser.close()
        server.shutdown()
        assert not t.errors,t.errors
        print('PASS 28 two-tab cases, no pageerrors')
