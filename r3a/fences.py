"""Hold both checks in Chromium. Never retain response content or cookies."""
import json
from pathlib import Path
from r2b.browser import open_browser,private_clear
from .rotations import WATCH,post


def fences(b,root,login,shot):
    out=Path('dist/r3a/fences.jsonl')
    out.write_text('')
    for mode,path in [('error','bootstrap'),('error','context'),('route','bootstrap'),
                      ('query','context'),('epoch','bootstrap'),('logout','context')]:
        with open_browser(b,320,568) as ctx:
            p=ctx.new_page()
            p.add_init_script(WATCH+'\nwindow.deny=false')
            login(p,root,'mai')
            p.wait_for_selector('[data-open]')
            held=[]
            # Pause in Chromium itself. A timed-out request no longer has a live Route.
            cdp=ctx.new_cdp_session(p)
            def pause(event):
                if len(held)<2:
                    held.append(event['requestId'])
                else:
                    cdp.send('Fetch.continueRequest',{'requestId':event['requestId']})
            cdp.on('Fetch.requestPaused',pause)
            cdp.send('Fetch.enable',{'patterns':[{'urlPattern':root+'/'+path}]})
            p.evaluate("""()=>{
              audit.events=[];audit.first=null
              const q=document.querySelector('#query')
              q.value='ca trung';q.form.requestSubmit()
              window.deny=true
              audit.takeover=0
              new MutationObserver(ms=>{
                for(const m of ms)for(const n of m.addedNodes){
                  if(n.nodeType===1&&(n.matches('#again')||n.querySelector('#again')||n.textContent.includes('Cá trùng')))audit.takeover++
                }
              }).observe(document.querySelector('main'),{subtree:true,childList:true})
            }""")
            p.wait_for_function("path=>audit.events.filter(e=>e[1]==='/'+path&&e[2]==='start').length===2",arg=path)
            until='#again'
            if mode=='route':
                p.click('#newPaper')
                until='#serial'
            elif mode=='query':
                p.fill('#query','dau phu hue')
                p.press('#query','Enter')
                until='li code'
                p.evaluate("window.deny=false")
            elif mode=='logout':
                p.click('#logout')
                until='#manual'
            elif mode=='epoch':
                post(ctx,root,'/login',dict(persona='mai'))
                p.press('#query','Enter')
                until='#retry'
            p.wait_for_selector(until)
            p.wait_for_function("path=>audit.events.filter(e=>e[1]==='/'+path&&e[2]==='AbortError').length===2",arg=path)
            p.wait_for_timeout(120)
            assert p.is_visible(until) and len(held)==2
            cdp.send('Fetch.disable')
            cdp.detach()
            assert 'Cá trùng' not in p.inner_text('main')
            if mode=='query':
                assert 'Đậu phụ Huế' in p.inner_text('main') and p.locator('li').count()==1
            else:
                assert not p.locator('.stats,[data-open],#savedTime,dl').count()
            if mode!='error':
                assert not p.locator('#again').count()
            rec=p.evaluate('audit')
            if mode!='error':
                assert rec['takeover']==0
            starts=[e[1] for e in rec['events'] if e[2]=='start']
            assert not set(starts).intersection(['/claim','/seal'])
            assert rec['frames'] and rec['added']==rec['exposed']==0
            if mode=='error':
                assert starts.count('/'+path)==2 and starts.count('/pantry')==1
                shot(p,'timeout-'+path)
                p.evaluate("window.deny=false")
                p.click('#again')
                p.wait_for_selector('[data-open]')
            private_clear(p)
            with out.open('a') as dst:
                print(json.dumps(dict(rec,mode=mode,path=path,control=until)),file=dst)
            print('PASS double timeout',mode,path,rec['frames'],starts)
