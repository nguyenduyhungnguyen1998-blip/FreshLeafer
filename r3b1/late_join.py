"""Observe a real terminal in a tab created after logout began. Synthetic profiles only."""
import json
import time
import traceback

from r2b.browser import open_browser,private_clear
from r3a.rotations import post
from .tabs import METER,frames,observe,until,wait


def exercise(ctx,f,root,out,rec):
    def log(*values):
        rec['events'].append([time.time_ns()//1000000,*values])

    def revoked():
        return f.db.execute("SELECT count(*) FROM household.sessions WHERE actor=1 AND revoked").fetchone()[0]

    def page(name):
        tab=ctx.new_page()
        tab.on('pageerror',lambda e:rec['errors'].append(type(e).__name__))
        for event in ('request','response','requestfailed'):
            def notice(r,k=event):
                path=r.url[len(root):]
                if path in ('/bootstrap','/context','/pantry','/logout','/brand.svg','/claim','/seal'):
                    log(name,k,path,r.status if k=='response' else None)
            tab.on(event,notice)
        return tab

    post(ctx,root,'/login',dict(persona='mai'))
    before=revoked()
    sender=page('sender')
    sender.goto(root+'/')
    sender.wait_for_selector('#keep')
    # An independent, passive listener sees both ends. No IDs cross into the report.
    sender.evaluate("""()=>{
      const c=new BroadcastChannel('dfb-session')
      let first
      window.pair=[]
      c.onmessage=({data})=>{
        if(data.kind==='changing')first=data.id
        pair.push([performance.timeOrigin+performance.now(),data.kind,!!first&&first===data.id])
      }
    }""")
    dev=ctx.new_cdp_session(sender)
    requests,responses=[],[]

    def pause(e):
        status=e.get('responseStatusCode')
        log('held',status,revoked()-before)
        (requests if status is None else responses).append(e['requestId'])

    dev.on('Fetch.requestPaused',pause)
    dev.send('Fetch.enable',{'patterns':[{'urlPattern':root+'/logout','requestStage':s}
                                          for s in ('Request','Response')]})
    sender.click('#logout')
    wait(sender,requests)
    until(sender,'pair.length===1')
    log('late document starts',revoked()-before)
    p=page('receiver')
    p.add_init_script(METER)
    kind=rec['kind']
    forbidden='li,#drop,#keep,#reveal,.stats,#query,.bar small'
    try:
        p.goto(root+'/')
        p.wait_for_selector('#keep')
        observe(ctx,p)
        p.click('#keep')
        p.wait_for_selector('#drop')
        p.bring_to_front()
        ready=p.evaluate('audit.bc')
        log('lease ready',ready,revoked()-before)
        assert ready==[] and revoked()==before
        if rec['run']==1:
            p.screenshot(path=out/('late-'+kind+'-ready.png'))
        dev.send('Fetch.continueRequest',{'requestId':requests[0]})
        wait(sender,responses)
        rec['delta']=revoked()-before
        log('before terminal',rec['delta'],p.locator('#drop').count(),p.evaluate('audit.bc'))
        assert rec['delta']==1 and any(e[1:3]==['held',200] for e in rec['events'])
        assert p.locator('#drop').count()==1 and p.evaluate('audit.bc')==[]
        if kind=='changed':
            dev.send('Fetch.continueResponse',{'requestId':responses[0]})
        else:
            dev.send('Fetch.failRequest',{'requestId':responses[0],'errorReason':'InternetDisconnected'})
        until(p,'audit.bc.length===1')
        log('received before cut',p.evaluate('audit.bc'),p.locator(forbidden).count(),p.evaluate('navigator.onLine'))
        # Disconnect only after the real receiver handler completed, even on a regression.
        ctx.set_offline(True)
        until(p,'!navigator.onLine')
        log('offline')
        frames(p)
        p.wait_for_timeout(2150)
        log('offline UI',p.locator(forbidden).count(),p.locator('#resumeSession').count())
        if p.locator('#reveal').count():
            p.click('#reveal')
            frames(p)
            log('unexpected reveal',p.locator('li').count())
        if rec['run']==1:
            p.screenshot(path=out/('late-'+kind+'-covered.png'))
        ctx.set_offline(False)
        until(p,'navigator.onLine')
        frames(p)
        p.wait_for_timeout(150)
        until(sender,'pair.length===2')
        rec['sender']=sender.evaluate('pair')
        rec['audit']=p.evaluate('audit')
        log('reconnected',p.locator(forbidden).count(),p.locator('#resumeSession').count())
        assert [x[1:] for x in rec['sender']]==[['changing',True],[kind,True]]
        assert [x[1:] for x in rec['audit']['receipts']]==[[kind,1]]
        assert any(e[1:]==['received before cut',[kind],0,True] for e in rec['events'])
        assert not p.locator(forbidden).count() and p.locator('#resumeSession').count()==1
        held=next(i for i,e in enumerate(rec['events']) if e[1]=='before terminal')
        assert not any(e[1:3]==['receiver','request'] for e in rec['events'][held:])
        log('explicit recheck')
        p.click('#resumeSession')
        p.wait_for_selector('#safe,#signIn')
        frames(p)
        log('after verification',p.locator(forbidden).count(),revoked()-before)
        assert any(e[1:]==['receiver','response','/context',401] for e in rec['events'][held:])
        assert sum(e[2:4]==['request','/logout'] for e in rec['events'])==1
        assert not p.locator(forbidden).count() and not rec['errors']
        assert p.evaluate('audit.frames>0&&audit.dom>0&&!audit.bad')
        private_clear(p)
    finally:
        rec['delta']=revoked()-before
        if not p.is_closed():
            rec['audit']=p.evaluate('audit')
        if not sender.is_closed():
            rec['sender']=sender.evaluate('pair')


def late_cases(browser,f,root,out):
    failed=[]
    for kind in ('changed','uncertain'):
        for i in range(1,4):
            rec=dict(kind=kind,run=i,events=[],errors=[],passed=False)
            try:
                with open_browser(browser,320 if i==1 else 390,720) as ctx:
                    exercise(ctx,f,root,out,rec)
                rec['passed']=True
            except Exception as exc:
                rec['failure']=[type(exc).__name__,[x.lineno for x in traceback.extract_tb(exc.__traceback__) if x.filename==__file__]]
                failed.append((kind,i))
            finally:
                with (out/'late.jsonl').open('a') as stream:
                    print(json.dumps(rec),file=stream)
                print('RAM late',kind,i,rec.get('failure','PASS'))
    assert not failed,failed
