// Replacement at the SAME script URL. Native waiting protects existing clients.
const root=SHELL_ROOT
if(self.registration.scope!==root||self.location.href!==root+'sw.js')throw Error('Outside sandbox')
const owned=name=>/^dopfresh-r1-shell-[0-9a-f]{64}$/.test(name)
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  // Finish cleanup while the registration still owns this activation event.
  for(const name of await caches.keys())if(owned(name))await caches.delete(name)
  await self.registration.unregister()
 })())
})
