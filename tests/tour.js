// Optional practice must never call live actions, request media or write storage.
async function checkPractice(){
 const assert=(v,msg)=>{if(!v)throw Error('8B2b '+msg)}
 const wait=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,30))}throw Error('8B2b timeout')}
 const entries=s=>Object.entries(s).sort()
 const snapshot=()=>JSON.stringify([location.href,scrollY,entries(localStorage),entries(sessionStorage),main.innerHTML])
 const before=snapshot(),opener=$('[data-act=help]')
 const methods=['setItem','removeItem','clear'],old=methods.map(k=>Storage.prototype[k]),writes=[]
 const media=navigator.mediaDevices,oldMedia=media?.getUserMedia
 let camera=0
 methods.forEach((k,i)=>Storage.prototype[k]=function(...a){writes.push([k,...a]);return old[i].apply(this,a)})
 if(media)media.getUserMedia=()=>{camera++;return Promise.reject(Error('tour requested camera'))}
 const tap=s=>{const b=$(s);assert(b,s);b.click()}
 const next=()=>Array.from(all('.guidedPractice button[data-practice]')).find(b=>['next','done'].includes(b.dataset.practice)&&b.offsetWidth)
 try{
  assert(!$('.guide'),'not auto-started')
  tap('[data-act=help]');tap('[data-tour-open]')
  for(let i=1;i<=5;i++){
   await wait(()=>!!next())
   const b=next()
   assert($('.practiceProgress').textContent.includes(i+' / 5'),'progress '+i)
   assert(!$('.guidedPractice [data-act],.guidedPractice input[type=file],.guidedPractice video'),'live action inside practice')
   // No test-side scroll: the app must expose focus itself on short screens.
   await new Promise(r=>setTimeout(r,i===1?330:230))
   const visible=el=>{const r=el.getBoundingClientRect(),g=$('.guide').getBoundingClientRect();return r.top>=Math.max(0,g.top)-.5&&r.bottom<=Math.min(innerHeight,g.bottom)+.5&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}
   assert(visible(document.activeElement),'initial focus visible '+i)
   const y=scrollY
   if(document.activeElement===$('#practiceTitle')){
    // This exercises our scoped heading Tab handler; trusted key presses
    // are covered by the independent keyboard/short viewport walkthrough.
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))
   }
   assert(document.activeElement===b&&visible(b)&&scrollY===y,'action focus visible and page fixed '+i)
   const r=b.getBoundingClientRect()
   assert(r.width>=48&&r.height>=48,'target size '+i+' '+r.width+'×'+r.height)
   const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
   assert(b.contains(hit),'target hit '+i)
   assert($('.guide').scrollWidth<=$('.guide').clientWidth,'layout overflow '+i)
   if(i===2||i===3)assert($('.practicePhoto img').naturalWidth===1254&&!b.hidden&&$('.practicePhotoLoad').hidden,'actual image '+i)
   if(i===4)assert($('.practiceStage').textContent.includes('Màu giấy dùng để theo dõi. Đánh giá độ tươi và an toàn riêng.')&&$('.practiceStage').textContent.includes('Biểu đồ trong Tủ trải nghiệm sử dụng dữ liệu giả định'),'warning')
   if(systemMotion.matches)assert(getComputedStyle($('.practiceStage')).animationName==='none','OS reduced')
   if(i>1){
    tap('[data-practice=back]');await wait(()=>!!next());assert($('.practiceProgress').textContent.includes((i-1)+' / 5'),'previous')
    next().click();await wait(()=>!!next());assert($('.practiceProgress').textContent.includes(i+' / 5'),'return next')
   }
   next().click()
  }
  await wait(()=>!overlay.firstChild&&!guideURL)
  assert(snapshot()===before&&document.activeElement===opener,'same page/data/focus after finish')
  tap('[data-act=help]');tap('[data-tour-open]');next().click();tap('[data-practice=faq]');assert(!$('.guideFaq').hidden&&document.activeElement.hasAttribute('data-tour-open'),'FAQ return')
  tap('[data-tour-open]');history.back();await wait(()=>!overlay.firstChild&&!guideURL)
  assert(snapshot()===before&&document.activeElement===opener,'same page/data/focus after Back')
  history.forward();await wait(()=>!overlay.firstChild&&history.state?.guide)
  assert(snapshot()===before,'Forward does not auto-start')
  assert(!writes.length&&!camera,'storage or media touched')
  return 'five practice stages OK'
 }finally{
  methods.forEach((k,i)=>Storage.prototype[k]=old[i]);if(media)media.getUserMedia=oldMedia
  if(overlay.firstChild)closePop()
 }
}
