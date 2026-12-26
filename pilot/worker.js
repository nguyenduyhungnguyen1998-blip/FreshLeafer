// Constants are embedded only by the explicit sandbox build.
const root=SHELL_ROOT
if(self.registration.scope!==root||self.location.href!==root+'sw.js')throw Error('Outside sandbox')
const files=SHELL_TABLE
const namespace='dopfresh-r1-shell-'
const version=namespace+'VERSION_ID'
const urls=new Set(Object.keys(files).map(name=>root+name))
self.addEventListener('install',event=>{
 // addAll performs one batch commit. SRI rejects even a captive HTTP 200.
 event.waitUntil((async()=>{
  const cache=await caches.open(version)
  try{
   await cache.addAll(Object.entries(files).map(([path,integrity])=>
    new Request(root+path,{integrity,credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-store'})))
  }catch(error){
   if(!(await cache.keys()).length)await caches.delete(version)
   throw error
  }
 })())
})
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||r.headers.has('authorization')||r.headers.has('range'))return
 const path=r.mode==='navigate'?r.url.split('#')[0]:r.url
 const url=path===root?root+'index.html':path
 if(!urls.has(url))return
 // Never fill cache on demand or substitute another version on a miss.
 event.respondWith(caches.open(version).then(cache=>cache.match(url)).then(hit=>hit||Response.error()))
})
