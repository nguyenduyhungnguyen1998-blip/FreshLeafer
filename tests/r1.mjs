// Run after the unchanged baseline in the disposable Chrome profile.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {once} from 'node:events'

export async function checkSandbox({open,evaluate,until,command}){
 const build=JSON.parse(execFileSync('python3',['pilot/build.py','--loopback']))
 const base='http://127.0.0.1:48731/r1/'
 const mime={js:'text/javascript',html:'text/html',txt:'text/plain',css:'text/css',woff:'font/woff',webp:'image/webp',png:'image/png',webmanifest:'application/manifest+json'}
 const allowed=new Set([...Object.keys(build.files),'probe.txt','sw.js'])
 let connected=true
 const app=createServer((req,res)=>{
  const path=req.url.slice(4)||'index.html'
  if(!req.url.startsWith('/r1/')||!allowed.has(path)||!connected){res.writeHead(503);res.end();return}
  res.writeHead(200,{'Cache-Control':'no-store','Content-Type':mime[path.split('.').pop()]})
  res.end(readFileSync('dist/sandbox/r1/'+path))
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
 }finally{
  await command('Page.navigate',{url:'about:blank'})
  app.close()
  app.closeAllConnections()
 }
}
