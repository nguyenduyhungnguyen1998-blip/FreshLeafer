// Run after the unchanged baseline in the disposable Chrome profile.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {lifecycle} from './lifecycle.mjs'
import {once} from 'node:events'

export async function checkSandbox({open,evaluate,until,command,port}){
 const build=JSON.parse(execFileSync('python3',['pilot/build.py','--loopback']))
 const base='http://127.0.0.1:48731/r1/'
 const mime={js:'text/javascript',html:'text/html',txt:'text/plain',css:'text/css',woff:'font/woff',webp:'image/webp',png:'image/png',webmanifest:'application/manifest+json'}
 const allowed=new Set([...Object.keys(build.files),'probe.txt','sw.js'])
 let connected=true,captive=false,delayScript=false,delayProbe=false,release,finishProbe
 let overrides={},fault
 const serve=(files,issue)=>{overrides=files;fault=issue}
 const app=createServer((req,res)=>{
  const path=req.url.slice(4)||'index.html'
  if(req.method!=='GET'||req.headers.authorization||req.headers.range||!req.url.startsWith('/r1/')||!allowed.has(path)||!connected){res.writeHead(503);res.end();return}
  if(path==='probe.txt'&&captive){res.writeHead(200,{'Content-Type':'text/html'});res.end('Sign in');return}
  if(path==='reader.js'&&fault&&fault!=='quota'){
   if(fault==='interrupted')return res.destroy()
   if(fault==='redirect'){res.writeHead(302,{Location:'app.js'});res.end();return}
   res.writeHead(200,{'Content-Type':'text/html'});res.end('Sign in');return
  }
  const send=()=>{
   res.writeHead(200,{'Cache-Control':'no-store','Content-Type':mime[path.split('.').pop()]})
   const body=overrides[path]??readFileSync('dist/sandbox/r1/'+path)
   // Inject a deterministic quota failure inside the disposable test worker only.
   res.end(path==='sw.js'&&fault==='quota'?"Cache.prototype.addAll=async()=>{throw new DOMException('full','QuotaExceededError')};"+body:body)
  }
  if(delayScript&&path==='customer.js')release=send
  else if(delayProbe&&path==='probe.txt')finishProbe=send
  else send()
 })
 try{
  app.listen(48731,'127.0.0.1')
  await once(app,'listening')
  await open(base)
  await until(()=>evaluate("navigator.serviceWorker.getRegistration().then(r=>r?.active?.state==='activated')"),'pilot active')
  const stored=await evaluate(`(async()=>{
   const cache=await caches.open('dopfresh-r1-shell-${build.version}'),sizes={}
   for(const r of await cache.keys())sizes[r.url.slice('${base}'.length)]=(await (await cache.match(r)).arrayBuffer()).byteLength
   return sizes
  })()`)
  assert.deepEqual(stored,build.files)
  connected=false
  await open(base+'#FL-83480001')
  assert(await evaluate("dopPilot.publicOnly&&!!navigator.serviceWorker.controller&&!document.querySelector('#paper')&&document.querySelector('main').innerText.includes('Kết nối mạng để mở mã này')"))
  await evaluate("document.querySelector('[data-act=demoShelf]').click()")
  assert(await evaluate("!!document.querySelector('.inventory')&&!Object.keys(registry).length"))
  console.log('R1 sandbox',build.version,build.core,build.total,Object.keys(stored).length,'static entries, offline private gate OK')
  const id='FL-FE000001',root=base+'index.html#'
  await evaluate(`localStorage.setItem(prefix+'${id}',JSON.stringify({version:2,type:0,storage:0,code:'${id}',bought:'2026-12-23',description:'PRIVATE_SENTINEL'}));sessionStorage.setItem(draftKey,'{}')`)
  const bytes=()=>evaluate('JSON.stringify([localStorage,sessionStorage])')
  const original=await bytes()
  const monitor=await command('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.audit={reads:0,writes:0,dom:false,frame:false}
   for(const name of ['key','getItem','setItem','removeItem','clear']){
    const fn=Storage.prototype[name]
    Storage.prototype[name]=function(...args){
     audit[['key','getItem'].includes(name)?'reads':'writes']++
     return fn.apply(this,args)
    }
   }
   const hasSecret=n=>n.textContent?.includes('PRIVATE_SENTINEL')
   new MutationObserver(list=>{
    if(list.some(m=>[...m.addedNodes].some(hasSecret)))audit.dom=true
   }).observe(document,{subtree:true,childList:true})
   requestAnimationFrame(function frame(){
    if(document.body?.innerText.includes('PRIVATE_SENTINEL'))audit.frame=true
    requestAnimationFrame(frame)
   })
  `})
  const clean=async label=>{
   await evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
   const audit=await evaluate('window.audit')
   assert.deepEqual(audit,{reads:0,writes:0,dom:false,frame:false},label)
   assert.equal(await bytes(),original)
   console.log('R1',label,JSON.stringify(audit))
  }
  const blocked=()=>until(()=>evaluate("!!document.querySelector('main .empty [data-act=demoShelf]')"),'public fallback')
  // Pause the actual script response before any customer code runs.
  await command('Network.enable')
  await command('Network.setBypassServiceWorker',{bypass:true})
  connected=true;delayScript=true
  await command('Page.navigate',{url:root+id})
  await until(()=>!!release,'held script')
  captive=true
  await evaluate("dispatchEvent(new Event('offline'))")
  release();delayScript=false
  await blocked();await clean('delayed bootstrap')
  await command('Network.setBypassServiceWorker',{bypass:false})
  for(const width of [320,390]){
   await command('Emulation.setDeviceMetricsOverride',{width,height:width===320?568:844,deviceScaleFactor:1,mobile:true})
   await open(root+'FL-01')
   assert(await evaluate(`(()=>{
    const b=$('[data-act=metadata]')
    b.focus()
    return document.body.classList.contains('public')&&!b.getClientRects().length&&document.activeElement!==b
   })()`))
   await clean('public controls '+width)
  }
  await open(root+'my');await blocked();await clean('captive direct')
  await evaluate("$('[data-act=demoShelf]').click()")
  await evaluate("$('[data-act=help]').click()")
  assert(await evaluate("!!$('.guide')"))
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
  await evaluate("$('[data-act=quickScan]').click()")
  await until(()=>evaluate("$('.frame')?.dataset.image==='ready'"),'warm sample')
  await evaluate("$('[data-act=match]').click()")
  await until(()=>evaluate("!!$('.sampleSignals')"),'public result')
  assert(await evaluate("!$('[data-act=record]')&&$('.meter').innerText.includes('Tím')"))
  await clean('public help and FL01')
  for(const route of ['click','hash','Back','stale']){
   captive=false
   await open(root+'tu')
   if(route==='Back')await evaluate("history.replaceState(null,'','#my');history.pushState(null,'','#tu')")
   await evaluate("audit.reads=0")
   captive=route!=='stale';delayProbe=!captive
   await evaluate(route==='click'?"$('header [data-act=shelf]').click()":route==='Back'?'history.back()':"location.hash='my'")
   if(delayProbe){
    await until(()=>!!finishProbe,'delayed private probe')
    await clean('pending private')
    await evaluate("dispatchEvent(new Event('offline'))")
    finishProbe();delayProbe=false
    await new Promise(r=>setTimeout(r,150))
   }
   await blocked();await clean(route)
  }
  captive=false
  await open(root+'my')
  assert(await evaluate("document.body.innerText.includes('PRIVATE_SENTINEL')"))
  await evaluate("dispatchEvent(new Event('pagehide'))")
  assert(await evaluate("$('#pause').open&&!document.body.innerText.includes('PRIVATE_SENTINEL')"))
  captive=true
  await evaluate("dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  await until(()=>evaluate("$('#pause p').textContent.includes('Wi-Fi')"),'resume failed')
  assert.equal(await bytes(),original)
  captive=false
  await evaluate("$('#pause button').click()")
  await until(()=>evaluate("!$('#pause').open&&document.body.innerText.includes('PRIVATE_SENTINEL')"),'manual resume')
  await open(root+'FL-FE000002')
  await evaluate("$('.extra').open=true;const qaInput=$('#description');qaInput.focus();qaInput.value='Nháp riêng';qaInput.dispatchEvent(new Event('input',{bubbles:true}));window.anchor=scrollY")
  const dirty=await bytes()
  await evaluate("dispatchEvent(new Event('offline'));dispatchEvent(new Event('online'))")
  await until(()=>evaluate("$('#pause button').textContent==='Tiếp tục'"),'resume awaits confirmation')
  assert(await evaluate("$('#pause').open&&qaInput.isConnected"))
  await evaluate("$('#pause button').click()")
  await until(()=>evaluate("!$('#pause').open"),'resume draft')
  assert(await evaluate("document.activeElement===qaInput&&qaInput.value==='Nháp riêng'&&scrollY===anchor"))
  assert.equal(await bytes(),dirty)
  await evaluate("$('#paper').requestSubmit()")
  const review=await bytes()
  captive=true
  await evaluate("$('[data-act=bind]').click();writeTask")
  assert(await evaluate("$('#pause').open&&!registry['FL-FE000002']"))
  assert.equal(await bytes(),review)
  captive=false
  await evaluate("$('#pause button').click()")
  await until(()=>evaluate("!$('#pause').open"),'restore review')
  assert.equal(await bytes(),review)
  assert(await evaluate("!!$('[data-act=bind]')"))
  await evaluate("$('[data-act=bind]').click();writeTask")
  await evaluate("$('[data-act=livePhoto]').click()")
  await until(()=>evaluate("!!cameraSession?.stream"),'virtual camera')
  await evaluate("window.tracks=cameraSession.stream.getTracks();window.dispatchEvent(new Event('pagehide'))")
  assert(await evaluate("!cameraSession&&tracks.length>0&&tracks.every(t=>t.readyState==='ended')"))
  await evaluate("dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  await until(()=>evaluate("!$('#pause').open"),'camera resume')
  assert(await evaluate("!cameraSession&&!$('video')"))
  await evaluate("if(overlay.firstChild)closePop();for(const act of ['manual','pick1','confirm'])document.querySelector('[data-act='+act+']').click()")
  const beforeSeal=await bytes()
  captive=true
  await evaluate("$('[data-act=seal]').click();writeTask")
  assert(await evaluate("$('#pause').open&&!!$('.sealNotice')"))
  captive=false
  await evaluate("$('#pause button').click()")
  await until(()=>evaluate("!$('#pause').open"),'seal resume')
  assert.equal(await bytes(),beforeSeal)
  assert(await evaluate("!!$('[data-act=seal]')&&!packages[index].result"))
  console.log('R1 virtual video tracks ended, no restart, unconfirmed color unchanged')
  await command('Page.removeScriptToEvaluateOnNewDocument',{identifier:monitor.identifier})
  console.log('R1 pagehide, synthetic persisted pageshow, draft node/focus/scroll, captive bind and explicit retry OK')
  await lifecycle({base,build,command,evaluate,open,until,port,serve})
 }finally{
  await command('Page.navigate',{url:'about:blank'})
  app.close()
  app.closeAllConnections()
 }
}
