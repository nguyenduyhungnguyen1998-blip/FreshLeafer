"""Two actual logout clicks. Hold before PG and again before ACK, never replay."""
import json
import time
from r2b.browser import open_browser,private_clear
from r3a.rotations import post
from .tabs import observe,until,wait,frames,METER


def run(ctx,f,root,out,rec):
    def log(*args):
        rec['events'].append([time.time_ns()//1000000,*args])
    def revoked():
        return f.db.execute("SELECT count(*) FROM household.sessions WHERE actor=1 AND revoked").fetchone()[0]
    def page(n):
        tab=ctx.new_page()
        tab.on('pageerror',lambda e:rec['errors'].append(type(e).__name__))
        for k in ('request','response','requestfailed'):
            def notice(r,event=k):
                path=r.url[len(root):]
                if path in ('/logout','/bootstrap','/context','/pantry','/claim','/seal'):
                    log(n,event,path,r.status if event=='response' else None)
            tab.on(k,notice)
        return tab
    kind,i=rec['kind'],rec['first']
    j=1-i
    post(ctx,root,'/login',dict(persona='mai'))
    p=page(0)
    p.add_init_script(METER)
    # Keep UUIDs inside the disposable document. Export ordinals only.
    p.add_init_script("""(()=>{
      const c=new BroadcastChannel('dfb-session'),ids=[]
      c.addEventListener('message',e=>{if(e.data?.kind==='changing')ids.push(e.data.id)})
      window.extra=(i)=>c.postMessage({kind:'changed',id:ids[i]||crypto.randomUUID()})
    })()""")
    p.goto(root+'/')
    p.click('#keep')
    p.wait_for_selector('#drop')
    observe(ctx,p)
    before=revoked()
    devices=[]
    def start(n):
        q=page(n+1)
        q.goto(root+'/')
        q.wait_for_selector('#logout')
        d=ctx.new_cdp_session(q)
        requests,responses=[],[]
        def pause(e):
            status=e.get('responseStatusCode')
            log(n+1,'held',status)
            (requests if status is None else responses).append(e['requestId'])
        d.on('Fetch.requestPaused',pause)
        d.send('Fetch.enable',{'patterns':[{'urlPattern':root+'/logout','requestStage':stage}
                                           for stage in ('Request','Response')]})
        q.click('#logout')
        wait(q,requests)
        devices.append((q,d,requests,responses))
        until(p,'audit.bc.length==='+str(n+1))
    def finish(n,action,response=False):
        q,d,requests,responses=devices[n]
        ids=responses if response else requests
        wait(q,ids)
        args={'requestId':ids[0]}
        if action=='failRequest':
            args['errorReason']='InternetDisconnected'
        log(n+1,action,response)
        d.send('Fetch.'+action,args)
    def inspect(stage):
        frames(p)
        a=p.evaluate('audit')
        visible=p.locator('li,#drop,#keep,#resumeSession,#reveal,.stats,#query,.bar small').count()
        reads=sum(e[1:3]==[0,'request'] for e in rec['events'])
        log(stage,visible,reads,revoked()-before)
        rec['audit']=a
        if stage=='first terminal' and rec['run']==1:
            p.screenshot(path=out/('pending-'+kind+str(i)+'.png'))
        assert not visible and not a['bad'] and reads==initial
    try:
        start(0)
        initial=sum(e[1:3]==[0,'request'] for e in rec['events'])
        start(1)  # New document starts after the first intent, before revocation.
        p.bring_to_front()
        inspect('both pending')
        assert revoked()==before
        if kind=='mixed':
            # Force a real same-document Back on a sender with a request outstanding.
            sender=devices[j][0]
            sender.evaluate("history.pushState({},'',location.pathname)")
            sender.go_back()
            frames(sender)
            log('sender Back before terminal',j+1)
            inspect('sender generation changed')
        if kind=='ack':
            # Both POSTs must reach the server with the original session cookie.
            # Hold the actual session row until both PG transactions are blocked.
            with f.db.transaction():
                f.db.execute("SELECT digest FROM household.sessions WHERE actor=1 AND NOT revoked FOR UPDATE")
                for n in (i,j):
                    finish(n,'continueRequest')
                end=time.monotonic()+6
                while True:
                    f.db.execute("SELECT pg_stat_clear_snapshot()")
                    blocked=f.db.execute("""SELECT count(*) FROM pg_stat_activity
                    WHERE usename='bind_server' AND cardinality(pg_blocking_pids(pid))>0""").fetchone()[0]
                    if blocked>=2:
                        break
                    assert time.monotonic()<end
                    p.wait_for_timeout(20)
                log('two PG waiters')
            for q,_,_,responses in devices:
                wait(q,responses)
            assert revoked()==before+1
            finish(i,'continueResponse',True)
        else:
            finish(i,'failRequest')
        until(p,'audit.bc.length===3')
        inspect('first terminal')
        if kind=='ack':
            for k in (-1,i,i):
                p.evaluate('k=>extra(k)',k)
            until(p,'audit.bc.length===6')
            inspect('unknown and duplicate terminals')
        else:
            assert revoked()==before
            # Try the same recovery action when present. Absence is required.
            assert not p.locator('#resumeSession').count()
            finish(j,'continueRequest')
            wait(devices[j][0],devices[j][3])
        inspect('remaining ACK held')
        assert revoked()==before+1
        assert sum(x[2:]==['held',200] for x in rec['events'])==(2 if kind=='ack' else 1)
        if kind=='lost':
            ctx.set_offline(True)
            finish(j,'failRequest',True)
        else:
            finish(j,'continueResponse',True)
        until(p,'audit.bc.length==='+('7' if kind=='ack' else '4'))
        # Even two valid ACKs cannot clear the separate unknown terminal injected above.
        p.wait_for_selector('#resumeSession')
        p.wait_for_timeout(2150 if kind=='lost' else 150)
        if rec['run']==1:
            p.screenshot(path=out/('overlap-'+kind+str(i)+'.png'))
        ctx.set_offline(False)
        frames(p)
        assert initial==sum(e[1:3]==[0,'request'] for e in rec['events'])
        assert not p.locator('#reveal,li,#drop,#keep').count()
        log('explicit recheck')
        p.click('#resumeSession')
        p.wait_for_selector('#safe,#signIn')
        frames(p)
        assert not p.locator('li,#keep,#drop,#reveal,.stats').count()
        assert any(x[1:]==[0,'response','/context',401] for x in rec['events'])
        assert sum(x[2:4]==['request','/logout'] for x in rec['events'])==2
        audit=rec['audit']=p.evaluate('audit')
        actual=[r[1:] for r in audit['receipts']]
        expect=[['changing',1],['changing',2],['changed' if kind=='ack' else 'uncertain',i+1]]
        if kind=='ack':
            expect.extend([['changed',3],['changed',i+1],['changed',i+1]])
        expect.append(['uncertain' if kind=='lost' else 'changed',j+1])
        assert actual==expect and audit['frames'] and not audit['bad'] and not rec['errors']
        private_clear(p)
    finally:
        rec['delta']=revoked()-before
        if not p.is_closed():
            rec['audit']=p.evaluate('audit')


def overlap_cases(browser,f,root,out):
    failed=[]
    for kind in ('lost','ack','mixed'):
        for first in (0,1):
            for i in range(1,4 if kind=='lost' else 2):
                rec=dict(kind=kind,first=first,run=i,events=[],errors=[],passed=False)
                try:
                    with open_browser(browser,320 if first else 390,720) as ctx:
                        run(ctx,f,root,out,rec)
                    rec['passed']=True
                except Exception as exc:
                    import traceback
                    rec['failure']=[type(exc).__name__,[x.lineno for x in traceback.extract_tb(exc.__traceback__) if x.filename==__file__]]
                    failed.append((kind,first,i))
                finally:
                    with (out/'overlap.jsonl').open('a') as stream:
                        print(json.dumps(rec),file=stream)
                    print('RAM overlap',kind,first,i,rec.get('failure','PASS'))
    assert not failed,failed
