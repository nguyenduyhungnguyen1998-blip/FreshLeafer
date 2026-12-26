// Disposable browser only. The fixture server changes versions, never the working tree.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
const disk=p=>readFileSync('dist/sandbox/'+p)
const sha=(bytes,encoding='hex')=>createHash('sha256').update(bytes).digest(encoding)
const ns='dopfresh-r1-shell-'
export async function lifecycle({base,build,command,evaluate,open,until,port,serve}){
 const initial=disk('r1/index.html'),script=disk('r1/sw.js').toString()
 const version=label=>{
  const html=Buffer.concat([initial,Buffer.from('<!--'+label+'-->')])
  const src=script.replace(sha(initial,'base64'),sha(html,'base64')).replace(build.version,'VERSION_ID')
  const id=sha(src)
  return {id,files:{'index.html':html,'sw.js':src.replace('VERSION_ID',id)}}
 }
 // Only CSS changes. The HTML differs exclusively in its stylesheet integrity attribute.
 const css=disk('r1/theme.css'),newCss=Buffer.concat([css,Buffer.from('\n:root{--fixture-version:second}\n')])
 const sri=b=>'sha256-'+sha(b,'base64')
 const newIndex=Buffer.from(initial.toString().replace(sri(css),sri(newCss)))
 assert.notEqual(sha(newIndex),sha(initial))
 const template=script.replace(sri(initial),sri(newIndex)).replace(sri(css),sri(newCss)).replace(build.version,'VERSION_ID')
 const id=sha(template)
 let sent=0
 const v2={id,files:{'index.html':newIndex,'sw.js':template.replace('VERSION_ID',id),get 'theme.css'(){sent++;return newCss}}}
 const v3=version('third')
 const digest=path=>`(async()=>{
  const response=await fetch('${path}',{cache:'no-store'})
  const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
 })()`
 const start=Date.now()
 const update=()=>evaluate(`navigator.serviceWorker.getRegistration().then(async r=>{
  await r.update()
  const w=r.installing||r.waiting
  if(!w)return 'none'
  return new Promise(resolve=>{
   function status(){if(w.state!=='installing')resolve(w.state)}
   w.addEventListener('statechange',status);status()
  })
 })`)
 const keys=()=>evaluate("caches.keys().then(ks=>ks.filter(k=>/^dopfresh-r1-shell-[0-9a-f]{64}$/.test(k)).sort())")
 // Storage key enumeration order can change across documents. Preserve each raw value.
 const read=()=>evaluate(`JSON.stringify([localStorage,sessionStorage].map(store=>
  Array.from({length:store.length},(_,i)=>store.key(i)).sort().map(key=>[key,store.getItem(key)])))`)
 await open(base+'#tu')
 assert(await evaluate("!!navigator.serviceWorker.controller"))
 await evaluate("caches.open('unrelated-r1-test').then(c=>c.put('keep',new Response('other')))")
 const keep=await read()
 for(const fault of ['captive','redirect','interrupted','quota']){
  const next=version(fault)
  serve(next.files,fault)
  assert(['redundant','none'].includes(await update()),'reject '+fault)
  await until(async()=>JSON.stringify(await keys())===JSON.stringify([ns+build.version]),'clean failed '+fault)
  assert.equal(await read(),keep)
  console.log('R1 rejected',fault)
 }
 serve({})
 // A mutated entry is never served, and a missing entry must not silently become a newer asset.
 const asset='assets/dish-milk-test.webp'
 const check=await evaluate(`(async()=>{
  const c=await caches.open('${ns+build.version}'),path='assets/dish-beef.webp'
  const clean=await c.match(path)
  await c.put(path,new Response('WRONG'))
  const repair=await fetch(path)
  await c.put(path,clean)
  return (await repair.arrayBuffer()).byteLength
 })()`)
 assert.equal(check,build.files['assets/dish-beef.webp'])
 const bypass=await evaluate(`Promise.all([['probe.txt'],['api'],['${asset}'],['app.js?token=fixture'],['app.js',{headers:{Authorization:'Bearer fixture'}}],['app.js',{headers:{Range:'bytes=0-1'}}],['app.js',{method:'POST'}]].map(([p,o])=>fetch(p,o).then(r=>r.status)))`)
 assert.deepEqual(bypass,[200,503,503,503,503,503,503])
 await evaluate(`caches.open('${ns+build.version}').then(c=>c.delete('assets/dish-beef.webp'))`)
 serve({'assets/dish-beef.webp':'wrong version'})
 assert(await evaluate("fetch('assets/dish-beef.webp').then(()=>false,()=>true)"))
 serve({})
 await evaluate(`caches.open('${ns+build.version}').then(c=>c.add('assets/dish-beef.webp'))`)
 console.log('R1 damaged / missing / bypass OK')
 const list=async()=>await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 let other=(await list()).find(t=>t.type==='page'&&!t.url.startsWith(base))
 if(!other){
  const {targetId}=await command('Target.createTarget',{url:'about:blank',background:true})
  other=(await list()).find(t=>t.id===targetId)
 }
 const ws=new WebSocket(other.webSocketDebuggerUrl)
 await once(ws,'open')
 let seq=0
 function send(method,params={}){
  const id=++seq
  return new Promise((resolve,reject)=>{
   function message(e){
    const r=JSON.parse(e.data)
    if(r.id!==id)return
    clearTimeout(timer);ws.removeEventListener('message',message)
    if(r.error)reject(Error(r.error.message));else resolve(r.result)
   }
   const timer=setTimeout(()=>reject(Error(method)),10000)
   ws.addEventListener('message',message)
   ws.send(JSON.stringify({method,id,params}))
  })
 }
 const second=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value
 try{
  // A real history traversal. A fresh document is a miss, not BFCache evidence.
  await send('Page.navigate',{url:base+'probe.txt'})
  await until(()=>second("location.pathname==='/r1/probe.txt'"),'sibling on same origin')
  const code='FL-FE000007',key='freshleaf-user52:'+code
  const edit=name=>second(`localStorage.setItem('${key}',JSON.stringify({version:2,type:0,storage:0,code:'${code}',bought:'2026-12-23',description:'${name}'}))`)
  await edit('OLD_TITLE')
  await open(base+'#'+code)
  assert(await evaluate("main.innerText.includes('OLD_TITLE')"))
  await evaluate(`(()=>{
   window.historyReceipt={writes:[],frames:[],persisted:false}
   for(const k of ['setItem','removeItem','clear']){
    const fn=Storage.prototype[k]
    Storage.prototype[k]=function(...args){historyReceipt.writes.push(k);return fn.apply(this,args)}
   }
   addEventListener('pageshow',e=>{
    historyReceipt.persisted=e.persisted
    historyReceipt.cover=dopPilot.paused
    requestAnimationFrame(function inspect(){
     historyReceipt.frames.push([dopPilot.paused,document.body.innerText.includes('NEW_TITLE'),document.body.innerText.includes('BACK_TITLE')])
     if(historyReceipt.frames.length<30)requestAnimationFrame(inspect)
    })
   })
  })()`)
  await evaluate("dispatchEvent(new Event('offline'))")
  await edit('NEW_TITLE')
  await evaluate("document.querySelector('#pause button').click()")
  await until(()=>evaluate("!dopPilot.paused&&main.innerText.includes('NEW_TITLE')"),'other-tab edit before resume')
  assert(await evaluate("!historyReceipt.writes.length&&!main.innerText.includes('OLD_TITLE')"))
  await command('Page.navigate',{url:base+'probe.txt'})
  await until(()=>evaluate("location.pathname==='/r1/probe.txt'&&document.readyState==='complete'"),'away')
  await edit('BACK_TITLE')
  await evaluate('history.back()')
  await until(()=>evaluate("window.dopPilot&&!dopPilot.paused&&document.querySelector('main')?.innerText.includes('BACK_TITLE')"),'real Back')
  await wait(120)
  const historyLog=await evaluate("window.historyReceipt||{persisted:false,notRestoredReasons:performance.getEntriesByType('navigation')[0]?.notRestoredReasons?.toJSON()||null}")
  console.log('R1 actual history',JSON.stringify(historyLog))
  if(historyLog.persisted){
   assert(historyLog.cover&&historyLog.frames.length&&historyLog.frames.every(f=>!f[1]))
   assert.deepEqual(historyLog.writes,[])
  }
  await evaluate("dispatchEvent(new Event('offline'))")
  await second(`localStorage.removeItem('${key}')`)
  await evaluate("document.querySelector('#pause button').click()")
  await until(()=>evaluate("!dopPilot.paused&&main.innerText.includes('đã được xóa')&&!$('#paper')"),'remove while paused')
  console.log('R1 other-tab edit / Back / remove OK')
  await open(base+'#FL-FE000003')
  await evaluate("$('.extra').open=true;window.inputHeld=$('#description');inputHeld.value='keep draft';inputHeld.dispatchEvent(new Event('input',{bubbles:true}))")
  const original=await read()
  await send('Network.enable')
  // Legacy single-process Qt broadcasts an offline event to both views.
  // Isolate loss of the network-only probe there. CI uses two Chrome tabs and full network emulation.
  if(process.env.LOCAL_QT_CDP)await send('Network.setBlockedURLs',{urls:[base+'probe.txt']})
  else await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1})
  await send('Page.navigate',{url:base+'#tu'})

  await until(()=>second("window.dopPilot?.publicOnly&&!!document.querySelector('.inventory')"),'offline tab')
  serve(v2.files)
  assert(await second("!document.body.innerText.includes('PRIVATE_SENTINEL')&&!document.querySelector('#paper')"))
  assert.equal(await update(),'installed')
  await until(()=>evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)"),'waiting behind draft')
  assert(await evaluate("inputHeld===$('#description')&&inputHeld.value==='keep draft'&&$('#release').hidden"))
  assert.equal(await read(),original)
  assert.equal(await second(digest('index.html')),sha(initial))
  assert.equal(await second(digest('theme.css')),sha(css))
  if(!process.env.LOCAL_QT_CDP)assert(await evaluate('navigator.onLine'))
  const count=sent
  assert(await evaluate(`caches.open('${ns+build.version}').then(async c=>{window.cleanStyle=await c.match('theme.css');return c.delete('theme.css')})`))
  // This client is online. Require a real V2 server response, rejection, and no V1 cache fill.
  assert(await evaluate("fetch('theme.css',{cache:'no-store'}).then(()=>false,()=>true)"))
  assert(sent>count)
  assert(await evaluate(`caches.open('${ns+build.version}').then(async c=>!(await c.match('theme.css')))`))
  assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fixture-version')"),'')
  console.log('R1 CSS V1 offline exact',sha(css),'online V2 rejected on miss, network responses',sent-count,'no V1 insertion')
  // Restore only the original test bytes after the rejection assertions.
  await evaluate(`caches.open('${ns+build.version}').then(c=>c.put('theme.css',cleanStyle))`)
  // Deliberately park the draft. Do not force either client to reload.
  if(await evaluate("dopPilot.paused")){
   await evaluate("$('#pause button').click()")
   await until(()=>evaluate("!dopPilot.paused"),'explicit consent in online tab')
   assert.equal(await read(),original)
  }
  await evaluate("$('[data-act=draft]').click()")
  await until(()=>evaluate("!!$('.inventory')&&!$('#release').hidden"),'visible update after parking')
  assert(await evaluate("$('#release summary').innerText.includes('mất bản nháp')"))
  const notice="!$('#release').hidden&&$('#release p').textContent.includes('Ở từng tab')&&$('#release p').textContent.includes('hoàn tất phiếu hoặc chủ động bỏ bản nháp')"
  await until(()=>second(notice),'idle tab also warns about drafts')
  assert(await evaluate(notice))
  await open(base+'#FL-FE000004')
  await evaluate("$('#paper').requestSubmit();$('[data-act=bind]').click();writeTask")
  await evaluate("$('[data-act=livePhoto]').click()")
  await until(()=>evaluate("!!cameraSession?.stream"),'camera while waiting')
  assert(await evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r.waiting&&$('#release').hidden&&cameraSession.stream.active)"))
  await evaluate("closePop()")
  await command('Page.navigate',{url:'about:blank'})
  await wait(300)
  assert(await second("navigator.serviceWorker.getRegistration().then(r=>!!r.waiting&&!!document.querySelector('.inventory'))"))
  await send('Page.navigate',{url:'about:blank'})
 }catch(err){console.error(err);throw err}finally{ws.close()}
 await wait(600)
 await open(base+'#tu')
 assert.equal(await evaluate(digest('index.html')),sha(newIndex))
 assert.equal(await evaluate(digest('theme.css')),sha(newCss))
 assert.equal(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fixture-version')"),'second')
 console.log('R1 CSS V2 activated naturally',sha(newCss))
 assert.deepEqual(await keys(),[ns+build.version,ns+v2.id].sort())
 console.log('R1 two tabs, offline old shell / draft / waiting / camera / reopen OK')
 serve(v3.files)
 assert.equal(await update(),'installed')
 await command('Page.navigate',{url:'about:blank'})
 await wait(600)
 await open(base+'#tu')
 assert.deepEqual(await keys(),[ns+v2.id,ns+v3.id].sort())
 const before=await read()
 const idb=action=>evaluate(`new Promise((resolve,reject)=>{
  const req=indexedDB.open('r1-unrelated',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('items')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('items','readwrite'),store=tx.objectStore('items')
   const request=${action}
   tx.oncomplete=()=>{db.close();resolve(request.result)}
   tx.onabort=()=>reject(tx.error)
  }
 })`)
 await idb("store.put('keep','key')")
 execFileSync('python3',['pilot/build.py','--loopback','--retire'])
 serve({'sw.js':disk('retire/sw.js'),'index.html':disk('retire/index.html')})
 assert.equal(await update(),'installed')
 assert(await evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r.waiting&&!!$('.inventory'))"))
 assert.equal(await read(),before)
 await command('Page.navigate',{url:'about:blank'})
 await wait(750)
 await command('Page.navigate',{url:base})
 await until(()=>evaluate("document.body?.innerText.includes('Bản thử đã dừng')"),'retired')
 assert(await evaluate("navigator.serviceWorker.getRegistration().then(r=>!r)"))
 assert.deepEqual(await keys(),[])
 assert.equal(await idb("store.get('key')"),'keep')
 assert(await evaluate("caches.match('keep').then(r=>r.text()).then(s=>s==='other')"))
 assert.equal(await read(),before)
 serve({})
 await open(base+'#tu')
 assert(await evaluate("!!$('.inventory')&&!document.body.innerText.includes('PRIVATE_SENTINEL')"))
 assert.equal(await read(),before)
 console.log('R1 N/N-1, retire, namespace isolation, reinstall',Date.now()-start,'ms')
}
