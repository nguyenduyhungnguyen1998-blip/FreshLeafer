const click=a=>{let b=(overlay.firstChild||panel.firstChild||document).querySelector('[data-act="'+a+'"]');if(!b)throw Error(a);b.click()},sleep=t=>new Promise(r=>setTimeout(r,t))
let assertions=0,failures=0
function ok(x,t){assertions++;if(!x){console.error('FAIL '+t);failures++}}
function fit(t){ok(document.body.scrollWidth<=innerWidth&&(!$('.detail16')||$('.detail16').clientWidth>=$('.detail16').scrollWidth)&&(!$('table')||$('table').offsetWidth<=$('.inventory').clientWidth+1),t+' width')}
function checkform(){ $('#activateForm').dispatchEvent(new Event('submit',{cancelable:true})) }
;(async()=>{
await document.fonts.ready;
prefs.level='full';prefs.buzz=true;applyMotion();const calls=[],animate=Element.prototype.animate
Element.prototype.animate=function(frames,options){calls.push([this,options,frames,this.getBoundingClientRect()]);return animate.call(this,frames,options)}
ok(state()==='tu'&&!!$('.inventory')&&all('[data-item]').length===6,'open file from clean storage')
fit('cold dashboard')
for(const id of ['header .help','#q','#type','#expiry','[data-act=customer]','[data-act=quickScan]']){
 const b=$(id)
 ok(b.offsetWidth>=44&&b.offsetHeight>=44,id+' target size')
}
click('f2');ok(all('[data-item]').length===2,'cold filter');click('reset')
click('d1');ok(all('[data-item]').length===1,'cold bar');click('reset')
if(innerWidth<=710){
 click('graphSwitch');ok($('.mix').offsetWidth>0&&$('.deadlines').offsetWidth===0,'mobile donut');fit('mobile mix')
 $('.mix .swapGraph').click();ok($('.deadlines').offsetWidth>0,'mobile bar')
}else ok($('.mix').offsetWidth&&$('.deadlines').offsetWidth,'both graphs')
click('g1');ok(all('[data-item]').length===2,'cold donut');click('reset')
click('shelf');ok(state()==='my'&&$('.emptyShelf')&&!$('#codeInput')&&foods.length===0,'empty personal dashboard')
fit('empty personal')
ok(!main.innerHTML.includes('NaN'),'empty math')
click('customer');ok(state()==='home'&&$('#serial'),'add')
click('shelf');ok(!!$('.emptyShelf')&&!$('#serial'),'shelf exits landing')
click('demoShelf');ok(!!$('.inventory')&&foods.length===6,'restore demo')
click('quickScan');ok($('.frame .beam')&&index===0,'quick scan starts');click('cancel');ok(state()==='tu'&&!!$('.inventory'),'quick cancel returns');go('FL-01')
click('help');ok(all('.guide details').length===5,'guide')
$('#buzz').click();ok(prefs.buzz===false,'buzz off');$('#buzz').click()
$('#motion').value='lite';$('#motion').onchange();ok(lightMode(),'lite')
$('#motion').value='full';$('#motion').onchange();click('cancel')
fit('start')
ok(index===0&&foods[0][3]===0,'QR');ok($('.active16 button').getBoundingClientRect().bottom<=innerHeight,'CTA')
click('manual');fit('manual');click('pick2');click('unclear');ok(foods[0][3]===0,'unclear');click('start')
click('scan');click('glare');ok(!!$('.fail'),'glare');click('scan');click('match');click('match');click('cancel')
await sleep(600);ok(mode==='start','cancel')
calls.length=0;const quiet=lightMode();click('scan');click('match');await sleep(1200)
const has=(sel,d)=>calls.some(([node,o])=>node.matches(sel)&&o.duration===d)
ok(has('.picture img',320)!==quiet,'tray motion')
ok(has('.comparison .on',250)!==quiet,'highlight motion')
ok(has('.resultcard i',340)!==quiet,'chip motion')
ok(!document.body.classList.contains('inflight'),'cleanup')
ok(all('.comparison .sample').length===3&&$('.comparison .on').textContent.includes('Tím'),'palette')
;ok(mode==='result'&&selected===1&&via==='Ảnh mẫu','scan');fit('result')
click('record');ok(foods[0][3]===1,'saved')
click('metadata');$('#meta-title').value='Bữa tối';$('#meta-slot').value='Kệ trên';$('#meta-source').value='Chợ A';click('applyMeta')
ok($('.meta').textContent.includes('Chợ A')&&$('.meta').textContent.includes('Kệ trên'),'metadata')
click('view');fit('shelf');$('#q').value='bua toi';$('#q').dispatchEvent(new Event('input'));ok(all('[data-item]').length===1,'alias');click('reset');ok(all('[data-item]').length===6,'6 items')
click('f2');ok(all('[data-item]').length===2,'filter')
click('p0');fit('panel');
await sleep(440)
const drawerNode=$('.detail16')
for(let i=0;i<24&&getComputedStyle(drawerNode).transform!=='none';i++)await sleep(75)
console.error('DRAWER',innerWidth,drawerNode.getBoundingClientRect().right,getComputedStyle(drawerNode).transform)
const r=$(".detail16").getBoundingClientRect()
ok(innerWidth<711||innerWidth>=1000||Math.abs(r.left*2+r.width-innerWidth)<2,'tablet centered')
ok(innerWidth<1000||Math.abs(r.right-innerWidth)<2,'desktop right')
click('manual');click('pick3');click('confirm');click('record');ok(foods[0][3]===3&&foods[0][2]===2,'independent')
click('back');await sleep(160);ok(all('[data-item]').length===2&&!panel.firstChild,'back')
click('examples');click('link:loi');ok(!!$('.empty'),'bad qr');click('examples');click('link:FL-03');ok(!!$('.over')&&foods[2][3]===0,'late')
click('examples');click('link:FL-07');fit('activate')
$('#weight').value=0;checkform();ok($('#problem').textContent.length>0,'weight')
$('#weight').value=500;$('#weight').dispatchEvent(new Event('input',{bubbles:true}))
ok(!$('#problem').textContent,'clear stale sample alert')
$('#end').value='2026-12-20';checkform();ok($('#problem').textContent.length>0,'date')
$('#end').value='2026-12-25';checkform();fit('confirm');click('edit');ok($('#weight').value==='500','edit')
checkform();click('activate');ok(index===6&&foods.length===7&&foods[6][3]===0,'activation')
go('FL-07');ok(!$('#activateForm'),'no duplicate')
click('manual');click('pick2');click('confirm');click('record');click('view');fit('shelf7')
ok(foods[0][3]===3&&foods[6][3]===2&&days[2]===2&&counts[2]===3,'2 salmon')
$('#q').value='ca hoi';$('#q').dispatchEvent(new Event('input'));ok(all('[data-item]').length===2,'search')
$('#q').value='FL-07';$('#q').dispatchEvent(new Event('input'));ok(all('[data-item]').length===1&&$('[data-item]').dataset.item==='6','unique id')
click('reset');click('g1');ok(all('[data-item]').length===3,'seafood');click('reset');click('d0');ok(!!$('.nothing'),'empty');click('reset')
click('sort');ok($('[data-item]').dataset.item==='2','sort')
click('examples');click('askreset');click('resetdemo');ok(foods.length===6&&!added,'reset')
go('home');fit('home')
$('#serial').value='FL-a2345678';$('#codeInput').dispatchEvent(new Event('submit',{cancelable:true}))
const foodChoice=(key,k)=>{
 const el=$('#foodGroup')
 el.value=key;el.dispatchEvent(new Event('change',{bubbles:true}))
 $('#which').value=k;$('#which').dispatchEvent(new Event('change',{bubbles:true}))
 ok(+$('#which').value===k&&groupIds[catalog[k][2]]===key,'correct dependent type '+k)
}
ok(tag==='FL-A2345678'&&!!$('#paper')&&!cameraSession,'direct')
const originalIds=['pork.cut','beef.cut','pork.ground','beef.ground','chicken','salmon','fish.other','shrimp','squid']
const seen=new Set()
for(const key of groupIds){
 $('#foodGroup').value=key;$('#foodGroup').dispatchEvent(new Event('change',{bubbles:true}))
 ok(catalog[+$('#which').value][4]===null&&catalog[+$('#which').value][1]===null,'no inferred food or timeline '+key)
 for(const choice of $('#which').options){
  const row=catalog[+choice.value]
  ok(key===groupIds[row[2]],'group filter '+choice.value)
  seen.add(row[5])
 }
}
ok(seen.size===catalog.length&&originalIds.every((id,k)=>catalog[k][5]===id&&seen.has(id)),'all 9 original choices plus new types')
foodChoice('meat',3)
fit('purchase');if(innerWidth===320)ok($('#paper .mainbutton').getBoundingClientRect().bottom<=innerHeight,'compact registration')
if(innerWidth===320){
 const fields=all('#paper .double label')
 fields.forEach(el=>el.style.fontSize='18px')
 ok($('#which').offsetWidth>210&&$('#placeKind').offsetWidth>210,'stack type and place at 150%')
 fit('large field labels')
 fields.forEach(el=>el.style.removeProperty('font-size'))
}
const submitPaper=()=>$('#paper').dispatchEvent(new Event('submit',{cancelable:true}))
$('#buy').value=iso(dayNow()+dayms);submitPaper();ok(!!$('#problem').textContent,'future')
$('#buy').value=iso(dayNow()-dayms*3);$('#condition').value=0;foodChoice('meat',3);$('#place').value='<img src=x>';submitPaper();fit('review')
ok(!$('.review img'),'escape');click('change');ok($('#which').value==='3','edit paper');submitPaper();click('bind')
fit('paper');ok(!!$('.noDate')&&$('.storage').textContent.includes('vượt mốc'),'over reference only')
ok(parseLabel('https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#FL-abcdef12')==='FL-ABCDEF12','in-project QR')
for(const bad of ['https://invalid.example/#FL-ABCDEF12','javascript:alert(1)#FL-12345678','FL-123','FL-12345678/','https://nguyenduyhungnguyen1998-blip.github.io/other/#FL-ABCDEF12']){
 ok(!parseLabel(bad),'reject external or bad QR')
}
if(location.protocol==='file:'){
 click('livePhoto');ok(!!overlay.querySelector('[data-act="uploadReal"]')&&!cameraSession,'offline photo fallback');click('cancel')
}
ok(extractColor(new Uint8ClampedArray(120).fill(255)).error,'bright')
ok(extractColor(Uint8ClampedArray.from(Array(30).fill([0,0,0,255]).flat())).error,'dark')
ok(extractColor(Uint8ClampedArray.from(Array(20).fill([90,70,70,255,28,10,180,255]).flat())).error,'uneven')
const chart=document.createElement('canvas');chart.width=chart.height=120;const ctx=chart.getContext('2d');ctx.fillStyle='#AB70AC';ctx.fillRect(0,0,120,120)
const photoBlob=await new Promise(r=>chart.toBlob(r,'image/png'))
const asFile=type=>new Promise(r=>chart.toBlob(r,type))
for(const type of ['image/jpeg','image/webp']){
 const file=await asFile(type)
 readImage(file);await sleep(170);ok(file.type===type&&$('#aim .sourcePhoto'),type+' decode');click('cancel')
}
for(const file of [new Blob([]),new Blob(['bad'],{type:'image/heic'}),new Blob(['x'],{type:'image/gif'}),{size:17*1024*1024}]){
 readImage(file);await sleep(100);ok(overlay.textContent.includes('Chưa dùng'),'reject bad input');click('cancel')
}
for(const [w,h] of [[180,320],[1600,900]]){
 chart.width=w;chart.height=h;ctx.fillStyle='#007A9F';ctx.fillRect(0,0,w,h)
 const portrait=await asFile('image/png')
 readImage(new File([portrait],'phone.png',{type:''}));await sleep(260)
 const image=$('#aim .sourcePhoto'),bounds=image.getBoundingClientRect()
 ok(image.width<=1400&&Math.abs(bounds.width/bounds.height-w/h)<.01&&bounds.left>=0&&bounds.right<=innerWidth,'photo ratio')
 image.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
 ok(candidate==='#007A9F','photo center')
 readImage({size:20,type:'text/html'});ok(!candidate&&$('[data-act="takeColor"]').disabled&&$('#aim .sourcePhoto')===image,'failed replacement')
 click('cancel')
}
chart.width=chart.height=120
ctx.fillStyle='#fff';ctx.fillRect(0,0,120,120)
readImage(await asFile('image/png'));await sleep(175)
$('#aim canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
ok(!candidate&&$('#observed.invalid')&&$('[data-act=takeColor]').disabled,'white blocked')
// Move quickly through both halves of a lossless PNG, including its boundary.
chart.width=chart.height=320
ctx.fillStyle='#AB70AC';ctx.fillRect(0,0,160,320)
ctx.fillStyle='#FFFFFF';ctx.fillRect(160,0,160,320)
readImage(await asFile('image/png'));await sleep(220)
{
 const image=$('#aim .sourcePhoto'),use=$('[data-act=takeColor]'),lens=$('#lens')
 const rect=image.getBoundingClientRect(),top=use.getBoundingClientRect().top
 const send=(type,x)=>image.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:25,button:0,clientX:rect.left+x*rect.width,clientY:rect.top+.44*rect.height,bubbles:true}))
 send('pointerdown',.35)
 const home=lens.getBoundingClientRect()
 ok(home.bottom<=rect.top&&home.width>0,'lens above image')
 for(const x of [.505,.72,.495,.25,.99,.01,.5,.75,.35]){
  send('pointermove',.51);send('pointermove',x)
  await new Promise(requestAnimationFrame)
  const color=x<.46
  ok(color?candidate==='#AB70AC'&&!use.disabled:!candidate&&use.disabled,'boundary sample '+x)
  ok(Math.abs(image.getBoundingClientRect().top-rect.top)<.5&&Math.abs(use.getBoundingClientRect().top-top)<.5,'stable photo and action '+x)
  const pos=lens.getBoundingClientRect()
  ok(Math.abs(pos.left-home.left)<.5&&Math.abs(pos.top-home.top)<.5,'steady lens '+x)
 }
 send('pointerup',.7)
 ok(use.disabled&&!candidate,'end on white')
}
click('cancel')
readImage(photoBlob);await sleep(250);let node=$('#aim canvas'),rect=node.getBoundingClientRect()
ok(!$('#aim .beam')&&$('#lens').hidden,'no static scan')
ok(hueFamily('#AB70AC')==='Tím'&&hueFamily('#808080')==='Xám'&&hueFamily('#00FF00')==='Xanh lá','descriptive hues')
node.dispatchEvent(new MouseEvent('click',{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,bubbles:true}))
ok(candidate==='#AB70AC','observed');ok(!$('#lens').hidden&&$('#ring').style.display==='block','magnifier ring')
node.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
ok(parseFloat($('#ring').style.left)>50,'key adjustment')
const originalPicker=HTMLInputElement.prototype.click
let fileControl
try{
 HTMLInputElement.prototype.click=function(){fileControl=this}
 click('uploadReal')
 ok(fileControl.type==='file'&&!fileControl.hasAttribute('capture')&&candidate==='#AB70AC'&&$('#aim canvas')===node,'FL27 cancel replacement')
}finally{HTMLInputElement.prototype.click=originalPicker}
const drag=(type,ratio)=>node.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:7,button:0,clientX:rect.left+ratio*rect.width,clientY:rect.top+.32*rect.height,bubbles:true}))
drag('pointerdown',.24);drag('pointermove',.5);drag('pointerup',.73)
ok(parseFloat($('#ring').style.left)>70&&parseFloat($('#ring').style.top)<35,'off center drag')
rect=node.getBoundingClientRect()
const originPoint=$('#ring').getBoundingClientRect()
click('takeColor');await sleep(480)
if(!lightMode()){
 for(const [target,origin] of [[node,rect],[$('.resultcard i'),originPoint]]){
 const a=calls.find(c=>c[0]===target)
 const m=new DOMMatrix(a[2][0].transform),t=a[3]
 const offset=[m.e+t.left+t.width/2-origin.left-origin.width/2,m.f+t.top+t.height/2-origin.top-origin.height/2]
 ok(offset.every(v=>Math.abs(v)<1),'origin '+target.tagName+' '+offset)
 }
}
ok($('.chosenPhoto canvas')===node&&!$('.picture .product'),'original canvas')
ok($('.resultcard').textContent.includes('Tím')&&$('.comparison').textContent.includes('Chưa hiệu chuẩn'),'photo label')
ok(calls.some(([n,o])=>n===node&&o.duration===320)!==lightMode(),'photo animation')
ok($('.pack strong').textContent==='Chưa lưu màu'&&!!$('.warnLocal'),'preview status and temporary warning')
ok($('.resultcard b').textContent==='Màu ghi nhận: Tím'&&$('.resultcard small').textContent.includes('#AB70AC')&&$('[data-act=seal]').textContent==='Lưu vào tủ của tôi','name first and HEX secondary')
ok($('.active16').textContent.includes('đang kiểm chứng')&&$('.active16').textContent.includes('chưa được khóa')&&$('.active16').textContent.includes('an toàn'),'uncertainty and local limits')
ok(mode==='result'&&!packages[index].result,'preview');fit('new result');click('adjustPhoto');ok(!!$('#aim'),'return to image');click('cancel');ok(!!$('.chosenPhoto'),'cancel reselect');click('start');ok(!activePhoto,'release photo')
click('manual');click('pick2');click('confirm');ok(!measurement,'discard photo');click('start')
readImage(photoBlob);await sleep(250);$('#aim canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));click('takeColor');await sleep(510);click('seal')
ok(!activePhoto&&$('.picture label').offsetWidth>0,'stock photo labelled')
go('FL-A2345678');ok(packages[index].result.hex==='#AB70AC'&&!$('[data-act="seal"]')&&!$('[data-act="manual"]'),'locked')
click('another');click('trytag');ok(tag!=='FL-A2345678','random')
foodChoice('meat',3);$('#condition').value=1;$('#buy').value=iso(dayNow()-dayms*3);$('#expire').value=iso(dayNow()-dayms);submitPaper();click('bind')
ok(!!$('.over')&&$('.storage').textContent.includes('Đông liên tục'),'date separate')
click('manual');click('pick3');click('confirm');click('seal');click('shelf');fit('my')
ok(foods.length===2&&counts[3]===1&&counts[2]===0&&packages[0].result.hex==='#AB70AC'&&packages[1].result.manual,'distinct')
click('p0');fit('my drawer');ok($('.detail16').textContent.includes('#AB70AC'),'drawer sealed')
click('back');await sleep(220);ok(document.activeElement.dataset.act==='p0','FL35 personal focus');click('demoShelf');ok(foods.length===6,'demo independent');click('shelf');ok(foods.length===2,'my independent')
click('f3');ok(all('[data-item]').length===1,'personal expiry filter');click('reset')
click('customer');click('shelf');ok(all('[data-item]').length===2,'return personal from add')
go('FL-01234567');$('#place').value='Chợ An';foodChoice('meat',2);click('draft')
ok(state()==='my'&&foods.length===2&&!!$('.draftBox'),'draft independent')
click('link:FL-01234567');ok($('#place').value==='Chợ An'&&$('#which').value==='2','resume')
click('cancelForm');click('cancel');ok(!!$('#paper'),'cancel dismissal')
click('cancelForm');click('dropDraft');ok(!$('.draftBox')&&foods.length===2,'drop draft')
click('p0');click('removeOne');click('cancel');ok(packages.length===2,'keep')
click('removeOne');click('deleteOne');ok(foods.length===1&&packages[0].result.manual&&counts[0]===1,'delete one')
go('FL-A2345678');ok(!$('#paper')&&main.textContent.includes('đã dùng'),'spent code')
go('tu');ok(foods.length===6,'untouched demo')
go('home');go('FL-FF001122')
const editInput=(id,value)=>{const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))}
editInput('place','Chợ Cũ');editInput('buy','')
click('leaveForm');ok(!!$('[data-act=keepEntry]'),'back offers keep');click('cancel')
ok($('#place').value==='Chợ Cũ','continue edit')
history.back();await sleep(320)
ok(!!$('[data-act=keepEntry]'),'browser back offers keep')
click('keepEntry');ok(state()==='home'&&!!$('.draftBox'),'kept from Back')
click('link:FL-FF001122');ok($('#place').value==='Chợ Cũ'&&!$('#buy').value,'partial restored')
editInput('place','Chợ Mới');click('leaveForm');click('dropDraft')
ok(!drafts['FL-FF001122']&&!$('.draftBox'),'explicit discard')
go('tu')
ok($('[data-act=quickScan]').textContent==='Trải nghiệm mẫu'&&$('[data-act=customer]').textContent==='Thêm giấy thử','two distinct paths')
go('FL-AA010001')
foodChoice('seafood',7)
editInput('description','Tôm sú bóc vỏ');editInput('placeKind','market');editInput('place','Chợ Đông')
click('leaveForm');click('keepEntry')
click('link:FL-AA010001')
ok($('#which').value==='7'&&$('#foodGroup').value==='seafood'&&$('#placeKind').value==='market'&&$('#place').value==='Chợ Đông'&&$('#description').value==='Tôm sú bóc vỏ','draft preserves all fields')
$('#buy').value='';$('#condition').value=0;$('#expire').value=iso(dayNow()+dayms)
submitPaper();click('bind')
ok(packages[index].bought===null&&!main.textContent.includes('NaN')&&!$('.storage .time'),'unknown day with known printed expiry')
click('shelf')
for(const [i,key,k,place] of [[2,'eggs',14,'supermarket'],[3,'bakery',18,'online'],[4,'other',20,'other'],[5,'meat',9,'shop']]){
 go('FL-AA01000'+i);foodChoice(key,k)
 editInput('description','thịt heo xay <img src=x>');editInput('placeKind',place)
 $('#condition').value=0;$('#buy').value=iso(dayNow()-3*dayms)
 submitPaper();ok(!$('.review img')&&$('.review').textContent.includes(places[place]),'escaped review and purchase group')
 click('bind')
 ok(!$('.storage a')&&!timing(packages[index])&&$('.storage').textContent.includes('chưa có mốc'),'no unsupported timeline '+key)
 click('manual');click('pick1');click('confirm');click('seal')
 ok(!!packages[index].result&&packages[index].groupId===key&&packages[index].foodId===catalog[k][5]&&!$('.meta img'),'no inference from description')
 click('shelf')
}
fit('new types')
ok(sizes.reduce((a,b)=>a+b,0)===foods.length&&sizes[3]===1&&sizes[4]===1&&sizes[5]===1,'new group stats')
click('g4');ok(all('[data-item]').length===1&&$('#rows').textContent.includes('Bánh ngọt'),'new group filter')
click('reset');$('#q').value='cho dong';$('#q').dispatchEvent(new Event('input'));ok(all('[data-item]').length===1,'place search')
click('reset');$('#q').value='tom su boc';$('#q').dispatchEvent(new Event('input'));ok(all('[data-item]').length===1,'description search')
click('reset');click('demoShelf');ok(foods.length===6&&types.length===3&&!main.textContent.includes('AA01000'),'no mixing after new types')
go('loi')
ok(!!$('[data-act=retryQR]')&&!!$('[data-act=retrySerial]'),'QR recovery actions')
click('retrySerial')
ok(state()==='home'&&document.activeElement===$('#serial'),'retry real code')
go('FL-7100BBCD')
editInput('description','Bữa tối');foodChoice('meat',2)
ok($('#description').value==='Bữa tối'&&$('.descField span').textContent.includes('xem lại'),'keep description after change')
$('#grams').value=0;submitPaper()
ok($('#problem').textContent.includes('350'),'weight example')
$('#grams').value=350;$('#buy').value=iso(dayNow());$('#expire').value=iso(dayNow()-dayms);submitPaper()
ok($('#problem').textContent.includes('trước ngày mua')&&!$('.confirm52'),'unchanged date rule')
$('#expire').value='';submitPaper()
ok($('.confirm52 .cap').textContent.includes('Chưa đọc màu'),'review progress')
click('bind');click('manual')
ok($('.active16 h2').textContent==='Màu đối chiếu'&&$('.active16').textContent.includes('Chọn màu gần nhất với ô đổi màu trên giấy thử.')&&!$('.active16').textContent.includes('minh họa'),'manual guidance')
click('unclear');ok(!packages[index].result,'no forced manual result');click('manual')
for(const [i,name,hex] of [[1,'Tím','#9861B1'],[2,'Hồng san hô','#D66A86'],[3,'Cam nhạt','#E69446']]){
 click('pick'+i);click('confirm')
 const note=$('.active16').textContent
 ok(note.includes('Màu ghi nhận: '+name)&&note.includes(hex)&&note.includes('Bạn tự chọn')&&!/ảnh/i.test(note),'correct manual source '+name)
 ok(note.split('Bảng màu chưa được hiệu chuẩn').length===2,'calibration once')
 if(i<3){click('start');click('manual')}
}
click('seal')
ok($('.resultcard').textContent.includes('Bạn tự chọn')&&!/ảnh/i.test($('.active16').textContent),'retained manual source')
go('tu');click('g1');click('d1')
ok($('#reset').textContent.includes('Hải sản')&&$('#reset').textContent.includes('Hạn')&&$('.mix').textContent.includes('Toàn tủ'),'combined group and date')
click('reset')
prefs.level='auto';evaluateFrames(Array(12).fill(75));ok(lightMode(),'auto slow')
document.title=failures?'FAIL':'PASS'
console.error('DONE '+innerWidth+'x'+innerHeight+' total='+assertions+' fails='+failures+' reduced='+matchMedia('(prefers-reduced-motion:reduce)').matches)
})().catch(e=>console.error('ERR '+e.message+' '+e.stack))
