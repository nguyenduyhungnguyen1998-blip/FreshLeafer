// Node 24, no npm dependencies. Run from repository root after python3 build.py.
import "./r0.mjs"
import {checkSandbox} from './r1.mjs'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as pause} from 'node:timers/promises'
import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {once} from 'node:events'

const folder=mkdtempSync(join(tmpdir(),'freshleaf-ci-'))
const offline='dist/Freshleaf-8B1b.html'
const types={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',woff:'font/woff'}
let sampleResponse='normal'
const server=createServer((req,res)=>{
  const path=req.url==='/'?'index.html':req.url.slice(1)
  const ext=path.split('.').pop()
  if(!/^[a-zA-Z0-9._/-]+$/.test(path)||path.includes('..')||path.startsWith('/')||!Object.hasOwn(types,ext)||!existsSync(path)){
    res.writeHead(404);res.end();return
  }
  if(path==='assets/salmon.webp'&&sampleResponse!=='normal'){
    const failed=sampleResponse==='error'
    res.setHeader('Cache-Control','no-store')
    setTimeout(()=>{
      if(failed){res.writeHead(404);res.end();return}
      res.setHeader('Content-Type',types[ext]);res.end(readFileSync(path))
    },2000)
    return
  }
  res.setHeader('Content-Type',types[ext])
  res.end(readFileSync(path))
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port+'/'
let chrome,ws,seq=0
const pending=new Map(),errors=[]
async function until(fn,label,timeout=16000){
 const end=Date.now()+timeout
 do{
  if(errors.length)throw Error(errors.join('\n'))
  const v=await fn()
  if(v)return v
  await pause(90)
 }while(Date.now()<end)
 throw Error('Timeout '+label)
}
function command(method,params={}){
 const id=++seq
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('CDP timeout '+method)),20000)
  pending.set(id,r=>{
   clearTimeout(timeout)
   if(r.error)reject(Error(JSON.stringify(r.error)))
   else resolve(r.result)
  })
  ws.send(JSON.stringify({id,method,params}))
 })
}
async function evaluate(expression){
 const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
 return r.result.value
}
async function open(url,earlySample=false){
 await command('Page.navigate',{url:'about:blank'})
 await until(()=>evaluate("location.href==='about:blank'"),'clear old document')
 const r=await command('Page.navigate',{url})
 assert(!r.errorText,r.errorText)
 // The shelf and scanner now share the same image. Exercise the scanner while that request is pending.
 if(earlySample)return until(()=>evaluate("document.querySelector('.sampleIntro img')?.complete===false&&!!document.querySelector('[data-act=quickScan]')"),'cold shelf image')
 await until(()=>evaluate("document.readyState==='complete'&&typeof go==='function'&&!!document.querySelector('main>*')"),'load '+url)
}
async function viewport(width,height){
 await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
}
const tap=a=>evaluate(`(overlay.firstChild||panel.firstChild||document).querySelector('[data-act="${a}"]').click(),writeTask`)
async function run(){
 const prebuilt=readFileSync(offline,'utf8')
 assert(!/<script src=|<link rel="stylesheet"/.test(prebuilt),'standalone assets')
 assert(!prebuilt.includes('exerciseCamera()'),'test isolation')
 assert(!/models10|dev10\(|retry10\(/.test(prebuilt),'10A0 isolation')
 let port=process.env.LOCAL_QT_CDP
 if(process.env.CI)assert(!port,'CI must launch its own browser')
 if(!port){
  chrome=spawn('google-chrome',['--headless=new','--no-first-run','--no-default-browser-check',
   '--remote-debugging-port=0','--user-data-dir='+folder,'--use-fake-device-for-media-stream',
   '--use-fake-ui-for-media-stream','--disable-background-networking','--disable-dev-shm-usage','about:blank'],
   {stdio:['ignore','ignore','inherit']})
  chrome.on('error',e=>errors.push(e.message))
  const p=join(folder,'DevToolsActivePort')
  port=await until(()=>existsSync(p)&&readFileSync(p,'utf8').split('\n')[0],'Chrome startup')
 }
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
 await once(ws,'open')
 ws.addEventListener('message',({data})=>{
  const r=JSON.parse(data)
  if(r.id){pending.get(r.id)?.(r);pending.delete(r.id)}
  if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.exception?.description||'page exception')
  if(r.method==='Runtime.consoleAPICalled'){
   const line=r.params.args.map(x=>x.value).join(' ')
   if(/^(ERR |FAIL )/.test(line))errors.push(line)
   if(/^(DONE |DRAWER |LAYOUT )/.test(line))console.log(line)
  }
 })
 await command('Page.enable')
 await command('Runtime.enable')
 // Distinct loopback ports isolate cookies, records and session drafts.
 const colors=createServer(server.listeners('request')[0])
 try{
  colors.listen(0,'127.0.0.1');await once(colors,'listening')
  const url='http://127.0.0.1:'+colors.address().port+'/#tu'
  const fixtures=readFileSync('tests/provenance.js','utf8')
  await viewport(390,844);await open(url)
  assert(await evaluate(fixtures+'\nseedColors()'))
  await open(url)
  console.log('8B1b sources',await evaluate(fixtures+'\ncheckColors()'))
  for(const [w,h] of [[320,568],[390,844]]){
   await viewport(w,h)
   await open(url.replace('#tu','#FL-8C0300'+(w===320?'10':'20')))
   await evaluate(fixtures+'\ntrue')
   await evaluate("$('#paper').requestSubmit()");await tap('bind')
   const read10=name=>readFileSync('tests/10a0/'+name+'.js','utf8')
   await evaluate(read10('acceptance')+'\ntrue')
   if(w===320){
    const count=await evaluate(read10('dev')+'\nparity10(('+read10('b0')+'))')
    assert.equal(count,1200)
    console.log('10A0 production decisions and HEX unchanged',count)
   }
   const originalLevel=await evaluate('prefs.level')
   for(const os of ['no-preference','reduce']){
    await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:os}]})
    await evaluate("prefs.level='full';applyMotion()")
    console.log('10A0 replacement, retry, focus, scroll and CTA/tray bottom',w,await evaluate('retry10()'))
    const enter10=async()=>{
     for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',text:type==='keyDown'?'\r':'',windowsVirtualKeyCode:13})
    }
    assert(await evaluate("document.activeElement===$('#aim .sourcePhoto')"))
    await enter10()
    assert(await evaluate(`(()=>{
     const b=$('[data-act=takeColor]')
     b.focus();b.scrollIntoView({block:'nearest',behavior:'instant'})
     return candidate==='#488ABA'&&!b.disabled&&document.activeElement===b
    })()`))
    await evaluate("observeDecision()")
    await enter10()
    await until(()=>evaluate("!!$('.sealNotice')"),'10A0 Enter preview')
    await until(()=>evaluate("!document.body.classList.contains('inflight')&&!stopFlight"),'8B2a photo flight finished',1500)
    assert(await evaluate("measurement==='#488ABA'&&!packages[index].result&&checkWarning()>0"))
    await until(()=>evaluate('window.decisionDone'),'sampled photo decision frames',2500)
    const frames=await evaluate('window.decisionTrace')
    const moving=frames.filter(f=>f.flying).length
    assert(frames.length>=2&&frames.some(f=>!f.flying),'missing settled decision')
    assert.equal(moving>0,os==='no-preference','normal flight / OS override')
    for(const f of frames){
     assert.deepEqual(f.visible,[0,1,2],'warnings and CTA in viewport '+w+' '+JSON.stringify(f))
     assert.deepEqual(f.misses,[],'decision occluded '+w+' '+JSON.stringify(f))
     assert(f.shift<=.5,'decision moved '+w+' '+JSON.stringify(f))
    }
    console.log('8B2a decision hit tests',w,os,frames.length,'frames',moving,'in motion')
    const beforeSignal=await evaluate("JSON.stringify([localStorage,sessionStorage,packages[index]])")
    assert(await evaluate(`(()=>{
     const b=$('.signalPanel [data-reference="1"]')
     if(!b||$('.signalPanel [aria-pressed=true]'))return false
     const box=$('.signalPanel'),br=box.getBoundingClientRect(),ch=[...box.children]
     if(getComputedStyle(box).display!=='block'||ch.some((el,i)=>{const r=el.getBoundingClientRect();return r.left<br.left-.5||r.right>br.right+.5||i&&r.top<ch[i-1].getBoundingClientRect().bottom-.5||el.scrollWidth>el.clientWidth+1}))return false
     b.scrollIntoView({block:'center',behavior:'instant'});b.focus({preventScroll:true})
     const r=b.getBoundingClientRect();return r.height>=48&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    })()`),'signal reference hit target '+w)
    await enter10()
    assert(await evaluate("$('.signalOutcome').dataset.kind==='changed'&&$('.signalPanel [aria-pressed=true]').dataset.reference==='1'&&!$('.sampleSignals')"),'real photo comparison responds '+w)
    assert.equal(await evaluate("JSON.stringify([localStorage,sessionStorage,packages[index]])"),beforeSignal,'comparison does not write storage')
    console.log('DOPFRESH real photo color reference',w,os,'hit target, Enter, no storage change')
    await tap('start')
   }
   await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
   await evaluate('prefs.level='+JSON.stringify(originalLevel)+';applyMotion()')
   await tap('manual');await tap('pick2');await tap('confirm')
   console.log('8B1b visible warning manual',w,await evaluate('checkWarning()'))
   await tap('start')
   for(const portrait of [false,true]){
    console.log('8B1b ROI error px',w,portrait,await evaluate('previewPhoto('+portrait+')'))
    console.log('8B1b visible warning photo',w,await evaluate('checkWarning()'))
    await viewport(768,1024);await pause(110);await evaluate('checkROI()')
    await viewport(w,h);await pause(110);await evaluate('checkROI()')
    if(!portrait)await tap('start')
   }
   assert(await evaluate('failedWrite()'))
   console.log('8B1b temporary, drawer code OK',w)
  }
  // A disposable personal code. Feed the actual WebP through the file input, not the sample picker.
  const id='FL-DA110001',receipt=url.replace('#tu','#'+id)
  await viewport(390,844);await open(receipt)
  assert(await evaluate("document.title.includes('DOPFRESH')&&$('header svg').getAttribute('aria-label')==='DOPFRESH'&&$('.paperEntry').textContent.includes('Kích hoạt giấy thử')"))
  await evaluate("$('#foodGroup').value='seafood';$('#foodGroup').onchange();$('#which').value=5;$('#which').onchange();$('#condition').value=0;$('#buy').value=iso(base-dayms);$('#expire').value=iso(base+dayms);$('#paper').requestSubmit()")
  assert.equal(await evaluate("$('[data-act=bind]').innerText"),'Kích hoạt giấy thử')
  await tap('bind');await open(receipt)
  assert(await evaluate("$('.readStep').textContent.includes('Đã kích hoạt')&&!packages[index].result"))
  const picker=await command('Runtime.evaluate',{expression:"(()=>{const old=HTMLInputElement.prototype.click;let picker;try{HTMLInputElement.prototype.click=function(){picker=this};$('[data-act=uploadReal]').click();return picker}finally{HTMLInputElement.prototype.click=old}})()"})
  await command('DOM.setFileInputFiles',{objectId:picker.result.objectId,files:[resolve('assets/salmon.webp')]})
  await until(()=>evaluate("!!$('#aim canvas')"),'DOPFRESH WebP')
  const spot=(x,y)=>evaluate(`(()=>{const c=$('#aim canvas'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+r.width*${x},clientY:r.y+r.height*${y}}));return [candidate,$('[data-act=takeColor]').disabled]})()`)
  assert.deepEqual(await spot(.385,.47),[null,true])
  const [hex,disabled]=await spot(.618,.44)
  assert(!disabled&&hex&&hex!=='#9861B1')
  assert(await evaluate("hueFamily(candidate)==='Tím'&&!$('#observed').innerText.includes('#')"))
  await tap('takeColor')
  await until(()=>evaluate("!!$('.sealNotice')"),'DOPFRESH preview')
  assert(await evaluate("$('.storage .badge').innerText==='Còn 1 ngày'&&$('.storage a').hostname==='www.fda.gov'&&$('.sourceLabel').innerText==='Từ ảnh bạn chọn'&&!$('.sampleSignals')"))
  await tap('seal');await open(receipt)
  assert.deepEqual(await evaluate("[packages[index].result.hex,packages[index].result.manual,!!$('.chosenPhoto,.sampleSignals,[data-act=seal]'),$('.meter').textContent.includes('#')]"),[hex,false,false,false])
  console.log('DOPFRESH activation / WebP / QR rejection / label vs reference / saved raw',hex)
  console.log('R0',await evaluate(fixtures+'\ncheckDecisionScreens()'))
 }finally{colors.close()}
 const isolated=[]
 try{
  await viewport(320,568)
  for(let n=0;n<3;n++){
   const host=createServer(server.listeners('request')[0])
   isolated.push(host);host.listen(0,'127.0.0.1');await once(host,'listening')
   await open('http://127.0.0.1:'+host.address().port+'/#'+(n===0?'FL-8B100000':'tu'))
   console.log('8B1a direct/QR/typed',await evaluate(readFileSync('tests/routes.js','utf8')+'\nroutes('+n+')'))
  }
 }finally{for(const host of isolated)host.close()}
 // Open the actual menu from a cold shelf and direct sample links.
 for(const w of [320,390,768,1366]){
  await viewport(w,w===320?568:768)
  for(const page of ['tu','FL-01','FL-07']){
   await open(base+'#'+page)
   await tap('examples')
   assert(await evaluate(`document.activeElement===overlay.querySelector('button')&&
    document.activeElement.dataset.act==='link:FL-01'&&
    [...overlay.querySelectorAll('button')].pop().dataset.act==='customer'`),'sample menu order '+w+' '+page)
   await tap('customer')
   assert(await evaluate("state()==='home'&&!!$('#serial')&&!overlay.firstChild"),'secondary real entry '+page)
  }
  console.log('8B1a sample first, secondary real exit',w)
 }
 // 8B2b optional practice is independent from live route, camera and storage.
 const practice=readFileSync('tests/tour.js','utf8')
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1366,768],[320,390],[390,320]]){
  await viewport(w,h)
  for(const os of ['no-preference','reduce']){
   await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:os}]})
   for(const route of ['tu','my']){
    await open(base+'#'+route)
    assert.equal(await evaluate(practice+'\ncheckPractice()'),'five practice stages OK')
   }
  }
  console.log('8B2b optional 5-stage practice, storage/focus/Back/Forward/OS motion',w)
 }
 // Rotation after a button is already focused must retain and reveal it,
 // not expose a hidden Enter action or move the page underneath the guide.
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 await viewport(390,844);await open(base+'#tu')
 await evaluate(`(()=>{window.practiceResizeListeners=new Set();const initialAdd=window.addEventListener.bind(window),initialRemove=window.removeEventListener.bind(window);window.addEventListener=(type,fn,...opts)=>{if(type==='resize')practiceResizeListeners.add(fn);return initialAdd(type,fn,...opts)};window.removeEventListener=(type,fn,...opts)=>{if(type==='resize')practiceResizeListeners.delete(fn);return initialRemove(type,fn,...opts)};$('[data-act=help]').click();$('[data-tour-open]').click();return true})()`)
 const focusedVisible=()=>evaluate(`(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),g=$('.guide')?.getBoundingClientRect();return !!g&&r.top>=Math.max(0,g.top)-.5&&r.bottom<=Math.min(innerHeight,g.bottom)+.5&&a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&scrollY===0})()`)
 assert.equal(await evaluate('practiceResizeListeners.size'),1,'one rotation listener')
 for(let step=1;step<=5;step++){
  await until(()=>evaluate("document.activeElement.matches('.guidedPractice [data-practice=next],.guidedPractice [data-practice=done]')"),'practice CTA '+step)
  await pause(step===1?330:230)
  assert(await focusedVisible(),'initial practice focus '+step)
  await evaluate('window.practiceFocus=document.activeElement')
  for(const [w,h] of [[390,320],[320,390],[390,844]]){
   await viewport(w,h);await pause(130)
   assert(await focusedVisible()&&await evaluate('document.activeElement===practiceFocus'),'rotation loses focus '+step+' '+w+'×'+h)
  }
  await evaluate('document.activeElement.click()')
 }
 await until(()=>evaluate("!$('.guide')&&practiceResizeListeners.size===0"),'rotation listener cleanup')
 console.log('8B2b rotation retained 5×3 focused buttons, listener cleanup')
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 const sizes=[[320,568],[360,640],[390,844],[412,915],[711,820],[768,1024],[834,1112],[1024,768],[1366,768],[1920,1080]]
 for(const [w,h] of sizes){
  await viewport(w,h)
  await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:w===360?'reduce':'no-preference'}]})
  await open(base+'dist/qa.html')
  assert.equal(await evaluate('innerWidth'),w)
  assert.equal(await evaluate("systemMotion.matches"),w===360)
  const result=await until(()=>evaluate("/^(PASS|FAIL)$/.test(document.title)&&document.title"),'regression '+w,35000)
  assert.equal(result,'PASS')
 }
 // 8A hotfix: reduced motion must not remove transforms that define static geometry.
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1366,768]]){
  await viewport(w,h)
  for(const os of ['no-preference','reduce']){
   await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:os}]})
   await open(base+'#tu')
   for(const level of ['auto','lite','full']){
    await evaluate("prefs.level="+JSON.stringify(level)+";applyMotion()")
    const quiet=os==='reduce'||level==='lite'
    // At mobile widths the donut is deliberately hidden until the user requests it.
    await evaluate("if(!$('.mix').offsetWidth) $('.deadlines .swapGraph').click()")
    assert(await evaluate("$('.mix').offsetWidth>0"),'chart is visible')
    const state=await evaluate(`(()=>{const path=$('header svg path[transform]'),m=new DOMMatrix(getComputedStyle(path).transform),wheel=new DOMMatrix(getComputedStyle($('.wheel svg')).transform);toast('Kiểm tra bố cục');const t=$('#tip').getBoundingClientRect();return {lite:lightMode(),logo:[m.a,m.d,m.e,m.f],wheel:[wheel.a,wheel.b,wheel.c,wheel.d],center:t.left+t.width/2,toastWidth:t.width,viewport:document.documentElement.clientWidth,animation:getComputedStyle($('.hist button i')).animationName}})()`)
    assert.equal(state.lite,quiet,'motion preference '+os+' '+level)
    assert(state.logo.every((v,i)=>Math.abs(v-[.044,-.044,117,81][i])<.001),'static logo transform '+w+' '+os+' '+level)
    assert(state.wheel.every((v,i)=>Math.abs(v-[0,-1,1,0][i])<.001),'static chart rotation '+w+' '+os+' '+level+' '+JSON.stringify(state.wheel))
    assert(Math.abs(state.center-state.viewport/2)<2,'toast center '+w+' '+os+' '+level)
    if(w>760)assert(state.toastWidth<500,'desktop toast must remain compact')
    if(quiet)assert.equal(state.animation,'none','no chart motion')
    if(quiet&&w===1366){
     const center=await evaluate("(()=>{const r=$('.hist button').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()")
     await command('Input.dispatchMouseEvent',{type:'mouseMoved',...center})
     assert.equal(await evaluate("getComputedStyle($('.hist button:hover i')).transform"),'none','no histogram hover scaling')
     const [x,y]=await evaluate("(()=>{const r=$('.metrics button').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
     await command('Input.dispatchMouseEvent',{type:'mouseMoved',x,y})
     await command('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1})
     assert.equal(await evaluate("getComputedStyle($('.metrics button:active')).transform"),'none','no metric press scaling')
     await command('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1})
     await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1})
    }
    await tap('settings')
    assert(await evaluate("$('#motionNote').textContent.includes("+JSON.stringify(os==='reduce'?'Máy đang bật giảm chuyển động':level==='lite'?'Đã giảm hiệu ứng':level==='full'?'Đã bật hiệu ứng':'Chế độ tự động')+")"),'motion note '+os+' '+level)
    await tap('cancel')
    await tap('quickScan')
    await until(()=>evaluate("$('.frame')?.dataset.image==='ready'"),'sample decoded')
    const scan=await evaluate("({beam:getComputedStyle($('.beam')).display,scale:new DOMMatrix(getComputedStyle($('.frame img')).transform).a,anim:getComputedStyle($('.sheet')).animationName})")
    assert(Math.abs(scan.scale-1.55)<.001,'same static sample zoom '+w+' '+os+' '+level)
    if(quiet){assert.equal(scan.beam,'none','no scan beam');assert.equal(scan.anim,'none','no modal animation')}
    else if(level==='full')assert.notEqual(scan.beam,'none','full scan beam')
    await tap('cancel')
   }
   await evaluate("prefs.level='full';applyMotion();go('FL-01')")
   assert(await evaluate("Math.abs(new DOMMatrix(getComputedStyle($('.crop img')).transform).a-2.45)<.001"),'static QR image crop '+w+' '+os)
  }
  console.log('8A hotfix static geometry / OS × 3 motion modes',w)
 }
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 // 8A: the error reservation protects the QR action at every supported viewport.
 for(const [w,h] of sizes){
  await viewport(w,h);await open(base+'#home')
  await evaluate('document.fonts.ready.then(()=>true)')
  const position=()=>evaluate("(()=>{const r=$('#codeInput .mainbutton').getBoundingClientRect();return [r.left+scrollX,r.top+scrollY]})()")
  const before=await position()
  const targets=await evaluate("['[data-act=liveQR]','#serial','#codeInput button'].map(s=>{const r=$(s).getBoundingClientRect();return [r.top,r.height,r.bottom]})")
  console.log('8B1a QR targets',w,JSON.stringify(targets))
  assert(targets.every(([y,height,end])=>y>=0&&height>=48&&end<=h),'QR targets visible '+w)
  for(const [value,word] of [['','chưa nhập'],['FL-01','mã thực hành'],['https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#FL-07','mã thực hành'],['bad','chưa đúng']]){
   await evaluate("$('#serial').value="+JSON.stringify(value)+";$('#codeInput').requestSubmit()")
   assert(await evaluate("$('#problem').textContent.includes("+JSON.stringify(word)+")&&$('#serial').getAttribute('aria-invalid')==='true'"),'QR error '+w+' '+value)
   const after=await position()
   assert(after.every((v,i)=>Math.abs(v-before[i])<=2),'QR CTA moved '+w+' '+value+' '+before+' → '+after)
  }
  await evaluate("$('#serial').value='';$('#serial').dispatchEvent(new Event('input',{bubbles:true}))")
  assert(await evaluate("!$('#problem').textContent&&!$('#serial').hasAttribute('aria-invalid')"),'QR error cleared')
 }
 console.log('8A QR empty, malformed, sample and stable CTA at 10 viewports')
 // 8A: delay the actual image on a cold cache, then cause an error. Disable motion to isolate layout.
 await command('Network.enable')
 await command('Network.setCacheDisabled',{cacheDisabled:true})
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 for(const [w,h] of [[320,568],[390,844],[1366,768]]){
  await viewport(w,h)
  for(const [response,target] of [['delay','ready'],['error','error']]){
   sampleResponse=response
   await open(base+'#tu',true)
   await tap('quickScan')
   const geometry=()=>evaluate("(()=>{const f=$('.frame').getBoundingClientRect(),b=$('[data-act=match]').getBoundingClientRect();return {state:$('.frame').dataset.image,disabled:$('[data-act=match]').disabled,rect:[f.width,f.height,b.left,b.top]}})()")
   const before=await geometry()
   assert.equal(before.state,'loading','sample not actually delayed')
   assert(before.disabled&&before.rect[0]>0&&Math.abs(before.rect[0]-before.rect[1])<=2,'reserved square while waiting')
   await until(()=>evaluate("$('.frame')?.dataset.image==="+JSON.stringify(target)),'sample '+target)
   const after=await geometry()
   assert(after.rect.every((v,i)=>Math.abs(v-before.rect[i])<=2),'sample layout moved '+w+' '+response+' '+before.rect+' → '+after.rect)
   assert.equal(after.disabled,target==='error')
   if(target==='error')assert(await evaluate("$('.sampleLoad').textContent.includes('Chưa mở được ảnh')&&mode==='start'"),'no fabricated result on missing image')
   await tap('cancel')
   console.log('8A sample stable',w,response,before.rect,after.rect)
  }
 }
 sampleResponse='normal'
 await command('Network.setCacheDisabled',{cacheDisabled:false})
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 // A synthetic .click() cannot catch the lost pointer-up at the edges of a scaled button.
 for(const [w,h] of [[834,1112],[1366,768]]){
  await viewport(w,h)
  await open(base+'#FL-A6046431')
  await evaluate('document.fonts.ready.then(()=>true)')
  const top=()=>evaluate("$('#paper .mainbutton').getBoundingClientRect().top+scrollY")
  await evaluate("$('.extra').open=true;$('#grams').value='0'")
  const y0=await top()
  await evaluate("$('#paper').requestSubmit()")
  assert(await evaluate("!!$('#problem').textContent"))
  assert(Math.abs(await top()-y0)<1,'error moved CTA')
  await evaluate("$('#grams').value='350';$('#grams').dispatchEvent(new Event('input',{bubbles:true}))")
  assert(Math.abs(await top()-y0)<1,'clearing error moved CTA')
  for(const touch of [false,true]){
   const [x,y]=await evaluate("(()=>{const b=$('#paper .mainbutton');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.left+2,r.top+r.height/2]})()")
   const pointer=down=>touch?command('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:down?[{x,y,radiusX:1,radiusY:1}]:[]}):command('Input.dispatchMouseEvent',{type:down?'mousePressed':'mouseReleased',x,y,button:'left',buttons:down?1:0,clickCount:1})
   await pointer(true);await pause(240)
   assert(await evaluate("document.elementFromPoint("+x+","+y+")===$('#paper .mainbutton')"),'hit area changed')
   await pointer(false)
   await until(()=>evaluate("!!$('.review')"),'submit edge '+w+' touch='+touch)
   await tap('change')
  }
  console.log('Stable submit, mouse and touch',w)
 }
 await viewport(390,844)
 await open(base+'#FL-A04FF101')
 assert(await evaluate("!!$('#paper')&&!cameraSession"),'deep link')
 await evaluate("$('#place').value='An';$('#place').dispatchEvent(new Event('input',{bubbles:true}));history.back()")
 await until(()=>evaluate("!!$('[data-act=keepEntry]')"),'browser Back')
 await tap('keepEntry')
 await open(base+'#FL-A04FF101')
 assert.equal(await evaluate("$('#place').value"),'An')
 await evaluate("$('#paper').requestSubmit()")
 await tap('bind');await tap('livePhoto')
 await until(()=>evaluate('!!cameraSession?.ready'),'Chrome virtual camera')
 await evaluate('window.probeStream=cameraSession.stream;void 0')
 await tap('hint')
 assert(await evaluate("cameraSession.stream===probeStream&&$('.assist').getAttribute('aria-expanded')==='true'"),'same camera while reading')
 // Qt WebEngine rejects CDP keyboard messages. The GitHub job drives Chrome directly.
 if(process.env.LOCAL_QT_CDP)await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))")
 else for(const type of ['rawKeyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
 await until(()=>evaluate("!guideURL&&cameraSession.stream===probeStream&&document.activeElement===$('.assist')"),'return to camera')
 await tap('shutter')
 assert(await evaluate("probeStream.getTracks().every(t=>t.readyState==='ended')&&!!$('#aim .sourcePhoto')"),'frame and release')
 await tap('cancel')
 assert.match(await evaluate(readFileSync('tests/camera.js','utf8')+'\nexerciseCamera()'),/^PASS #[0-9A-F]{6} FL-ACDC1001$/)
 console.log('Camera, real QR pixels, rejection, delayed permission, Back and drafts OK')
 await open(pathToFileURL(resolve(offline)).href+'#FL-F034AB01')
 await evaluate("$('#paper').requestSubmit()");await tap('bind');await tap('livePhoto')
 assert(await evaluate("!!$('#camFail')&&!!overlay.querySelector('[data-act=uploadReal]')&&!cameraSession"),'file fallback')
 await tap('cancel');await tap('manual');await tap('pick1');await tap('confirm');await tap('seal')
 await open(pathToFileURL(resolve(offline)).href+'#FL-F034AB01')
 assert(await evaluate("mode==='saved'&&!$('#paper')"),'persisted offline receipt')
 await tap('help')
 assert(await evaluate("$('.guide details[open]').textContent.includes('tự chọn')"),'saved manual guide offline')
 await tap('cancel')
 await until(()=>evaluate("!guideURL&&mode==='saved'&&!overlay.firstChild"),'offline return')
 const compatibility=readFileSync('tests/compat.js','utf8')
 await open(base+'#tu')
 assert.equal(await evaluate(compatibility+'\ncheckLegacy()'),'seeded')
 await open(base+'#my')
 assert.equal(await evaluate(compatibility+'\nverifyLegacy()'),'legacy OK')
 console.log('B5: nine types, saved colors, deleted code, draft and sample independence OK')
 await open(base+'#tu')
 assert.equal(await evaluate(readFileSync('tests/tabs.js','utf8')+'\ncheckTabs()'),'tabs OK')
 console.log('FL46 shared storage, competing seals, modal and deletion OK')
 const art=readFileSync('tests/art.js','utf8')
 for(const [w,h] of [[390,844],[320,568],[360,640],[412,915],[834,1112],[1366,768]]){
  await viewport(w,h)
  await open(base+'#tu')
  assert.equal(await evaluate(art+'\ncheckArt('+(w===390)+')'),'22 dishes OK')
  console.log('FL04 all 22 form, shelf, detail and saved',w)
 }
 await open(pathToFileURL(resolve(offline)).href+'#tu')
 assert.equal(await evaluate(art+'\ncheckArt(true)'),'22 dishes OK')
 console.log('FL04 all 22 offline OK')
 assert.deepEqual(errors,[])
 console.log('Offline file, local fallback and receipt reload OK')
 await checkSandbox({open,evaluate,until,command,port})
 assert.deepEqual(errors,[])
}
try{await run()}finally{
 ws?.close()
 server.close()
 if(chrome&&chrome.exitCode===null){chrome.kill();await Promise.race([once(chrome,'exit'),pause(1800)])}
 rmSync(folder,{recursive:true,force:true,maxRetries:4})
}
