// Only loaded by the runner on an isolated loopback origin. No production keys are touched.
const cases=[true,false,undefined,null,'false',1]
const legacyLabels=['Bạn tự chọn','Từ ảnh bạn chọn','Chưa rõ cách đọc màu']
const sampleLog={0:{hue:1,extra:'retain'},1:{hue:2,source:'Ảnh mẫu'},2:{hue:3,source:'Tự đối chiếu'},3:{hue:1,source:'khác'}}
function fixture(n){
 return {version:2,code:'FL-8C01000'+n,type:0,kind:1,foodId:'pork.cut',groupId:'meat',description:'Món ăn cho gia đình '.repeat(3).slice(0,60),
  placeKind:'unknown',storage:0,bought:null,exp:null,weight:350,
  fields:{title:'Món mua ở chợ cho bữa tối',source:'Chợ',slot:'Kệ trên'},
  result:{hex:'#D66A86',time:1767302100000,manual:cases[n]}}
}
function seedColors(){
 cases.forEach((_,i)=>{const p=fixture(i);localStorage.setItem(prefix+p.code,JSON.stringify(p))})
 localStorage.setItem(KEY,JSON.stringify({item:null,log:sampleLog,labels:{}}))
 return true
}
async function checkColors(){
 const check=(ok,why)=>{if(!ok)throw Error(why+' '+state())}
 const tap=a=>(overlay.firstChild||panel.firstChild||document).querySelector('[data-act="'+a+'"]').click()
 const wait=t=>new Promise(resolve=>setTimeout(resolve,t))
 const help=async label=>{
  tap('help');check($('.guide details[open]').textContent.includes(label),'help '+label)
  tap('cancel');for(let k=0;k<50&&guideURL;k++)await wait(20)
  check(!guideURL,'help returned')
 }
 const feedback=[],animate=Element.prototype.animate
 Element.prototype.animate=function(frames,options){
  if(this.matches('.saveState'))feedback.push(options.duration)
  return animate.call(this,frames,options)
 }
 const example=[]
 const original=localStorage.getItem(KEY)
 for(const [i,label] of ['Chưa rõ cách đọc màu','Màu trong trải nghiệm','Bạn tự chọn','Chưa rõ cách đọc màu'].entries()){
  go('FL-0'+(i+1))
  check($('.sourceLabel').textContent===label&&$('.meterContext').textContent.includes('Phiếu trải nghiệm'),'sample '+label)
  checkSampleSignals();example.push($('.sampleSignals ul').outerHTML)
  check($('.exampleTime').textContent===(['2 ngày','1 ngày','Đến mốc kiểm tra','2 ngày'][i]),'sample forecast follows selected scenario color')
  await help(label)
 }
 check(new Set(example).size===1,'fixed independent illustration')
 go('FL-06');check($('.later').textContent.includes('Dữ liệu trải nghiệm')&&!$('.meter'),'no invented history')
 check(localStorage.getItem(KEY)===original,'open sample read-only')
 tap('metadata');$('#meta-title').value='Bữa trưa';tap('applyMeta')
 check(JSON.stringify(JSON.parse(localStorage.getItem(KEY)).log)===JSON.stringify(sampleLog),'sample log preserved')
 go('FL-01');tap('manual');tap('pick3');tap('confirm');tap('record')
 check($('.sourceLabel').innerText==='Bạn tự chọn'&&$('.saveState').innerText.includes('Đã lưu'),'saved sample manual')
 feedback.length=0
 go('tu');go('FL-01')
 check($('.sourceLabel').innerText==='Bạn tự chọn'&&$('[data-act=scan]')&&!feedback.length,'saved sample replay available, no auto animation')
 go('tu');check($('#rows').textContent.includes('Chưa rõ cách đọc màu'),'sample shelf')
 for(let i=0;i<cases.length;i++){
  const p=fixture(i),label=legacyLabels[Math.min(i,2)],key=prefix+p.code
  const raw=()=>localStorage.getItem(key)
  check(colorView('personal',p.result).roiMode===(i===0?'not_applicable':'unknown'),'no reconstructed ROI')
  go('my')
  const j=packages.findIndex(x=>x.code===p.code)
  check(document.querySelector('[data-item="'+j+'"]').textContent.includes(label),'shelf '+i)
  go('my-'+p.code);assertPersonalOnly()
  check(panel.querySelector('.sourceLabel').textContent===label,'drawer '+i)
  go(p.code);assertPersonalOnly()
  const card=$('.meter'),facts=$('.colorFacts')
  check($('.sourceLabel').textContent===label&&$('.resultcard h2').textContent===(i===0?'Hồng san hô':'Hồng'),'name/source '+i)
  check(!facts.open&&!facts.textContent.includes(p.result.hex)&&packages[index].result.hex===p.result.hex&&facts.textContent.includes(label)&&facts.textContent.includes(new Date(p.result.time).toLocaleString('vi-VN')),'details')
  check(!$('.chosenPhoto,[data-act=seal],[data-act=livePhoto]')&&card.querySelector('.colorLimit')&&!card.querySelector('.reference52'),'saved immutable')
  check(!!card.querySelector('.qualityEstimate')&&!card.querySelector('.exampleForecast')&&card.querySelector('.estimateValue').textContent==='Xem cách bảo quản','unknown buy date cannot invent time')
  check(colorView('personal',p.result).quality==='unknown'&&feedback.length===0,'no replay')
  if(i>=2)check(!/ảnh|tự chọn/i.test(card.innerText),'no guessed source')
  if(i<2){
   const analysis=card.querySelector('.signalPanel'),before=raw()
   check(!!analysis&&analysis.dataset.observed===p.result.hex,'analysis uses recorded color')
   check(!analysis.querySelector('[aria-pressed=true]'),'no invented initial color')
   const invariant=()=>JSON.stringify([localStorage,sessionStorage,packages[j],card.querySelector('.qualityEstimate').outerHTML,$('.storage').outerHTML,card.querySelector('.resultcard').outerHTML])
   const initial=invariant()
   for(const b of analysis.querySelectorAll('[data-reference]')){
    b.click()
    check(invariant()===initial,'swatch affected live advice or history')
   }
   analysis.querySelector('[data-reference="2"]').click()
   check(analysis.querySelector('.signalOutcome').dataset.kind==='same'&&analysis.querySelector('.signalTitle').textContent==='Hai màu trùng nhau','matching reference visibly compared')
   analysis.querySelector('[data-reference="1"]').click()
   check(analysis.querySelector('.signalOutcome').dataset.kind==='changed'&&analysis.querySelector('[aria-pressed=true]').dataset.reference==='1'&&!$('.sampleSignals')&&raw()===before,'changing reference changes real comparison without storage or scenario')
  }else check(!card.querySelector('.signalPanel'),'unknown provenance cannot fabricate comparison')
  await help(label)
  check(raw()===JSON.stringify(p),'read-only '+i)
  tap('metadata');$('#meta-title').value='Bữa trưa';tap('applyMeta');await writeTask
  p.fields.title='Bữa trưa'
  check(raw()===JSON.stringify(p),'only title changed '+i+' '+raw())
  go('my');go(p.code);check($('.sourceLabel').textContent===label,'reopened')
 }
 go('FL-8C020000');$('#paper').requestSubmit();tap('bind');await writeTask
 const id=tag
 check(colorView('personal',{manual:true,hex:'#9861b1'},true).quality==='not_checked','no invented checks')
 tap('manual');tap('pick2');tap('confirm')
 check($('.meter .saveState').textContent.includes('Chưa lưu')&&!$('.colorFacts').open,'not yet saved')
 const seal=$('[data-act=seal]')
 seal.click();seal.click();await writeTask
 check(mode==='saved'&&JSON.parse(localStorage.getItem(prefix+id)).result.manual===true,'double save')
 check(feedback.length===(lightMode()?0:1)&&feedback.every(ms=>ms===200),'save feedback')
 dispatchEvent(new Event('resize'));check(!stopFlight,'release on resize')
 feedback.length=0;go('tu');go(id);check(!stopFlight&&!feedback.length,'no replay after reopen')
 checkSampleIsolation()
 return '8B2a storage and source isolation OK · 6 personal, 4 sample + no log, metadata, double save and cleanup'
}

// Visibility must hold with details closed. Scroll naturally on short screens and check for overlays.
function checkWarning(){
 assertPersonalOnly()
 const caption=getComputedStyle($('.meter .resultcard h2'),'::before')
 if(caption.display==='none'||!caption.content.includes('Màu ghi nhận')||$('#tip').innerText.includes('Chưa đọc màu'))
  throw Error('missing color caption or stale activation toast')
 const notice=$('.sealNotice'),seal=$('[data-act=seal]'),limit=$('.meter .colorLimit')
 if(seal.getBoundingClientRect().height<48)throw Error('seal touch size')
 if($('.colorFacts').open||!notice.innerText.includes('không sửa được')||!notice.innerText.includes('một lần')||
  notice.nextElementSibling!==seal||!limit.innerText.includes('an toàn'))throw Error('missing upfront warning')
 if($('.meterContext').innerText!=='Phiếu của tôi · Trên trình duyệt này'||!$('.breadcrumb').innerText.includes(packages[index].code))
  throw Error('context or canonical code')
 const dish=measurement?$('.pack h1'):$('.meterDish')
 if(!dish.offsetHeight||dish.innerText!==foods[index][0]||dish.getBoundingClientRect().bottom>innerHeight)throw Error('missing dish identity')
 const bottom=seal.getBoundingClientRect().bottom
 if(bottom>innerHeight)seal.scrollIntoView({block:'end'})
 for(const el of [limit,notice,seal]){
  const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
  if(!r.width||!r.height||r.top<0||r.bottom>innerHeight+1||!el.contains(hit)||getComputedStyle(el).opacity==='0')
   throw Error('hidden '+el.className+' '+r.top+' '+r.bottom)
 }
 if(seal.offsetHeight<48||document.body.scrollWidth>innerWidth)throw Error('button geometry')
 return bottom
}
async function previewPhoto(vertical){
 const c=document.createElement('canvas')
 c.width=vertical?240:560;c.height=vertical?560:240
 const ctx=c.getContext('2d')
 ctx.fillStyle='#488ABA';ctx.fillRect(0,0,c.width,c.height)
 editPhoto(c)
 for(const key of ['ArrowRight','ArrowRight','ArrowUp'])c.dispatchEvent(new KeyboardEvent('keydown',{key,shiftKey:true}))
 const marker=$('#ring').style
 window.expectedPoint=[parseFloat(marker.left)/100,parseFloat(marker.top)/100]
 $('[data-act=takeColor]').click()
 await new Promise(resolve=>setTimeout(resolve,810))
 return checkROI()
}
function checkROI(){
 const img=$('.chosenPhoto canvas').getBoundingClientRect(),pin=$('.roiPreview span').getBoundingClientRect()
 const diff=[pin.left+pin.width/2-img.left-img.width*expectedPoint[0],pin.top+pin.height/2-img.top-img.height*expectedPoint[1]]
 const dot=$('.roiPreview span')
 for(const side of ['::before','::after']){
  const tick=getComputedStyle(dot,side)
  if(parseFloat(tick.width)<8||tick.boxShadow==='none')throw Error('missing locator')
 }
 if(Math.abs(pin.width-img.width*parseFloat(activePhoto.selection.width)/100)>.2)throw Error('changed measurement area '+pin.width+' vs '+img.width*parseFloat(activePhoto.selection.width)/100)
 if(!img.width||!pin.width||diff.some(x=>Math.abs(x)>1)||Math.abs(img.width/img.height-activePhoto.width/activePhoto.height)>.01)
  throw Error('wrong ROI '+diff+' '+JSON.stringify(img))
 if(!$('.comparison .on').offsetWidth||!$('.resultcard i').offsetHeight||$('.colorFacts').open||$('.meter .sw')||
    measurement!=='#488ABA'||$('.meter').dataset.source!=='photo')throw Error('photo result')
 return diff
}
async function failedWrite(){
 const real=Storage.prototype.setItem,id=tag,before=localStorage.getItem(prefix+id)
 let failed=false
 try{
  Storage.prototype.setItem=function(key,value){
   if(key===prefix+id){failed=true;throw new DOMException('QA','QuotaExceededError')}
   return real.call(this,key,value)
  }
  $('[data-act=seal]').click();await writeTask
 }finally{Storage.prototype.setItem=real}
 if(!failed||localStorage.getItem(prefix+id)!==before||!temporary.has(id)||$('.saveState').innerText!=='Lưu tạm'||
    !$('.temporary').offsetHeight||$('.chosenPhoto')||$('[data-act=seal]'))throw Error('temporary state')
 go('my-'+id)
 if(tag!==id||packages[index].code!==id||!panel.querySelector('.temporary')||!panel.querySelector('.breadcrumb').innerText.includes(id))
  throw Error('temporary drawer '+tag)
 return true
}
function assertPersonalOnly(){
 if(document.querySelector('.sampleSignals')||/Phân tích chất lượng|Ngày trải nghiệm:|(?:Dữ liệu|Kịch bản) mô phỏng · Chưa hiệu chuẩn|Kịch bản trải nghiệm · Dữ liệu giả định/.test(document.body.textContent))
  throw Error('sample example leaked into personal route '+state())
}
function checkSampleSignals(){
 const box=document.querySelector('.meter .sampleSignals')
 if(!box||document.querySelectorAll('.sampleSignals').length!==1||
  box.querySelector('h3').textContent!=='Phân tích chất lượng'||
  box.querySelector('strong').textContent!=='Kịch bản trải nghiệm · Dữ liệu giả định'||
  box.querySelectorAll('li').length!==3||box.querySelector('ul').getAttribute('aria-label')!=='Mức đổi màu giả định của ba giấy thử riêng'||
  box.querySelector(':scope > p').textContent!=='Xem màu giấy thử thay đổi qua các thời điểm.'||
  box.querySelector('.exampleForecast > strong')?.textContent!=='Kịch bản trải nghiệm · Dữ liệu giả định'||/minh họa|không áp dụng cho món thật/i.test(box.textContent)||
  box.querySelector('.exampleForecast small').textContent!=='Mốc nhắc giả định · Khác với hạn bao bì'||
  !['2 ngày','1 ngày','Đến mốc kiểm tra'].includes(box.querySelector('.exampleTime').textContent)||
  !['Tín hiệu ít đổi màu','Tín hiệu đã đổi màu','Tín hiệu đổi màu rõ'].includes(box.querySelector('.exampleState').textContent)||
  [...box.querySelectorAll('li')].map(el=>el.textContent).join('|')!=='0 giờÍt|24 giờVừa|48 giờRõ'||
  [...box.querySelectorAll('h4')].map(el=>el.textContent).join('|')!=='Giấy thử đổi màu thế nào?|Theo dõi tiếp|Bạn nên làm gì?'||
  !box.innerText.includes('Mỗi cột là một giấy thử riêng trong ví dụ.')||!box.innerText.includes('Xem tủ có đủ lạnh không')||
  !document.querySelector('.meterContext').innerText.includes('Ngày trải nghiệm: 23/12')||
  document.querySelector('.storage .sampleDate')?.innerText!=='Ngày trải nghiệm: 23/12'||
  [...box.querySelectorAll('li')].map(el=>parseFloat(getComputedStyle(el,'::before').height)).some((h,i,a)=>!(h>(a[i-1]||0)))||
  box.querySelector('.active,.on,[aria-current],[aria-selected]')||
  new Set([...box.querySelectorAll('li')].map(el=>getComputedStyle(el,'::before').backgroundColor)).size!==1||
  box.querySelector('a,button,input,select,[data-act],[tabindex]')||!box.offsetHeight)
  throw Error('missing fixed sample disclosure or unexpected interaction')
 return box.outerHTML
}
function checkSampleIsolation(){
 const real=()=>JSON.stringify([Object.keys(localStorage).sort().filter(k=>k!==KEY).map(k=>[k,localStorage.getItem(k)]),sessionStorage])
 const snapshot=real(),openSample=localStorage.getItem(KEY)
 const today=Date.UTC(2026,11,25),ref={type:2,storage:0,bought:'2026-12-25',exp:null}
 const tests=[[ref,'Còn 1–2 ngày'],[{...ref,bought:'2026-12-24'},'Đến mốc sớm · tối đa 1 ngày'],[{...ref,type:0,bought:'2026-12-22'},'Đến mốc sớm · tối đa 2 ngày'],[{...ref,type:0,bought:'2026-12-21'},'Đến mốc sớm · tối đa 1 ngày'],[{...ref,type:0,bought:'2026-12-20'},'Đến mốc bảo quản'],[{...ref,type:5},'Mốc tối đa: 2 ngày'],[{...ref,bought:'2026-12-26'},'Xem lại ngày mua'],[{...ref,exp:'2026-12-25'},'Đến hạn trên bao bì'],[{...ref,bought:'2026-12-23'},'Đến mốc bảo quản'],[{...ref,bought:'2026-12-22'},'Đã qua mốc bảo quản'],[{...ref,exp:'2026-12-26'},'Còn 1 ngày'],[{...ref,exp:'2026-12-24'},'Đã quá hạn trên bao bì'],[{...ref,storage:1},'Đang cấp đông'],[{...ref,storage:2},'Xem cách bảo quản'],[{...ref,bought:null},'Xem cách bảo quản'],[{...ref,type:9},'Xem cách bảo quản']]
 for(const [p,want] of tests)if(remainingStorage(p,today,true).value!==want)throw Error('remaining storage reference '+want)
 const adviceChecks=[[ref,'Theo dõi bảo quản','71°C'],[{...ref,type:0},'Theo dõi bảo quản','63°C'],[{...ref,type:4},'Theo dõi bảo quản','74°C'],[{...ref,type:5},'Theo dõi bảo quản','63°C'],[{...ref,bought:'2026-12-24'},'Ưu tiên kiểm tra',null],[{...ref,exp:'2026-12-24'},'Ưu tiên kiểm tra hạn',null],[{...ref,storage:2},'Cần xem lại ngay',null],[{...ref,storage:1},'Đang cấp đông',null],[{...ref,storage:3},'Đã rã đông',null],[{...ref,bought:null},'Xem lại thông tin bảo quản',null]]
 for(const [p,label,temp] of adviceChecks){const a=careDecision(p,today,true);if(a.state!==label||(temp?!a.cooking?.includes(temp):!!a.cooking))throw Error('conditional care advice '+label)}
 if(!remainingStorage({...ref,type:5,exp:'2026-12-26'},today,true).capped||remainingStorage({...ref,type:5,exp:'2026-12-27'},today,true).capped)throw Error('storage source attribution')
 if([1,2,3].map(k=>exampleForecast(k).value).join('|')!=='2 ngày|1 ngày|Đến mốc kiểm tra')throw Error('sample scenarios')
 if(compareSignal('#9861B1',1).kind!=='same'||compareSignal('#AB70AC',1).kind!=='related'||compareSignal('#A871AB',1).kind!=='related'||compareSignal('#488ABA',1).kind!=='changed'||compareSignal('invalid',1)!==null||compareSignal('#9861B1',0)!==null)throw Error('descriptive color comparison contract')
 const mutations=[]
 const proto=Storage.prototype,methods=['setItem','removeItem','clear']
 const old=methods.map(m=>proto[m])
 try{
  methods.forEach((m,j)=>{proto[m]=function(...args){mutations.push(m);return old[j].apply(this,args)}})
  go('FL-01')
  const original=checkSampleSignals()
  const box=$('.sampleSignals')
  box.querySelector('li').click()
  $('.colorFacts summary').click()
  if(checkSampleSignals()!==original||mutations.length||real()!==snapshot||localStorage.getItem(KEY)!==openSample)
   throw Error('sample display must not write storage')
  const analysis=$('.signalPanel')
  if(!analysis)throw Error('missing sample comparison')
  const frozen=()=>[$('.exampleForecast'),$('.storage'),$('.meterContext'),$('.resultcard')].map(el=>el.outerHTML).join('')
  const fixed=frozen()
  const match=tones.indexOf(analysis.dataset.observed.toLowerCase())
  if(match<1)throw Error('sample reference mismatch')
  analysis.querySelector('[data-reference="'+match+'"]').click()
  if(analysis.querySelector('.signalOutcome').dataset.kind!=='same'||box.querySelector('.signalScenario').textContent!=='Hai màu trùng nhau.')throw Error('sample matching reference scenario')
  analysis.querySelector('[data-reference="'+(match===1?2:1)+'"]').click()
  if(analysis.querySelector('.signalOutcome').dataset.kind!=='changed'||box.querySelector('.signalScenario').textContent!=='Hai màu khác nhóm.'||mutations.length||real()!==snapshot||localStorage.getItem(KEY)!==openSample)throw Error('responsive sample scenario must not write real or sample data')
  for(const button of analysis.querySelectorAll('[data-reference]')){
   button.click()
   if(frozen()!==fixed||mutations.length)throw Error('reference changed sample decision')
  }
  if(checkSampleSignals()===original)throw Error('scenario did not respond to reference')
 }finally{methods.forEach((m,j)=>{proto[m]=old[j]})}
 const tap=a=>(overlay.firstChild||document).querySelector('[data-act="'+a+'"]').click()
 tap('manual');tap('pick2');tap('unclear')
 if(localStorage.getItem(KEY)!==openSample||$('.sampleSignals'))throw Error('unclear must not write')
 tap('manual');tap('pick1');tap('confirm')
 const html=checkSampleSignals()
 tap('record')
 if(real()!==snapshot||checkSampleSignals()!==html||JSON.parse(localStorage.getItem(KEY)).log[0].hue!==1)
  throw Error('sample save crossed contexts')
 tap('examples');tap('askreset');tap('resetdemo')
 if(real()!==snapshot||$('.sampleSignals')||Object.keys(JSON.parse(localStorage.getItem(KEY)).log).length)
  throw Error('sample reset crossed contexts')
 go('my');assertPersonalOnly()
}
// Observe the actual Enter transition without stopping animations or scrolling the result.
function observeDecision(){
 // Reproduce the fast activation → preview path even on a slow CI runner.
 toast('Đã kích hoạt · Chưa đọc màu')
 const frames=[]
 let start,initial
 const targets=['.meter .colorLimit','.meter .sealNotice','.meter [data-act=seal]']
 window.decisionTrace=frames
 window.decisionDone=false
 function sample(t){
  const els=targets.map(s=>document.querySelector(s))
  if(!els.every(Boolean)){requestAnimationFrame(sample);return}
  if(start===undefined)start=t
  const flying=document.body.classList.contains('inflight')
  const rects=els.map(el=>el.getBoundingClientRect())
  if(!initial)initial=rects
  const misses=[],visible=[]
  let shift=0
  els.forEach((el,i)=>{
   const r=rects[i]
   for(const key of ['left','top','width','height'])shift=Math.max(shift,Math.abs(r[key]-initial[i][key]))
   if(!r.width||!r.height||r.top<0||r.bottom>innerHeight+.5||r.left<0||r.right>innerWidth+.5)return
   visible.push(i)
   for(const x of [.15,.5,.85])for(const y of [.15,.5,.85]){
    const hit=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y)
    if(!el.contains(hit))misses.push([i,x,y,hit?.className])
   }
  })
  frames.push({ms:Math.round(t-start),flying,visible,misses,shift})
  if(t-start<680||flying||frames.length<42)requestAnimationFrame(sample)
  else window.decisionDone=true
 }
 requestAnimationFrame(sample)
}

// The saved fixture is disposable. Start the write monitor after seeding.
function checkDecisionScreens(){
 const p={...fixture(0),code:'FL-83480008',bought:'2026-12-23',exp:'2026-12-27'}
 localStorage.setItem(prefix+p.code,JSON.stringify(p))
 const clock=Date.now,proto=Storage.prototype,methods=['setItem','removeItem','clear']
 const original=methods.map(m=>proto[m]),writes=[]
 const bytes=()=>JSON.stringify([localStorage,sessionStorage])
 const snapshot=bytes()
 try{
  Date.now=()=>Date.parse('2026-12-25T17:00:00Z')
  methods.forEach((m,j)=>{proto[m]=function(...args){writes.push(m);return original[j].apply(this,args)}})
  go('my')
  const i=packages.findIndex(x=>x.code===p.code)
  const hint=$('[data-act="p'+i+'"] .careHint')
  if(hint.dataset.priority!=='verify'||hint.textContent!=='Kiểm tra giữ lạnh')throw Error('wrong shelf decision')
  const facts=()=>{
   const d=paperDecision(index)
   if(timing(p)||timing(p,base,true)!=='Đã đến mốc sớm'||!$('.storage .reference52').innerText.includes('3–5 ngày nếu giữ lạnh liên tục')||
      $('.storage').textContent.includes('Chưa đến')||$('.storage .badge').textContent!=='Còn 1 ngày'||
      d.priority!==hint.dataset.priority||d.date||d.source||d.cooking||!$('.qualityEstimate').innerText.includes(d.action)||!$('.storage .reference52 a').href.includes('foodsafety.gov'))throw Error('inconsistent receipt date')
   return JSON.stringify([d,$('.qualityEstimate').outerHTML,$('.storage').textContent,$('.storage .note').outerHTML,packages[index].result])
  }
  hint.closest('button').click()
  const saved=facts()
  go(p.code)
  if(facts()!==saved)throw Error('drawer differs from receipt')
  for(const b of all('.signalPanel button[data-reference]')){
   b.click()
   if(facts()!==saved)throw Error('comparison changed advice')
  }
  go('my')
  $('[data-act="d1"]').click()
  $('[data-act="p'+i+'"]').click()
  const back=$('.detail16 [data-act="back"]')
  back.focus()
  Date.now=()=>Date.parse('2026-12-26T17:00:00Z')
  window.dispatchEvent(new Event('focus'))
  if(document.activeElement!==back||paperDecision(index).day!==p.exp||$('.storage .badge').textContent!=='Hôm nay'||
   $('.estimateValue').textContent!=='Hạn trên bao bì · 27/12/2026'||$('.qualityEstimate').innerText.includes('FoodSafety.gov')||
   !$('.storage .reference52 a')||!$('.hist [data-act="d0"][aria-pressed="true"]')||
   $('[data-act="p'+i+'"] .careHint').dataset.priority!=='label'||!$('.safety'))throw Error('stale VN midnight')
  go('my')
  if(!$('.hist [data-act="d0"][aria-pressed="true"]')||document.activeElement.dataset.act!=='p'+i)throw Error('lost date filter or focus')
  if(bytes()!==snapshot||writes.length)throw Error('view wrote data')
  return 'shelf / drawer / result / all references stable, VN midnight filter + focus, zero writes'
 }finally{
  Date.now=clock
  methods.forEach((m,j)=>proto[m]=original[j])
 }
}
