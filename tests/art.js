// Register every stable ID with deliberately unrelated descriptions in a disposable profile.
async function checkArt(registerAll){
 const expected='pork beef pork-ground beef-ground chicken salmon fish shrimp squid pork beef meat seafood poultry egg-chicken egg-duck eggs bread pastry bakery other unknown'.split(' ')
 const code=k=>'FL-71AC00'+String(k).padStart(2,'0')
 const check=(ok,msg)=>{if(!ok)throw Error('FL04 '+msg)}
 const tap=async act=>{(panel.firstChild||document).querySelector('[data-act="'+act+'"]').click();await writeTask}
 const images=new Set()
 function inspect(el,k){
  check(el&&el.dataset.dish===expected[k],'dish '+k)
  const css=getComputedStyle(el),src=css.backgroundImage.slice(5,-2)
  check(css.backgroundSize==='cover'&&el.offsetHeight>0&&el.offsetWidth>0&&document.body.scrollWidth<=innerWidth,'size '+k+' '+innerWidth)
  check(src.startsWith('data:image/webp;')||src.endsWith('/dish-'+expected[k]+'.webp'),'source '+k)
  images.add(src)
 }
 check(catalog.length===expected.length,'catalog length')
 for(const k of expected.keys()){
  // Keep repeated real history navigation below the browser flood limit.
  await new Promise(r=>setTimeout(r,300))
  const id=code(k)
  go('FL-71AB0000')
  $('#foodGroup').value=groupIds[catalog[k][2]];$('#foodGroup').onchange()
  $('#which').value=k;$('#which').onchange()
  inspect($('#cover'),k)
  if(expected[k]==='squid')check($('#description').placeholder.includes('mực'),'squid example')
  if(registerAll){
   go(id)
   $('#foodGroup').value=groupIds[catalog[k][2]];$('#foodGroup').onchange()
   $('#which').value=k;$('#which').onchange();$('#description').value='Không suy từ tên món'
   $('#paper').requestSubmit();await tap('bind')
   inspect($('.picture .food'),k)
   await tap('manual');await tap('pick1');await tap('confirm');await tap('seal')
  }
  go('my')
  const i=packages.findIndex(p=>p.code===id)
  check(i>=0,'saved '+id)
  inspect($('[data-item="'+i+'"] .thumb'),k)
  await tap('p'+i);inspect($('.detail16 .picture .food'),k)
  go(id);check(mode==='saved'&&packages[index].type===k,'reopen '+id)
  inspect($('.picture .food'),k)
 }
 check(images.size===20,'distinct sources')
 await Promise.all([...images].map(async src=>{
  const im=new Image();im.src=src;await im.decode()
  check(im.naturalWidth===im.naturalHeight&&im.naturalWidth>=290,'decode')
 }))
 return '22 dishes OK'
}
