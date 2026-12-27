// Test-only boolean observations. Browser request bodies and private labels never leave this page.
(()=>{
 const a=window.meter={log:[],errors:[],mutations:0,frames:0,history:[],snapshot:0,writes:0}
 const now=()=>Math.round(performance.now())
 let deny=false
 const mark=(type,...v)=>a.log.push([now(),type,...v])
 const inspect=(type,node=document.querySelector('main'))=>{
  const text=node?.textContent||''
  const bits=[/Nhà Lá|Chủ hộ|Chỉ xem phần/.test(text),/Cá trùng|Túi \d|D1-|HSD trên/.test(text),
              /Bản cập nhật lúc|100\/120|Cả nhà ·|Không tìm thấy món/.test(text)]
  if(deny&&bits.some(Boolean))a.errors.push([now(),type,...bits])
  if(deny&&type==='frame')a.frames++
  if(deny&&type==='mutation')a.mutations++
 }
 const arm=(value,why)=>{deny=value;mark(why,value)}
 window.arm=arm
 new MutationObserver(records=>{
  inspect('mutation')
  for(const r of records)for(const n of r.addedNodes)inspect('insert',n)
 }).observe(document,{subtree:true,characterData:true,childList:true})
 requestAnimationFrame(function loop(){if(!document.hidden)inspect('frame');requestAnimationFrame(loop)})
 for(const k of ['pagehide','pageshow','offline','online','visibilitychange','popstate']){
  addEventListener(k,e=>{
   mark(k,e.persisted??null)
   if(k==='pageshow')a.history.push(e.persisted)
   if(['offline','online','pagehide'].includes(k))arm(true,k)
  })
 }
 const fetch0=window.fetch
 window.fetch=async function(path,opts){
  const snap=path==='/pantry'&&JSON.parse(opts.body).snapshot===true
  if(snap)a.snapshot++
  if(['/claim','/seal','/logout'].includes(path)||String(path).startsWith('/family/'))a.writes++
  const key=snap?'snapshot':['/pantry','/context','/bootstrap','/brand.svg'].includes(path)?path:'other'
  mark(key,'sent',!!opts?.signal)
  try{
   const r=await fetch0.apply(this,arguments)
   mark(key,r.status)
   return r
  }catch(e){mark(key,e.name);throw e}
 }
})()
