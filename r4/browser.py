"""Authorized synthetic HTTPS pages only. Never persist textbox input or proof."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from r5b.browser import CONFIGS, profile, serve
from r5b.site import local_site as before
from r2b.browser import sign, submit
from r2c.backend import counts
from r3b1.backend import cluster
from .site import local_site

OUT=Path('dist/r4')
MARK='Số thử riêng'
TEXT='sáng nay mua ba lạng thịt heo xay ở chợ, bỏ ngăn mát'
MEASURE="""async()=>{
 await document.fonts.ready
 const targets=[...document.querySelectorAll('button,input,textarea,select,summary')]
  .filter(e=>e.offsetWidth).map(e=>{
    const r=e.getBoundingClientRect()
    return [e.id||e.name||e.tagName,r.width,r.height]
  })
 return {overflow:document.documentElement.scrollWidth-innerWidth,targets,focus:document.activeElement.id}
}"""


def capture(p,key,z):
    data=p.evaluate(MEASURE)
    with (OUT/'geometry.jsonl').open('a') as out:
        print(json.dumps(dict(stage=key,**data)),file=out)
    assert data['overflow']==0,key
    for ident,w,h in data['targets']:
        assert min(w,h)>=47.9*z,(key,ident,w,h)
    if key.endswith(('before','after','review','applied')):
        assert p.input_value('#proof')==''
        assert not p.locator('#phrase').count() or not p.input_value('#phrase')
        p.screenshot(path=OUT/(key+'.png'),full_page=True)


def enter(p,url,persona='mai'):
    p.goto(url)
    p.wait_for_selector('#login')
    assert not p.locator('#quick').count()
    sign(p,persona)


def propose(p,text):
    p.click('#expand')
    assert p.evaluate("document.activeElement.id==='phrase'")
    p.fill('#phrase',text)
    p.click('#suggest')


def matrix(b,root,sid,prior):
    for w,h in CONFIGS:
        for z in (1,2):
            with profile(b,w,h,z,(z==2)) as p:
                k=f'{w}-{z}-'
                enter(p,root+'/r2/v1/'+sid)
                p.wait_for_selector('#entry')
                if prior:
                    capture(p,k+'before',z)
                    continue
                capture(p,k+'after',z)
                traffic=[]
                p.on('request',lambda r:traffic.append(r.method))
                p.locator('#expand').focus()
                p.keyboard.press('Enter')
                p.keyboard.insert_text(TEXT)
                p.keyboard.press('Enter')
                assert p.input_value('#phrase')==TEXT+'\n'
                assert not p.locator('#applyQuick').count()
                p.click('#suggest')
                assert p.input_value('[data-field=grams]')=='300'
                assert not p.input_value('[name=name]')
                # Mask the utterance from captures without modifying the page.
                capture(p,k+'proposal',z)
                p.screenshot(path=OUT/(k+'suggestions.png'),full_page=True,mask_color='#e2eae2',mask=[p.locator('#phrase')])
                p.fill('[data-field=grams]','350')
                p.fill('[name=name]','Túi thử')
                p.locator('#applyQuick').scroll_into_view_if_needed()
                assert p.locator('#applyQuick').evaluate("""e=>{
                 const r=e.getBoundingClientRect()
                 return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                }""")
                p.press('#applyQuick','Enter')
                assert p.input_value('[name=name]')=='Túi thử'
                assert p.input_value('[name=grams]')=='350'
                assert p.input_value('[name=shop]')=='chợ'
                assert p.input_value('[name=place]')=='cool'
                assert not p.input_value('[name=expiry]')
                assert not p.input_value('#phrase')
                capture(p,k+'applied',z)
                propose(p,'tôm 500g')
                assert not p.locator('#applyQuick').count()
                p.press('#phrase','Escape')
                assert p.evaluate("document.activeElement.id==='expand'") and not p.input_value('#phrase')
                assert not traffic,(k,traffic)
                print('PASS',k,'typed, Enter, edit, apply, Escape, no requests')


def boundaries(b,root,sid,secret):
    url=root+'/r2/v1/'+sid
    with profile(b,320,568,1,False) as p:
        enter(p,url)
        p.fill('[name=name]','Tên giữ lại')
        p.fill('#proof',secret)
        p.set_viewport_size(dict(width=320,height=300))
        for phrase in ['<svg onload=alert(1)>','hai lạng tôm với cá thu','hủy, không lưu gì hết']:
            propose(p,phrase)
            assert not p.locator('#applyQuick,#quick svg').count()
            p.click('#cancelQuick')
        p.set_viewport_size(dict(width=320,height=568))
        p.click('#expand')
        p.evaluate("""()=>{
          const data=new DataTransfer()
          data.setData('text','x'.repeat(241))
          const e=new ClipboardEvent('paste',{clipboardData:data,cancelable:true})
          document.querySelector('#phrase').dispatchEvent(e)
          if(!e.defaultPrevented)throw Error('unbounded paste')
        }""")
        assert not p.input_value('#phrase')
        traffic=[]
        def record(req):
            traffic.append(req.method)
        p.on('request',record)
        for n in (239,240,257):
            p.fill('#phrase','')
            text='Tôm 300g'.ljust(n) if n<257 else 'Tôm 300g'.ljust(249)+'thịt vịt'
            p.keyboard.insert_text(text)
            assert len(p.input_value('#phrase'))==min(n,240)
            if n>=240:
                assert 'Câu quá dài' in p.inner_text('#quickStatus')
                assert not p.locator('#applyQuick').count()
            p.click('#suggest')
            if n>=240:
                assert not p.locator('#applyQuick').count()
                assert 'Câu quá dài' in p.inner_text('#quickStatus')
                p.focus('#phrase')
                p.keyboard.press('Control+End')
                p.keyboard.press('Backspace')
                assert len(p.input_value('#phrase'))==239
                assert not p.inner_text('#quickStatus')
                p.click('#suggest')
            assert p.input_value('[data-field=grams]')=='300'
        p.fill('#phrase','')
        p.keyboard.insert_text('x'*300)
        assert len(p.input_value('#phrase'))==240
        p.fill('#phrase','tôm 300g')
        p.click('#suggest')
        p.evaluate("window.stale=document.querySelector('#applyQuick')")
        p.fill('#phrase',MARK)
        p.evaluate("stale.click()")
        assert not p.input_value('[name=grams]')
        assert p.input_value('#proof')==secret
        p.remove_listener('request',record)
        assert traffic==[]
        print('PASS native 239/240/257, shorten to 239, paste guard, zero requests')
        p.context.set_offline(True)
        p.wait_for_selector('#expand:disabled')
        assert not p.input_value('#phrase')
        p.context.set_offline(False)
        p.wait_for_selector('#expand:enabled')
        p.click('#expand')
        p.fill('#phrase',MARK)
        p.evaluate("window.oldText=document.querySelector('#phrase')")
        p.evaluate("""()=>{
          Object.defineProperty(document,'hidden',{configurable:true,value:true})
          document.dispatchEvent(new Event('visibilitychange'))
        }""")
        assert not p.locator('#entry,#quick').count()
        assert p.evaluate("!oldText.value")
        p.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        p.wait_for_selector('#entry')
        assert p.evaluate("oldText.value===''&&!oldText.isConnected")
        assert p.input_value('[name=name]')=='Tên giữ lại'
        assert p.input_value('#proof')==''
        p.click('#expand')
        p.fill('#phrase',MARK)
        p.click('#back')
        p.wait_for_selector('.pantry')
        assert not p.locator('#quick').count()
        p.go_back()
        p.wait_for_selector('#entry')
        assert not p.input_value('#phrase')
        p.click('#expand')
        p.fill('#phrase',MARK)
        p.click('#logout')
        p.wait_for_selector('#manual')
        assert not p.locator('#entry,#quick').count()
        assert MARK not in p.url
    print('PASS input cap, injection, cancel, stale event, proof isolation, offline event, visibility recheck, Back, logout')


def claim(b,root,sid,secret,f):
    with profile(b,390,844,1,False) as p:
        enter(p,root+'/r2/v1/'+sid,'lan')
        propose(p,TEXT)
        p.click('#applyQuick')
        submit(p,secret)
        assert not p.locator('#quick').count()
        assert f.counts()==(0,)*4
        p.keyboard.press('Escape')
        p.wait_for_selector('#entry')
        assert not p.input_value('#proof') and not p.input_value('#phrase')
        assert p.input_value('[name=grams]')=='300'
        submit(p,secret)
        ops=[]
        def hold(route):
            req=route.request.post_data_json
            assert set(req)=={'op','food','serial','proof'}
            assert req['serial']==sid and req['food']['grams']=='300'
            assert set(req['food'])==set('name bought place expiry grams shop alias'.split())
            ops.append(req['op'])
            if len(ops)==1:
                assert route.fetch().status==200
                route.abort()
            else:
                route.continue_()
        p.route('**/claim',hold)
        p.click('#confirm')
        p.locator('[role=alert]').filter(has_text='Chưa nhận').wait_for()
        assert f.counts()==(1,)*4 and not p.locator('#read').count()
        p.click('#confirm')
        p.wait_for_selector('#read')
        assert len(ops)==2 and len(set(ops))==1
        assert f.counts()==(1,)*4 and counts(f)==(0,)*3
    print('PASS explicit claim only, PG 0 -> 1 -> 1 same op after lost ACK, zero seals')


def run():
    OUT.mkdir(exist_ok=True,parents=True)
    (OUT/'geometry.jsonl').unlink(missing_ok=True)
    with cluster() as f,sync_playwright() as pw:
        b=pw.chromium.launch(args=['--disable-gpu'],env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        print('Chromium',b.version)
        sid,secret=f.sample()
        with serve(before,f) as root:
            matrix(b,root,sid,True)
        with serve(local_site,f) as root:
            matrix(b,root,sid,False)
            boundaries(b,root,sid,secret)
            assert f.counts()==(0,)*4
            claim(b,root,sid,secret,f)
            for who in ('minh','an'):
                with profile(b,320,568,1,True) as p:
                    enter(p,root+'/r2/v1/'+sid,who)
                    p.wait_for_selector('.bag' if who=='minh' else '#entry')
                    assert bool(p.locator('#quick').count())==(who=='an')
                    assert ('Heo xay' in p.inner_text('main'))==(who=='minh')
            assert f.counts()==(1,)*4
            from .fence import fences
            (OUT/'frames.jsonl').unlink(missing_ok=True)
            fences(b,root,*f.sample(),f,OUT)
            assert f.counts()==(1,)*4
        b.close()


if __name__=='__main__':
    run()
