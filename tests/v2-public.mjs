// Public V2: Chrome, no dependencies; serve as GitHub Pages project prefix.
import './root-calendar.cjs';
import './quick-parser.mjs';
import {spawn} from 'node:child_process';
import {readFileSync,mkdtempSync,existsSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {strict as assert} from 'node:assert';
const temp=mkdtempSync(join(tmpdir(),'dopfresh-public-'));
const types={html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',woff:'font/woff',webp:'image/webp',js:'text/javascript'};
const all=[];
const evidence='v2-proof';mkdirSync(evidence,{recursive:true});const metrics=[];
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');all.push(u.pathname);
 if(!u.pathname.startsWith('/FreshLeafer/')){res.writeHead(404);res.end();return}
 let p=u.pathname.slice('/FreshLeafer/'.length);if(p.endsWith('/')||!p)p+='index.html';
 const type=types[p.split('.').at(-1)];
 if(!type||!/^[a-zA-Z0-9._/-]+$/.test(p)||p.includes('..')||!existsSync(p)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',type);res.end(readFileSync(p))
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/FreshLeafer/v2/';
let chrome,ws,seq=0;const pending=new Map(),errors=[];
async function until(fn,label){const end=Date.now()+12000;do{const v=await fn();if(v)return v;await pause(50)}while(Date.now()<end);throw Error('Timeout '+label)}
function command(method,params={}){const id=++seq;return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('CDP '+method)),20000);pending.set(id,r=>{clearTimeout(t);r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result)});ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
async function open(hash=''){await command('Page.navigate',{url:'about:blank'});await until(()=>ev("location.href==='about:blank'"),'clear');await command('Page.navigate',{url:url+hash});await until(()=>ev("!!document.querySelector('h1')&&document.readyState==='complete'"),'V2 load')}
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()');
const title=()=>ev('document.querySelector("h1").textContent');
async function shot(w,h,state,zoom=1){const m=await ev("({overflow:document.documentElement.scrollWidth-innerWidth,firstCard:document.querySelector('li [data-open]')?.closest('li').getBoundingClientRect().top??null,secondCard:document.querySelectorAll('li [data-open]')[1]?.closest('li').getBoundingClientRect().top??null,secondBottom:document.querySelectorAll('li [data-open]')[1]?.closest('li').getBoundingClientRect().bottom??null,scrollY,view:innerHeight,primaryBottom:document.querySelector('article .primary')?.getBoundingClientRect().bottom??null,navHeight:document.querySelector('.demoNav').getBoundingClientRect().height,navButtons:[...document.querySelectorAll('.demoNav button')].map(b=>{let r=b.getBoundingClientRect();return {top:r.top,height:r.height,width:r.width}})})");assert(m.overflow<=1,JSON.stringify({w,h,state,zoom,m}));if(zoom===1){assert(m.navHeight<=52&&m.navButtons.every(b=>b.height>=47.99&&b.width>=47.99&&Math.abs(b.top-m.navButtons[0].top)<1),JSON.stringify({w,h,state,m}));if(['home','detail','saved','guide','roi'].includes(state))assert(m.primaryBottom!==null&&m.primaryBottom<=h+1,JSON.stringify({w,h,state,m}));}const contrast=await ev(`(()=>{const g=document.querySelector('.stripGuide');if(!g||!g.getClientRects().length)return null;const a=g.closest('aside'),bg=getComputedStyle(a).backgroundColor;const luminance=s=>{const rgb=s.match(/\\d+(?:\\.\\d+)?/g).slice(0,3).map(v=>{const x=Number(v)/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};const ratio=(c)=>{const x=luminance(c),y=luminance(bg);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};return {bg,text:[...g.querySelectorAll('span')].map(s=>ratio(getComputedStyle(s).color)),icons:[...g.querySelectorAll('svg')].map(s=>ratio(getComputedStyle(s).color)),code:ratio(getComputedStyle(a.querySelector('code')).color)}})()`);if(contrast){assert(contrast.text.every(n=>n>=4.5)&&contrast.icons.every(n=>n>=3)&&contrast.code>=4.5,JSON.stringify({w,h,state,zoom,contrast}))}if(zoom===1&&w>=768&&['detail','choose','roi','preview-manual','preview-photo','saved'].includes(state))assert(contrast,'Missing desktop guide '+state);m.contrast=contrast;const d=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-'+state+(zoom===2?'-200':'')+'.png',Buffer.from(d.data,'base64'));metrics.push({w,h,state,zoom,...m});}
async function bounds(selector){let b=await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.scrollIntoView({block:'center',behavior:'instant'});let r=el.getBoundingClientRect();let hit=el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));return [r.height,hit,document.documentElement.scrollWidth,innerWidth]})()`);assert(b[0]>=47.99&&b[1]&&b[2]<=b[3]+1,JSON.stringify({selector,b}));return b}
try{
 chrome=spawn('google-chrome',['--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+temp,'--disable-dev-shm-usage','about:blank'],{stdio:['ignore','ignore','inherit']});
 const p=join(temp,'DevToolsActivePort'),port=await until(()=>existsSync(p)&&readFileSync(p,'utf8').split('\n')[0],'Chrome');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');ws.addEventListener('message',({data})=>{const r=JSON.parse(data);if(r.id){pending.get(r.id)?.(r);pending.delete(r.id)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.exception?.description||'exception')});
 await command('Page.enable');await command('Runtime.enable');
 let cases=0;
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1366,936]]){
  await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await open();
  const before=await ev('JSON.stringify([localStorage,sessionStorage])');
  assert.equal(await title(),'Mở một phiếu thử');
  assert(await ev("document.title.includes('DropFresh')&&document.querySelector('header img').alt==='DropFresh'&&document.querySelector('header img').naturalWidth===648&&document.querySelector('.bar span').textContent.includes('DropFresh')"));
  assert(await ev("document.querySelector('.demoHome .homePaths a.primary').href.endsWith('/FreshLeafer/#home')&&!document.querySelector('#example').classList.contains('primary')"));assert(await ev("!!document.querySelector('.paperArt [data-paper-inside]')&&!!document.querySelector('.paperArt [data-color-spot]')&&!!document.querySelector('.paperArt [data-qr-outside]')&&document.querySelector('.paperArt').getAttribute('aria-label').includes('bên trong túi')"));await shot(w,h,'home');await click('#help');assert.equal(await title(),'3 bước đọc giấy thử');assert(await ev("document.querySelector('.guideIntro').textContent.includes('Mã QR mở phiếu')&&document.querySelector('.guideNext').textContent.includes('MẪU-01')"));await shot(w,h,'guide');await click('#start');assert(await ev("document.querySelector('.packageIdentity').textContent.includes('MẪU-01')"));await click('#home');
  await ev("document.querySelector('#sampleCode').value='FL-83480001';document.querySelector('#manual').requestSubmit()");
  assert(await ev("document.querySelector('[role=alert]').textContent.includes('Giấy thật')"));
  await click('#seePantry');assert.equal(await title(),'Tủ trải nghiệm');
  await shot(w,h,'pantry');const shelfGeometry=await ev("(()=>{let cards=[...document.querySelectorAll('li [data-open]')].map(b=>b.closest('li').getBoundingClientRect());let e=document.querySelector('#query'),cs=getComputedStyle(e),c=document.createElement('canvas').getContext('2d');c.font=cs.font;return {first:cards[0].top,second:cards[1].top,secondBottom:cards[1].bottom,placeholderWidth:c.measureText(e.placeholder).width,inputWidth:e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),placeholderFit:c.measureText(e.placeholder).width<=e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),targets:[...document.querySelectorAll('.stats button')].map(b=>b.getBoundingClientRect().height)}})()");assert(shelfGeometry.placeholderFit&&shelfGeometry.targets.every(n=>n>=47.99),JSON.stringify(shelfGeometry));if(w===320)assert(shelfGeometry.first<=345.875&&shelfGeometry.second<568,JSON.stringify(shelfGeometry));if(w===390)assert(shelfGeometry.secondBottom<=697.22,JSON.stringify(shelfGeometry));console.log('Pantry geometry',w,JSON.stringify(shelfGeometry));await bounds('[data-open]');
  assert.equal(await ev("document.querySelectorAll('[data-open]').length"),5);
  for(const [group,count] of [['label',2],['storage',1],['unread',3],['saved',2]]){
   await click('[data-group="'+group+'"]');
   assert.equal(await ev("document.querySelectorAll('[data-open]').length"),count);
   assert(await ev("(()=>{let b=document.querySelector('[data-group="+group+"]');return b.getAttribute('aria-pressed')==='true'&&getComputedStyle(b.querySelector('.statCheck')).visibility==='visible'&&document.querySelectorAll('.stats [aria-pressed=true]').length===1})()"));
   await bounds('[data-group="'+group+'"]');assert(await ev("document.querySelector('#reset').hidden&&document.querySelector('.stats [aria-pressed=true] .clearGroup').textContent==='Bỏ lọc'"));
   if(group==='unread'||group==='saved'){
    await ev('scrollTo(0,0)');
    const activeGeometry=await ev("(()=>{let b=document.querySelector('[data-open]'),r=b.getBoundingClientRect(),a=b.closest('li').getBoundingClientRect();return {first:a.top,top:r.top,bottom:r.bottom,height:r.height,hits:[.2,.5,.8].every(x=>[.2,.5,.8].every(y=>b.contains(document.elementFromPoint(r.left+r.width*x,r.top+r.height*y))))}})()");
    if(w===320||w===390)assert(Math.abs(activeGeometry.first-shelfGeometry.first)<1&&activeGeometry.bottom<=h+1&&activeGeometry.height>=47.99&&activeGeometry.hits,JSON.stringify({w,group,activeGeometry}));
    console.log('Group-only action geometry',w,group,JSON.stringify(activeGeometry));await shot(w,h,'filter-'+group)
   }
   if(group==='saved')assert(await ev("[...document.querySelectorAll('[data-open]')].every(e=>e.textContent==='Xem phiếu')"));
   if(group==='unread')assert(await ev("[...document.querySelectorAll('[data-open]')].every(e=>e.textContent==='Mở phiếu')"));
   await click('[data-group="'+group+'"]');
   assert.equal(await ev("document.querySelectorAll('[data-open]').length"),5);
   assert(await ev("!document.querySelector('.stats [aria-pressed=true]')"));
  }
  await ev("scrollTo(0,0)");await shot(w,h,'pantry-filters-reset');
  await ev("(()=>{let q=document.querySelector('#query');q.value='Tôm sú';q.dispatchEvent(new Event('input'));let s=document.querySelector('#storage');s.value='cool';s.dispatchEvent(new Event('change'))})()");
  assert.equal(await ev("document.querySelectorAll('[data-open]').length"),1);await click('[data-group="saved"]');assert.equal(await ev("document.querySelectorAll('[data-open]').length"),0);
  assert(await ev("!document.querySelector('#reset').hidden&&!document.querySelector('.clearGroup')"));await bounds('#reset');await shot(w,h,'filter-compound');await click('#reset');
  assert(await ev("document.querySelector('#query').value===''&&document.querySelector('#storage').value==='all'&&document.querySelector('#reset').hidden&&!document.querySelector('.stats [aria-pressed=true]')&&document.querySelectorAll('[data-open]').length===5"));
  await ev("(()=>{let q=document.querySelector('#query');q.value='Tôm sú';q.dispatchEvent(new Event('input'))})()");
  assert.equal(await ev("document.querySelectorAll('[data-open]').length"),2);
  await click('[data-open="MẪU-02"]');assert.equal(await title(),'Tôm sú');assert(await ev("document.querySelector('.reading').textContent.includes('Đối chiếu trực tiếp')&&document.querySelector('#savedTime').textContent==='Dữ liệu có sẵn'&&!document.querySelector('#read')"));await ev("history.back()");await until(()=>ev("!!document.querySelector('#query')&&document.querySelector('#query').value==='Tôm sú'"),'pantry Back');assert.equal(await ev("document.querySelectorAll('[data-open]').length"),2);
  await click('[data-open="MẪU-01"]');assert.equal(await title(),'Tôm sú');
  assert(await ev("document.querySelector('.bag').textContent.includes('Túi nấu canh')"));await shot(w,h,'detail');if(w>=768)assert(await ev("document.querySelector('aside.hasPackage .sidePackage').getClientRects().length>0&&document.querySelector('aside.hasPackage .sidePackage').textContent.includes('Túi nấu canh')&&document.querySelector('aside.hasPackage .sidePackage').textContent.includes('MẪU-01')&&!document.querySelector('article .bag').getClientRects().length&&document.querySelector('.desktopNext').getClientRects().length>0&&document.querySelector('.desktopNext').textContent.includes('Đối chiếu mã')"));
  await click('#read');assert.equal(await title(),'Đọc ô đổi màu');assert(await ev("document.querySelector('.packageIdentity').textContent.includes('Túi nấu canh')&&document.querySelector('.packageIdentity').textContent.includes('300 g')&&document.querySelector('.packageIdentity').textContent.includes('MẪU-01')&&document.querySelector('.packageIdentity').textContent.includes('Ngăn mát')"));await shot(w,h,'choose');await click('#manualColor');await click('#tone0');assert.equal(await title(),'Xem lại màu');
  assert(await ev("document.querySelector('.note').textContent.includes('độ tươi, hạn dùng và an toàn cần đánh giá riêng')&&document.querySelector('.note').textContent.includes('Mỗi giấy lưu màu một lần')&&document.querySelector('.note').textContent.includes('Kết quả cố định sau khi lưu')"));
  await bounds('#seal');await shot(w,h,'preview-manual');await click('#abort');assert(await ev("!!document.querySelector('#read')"));
  await click('#read');await click('#samplePhoto');assert.equal(await title(),'Chọn ô đổi màu');await ev("(()=>{let a=document.querySelector('#aim');a.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()");
  assert.equal(await ev("document.querySelector('#observed').textContent"),'Tím');assert(await ev("!document.querySelector('#liveSwatch').hidden&&getComputedStyle(document.querySelector('#liveSwatch')).backgroundColor==='rgb(152, 97, 177)'"));await shot(w,h,'roi');assert(await ev("document.querySelector('.packageIdentity').textContent.includes('Túi nấu canh')"));await click('#use');assert.equal(await title(),'Xem lại màu');assert(await ev("document.querySelector('.packageIdentity').textContent.includes('MẪU-01')&&document.querySelector('.note').textContent.includes('Mỗi giấy lưu màu một lần')&&document.querySelector('.note').textContent.includes('Kết quả cố định sau khi lưu')&&document.querySelector('.note').textContent.includes('độ tươi, hạn dùng và an toàn cần đánh giá riêng')"));await bounds('#seal');await shot(w,h,'preview-photo');await click('#seal');
  assert(await ev("document.querySelector('.reading').textContent.includes('Từ ảnh thực hành')&&document.querySelector('#savedTime').textContent.includes('Đã lưu lúc')&&document.querySelector('#savedTime').textContent.includes('Trong tab')&&!document.querySelector('#read')"));
  await shot(w,h,'saved');assert(await ev("document.querySelector('.resultLimit').textContent.includes('Đối chiếu nơi cất và hạn trên bao bì')&&document.querySelector('.packageIdentity').textContent.includes('MẪU-01')"));await click('#home');assert(await ev("document.querySelector('.homePaths a.primary').href.endsWith('/FreshLeafer/#home')&&document.querySelector('#example').textContent==='Xem phiếu thực hành'&&!document.querySelector('#example').classList.contains('primary')"));await click('#help');assert(await ev("document.querySelector('.guideNext').textContent.includes('MẪU-03')"));await click('#start');assert(await ev("document.querySelector('.packageIdentity').textContent.includes('MẪU-03')"));if(w===320){for(let i=0;i<2;i++){await click('#read');await click('#manualColor');await click('#tone1');await click('#seal');await click('#help');await click('#start')}assert.equal(await title(),'Tủ trải nghiệm');assert.equal(await ev("document.querySelector('[data-group=saved] b').textContent"),'5')}assert.equal(await ev('JSON.stringify([localStorage,sessionStorage])'),before);
  await open('#mau-01');assert(await ev("!!document.querySelector('#read')"));
  await open('#mau-06');assert.equal(await title(),'Thêm gói thực hành');await ev("let f=document.querySelector('#entry');f.elements.name.value='Gói thử';f.elements.grams.value='100';f.elements.alias.value='Túi A';f.elements.expiry.value='2027-01-05';f.requestSubmit()");assert.equal(await title(),'Xem lại gói thực hành');await click('#back');assert.equal(await title(),'Thêm gói thực hành');assert(await ev("(()=>{let f=document.querySelector('#entry');return f.elements.name.value==='Gói thử'&&f.elements.grams.value==='100'&&f.elements.alias.value==='Túi A'&&f.elements.expiry.value==='2027-01-05'})()"));await ev("document.querySelector('#entry').requestSubmit()");await click('#commit');assert.equal(await title(),'Gói thử');await click('#back');assert.equal(await ev("document.querySelectorAll('[data-open]').length"),6);
  assert.equal(await ev('JSON.stringify([localStorage,sessionStorage])'),before);
  console.log('V2 viewport PASS',w,h);cases++;
 }
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1366,936]]){
  await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await open();await ev("document.documentElement.style.zoom='2'");await shot(w,h,'home',2);await click('#help');await shot(w,h,'guide',2);await click('#home');
  await click('#seePantry');await shot(w,h,'pantry',2);
  await click('[data-open="MẪU-01"]');await shot(w,h,'detail',2);
  await click('#read');await click('#manualColor');await click('#tone0');await ev("document.querySelector('#seal').scrollIntoView({block:'center',behavior:'instant'})");await shot(w,h,'preview',2);
  assert(await ev("document.querySelector('.note').textContent.includes('độ tươi, hạn dùng và an toàn cần đánh giá riêng')&&document.querySelector('.note').textContent.includes('Mỗi giấy lưu màu một lần')&&document.querySelector('.note').textContent.includes('Kết quả cố định sau khi lưu')"));
 }


 // Deliberately synthetic three-region picture. This proves the UI follows B0,
 // not a chemical scale or calibration. Actual local photo path, no file upload.
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1366,936]]){
  await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await command('Emulation.setEmulatedMedia',{media:'screen',features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await open('#mau-01');await click('#read');
  const before=await ev('JSON.stringify([localStorage,sessionStorage])');
  await ev(`(async()=>{const c=document.createElement('canvas');c.width=320;c.height=220;const x=c.getContext('2d');for(const [a,b,col] of [[0,120,'#9861B1'],[120,120,'#E69446'],[240,80,'#FFFFFF']]){x.fillStyle=col;x.fillRect(a,0,b,220)}const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'synthetic-regions.png',{type:'image/png'}));const e=document.querySelector('#image');e.files=dt.files;e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await until(()=>ev("!!document.querySelector('#aim canvas')"),'local image selected');
  const state=()=>ev("(()=>{let s=document.querySelector('#liveSwatch');return {hidden:s.hidden,text:document.querySelector('#observed').textContent,color:s.style.backgroundColor,disabled:document.querySelector('#use').disabled,motion:getComputedStyle(document.querySelector('.ring')).animationName}})()");
  const spot=x=>ev(`(()=>{let c=document.querySelector('#aim canvas'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*${x},clientY:r.top+r.height*.5}))})()`);
  assert((await state()).hidden);await spot(.2);let a=await state();assert.deepEqual(a,{hidden:false,text:'Tím',color:'rgb(152, 97, 177)',disabled:false,motion:'none'});await shot(w,h,'roi-region-purple');
  await ev("(()=>{const a=document.querySelector('#aim');for(let i=0;i<16;i++)a.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))})()");
  let b=await state();assert.deepEqual(b,{hidden:false,text:'Cam',color:'rgb(230, 148, 70)',disabled:false,motion:'none'});await shot(w,h,'roi-region-orange');
  await spot(.88);let invalid=await state();assert(invalid.hidden&&invalid.disabled&&invalid.color===''&&invalid.text.includes('sáng'));
  await click('#again');assert(await ev("!document.querySelector('#liveSwatch')"));await click('#samplePhoto');assert((await state()).hidden);
  await click('#abort');assert(await ev("!document.querySelector('#liveSwatch')"));assert.equal(await ev('JSON.stringify([localStorage,sessionStorage])'),before);
  console.log('ROI synthetic two-region/keyboard/invalid/reduced-motion/reset PASS',w,a,b,invalid);
 }
 await command('Emulation.setEmulatedMedia',{media:'screen',features:[]});
 // Exercise the same code in the public V2 workflow. Keep the original gates above.
 const hostTZ=process.env.TZ;
 try{await import('./v5-summary.mjs')}finally{
  if(hostTZ===undefined)delete process.env.TZ;else process.env.TZ=hostTZ;
 }
 const clock=await command('Page.addScriptToEvaluateOnNewDocument',{source:`
  if(location.pathname.endsWith('/FreshLeafer/v2/')){
   window.fixtureNow=Date.UTC(2026,11,31,16,59,59,800);
   window.Date=class extends Date{
    constructor(...args){super(...(args.length?args:[window.fixtureNow]))}
    static now(){return window.fixtureNow}
   };
  }`});
 try{
  const count=()=>ev("Number(document.querySelector('[data-group=label] b').textContent)");
  const bars=()=>ev("[...document.querySelectorAll('.bars b')].map(b=>Number(b.textContent))");
  const openSix=async iso=>{
   await open('#mau-06');
   await ev(`(()=>{const f=document.querySelector('#entry');f.elements.name.value='Túi thử';f.elements.place.value='room';f.elements.expiry.value=${JSON.stringify(iso)};f.requestSubmit()})()`);
   await click('#commit');await click('#back');
  };
  for(const [w,h] of [[320,568],[390,844],[768,1024],[1024,768],[1366,936]]){
   await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
   await open('#tu');
   assert.equal(await count(),2);
   assert.deepEqual(await bars(),[1,1,0,0,0,0,1]);
   for(const z of [2,1]){
    await ev(`document.documentElement.style.zoom=${z};document.fonts.ready.then(()=>true)`);
    assert(await ev(`(()=>{
     const visible=e=>e.getBoundingClientRect().width>2&&e.getBoundingClientRect().height>2;
     const seed=document.querySelectorAll('.sampleCard')[1];
     const chip=seed.querySelector('.hue'),height=chip.getBoundingClientRect().height/${z};
     return visible(document.querySelector('header>span'))&&document.querySelector('header').innerText.includes('Trải nghiệm')
      &&[...document.querySelectorAll('.countLine small,#result')].some(e=>visible(e)&&e.textContent.includes('Nhóm có thể trùng'))
      &&height>=22&&height<=26&&chip.innerText==='Tím'&&visible(seed.querySelector('.origin'))
      &&seed.innerText.includes('Dữ liệu có sẵn')&&seed.innerText.includes('06/01/2027')
      &&document.querySelector('#rows').innerText.includes('Chưa ghi nơi cất')
      &&document.documentElement.scrollWidth<=innerWidth;
    })()`),JSON.stringify({w,z}));
    const top=()=>ev("document.querySelector('#rows').getBoundingClientRect().top+scrollY");
    const y=await top();
    for(const k of ['label','storage','unread','saved']){
     const selector='[data-group='+k+']';
     await click(selector);assert(Math.abs(await top()-y)<1,JSON.stringify({w,z,k}));await click(selector);
    }
   }
   if(w<700){
    assert(await ev("!document.querySelector('#charts').offsetWidth"));
    await ev("document.querySelector('#chartToggle').focus()");
    for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',text:type==='keyDown'?'\r':'',windowsVirtualKeyCode:13});
    assert(await ev("document.querySelector('#chartToggle').ariaExpanded==='true'&&document.querySelector('#charts').offsetWidth>0"));
   }
   await openSix('2027-01-02');
   assert.equal(await count(),2);
   await click('[data-group=label]');
   const beforeY=await ev(`(()=>{
    const q=document.querySelector('#query'),s=document.querySelector('#storage');
    s.value='room';q.value='MẪU-06';q.dispatchEvent(new Event('input'));q.focus();scrollTo(0,24);return scrollY;
   })()`);
   assert(await ev("!document.querySelector('#empty').hidden"));
   await ev("window.fixtureNow+=1000");
   await until(()=>ev("document.querySelector('#charts').textContent.includes('01/01/2027')&&document.querySelector('.due')?.textContent==='Hạn ngày mai'"),'VN day change');
   assert.equal(await count(),3);
   assert.deepEqual(await bars(),[1,1,0,0,0,1,1]);
   assert.equal(await ev('scrollY'),beforeY);
   assert(await ev(`document.activeElement.id==='query'&&document.activeElement.value==='MẪU-06'
    &&document.querySelector('#storage').value==='room'&&document.querySelector('[data-group=label]').ariaPressed==='true'
    &&document.querySelectorAll('[data-open]').length===1&&document.querySelector('.donut b').textContent==='6'`));
   await click('#reset');assert.equal(await ev("document.querySelectorAll('[data-open]').length"),6);
   await click('#help');await click('#resetDemo');assert.equal(await count(),2);
   assert.equal(await ev("document.querySelector('.donut b').textContent"),'5');
   console.log('V5 visible provenance, year, scope, filter stability, midnight, reset PASS',w);
  }
  for(const [iso,n,note] of [['2026-12-30',3,'Đã qua hạn'],['2026-12-31',3,'Hạn hôm nay'],['2027-01-01',3,'Hạn ngày mai'],['',2,''],['2027-01-07',2,'']]){
   await openSix(iso);assert.equal(await count(),n);
   assert.equal(await ev("document.querySelector('.sampleCard:last-child .due')?.textContent||''"),note);
   await click('[data-group=label]');
   assert.equal(await ev("document.querySelectorAll('[data-open]').length"),n);
   assert.equal(await ev("!!document.querySelector('[data-open=\"MẪU-06\"]')"),!!note);
  }
  for(const [method,source] of [['manualColor','Đối chiếu trực tiếp'],['samplePhoto','Ảnh thực hành'],['image','Đọc màu từ ảnh']]){
   await open('#mau-01');await click('#read');
   if(method==='image'){
    await ev(`(async()=>{const c=document.createElement('canvas'),x=c.getContext('2d');x.fillStyle='#9861b1';x.fillRect(0,0,c.width,c.height);
     const dt=new DataTransfer();dt.items.add(new File([await new Promise(r=>c.toBlob(r))],'fixture.png',{type:'image/png'}));
     const input=document.querySelector('#image');input.files=dt.files;input.dispatchEvent(new Event('change'))})()`);
   }else await click('#'+method);
   if(method==='manualColor')await click('#tone0');
   else{
    await until(()=>ev("!!document.querySelector('#aim')"),'aim');
    await ev("document.querySelector('#aim').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
    await click('#use');
   }
   await click('#seal');
   const stamp=await ev("document.querySelector('#savedTime').textContent");
   await click('#back');
   const row=await ev("document.querySelector('.sampleCard .origin').innerText");
   assert.equal(row.replace(/\s+/g,' '),source+' · '+stamp.replace(/^Đã lưu lúc | · Trong tab$/g,''));
   assert(row.includes('31/12/2026'));
  }
  console.log('V5 MẪU-06 expiry matrix and all saved sources PASS');
 }finally{await command('Page.removeScriptToEvaluateOnNewDocument',{identifier:clock.identifier})}
 // The V2 test retains its original strict project-prefix boundary before visiting V1.
 assert(all.every(p=>p.startsWith('/FreshLeafer/')),JSON.stringify(all));
 const v2RequestCount=all.length;
 // Brand and printed QR compatibility: inspect the actual legacy app, never submit a real form.
 const legacy=url.replace(/v2\/$/,'');
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1024,768],[1366,936]]){
  await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await command('Page.navigate',{url:'about:blank'});await until(()=>ev("location.href==='about:blank'"),'clear');
  await command('Page.navigate',{url:legacy+'#home'});
  await until(()=>ev("document.readyState==='complete'&&!!document.querySelector('header svg')&&document.querySelector('main').children.length>0"),'legacy home');
  assert(await ev("document.title.includes('DropFresh')&&document.querySelector('header svg').getAttribute('aria-label')==='DropFresh'&&document.querySelector('header svg').getAttribute('viewBox')==='0 0 648 100'"));
  const brandBounds=await ev("(()=>{const r=document.querySelector('header svg').getBoundingClientRect(),n=document.querySelector('header nav').getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right,navLeft:n.left,top:r.top,bottom:r.bottom,navTop:n.top,overflow:document.documentElement.scrollWidth-innerWidth}})()");
  assert(brandBounds.width>0&&brandBounds.height>0&&(brandBounds.right<=brandBounds.navLeft+1||brandBounds.bottom<=brandBounds.navTop+1)&&brandBounds.overflow<=1,JSON.stringify({w,h,brandBounds}));
  await ev('document.fonts.ready.then(()=>true)');
  const navGeometry=await ev("(()=>[...document.querySelectorAll('header nav button')].map(b=>{const r=b.getBoundingClientRect();return {a:b.dataset.act,w:r.width,h:r.height,hit:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}}))()");
  assert.deepEqual(navGeometry.map(x=>x.a),['home','shelf','help','settings']);
  assert(navGeometry.every(x=>x.w>=47.99&&x.h>=47.99&&x.hit),JSON.stringify({w,h,navGeometry}));
  await click('header [data-act=shelf]');await until(()=>ev("state()==='my'&&!!$('.emptyShelf')"),'actual nav shelf '+w);
  await click('header [data-act=home]');await until(()=>ev("state()==='home'&&!!$('#serial')"),'actual nav home '+w);
  assert(await ev("$('[data-act=liveQR]').getBoundingClientRect().bottom<=innerHeight&&$('[data-act=liveQR]').classList.contains('mainbutton')"),'actual QR first fold '+w);

  const d=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-legacy-brand.png',Buffer.from(d.data,'base64'));metrics.push({w,h,state:'legacy-brand',...brandBounds});
 }
 const unchanged=await ev('JSON.stringify([localStorage,sessionStorage])');
 for(let i=1;i<=8;i++){
  const id='FL-8348000'+i;await command('Page.navigate',{url:legacy+'#'+id});await until(()=>ev("document.querySelector('.paperEntry .breadcrumb')?.textContent.includes("+JSON.stringify(id)+")"),'printed '+id);
  assert(await ev("document.querySelector('.paperEntry .breadcrumb').textContent.includes('Chưa kích hoạt')&&!!document.querySelector('#paper')"));
  assert.equal(await ev('JSON.stringify([localStorage,sessionStorage])'),unchanged);
 }
 console.log('DropFresh root brand/nav 5 viewports and 8 exact printed QR routes PASS; no storage changes');
 // The following are full product journeys in this same disposable loopback profile.
 // No physical QR, real account, production origin, or real food record is involved.
 const rootSizes=[[320,568],[390,844],[768,1024],[1024,768],[1366,936]];
 const expectedRecords=[];
 // The optional root helper must be a real, ephemeral extra to the same
 // new-paper form, not a practice workflow or a second record engine.
 const quickSnapshot=()=>ev("JSON.stringify([localStorage,sessionStorage,copyForm(),editing,state()])");
 const typeQuick=raw=>ev("$('#quickText').value="+JSON.stringify(raw)+";$('#quickText').dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}))");
 const quickPointer=async selector=>{
  await bounds(selector);
  const hit=await ev(`(()=>{const b=$(${JSON.stringify(selector)}),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:b.contains(document.elementFromPoint(x,y))}})()`);
  assert(hit.hit,'quick-entry hit '+selector);
  await command('Input.dispatchMouseEvent',{type:'mousePressed',x:hit.x,y:hit.y,button:'left',clickCount:1});
  await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:hit.x,y:hit.y,button:'left',clickCount:1});
 };
 const quickPhrase='sáng nay mua ba lạng thịt heo ở chợ, bỏ ngăn mát';
 async function openQuick(){await quickPointer('.quickEntryToggle');assert(await ev("!$('#quickEntry').hidden&&$('#quickText').form===null&&!$('#paper').contains($('#quickEntry'))&&$('.quickEntryToggle').getAttribute('aria-expanded')==='true'"))}
 async function closeQuick(){await quickPointer('.quickCancel');assert(await ev("$('#quickEntry').hidden&&$('#quickText').value===''&&$('.quickApply').disabled&&$('.quickValues').textContent===''"))}
 async function quickShot(w,zoom){
  await ev("$('#quickEntry').scrollIntoView({block:'start',behavior:'instant'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  const fit=await ev("(()=>{const panel=$('#quickEntry'),r=panel.getBoundingClientRect();return {root:document.documentElement.scrollWidth,view:innerWidth,panel:panel.scrollWidth,width:panel.clientWidth,rect:r.toJSON(),controls:[...panel.querySelectorAll('textarea,button')].filter(b=>b.getClientRects().length).map(b=>{const q=b.getBoundingClientRect();return {inside:q.left>=r.left-.5&&q.right<=r.right+.5,height:b.offsetHeight,width:b.offsetWidth}})}})()");
  const png=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  writeFileSync(evidence+'/'+w+'-root-quick-'+zoom+'.png',Buffer.from(png.data,'base64'));
  assert(fit.root<=fit.view+1&&fit.panel<=fit.width+1&&fit.controls.every(x=>x.inside&&x.height>=48&&x.width>=48),'root quick panel reflow '+w+'@'+zoom+' '+JSON.stringify(fit));
  console.log('Root quick panel geometry',w,zoom,JSON.stringify(fit));
 }
 for(let i=1;i<=8;i++){
  const [w,h]=rootSizes[(i-1)%rootSizes.length],id='FL-8348000'+i;
  await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await command('Page.navigate',{url:legacy+'#'+id});
  await until(()=>ev("state()==="+JSON.stringify(id)+"&&!!$('#paper')"),'unified root registration '+id);
  assert(await ev("!localStorage.getItem(prefix+tag)&&!!$('.paperEntry')"));
  if(i<=5){
   assert(await ev("!!$('.quickEntryToggle')&&$('#quickEntry').hidden&&$('#quickText').maxLength===-1&&$('.quickEntryToggle').closest('.pack')!==null"));
   await ev("window.scrollTo(0,0);new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   if(w===320)assert(await ev("$('#paper .mainbutton').getBoundingClientRect().bottom<=innerHeight+1"),'actual compact activation CTA remains above fold with helper');
   const collapsed=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-root-quick-collapsed.png',Buffer.from(collapsed.data,'base64'));
   const cold=await quickSnapshot();
   await openQuick();await typeQuick(quickPhrase);await quickPointer('.quickReview');
   assert(await ev("!$('.quickResult').hidden&&!$('.quickApply').disabled&&$('.quickValues').textContent.includes('300 g')&&$('.quickValues').textContent.includes('Thịt heo')&&$('.quickNotes').textContent.includes('ngăn mát')"));
   assert.equal(await quickSnapshot(),cold,'preview only, no form/draft/record write '+id);
   await quickShot(w,100);
   await ev("document.documentElement.style.zoom='2';new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   await quickShot(w,200);
   await ev("document.documentElement.style.zoom='1';new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   await closeQuick();
   assert.equal(await quickSnapshot(),cold,'cancel leaves exact untouched form/draft '+id);
   if(i===1){
    // IME and full pasted-length boundary, with native Enter in textarea.
    await openQuick();
    await ev("$('#quickText').dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));$('#quickText').value='Tôm 300g';$('#quickText').dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))");
    assert(await ev("$('.quickReview').disabled&&$('.quickApply').disabled"));
    await ev("$('#quickText').focus()");
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13,text:'\r'});
    await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
    assert(await ev("!!$('#paper')&&$('.quickReview').disabled"));
    await ev("$('#quickText').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))");
    for(const len of [239,240,257]){
     await typeQuick('Tôm 300g'.padEnd(len));
     assert(await ev("$('#quickText').value.length==="+len+"&&$('.quickReview').disabled==="+(len>=240)));
     if(len===239){await quickPointer('.quickReview');assert(await ev("!$('.quickApply').disabled"))}
     else assert(await ev("$('.quickApply').disabled&&$('#quickStatus').textContent.includes('240')"));
    }
    await typeQuick('tôm HSD hôm kia');await quickPointer('.quickReview');assert(await ev("$('.quickApply').disabled&&$('.quickResult').hidden"));
    assert.equal(await quickSnapshot(),cold,'IME, limits and unsupported phrase make no writes');
    // A route change must clear the already reviewed text even when no draft
    // has been edited; the next valid paper is a fresh form.
    await typeQuick(quickPhrase);await quickPointer('.quickReview');
    await ev("window.testPreviousQuick=$('#quickText');go('FL-8AA01001')");
    await until(()=>ev("state()==='FL-8AA01001'&&!!$('#paper')&&!!$('.quickEntryToggle')"),'quick helper fresh paper');
    assert(await ev("testPreviousQuick.value===''&&!testPreviousQuick.isConnected&&$('#quickText').value===''&&$('#quickEntry').hidden"));await ev('delete window.testPreviousQuick');
    // Exercise an actual same-origin storage event from a second document;
    // use an isolated synthetic code and remove its test tombstone afterwards.
    await openQuick();await typeQuick(quickPhrase);await quickPointer('.quickReview');
    const otherBefore=await ev("JSON.stringify(copyForm())");
    // Direct key recheck must reject before an asynchronous storage event.
    await ev("localStorage.setItem(prefix+'FL-8AA01001',JSON.stringify({code:'FL-8AA01001',deleted:true}))");
    await quickPointer('.quickApply');assert(await ev("$('#quickEntry').hidden&&$('#quickText').value===''&&$('.quickApply').disabled"));
    assert.equal(await ev("JSON.stringify(copyForm())"),otherBefore,'same-code raw check rejects before event');
    await ev("localStorage.removeItem(prefix+'FL-8AA01001')");
    await openQuick();await typeQuick(quickPhrase);await quickPointer('.quickReview');
    await ev("(()=>{const f=document.createElement('iframe');f.hidden=true;document.body.appendChild(f);f.contentWindow.localStorage.setItem(prefix+'FL-8AA01001',JSON.stringify({code:'FL-8AA01001',deleted:true}));f.remove()})()");
    await until(()=>ev("conflict&&!!$('.tabConflict')&&$('#quickEntry').hidden&&$('#quickText').value===''&&$('.quickApply').disabled"),'same-code storage event clears proposal');
    assert.equal(await ev("JSON.stringify(copyForm())"),otherBefore,'conflict preserves form without applying text');
    await ev("localStorage.removeItem(prefix+'FL-8AA01001');go("+JSON.stringify(id)+")");
    await until(()=>ev("state()==="+JSON.stringify(id)+"&&!!$('#paper')&&!!$('.quickEntryToggle')&&!conflict"),'return exact original paper');
    assert.equal(await quickSnapshot(),cold,'other-paper proposal and conflict did not alter original draft/record');
    // First explicit apply: four reviewed values only, neither taxonomy,
    // temperature/storage, purchase name nor expiry is inferred.
    await openQuick();await typeQuick(quickPhrase);await quickPointer('.quickReview');
    const persistent=await ev("JSON.stringify(localStorage)");
    await quickPointer('.quickApply');
    assert(await ev("$('#quickEntry').hidden&&$('#quickText').value===''&&$('#description').value==='Thịt heo'&&$('#grams').value==='300'&&$('#buy').value===iso(dayNow())&&$('#placeKind').value==='market'&&$('#condition').value==='4'&&$('#foodGroup').value==='other'&&$('#which').value===String(unknownFood)&&!$('#place').value&&!$('#expire').value&&!registry[tag]&&editing"));
    assert.equal(await ev("JSON.stringify(localStorage)"),persistent,'explicit fill saves only draft, not a registered record');
    const draftProof=await ev("JSON.parse(sessionStorage.getItem(draftKey))[tag]");
    assert(draftProof.code===id&&draftProof.description==='Thịt heo'&&draftProof.weight==='300'&&draftProof.placeKind==='market'&&!JSON.stringify(draftProof).includes(quickPhrase),'confirmed fields only in existing draft');
    // Preserve existing manual values; mismatched named food rejects all
    // fields. A stale proposal cannot overwrite even a change without input.
    await ev("$('#foodGroup').value='meat';$('#foodGroup').onchange();$('#which').value=0;$('#which').onchange();$('#condition').value=1;$('#place').value='Chợ A';$('#grams').value='351';$('#expire').value=iso(base+4*dayms);$('#grams').dispatchEvent(new Event('input',{bubbles:true}))");
    const manualBefore=await quickSnapshot();
    await openQuick();await typeQuick('tôm 500g');await quickPointer('.quickReview');
    assert(await ev("$('.quickApply').disabled&&$('#quickStatus').textContent.includes('Tôm')"));
    await typeQuick('500g');await quickPointer('.quickReview');assert(await ev("$('.quickApply').disabled"));
    await closeQuick();assert.equal(await quickSnapshot(),manualBefore,'manual fields and conflicting name preserved');
    // An explicit purchase name must not acquire a contradictory inferred
    // category when the shopper deliberately left the category unknown.
    await ev("$('#placeKind').value='unknown';$('#placeKind').dispatchEvent(new Event('change',{bubbles:true}))");
    const namedPurchase=await quickSnapshot();
    assert(await ev("$('#place').value==='Chợ A'&&$('#placeKind').value==='unknown'"));
    await openQuick();await typeQuick('mua ở siêu thị');await quickPointer('.quickReview');
    assert(await ev("$('.quickApply').disabled&&$('.quickNotes').textContent.includes('Giữ nguyên nơi mua đã nhập.')&&$('#place').value==='Chợ A'&&$('#placeKind').value==='unknown'"));
    await closeQuick();assert.equal(await quickSnapshot(),namedPurchase,'manual purchase name and unknown category preserved');
    await ev("$('#placeKind').value='market';$('#placeKind').dispatchEvent(new Event('change',{bubbles:true}))");
    await ev("$('#grams').value='';$('#grams').dispatchEvent(new Event('input',{bubbles:true}))");
    await openQuick();await typeQuick('500g');await quickPointer('.quickReview');
    await ev("$('#grams').value='351'");await quickPointer('.quickApply');
    assert(await ev("$('#grams').value==='351'&&$('.quickApply').disabled&&$('#quickStatus').textContent.includes('thay đổi')"));
    await ev("$('#grams').dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await ev("$('#quickText').value===''&&$('#quickEntry').hidden"));
    await ev("$('#grams').value='';$('#grams').dispatchEvent(new Event('input',{bubbles:true}))");const beforeDay=await quickSnapshot();
    await openQuick();await typeQuick('500g');await quickPointer('.quickReview');
    await ev("window.testQuickDate=Date;window.Date=class extends testQuickDate{constructor(...args){super(...(args.length?args:[testQuickDate.now()+86400000]))}static now(){return testQuickDate.now()+86400000}}");
    try{await quickPointer('.quickApply')}finally{await ev("window.Date=testQuickDate;delete window.testQuickDate")}
    assert(await ev("!$('#grams').value&&$('.quickApply').disabled&&$('#quickStatus').textContent.includes('thay đổi')"));
    assert.equal(await quickSnapshot(),beforeDay,'changed civil day invalidates reviewed proposal');
    await ev("$('#grams').value='351';$('#grams').dispatchEvent(new Event('input',{bubbles:true}))");
    // Existing cancel/keep dialog clears only raw quick text; manual draft is
    // still the same when the user continues entering the package.
    const preserve=await quickSnapshot();await openQuick();await typeQuick('500g');await quickPointer('.quickReview');
    await click('#paper [data-act=cancelForm]');await until(()=>ev("!!$('.popup')&&$('#quickEntry').hidden&&$('#quickText').value===''"),'quick clear before existing draft dialog');
    await click('.popup [data-act=cancel]');assert.equal(await quickSnapshot(),preserve,'existing manual draft survives cancel dialog');
    assert.equal(await ev("JSON.stringify(localStorage)"),persistent,'all quick-entry paths preserve unregistered storage');
    console.log('Root optional quick-entry PASS: 239/240/257, IME Enter, conflict, route clear, stale apply, manual draft, exact explicit fields');
   }
   await ev("window.scrollTo(0,0)");
  }
  await ev("$('#foodGroup').value='meat';$('#foodGroup').onchange();$('#which').value=0;$('#which').onchange();$('#condition').value=0;$('#placeKind').value='market';$('#place').value='Chợ thử';$('#grams').value='350';$('#buy').value=iso(base);$('#expire').value=iso(base+4*dayms);$('#paper').requestSubmit()");
  assert(await ev("!!$('.confirm52')&&$('.confirm52').textContent.includes('350 g')"));
  await ev("(async()=>{$('[data-act=bind]').click();await writeTask;return !!packages[index]})()");
  await until(()=>ev("!!$('.readStep')&&packages[index].code===tag&&!packages[index].result"),'activated '+id);
  await click('[data-act=manual]');await click('[data-act=pick2]');await click('[data-act=confirm]');
  assert(await ev("!!$('.sealNotice')&&$('.sealNotice').nextElementSibling===$('[data-act=seal]')&&$('.sealNotice').textContent.includes('Mỗi mã lưu màu một lần trên trình duyệt này')&&$('.sealNotice').textContent.includes('Màu đã lưu là cố định')&&$('.sourceLabel').textContent==='Đối chiếu trực tiếp'"));
  await ev("(async()=>{$('[data-act=seal]').click();await writeTask;return mode})()");
  await until(()=>ev("mode==='saved'&&!!$('.readingTime')&&!!$('.qualityEstimate')"),'saved '+id);
  assert(await ev("packages[index].code===tag&&!!packages[index].result&&$('.readingTime').textContent===new Date(packages[index].result.time).toLocaleString('vi-VN')&&$('.readingTime').title==='Giờ thiết bị'&&$('.qualityEstimate').getClientRects().length>0&&$('.qualityEstimate').getBoundingClientRect().top<$('.comparison').getBoundingClientRect().top&&$('.estimateValue').textContent==='Còn 3–4 ngày'&&$('.qualityEstimate .capSource').textContent==='Giới hạn theo hạn trên bao bì'&&$('.qualityEstimate').textContent.includes('Áp dụng tối đa đến hạn trên bao bì.')&&$('.careAction').textContent.includes('63°C')&&$('.reportData').textContent.includes(tag)&&$('.storage').textContent.includes('Chợ thử')&&!$('[data-act=seal]')"));
  const storageKey=JSON.stringify('freshleaf-user52:'+id);
  const raw=await ev('localStorage.getItem('+storageKey+')');
  assert.equal(JSON.parse(raw).code,id,'exact printed fixture storage key');
  expectedRecords.push([id,raw]);
  await bounds('main .breadcrumb [data-act=shelf]');await click('main .breadcrumb [data-act=shelf]');await until(()=>ev("state()==='my'&&!!$('#rows')"),'direct saved report return to shelf '+id);
  const row=await ev("packages.findIndex(p=>p.code==="+JSON.stringify(id)+")");
  await click('[data-item="'+row+'"] button');await until(()=>ev("!!$('.readingTime')&&state()==="+JSON.stringify('my-'+id)),'reopened '+id);
  assert(await ev("$('.detail16 .reportData').textContent.includes("+JSON.stringify(id)+")&&$('.detail16 .readingTime').getClientRects().length>0&&$('.detail16 .readingTime').textContent===new Date(packages.find(p=>p.code==="+JSON.stringify(id)+").result.time).toLocaleString('vi-VN')&&$('.detail16 .qualityEstimate').getClientRects().length>0&&!$('.detail16 [data-act=seal]')"));
  assert.equal(await ev('localStorage.getItem('+storageKey+')'),raw);
  // Each of the eight printed fixtures must exercise the actual settled
  // drawer, even when this iteration does not need another viewport capture.
  // Keep the existing opacity/transform/animation predicate unchanged.
  await until(()=>ev("(()=>{const pane=$('.detail16'),screen=pane?.closest('.screen');return !!screen&&getComputedStyle(screen).opacity==='1'&&getComputedStyle(pane).transform==='none'&&![...screen.getAnimations(),...pane.getAnimations()].some(a=>a.playState==='running')})()"),'settled root report '+id+' '+w);
  if(i<=5){
   // Only wait here for an unoccluded visual capture; interaction, storage and
   // legacy warning/flight gates remain unchanged and have already executed.
   await until(()=>ev("!document.querySelector('#tip')?.classList.contains('toast16')"),'settled save notification for capture '+w);
   const proof=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-unified-root-report.png',Buffer.from(proof.data,'base64'));
   if(w===320){
    const dateFit=await ev("(()=>{const e=$('.detail16 .purchaseValue'),r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const lines=[...range.getClientRects()];return {text:e.textContent,lines:lines.length,inside:lines.every(x=>x.left>=r.left-.5&&x.right<=r.right+.5),client:e.clientWidth,scroll:e.scrollWidth}})()");
    assert(dateFit.lines===1&&dateFit.inside&&dateFit.scroll<=dateFit.client+1,'320 purchase date must fit without orphan digit '+JSON.stringify(dateFit));
   }
   await ev("document.documentElement.style.zoom='2';new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   const z=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-unified-root-report-200.png',Buffer.from(z.data,'base64'));
   const zoom=await ev(`(()=>{const pane=$('.detail16'),root=document.documentElement;const inspect=(el,edge)=>{const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id||'',cls:typeof el.className==='string'?el.className:String(el.className?.baseVal||''),act:el.dataset.act||'',client:el.clientWidth,scroll:el.scrollWidth,left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),clip:(()=>{let p=el.parentElement;while(p&&p!==document.body){if(['hidden','clip','auto','scroll'].includes(getComputedStyle(p).overflowX)){const q=p.getBoundingClientRect();return {cls:p.className||p.tagName,left:Math.round(q.left),right:Math.round(q.right)}}p=p.parentElement}return null})(),over:Math.max((el.scrollWidth||0)-(el.clientWidth||0),r.right-edge.right,edge.left-r.left)}};const suspects=(box,edge,unclipped=false)=>[box,...box.querySelectorAll('*')].filter(x=>x.getClientRects().length).map(x=>inspect(x,edge)).filter(x=>x.width>0&&x.over>1&&(!unclipped||!x.clip)).sort((a,b)=>b.over-a.over).slice(0,24);return {rootScroll:root.scrollWidth,viewport:innerWidth,paneScroll:pane.scrollWidth,paneClient:pane.clientWidth,rootSuspects:suspects(document.body,{left:0,right:innerWidth}),rootUnclipped:suspects(document.body,{left:0,right:innerWidth},true),paneSuspects:suspects(pane,pane.getBoundingClientRect())}})()`);
   console.log('Unified report zoom geometry',w,JSON.stringify(zoom));
   assert(zoom.rootScroll<=zoom.viewport+1&&zoom.paneScroll<=zoom.paneClient+1,'root 200% report overflow '+w+' '+JSON.stringify(zoom));
   if(w===320){
    const chart=await ev("(()=>{const h=$('main .hist'),r=h.getBoundingClientRect(),bs=[...h.querySelectorAll('button')];return {count:bs.length,rows:bs.map(b=>{const q=b.getBoundingClientRect();return {act:b.dataset.act,label:b.getAttribute('aria-label'),target:b.offsetHeight,display:getComputedStyle(b).display,inside:q.left>=r.left-.5&&q.right<=r.right+.5,visible:[b.querySelector('small'),b.querySelector('span'),b.querySelector('i')].every(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0)}})}})()");
    assert(chart.count===7&&chart.rows.every((x,j)=>x.act==='d'+j&&x.label&&x.target>=48&&x.display==='grid'&&x.inside&&x.visible),'all seven narrow expiry filters retain values and touch targets '+JSON.stringify(chart));
   }
   await ev("document.documentElement.style.zoom='1';new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  }
  // Use the actual drawer Back control, then the header to reach home and enter the FL manually.
  try{await bounds('.detail16 .breadcrumb [data-act=back]')}catch(e){
   const detail=await ev("(()=>{const b=$('.detail16 .breadcrumb [data-act=back]'),pane=$('.detail16'),screen=pane.closest('.screen'),r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {id:state(),rect:r.toJSON(),hit:hit?.outerHTML?.slice(0,220),transform:getComputedStyle(pane).transform,opacity:getComputedStyle(screen).opacity,animations:[...screen.getAnimations(),...pane.getAnimations()].map(a=>a.playState),toast:$('#tip')?.className}})()");
   console.log('Unified drawer Back hit failure',id,JSON.stringify(detail));throw e;
  }
  const backHit=await ev("(()=>{const b=$('.detail16 .breadcrumb [data-act=back]'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:b.contains(document.elementFromPoint(x,y))}})()");
  assert(backHit.hit,'drawer Back pointer target '+id+' '+JSON.stringify(backHit));
  await command('Input.dispatchMouseEvent',{type:'mousePressed',x:backHit.x,y:backHit.y,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:backHit.x,y:backHit.y,button:'left',clickCount:1});
  await until(()=>ev("state()==='my'&&!$('.detail16')&&!!$('#rows')"),'drawer back '+id);
  assert.equal(await ev('localStorage.getItem('+storageKey+')'),raw);
  if(i<=5){
   await ev("window.scrollTo(0,0);new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   const pantryProof=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-unified-root-pantry.png',Buffer.from(pantryProof.data,'base64'));
   await ev("document.documentElement.style.zoom='2';new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   const narrowProof=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(evidence+'/'+w+'-unified-root-pantry-200.png',Buffer.from(narrowProof.data,'base64'));
   const pantryFit=await ev("(()=>{const inv=$('.inventory'),table=inv.querySelector('table'),r=table.getBoundingClientRect(),p=inv.getBoundingClientRect();return {root:document.documentElement.scrollWidth,view:innerWidth,tableClient:inv.clientWidth,tableScroll:inv.scrollWidth,inside:r.left>=p.left-.5&&r.right<=p.right+.5,rows:[...$('#rows').querySelectorAll('[data-item]')].map(t=>{const b=t.querySelector('button'),q=b.getBoundingClientRect();return {inside:q.left>=p.left-.5&&q.right<=p.right+.5,label:b.getAttribute('aria-label'),visible:!!b.getClientRects().length}})}})()");
   assert(pantryFit.root<=pantryFit.view+1&&pantryFit.tableScroll<=pantryFit.tableClient+1&&pantryFit.inside&&pantryFit.rows.length===i&&pantryFit.rows.every(r=>r.inside&&r.visible&&r.label),'actual pantry table/card reflow '+w+' '+JSON.stringify(pantryFit));
   console.log('Unified pantry zoom geometry',w,JSON.stringify(pantryFit));
   if(w===320){
    // Use pointer events at hit-tested centers, not a synthetic element.click.
    const pointer=async selector=>{const hit=await ev(`(()=>{const b=$(${JSON.stringify(selector)});b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:b.contains(document.elementFromPoint(x,y))}})()`);assert(hit.hit,JSON.stringify({selector,hit}));await command('Input.dispatchMouseEvent',{type:'mousePressed',x:hit.x,y:hit.y,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:hit.x,y:hit.y,button:'left',clickCount:1})};
    await pointer('.hist [data-act=d4]');assert(await ev("day===4&&$('.hist [data-act=d4]').getAttribute('aria-pressed')==='true'&&$('#rows [data-item]')!==null&&$('#count').textContent==='1 / 1 gói'"));
    await pointer('#reset [data-act=reset]');assert(await ev("day===-1&&$('.hist [data-act=d4]').getAttribute('aria-pressed')==='false'&&!$('#reset').textContent&&$('#count').textContent==='1 / 1 gói'"));
    assert.equal(await ev('localStorage.getItem('+storageKey+')'),raw);
   }
   await ev("document.documentElement.style.zoom='1';window.scrollTo(0,0)");
  }
  await click('header [data-act=home]');await until(()=>ev("!!$('#serial')&&!!$('[data-act=liveQR]')"),'home after save');
  assert(await ev("$('[data-act=liveQR]').classList.contains('mainbutton')&&$('[data-act=liveQR]').getBoundingClientRect().bottom<=innerHeight&&!$('.sampleEntry .mainbutton')"));
  await ev("$('#serial').value="+JSON.stringify(id)+";$('#codeInput').requestSubmit()");
  await until(()=>ev("mode==='saved'&&!!$('.qualityEstimate')"),'manual reopen '+id);
  assert.equal(await ev('localStorage.getItem('+storageKey+')'),raw);
  console.log('Unified printed FL journey PASS',id,w+'x'+h,'registration, one seal, report reopen, actual Back pointer, manual reopen, unchanged exact record');
 }
 await command('Page.navigate',{url:'about:blank'});await until(()=>ev("location.href==='about:blank'"),'clear product document');
 await command('Page.navigate',{url:legacy});
 // Page.navigate acknowledges before the new document's scripts initialize.
 // Poll the exact completed, no-hash document before accessing lexical app
 // globals; require the same real personal pantry, not a placeholder.
 await until(()=>ev("location.href==="+JSON.stringify(legacy)+"&&document.readyState==='complete'&&typeof state==='function'&&typeof packages!=='undefined'&&typeof $==='function'&&state()==='my'&&packages.length===8&&!!$('#rows')"),'no-hash retains existing personal records');
 assert.equal(expectedRecords.length,8,'all printed fixtures captured');
 assert.deepEqual(await ev("packages.map(p=>p.code).sort()"),expectedRecords.map(([id])=>id).sort(),'cold no-hash exact package identity');
 assert.equal(await ev("document.querySelectorAll('#rows [data-item]').length"),8,'cold no-hash all eight pantry rows');
 const coldRecords=await ev(JSON.stringify(expectedRecords.map(([id])=>id))+".map(id=>[id,localStorage.getItem('freshleaf-user52:'+id)])");
 assert.deepEqual(coldRecords,expectedRecords,'cold no-hash preserves every exact raw sealed record');
 console.log('Unified root cold/no-hash reload PASS',expectedRecords.length,'exact raw sealed records and visible pantry rows');
 console.log('Unified root: 8 exact printed route fixtures through registration, manual color, one seal, pantry reopen, manual-code reopen, existing-data landing; synthetic storage only');
 writeFileSync(evidence+'/metrics.json',JSON.stringify(metrics,null,2));assert.equal(errors.length,0,errors.join('\n'));
 assert(all.slice(v2RequestCount).every(p=>p.startsWith('/FreshLeafer/')||p==='/favicon.ico'),JSON.stringify(all.slice(v2RequestCount)));console.log('V2 PASS',cases,'viewports; no persistent writes, no API');
}finally{ws?.close();chrome?.kill();server.close();await pause(200);rmSync(temp,{recursive:true,force:true})}
