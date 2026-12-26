// Constants are embedded only by the explicit sandbox build.
const root=SHELL_ROOT
if(self.registration.scope!==root||self.location.href!==root+'sw.js')throw Error('Outside sandbox')
const files=SHELL_TABLE
const namespace='dopfresh-r1-shell-'
const version=namespace+'VERSION_ID'
const urls=new Map(Object.entries(files).map(([name,hash])=>[root+name,hash]))
async function verified(hit,url){
 if(!hit||hit.status!==200||hit.redirected||hit.url!==url||hit.type!=='basic')return false
 const bytes=await hit.clone().arrayBuffer()
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return urls.get(url)==='sha256-'+btoa(String.fromCharCode(...new Uint8Array(hash)))
}
self.addEventListener('install',event=>{
 // addAll performs one batch commit. SRI rejects even a captive HTTP 200.
 event.waitUntil((async()=>{
  const exists=await caches.has(version)
  const cache=await caches.open(version)
  try{
   await cache.addAll(Object.entries(files).map(([path,integrity])=>
    new Request(root+path,{integrity,credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-store'})))
   for(const url of urls.keys()){
    if(!await verified(await cache.match(url),url))throw Error('Unexpected response')
   }
  }catch(error){
   if(!exists)await caches.delete(version)
   throw error
  }
 })())
})
// No forced takeover. Older clients keep their own complete build until closed.
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const previous=(await caches.keys()).filter(n=>n!==version&&/^dopfresh-r1-shell-[0-9a-f]{64}$/.test(n))
  for(const name of previous.slice(0,-1))await caches.delete(name)
 })())
})
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||r.headers.has('authorization')||r.headers.has('range'))return
 const path=r.mode==='navigate'?r.url.split('#')[0]:r.url
 const url=path===root?root+'index.html':path
 if(!urls.has(url))return
 // Never fill cache on demand or substitute another version on a miss.
 event.respondWith((async()=>{
  const hit=await caches.match(url,{cacheName:version})
  if(await verified(hit,url))return hit
  // Recovery can serve only this version's exact bytes. Do not rewrite the cache.
  const repair=await fetch(new Request(url,{mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',integrity:urls.get(url)}))
  return await verified(repair,url)?repair:Response.error()
 })())
})
