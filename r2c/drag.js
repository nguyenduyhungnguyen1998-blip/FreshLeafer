// Playwright-only, on a synthetic 1400² image. No timing hooks in the app.
async () => {
 const c=document.querySelector('#aim canvas'),ctx=c.getContext('2d')
 const ring=document.querySelector('#ring'),rect=c.getBoundingClientRect()
 const check=(v,label)=>{if(!v)throw Error(label)}
 const stamp=()=>performance.now()
 let samples=0,start=0,queued=0,peak=0
 const read=ctx.getImageData.bind(ctx)
 ctx.getImageData=(...args)=>{samples++;start=stamp();return read(...args)}
 const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window)
 const ids=new Set()
 window.requestAnimationFrame=fn=>{
  const id=raf(t=>{ids.delete(id);fn(t)})
  ids.add(id);peak=Math.max(peak,ids.size)
  return id
 }
 window.cancelAnimationFrame=id=>{ids.delete(id);cancel(id)}
 function fire(kind,x,id=7,primary=true){
  c.dispatchEvent(new PointerEvent('pointer'+kind,{pointerId:id,isPrimary:primary,
   button:0,clientX:rect.left+rect.width*x/1400,clientY:rect.top+rect.height/2,bubbles:true}))
 }
 const cx=()=>Math.round(parseFloat(ring.style.left)*14-.5)
 const wait=()=>new Promise(resolve=>raf(resolve))
 const latency=[],sampleTime=[]
 try{
  check(c.width===1400&&c.height===1400,'size')
  fire('down',200,9,false)
  check(!samples,'nonprimary')
  fire('down',250)
  fire('move',500,9,false)
  check(samples===1&&cx()===250&&!ids.size,'drag ID')
  const warmup=4
  for(let i=0;i<44;i++){
   const before=samples,x=200+i*20
   for(let j=0;j<12;j++){
    queued=stamp()
    fire('move',x+j)
   }
   check(samples===before&&ids.size===1,'queue '+[i,before,samples,ids.size,peak,cx()])
   await wait()
   const end=stamp()
   check(cx()===x+11&&samples===before+1,'latest move')
   if(i>=warmup){latency.push(end-queued);sampleTime.push(end-start)}
  }
  fire('move',300)
  fire('up',1120)
  check(!ids.size&&cx()===1120,'final')
  const stop=samples
  for(let i=0;i<8;i++)await wait()
  check(stop===samples&&peak===1,'idle')
  fire('down',500);fire('move',600);fire('cancel',700)
  await wait()
  check(cx()===500&&!ids.size,'cancel')
  c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}))
  check(cx()===535,'shift radius')
  fire('down',550);fire('move',700)
  const final=samples
  Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
  await wait()
  check(!ids.size&&samples===final&&c.width===0,'hide')
  return {peak,finalX:1120,idleSamples:samples-final,latency,sampleTime}
 }finally{
  window.requestAnimationFrame=raf
  window.cancelAnimationFrame=cancel
  delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 }
}
