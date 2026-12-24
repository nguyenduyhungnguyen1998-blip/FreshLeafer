// Disposable localhost origin per case. QR v5-L rows, 37 bits per row, canonical URL + id.
async function routes(n){
 const id='FL-8B10000'+n,order=['DQT','QTD','TDQ'][n]
 const check=(ok,why)=>{if(!ok)throw Error(id+' '+why+' @'+state())}
 const wait=t=>new Promise(resolve=>setTimeout(resolve,t))
 const until=async(fn,why)=>{for(let i=0;i<80;i++){if(fn())return;await wait(50)}check(false,why)}
 const tap=a=>{
  const el=(overlay.firstChild||document).querySelector('[data-act="'+a+'"]')
  check(el&&!el.disabled,a);el.focus();el.click()
 }
 const raw=()=>localStorage.getItem(prefix+id)
 const keys=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix))
 const bytes=()=>JSON.stringify([keys().sort().map(k=>[k,localStorage.getItem(k)]),sessionStorage.getItem(draftKey)])
 const scan=async()=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=360
  const c=canvas.getContext('2d')
  const draw=()=>{
   c.fillStyle='white';c.fillRect(0,0,360,360);c.fillStyle='black'
   qrRows[n].forEach((row,y)=>{for(let x=0;x<37;x++)if(Math.floor(row/2**x)%2)c.fillRect(32+x*8,32+y*8,8,8)})
  }
  draw()
  const md=navigator.mediaDevices,old=md.getUserMedia,clock=setInterval(draw,55)
  const stream=canvas.captureStream(15)
  try{
   md.getUserMedia=async()=>stream
   tap('liveQR')
   await until(()=>state()===id&&!cameraSession,'decode canonical pixels')
   check(stream.getTracks().every(t=>t.readyState==='ended'),'QR stream stopped')
  }finally{clearInterval(clock);md.getUserMedia=old;stream.getTracks().forEach(t=>t.stop())}
 }
 async function visit(path){
  if(path==='D'){
   if(state()!==id){location.hash=id;await until(()=>tag===id&&personal,'direct hash')}
  }else{
   go('tu');tap('customer')
   if(path==='T'){$('#serial').value=id;$('#codeInput').requestSubmit()}
   else await scan()
  }
  check(tag===id&&personal&&!overlay.firstChild,'right receipt '+path)
 }
 check(!keys().length&&!sessionStorage.getItem(draftKey),'clean origin')
 await visit(order[0])
 check($('#paper')&&!raw(),'new receipt')
 $('#place').value='Chợ Đông';$('#place').dispatchEvent(new Event('input',{bubbles:true}))
 for(const close of ['button','esc','back']){
  const before=bytes()
  tap('settings');check($('#motion')&&!$('.guide details'),'settings')
  if(close==='back')history.back()
  else if(close==='esc')document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
  else tap('cancel')
  await until(()=>!overlay.firstChild&&!history.state?.guide,'close '+close)
  check(document.activeElement.dataset.act==='settings'&&$('#place').value==='Chợ Đông'&&bytes()===before,'dirty/focus '+close)
 }
 $('#paper').requestSubmit();tap('bind');await writeTask
 check(raw()&&!JSON.parse(raw()).result&&keys().length===1,'bound unread')
 const unread=bytes()
 await visit(order[1])
 check(!$('#paper')&&$('[data-act=livePhoto]'),'no reactivation')
 tap('manual');tap('pick1');tap('confirm');tap('start')
 check(bytes()===unread,'cancel unchanged')
 await visit(order[2]);tap('manual');tap('pick2');tap('confirm');tap('seal');await writeTask
 check(JSON.parse(raw()).result.manual&&keys().length===1,'one sealed key')
 go('FL-8B999991');$('#place').value='Chợ sáng';tap('draft')
 check(sessionStorage.getItem(draftKey)?.includes('Chợ sáng'),'real draft')
 const saved=bytes()
 for(const path of order){
  go('tu');await visit(path)
  check(!$('#paper')&&!$('[data-act=seal],[data-act=manual]')&&packages.length===1&&packages[index].result&&bytes()===saved,'locked '+path)
 }
 go('FL-01');tap('manual');tap('pick2');tap('confirm');tap('record')
 go('tu');tap('examples');tap('askreset');tap('resetdemo')
 check(bytes()===saved&&!Object.keys(readings).length,'reset isolated')
 return id+' '+order
}
const qrRows=[
 [136648950399, 70229695297, 100267282013, 99981134685, 99900519517, 70013805889, 136723125631, 161787904, 46010914783, 62856463274, 96526933486, 49067413435, 100786310117, 53757277345, 123352638693, 81754239377, 102873748084, 53749319558, 124522863341, 71552813113, 137436663251, 53698294912, 129626269404, 71222866176, 134885201517, 36820582561, 126590656485, 76184374065, 25766464249, 4797428992, 108800501119, 38952416833, 128832296285, 100438212957, 106171735389, 72752910145, 132708110207],
 [136469213055, 70132758593, 100028672605, 100313517149, 99960405085, 70158543425, 136723125631, 127685376, 69864518235, 41858647841, 134719361139, 22888497536, 114916483451, 64593728038, 103786660326, 86245339649, 132461534963, 11732913199, 74239144316, 82256178205, 117802545114, 49876252327, 98964713424, 131765451438, 80817143751, 47724193595, 111319791839, 97182059801, 60051898605, 64777977600, 91601013375, 47773536321, 111623664989, 70848366429, 75644687453, 132213556545, 82961130367],
 [136469213055, 70132758593, 100028672605, 100313517149, 99960405085, 70158543425, 136723125631, 127685376, 69864518235, 41858647978, 134719231337, 22888760742, 114916484465, 64593728137, 103786660433, 86245340439, 132461533268, 11732912941, 74239144000, 82256178309, 117802545116, 49876251554, 98964712817, 131765451815, 80817142105, 47724192529, 111319793255, 97182059681, 60051899733, 64777976576, 91601014399, 47773537857, 111623663965, 70848366429, 75644687965, 132213555521, 82961129855]
]
