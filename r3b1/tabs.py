"""Real UI rotations in two pages of one test profile. Never log request content."""
import json
import time
from r2b.browser import open_browser,sign,private_clear
from r3a.rotations import post

# Observe the application's actual channel after its handler. No substituted messages.
OBSERVE="""function(){
 const channels=this.filter(x=>x.name==='dfb-session'&&typeof x.onmessage==='function')
 const seen=new Map()
 for(const c of channels)c.addEventListener('message',e=>{
  const {kind,id}=e.data||{}
  if(typeof id!=='string'||!['changing','uncertain','changed'].includes(kind)){
   audit.bc.push('unexpected')
   return
  }
  if(!seen.has(id))seen.set(id,seen.size+1)
  audit.receipts.push([performance.timeOrigin+performance.now(),kind,seen.get(id)])
  audit.bc.push(kind)
  audit.check=true  // A late joiner's first receipt can be a terminal.
  audit.sample('receipt')
 })
 return channels.length
}"""
METER=r"""(()=>{
 const a=window.audit={id:performance.timeOrigin,check:false,bc:[],receipts:[],frames:0,dom:0,bad:0,log:[]}
 let prev=''
 const dirty=n=>n&&(/Nhà Lá|Cá trùng|Túi \d|100\/120|Bản cập nhật lúc|HSD trên bao bì/.test(n.textContent)||
   n.matches?.('li,#reveal,#drop')||n.querySelector?.('li,#reveal,#drop'))
 a.sample=(event,added=false)=>{
  if(!a.check)return
  const main=document.querySelector('main')
  const bits=[!!dirty(main),added,!!main?.querySelector('#reveal'),!!main?.querySelector('#drop')]
  if(bits.some(Boolean))a.bad++
  if(event==='frame')a.frames++
  if(event==='dom')a.dom++
  const key=bits.join()+navigator.onLine+document.hidden
  if(event!=='frame'||!a.frames||a.frames===1||key!==prev)
   a.log.push([performance.timeOrigin+performance.now(),event,a.bc.length,...bits,navigator.onLine,document.hidden])
  prev=key
 }
 new MutationObserver(ms=>a.sample('dom',ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&dirty(n)))))
   .observe(document,{subtree:true,childList:true,characterData:true})
 for(const e of ['online','offline','blur','focus','pagehide','visibilitychange'])addEventListener(e,()=>a.sample(e))
 requestAnimationFrame(function tick(){if(!document.hidden)a.sample('frame');requestAnimationFrame(tick)})
})()"""


def observe(ctx,p):
    dev=ctx.new_cdp_session(p)
    proto=dev.send('Runtime.evaluate',{'expression':'BroadcastChannel.prototype'})['result']['objectId']
    objects=dev.send('Runtime.queryObjects',{'prototypeObjectId':proto})['objects']['objectId']
    result=dev.send('Runtime.callFunctionOn',{'objectId':objects,'functionDeclaration':OBSERVE,'returnByValue':True})
    assert result['result']['value']==1
    dev.detach()


def wait(p,held):
    deadline=time.monotonic()+6
    while not held and time.monotonic()<deadline:
        p.wait_for_timeout(10)
    assert len(held)==1


def until(p,condition):
    # Keep the fixture CSP intact. Avoid Playwright's in-page string eval.
    end=time.monotonic()+6
    while not p.evaluate(condition):
        assert time.monotonic()<end,condition
        p.wait_for_timeout(10)


def frames(p):
    p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')


def exercise(f,ctx,root,kind,record,out):
    def log(*values):
        record['events'].append([round(time.time()*1000,2),*values])
    def counts():
        return f.db.execute("""SELECT count(*) FILTER(WHERE actor=1 AND revoked),
           count(*) FILTER(WHERE actor=4) FROM household.sessions""").fetchone()
    def page(n):
        p=ctx.new_page()
        p.on('pageerror',lambda e:record['errors'].append(type(e).__name__))
        for event in ('request','response','requestfailed','requestfinished'):
            def notice(r,e=event):
                path=r.url[len(root):]
                if path in ('/login','/logout','/bootstrap','/context','/pantry','/brand.svg'):
                    log(n,e,path,r.status if e=='response' else r.failure if e=='requestfailed' else None)
            p.on(event,notice)
        return p
    post(ctx,root,'/login',dict(persona='mai'))
    p=page(1)
    if kind=='missing':
        p.add_init_script('delete globalThis.BroadcastChannel')
        p.goto(root+'/')
        assert 'trình duyệt' in p.inner_text('[role=alert]')
        ctx.set_offline(True)
        frames(p)
        assert not p.locator('li,#drop,#keep,#reveal').count()
        assert not any('/pantry' in x or '/context' in x for x in record['events'])
        return
    p.add_init_script(METER)
    p.goto(root+'/')
    p.wait_for_selector('#keep')
    q=page(2)
    q.goto(root+'/')
    q.wait_for_selector('#keep')
    p.bring_to_front()
    delayed=[]
    if kind=='late':
        p.route('**/pantry',lambda r:delayed.append(r),times=1)
    p.click('#keep')
    if delayed or kind=='late':
        wait(p,delayed)
        old=delayed[0].fetch()
        assert old.status==200
        log('held real snapshot')
    else:
        p.wait_for_selector('#drop')
        assert 'chỉ một phần tủ' in p.inner_text('main')
        log('lease ready')
    form=None
    if kind=='not-committed' and record['run']==1:
        form=page(3)
        form.goto(root+'/r2/v1/'+f.sample()[0])
        form.fill('#entry [name=name]','Món thử')
        form.fill('#proof','0'*12)
    observe(ctx,p)
    q.bring_to_front()
    before=counts()
    login=kind=='login-lost'
    if login:
        q.click('#logout')
        q.wait_for_selector('#signIn')
        until(p,'audit.bc.length===2')
        q.click('#signIn')
    path='/login' if login else '/logout'
    held=[]
    dev=ctx.new_cdp_session(q)
    def paused(e):
        held.append(e['requestId'])
        record['heldStatus']=e.get('responseStatusCode')
        log('held',path,record['heldStatus'])
    dev.on('Fetch.requestPaused',paused)
    stage='Request' if kind=='not-committed' else 'Response'
    dev.send('Fetch.enable',{'patterns':[{'urlPattern':root+path,'requestStage':stage}]})
    log('UI submit',path)
    if login:
        sign(q,'an')
    else:
        q.click('#logout')
    wait(q,held)
    until(p,'audit.bc.at(-1)==="changing"')
    assert not p.locator('#drop,#reveal,li,#keep,#resumeSession').count()
    log('intent received')
    after=counts()
    delta=record['delta']=[a-b for a,b in zip(after,before)]
    log('PG revoked Mai, created An',*delta)
    assert delta==[int(stage=='Response'),int(login)]
    assert record['heldStatus']==(200 if stage=='Response' else None)
    if kind=='late':
        delayed[0].fulfill(response=old)
        log('old response released after intent')
    success=kind in ('release','switch')
    if kind!='switch':
        ctx.set_offline(True)
        log('offline')
    if success:
        log('deliver original')
        dev.send('Fetch.continueResponse',{'requestId':held[0]})
        until(p,'audit.bc.at(-1)==="changed"')
        if kind=='switch':
            q.click('#signIn')
            sign(q,'an')
            until(p,'audit.bc.length===4')
            assert counts()[1]==before[1]+1
            ctx.set_offline(True)
            log('offline after login ACK')
    else:
        log('drop transport',stage)
        dev.send('Fetch.failRequest',{'requestId':held[0],'errorReason':'InternetDisconnected'})
        dev.send('Fetch.disable')
        q.wait_for_selector('#retry')
        if not login:
            assert 'Chưa đăng xuất được' in q.inner_text('main')
        p.wait_for_selector('#resumeSession')
    p.bring_to_front()
    frames(p)
    # Span the 2s offline probe even if an implementation incorrectly keeps a lease.
    p.wait_for_timeout(2150)
    if p.locator('#reveal').count():
        log('unexpected reveal')
        p.click('#reveal')
        frames(p)
    assert not p.locator('li,#drop,#reveal,.stats').count()
    if not success and record['run']==1:
        p.screenshot(path=out/(kind+'-covered.png'))
    ctx.set_offline(False)
    frames(p)
    audit=record['audit']=p.evaluate('audit')
    first=['changing','changed']
    assert audit['bc']==(first if login else [])+['changing','changed' if success else 'uncertain']+(
        first if kind=='switch' else [])
    assert audit['frames']>0 and audit['bad']==0
    if not success:
        assert p.locator('#resumeSession').count()==1
        assert not p.locator('#keep,li').count()
        p.evaluate('audit.check=false')
        log('explicit recheck')
        p.click('#resumeSession')
        if kind=='not-committed':
            p.wait_for_selector('#keep')
            assert 'Nhà Lá' in p.inner_text('.bar') and not p.locator('#drop').count()
            assert counts()==before
            if form:
                assert not form.locator('#entry,#proof').count()
                form.click('#resumeSession')
                assert form.input_value('#entry [name=name]')=='Món thử'
                assert form.input_value('#proof')=='0'*12
                log('draft and proof restored on same session')
            q.click('#retry')
            p.wait_for_selector('#signIn')
            assert counts()[0]==before[0]+1
        elif login:
            p.wait_for_selector('#signIn,#matches h2')
            assert not p.locator('li,#reveal,#drop').count()
            assert 'Nhà Lá' not in p.inner_text('main')
            if p.locator('#matches').count():
                assert 'Nhà Sen' in p.inner_text('.bar')
        else:
            p.wait_for_selector('#safe')
            assert any(x[1:]==[1,'response','/context',401] for x in record['events'])
            assert not p.locator('li,#drop,#keep').count()
    private_clear(p)


def tab_cases(browser,f,root,out):
    for kind in ('lost','not-committed','release','switch','login-lost','late','missing'):
        for i in range(1,4) if kind in ('lost','not-committed','release','switch','login-lost') else (1,):
            record=dict(kind=kind,run=i,events=[],errors=[],passed=False)
            try:
                with open_browser(browser,320,568) as ctx:
                    exercise(f,ctx,root,kind,record,out)
                    assert not record['errors']
                record['passed']=True
            finally:
                with (out/'tabs.jsonl').open('a') as stream:
                    print(json.dumps(record),file=stream)
                print('RAM tabs',kind,i,'PASS' if record['passed'] else 'FAIL')
