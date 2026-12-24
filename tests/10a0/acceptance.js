// Loaded only by tests/browser.mjs. Identical decisions and raw HEX, including
// allowed failures of B0. UI cases exercise the real #8 reader, never a model.
async function parity10(old){
  let total=0
  const seen=new Set()
  for(const [j,n] of counts10.entries())for(let i=0;i<n;i++){
    const {bytes,id,reason}=await dev10('ABCDEFGHIJ'[j],i)
    const a=old(bytes),b=extractColor(bytes)
    if(a.hex!==b.hex||!!a.error!==!!b.error||
      (reason&&reason!==(b.reason||'pass')))throw Error('decision delta '+id)
    seen.add(b.reason||'pass')
    total++
  }
  if(seen.size!==7)throw Error('missing reason '+[...seen])
  return total
}

async function retry10(){
  const ok=(a,s)=>{if(!a)throw Error(s+' '+innerWidth)}
  async function waitFor(fn){
    for(let i=0;i<100;i++){if(fn())return;await new Promise(resolve=>setTimeout(resolve,20))}
    throw Error('timeout '+fn)
  }
  const state=()=>JSON.stringify([localStorage,sessionStorage])
  const before=state(),opener=document.querySelector('main [data-act=uploadReal]')
  opener.focus()
  readImage({size:20,type:'text/plain'})
  ok(overlay.innerText.includes('loại ảnh')&&document.activeElement===overlay.querySelector('[data-act=uploadReal]'),'type/focus')
  overlay.querySelector('[data-act=cancel]').click()
  ok(document.activeElement===opener,'restore focus')
  const png=async(color,n)=>{
    const c=document.createElement('canvas')
    c.width=c.height=n
    const ctx=c.getContext('2d')
    ctx.fillStyle=color;ctx.fillRect(0,0,n,n)
    return new File([await new Promise(resolve=>c.toBlob(resolve))],'sample.png',{type:'image/png'})
  }
  readImage(await png('#488ABA',320))
  await waitFor(()=>$('#aim .sourcePhoto'))
  const img=$('#aim .sourcePhoto'),cta=$('[data-act=takeColor]')
  const key=()=>img.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
  key()
  ok(candidate==='#488ABA'&&!cta.disabled&&document.activeElement===img,'initial reading')
  const bounds=()=>[img,$('#lens'),$('#ring'),cta,$('.read52 .colorLimit')].flatMap(el=>{
    const r=el.getBoundingClientRect()
    ok(r.width&&r.height,'visible element')
    return [r.x,r.y,r.width,r.height]
  })
  const modal=cta.closest('.popup'),limit=modal.querySelector('.colorLimit')
  const startScroll=modal.scrollTop,orig=bounds()
  const sameGeometry=msg=>{
    modal.scrollTop=startScroll
    ok(Math.abs(modal.scrollTop-startScroll)<1,'same scroll '+msg)
    ok(bounds().every((v,i)=>Math.abs(v-orig[i])<=2),'geometry '+msg)
  }
  function reachable(){
    cta.focus()
    cta.scrollIntoView({block:'nearest',behavior:'instant'})
    ok(document.activeElement===cta&&!cta.disabled&&cta.offsetHeight>=48,'CTA focus and size')
    ok(limit.textContent.includes('an toàn'),'warning text')
    const tray=modal.getBoundingClientRect()
    for(const el of [limit,cta]){
      const r=el.getBoundingClientRect(),x=r.left+r.width/2
      ok(r.top>=Math.max(tray.top,0)-.5&&r.bottom<=Math.min(innerHeight,tray.bottom)+.5&&
        [r.top+r.height/2,r.bottom-3].every(y=>el.contains(document.elementFromPoint(x,y))),
        'unreachable '+el.className+' '+[r.y,r.height,r.bottom,tray.bottom,modal.scrollTop])
    }
    return [startScroll,modal.scrollTop,cta.getBoundingClientRect().bottom,tray.bottom]
  }
  const position=reachable()
  for(const [file,msg] of [
    [{size:0},'không có dữ liệu'],[{size:16777217},'16 MB'],[{size:3,type:'text/plain'},'loại ảnh'],
    [new File(['invalid'],'bad.jpg',{type:'image/jpeg'}),'chưa mở được'],
    [await png('#777777',47),'quá nhỏ']
  ]){
    modal.querySelector('[data-act=uploadReal]').focus()
    readImage(file)
    await waitFor(()=>$('#observed.invalid')?.textContent.includes(msg))
    ok(!candidate&&cta.disabled&&$('#aim .sourcePhoto')===img,'stale result')
    sameGeometry(msg)
    cta.click()
    ok(!measurement&&!packages[index].result&&before===state(),'no write')
    img.focus();key();ok(candidate==='#488ABA'&&!cta.disabled,'retry')
    sameGeometry('retry');reachable()
  }
  readImage(await png('#A871AB',320))
  await waitFor(()=>$('#aim .sourcePhoto')!==img)
  ok(!candidate&&$('[data-act=takeColor]').disabled,'fresh ROI required')
  $('#aim .sourcePhoto').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
  ok(candidate==='#A871AB','new color')
  overlay.querySelector('[data-act=cancel]').click()
  ok(!candidate&&!measurement&&state()===before&&document.activeElement===opener,'cancel without save')
  // Leave the focused CTA for a trusted Enter through CDP.
  readImage(await png('#488ABA',320))
  await waitFor(()=>$('#aim .sourcePhoto'))
  return position
}
