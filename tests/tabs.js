// Two independent documents sharing the same origin and real localStorage.
async function checkTabs(){
 const frame=document.createElement('iframe')
 document.body.append(frame)
 const loaded=new Promise(r=>frame.onload=r)
 const code='FL-AC710011',key=prefix+code
 frame.src='/#'+code
 await loaded
 const other=frame.contentWindow,read=()=>JSON.parse(localStorage.getItem(key))
 const run=js=>other.eval(js)
 const assert=(v,name)=>{if(!v)throw Error('FL46 '+name)}
 const wait=async fn=>{for(let n=0;n<100;n++){if(fn())return;await new Promise(r=>setTimeout(r,25))}throw Error('FL46 sync')}
 const tap=async (w,a)=>{const b=w.document.querySelector('[data-act="'+a+'"]');assert(b,a);b.click();await w.eval('writeTask')}
 const A=a=>tap(window,a),B=a=>tap(other,a)
 const conflict=()=>run("!!$('.tabConflict')")
 const reopen=()=>run("go('"+code+"')")
 try{
  go(code)
  run("$('#description').value='Giữ lại';$('#placeKind').value='shop';$('#place').value='Quầy B';$('#grams').value=351;changedPaper()")
  await B('help')
  $('#paper').requestSubmit();await A('bind')
  await wait(conflict)
  assert(run("!!$('.guide')&&!!$('#paper .tabConflict')"),'warning survives guide')
  await B('cancel');await wait(()=>!run("guideURL"))
  assert(run("$('#description').value==='Giữ lại'&&$('#place').value==='Quầy B'&&$('#placeKind').value==='shop'&&$('#grams').value==='351'"),'preserve form')
  run("$('#paper').requestSubmit()")
  assert(run("$('[data-act=bind]').disabled"),'no stale submit')
  await B('bind')
  assert(read().description===''&&conflict(),'reject duplicate')
  await B('discardLocal');reopen()
  await B('metadata');run("$('#meta-slot').value='Kệ B';$('#meta-source').value='Chợ B';$('#meta-kind').value='market';$('#meta-title').value='Canh'")
  await A('metadata');$('#meta-title').value='Cá';await A('applyMeta')
  await wait(conflict)
  assert(run("$('[data-act=applyMeta]').disabled"),'no stale metadata save')
  await B('applyMeta')
  assert(run("$('#meta-title').value==='Canh'&&$('#meta-slot').value==='Kệ B'&&$('#meta-source').value==='Chợ B'&&$('#meta-kind').value==='market'")&&read().fields.title==='Cá','preserve modal')
  await B('discardLocal');reopen()
  for(const [tap,n] of [[A,1],[B,2]]){await tap('manual');await tap('pick'+n);await tap('confirm')}
  await Promise.all([A('seal'),B('seal')])
  const winner=read()
  assert([tones[1],tones[2]].includes(winner.result.hex)&&winner.fields.title==='Cá','one winner')
  await wait(()=>conflict()||!!$('.tabConflict'))
  assert(JSON.stringify(read())===JSON.stringify(winner),'seal once')
  go(code);reopen()
  await B('removeOne')
  await A('metadata');$('#meta-title').value='Cá mới';await A('applyMeta')
  await wait(conflict);await B('deleteOne')
  assert(read().fields.title==='Cá mới'&&read().result.hex===winner.result.hex,'stale delete')
  await B('discardLocal');reopen();await B('metadata')
  run("$('#meta-title').value='Chưa lưu'")
  await A('removeOne');await A('deleteOne')
  await wait(conflict);await B('applyMeta')
  assert(read().deleted&&run("$('#meta-title').value==='Chưa lưu'"),'no resurrection')
  const next='FL-AC710012'
  go(next);$('#paper').requestSubmit();await A('bind')
  run("go('"+next+"')");await B('metadata')
  await A('removeOne');await A('deleteOne');await wait(conflict);await B('applyMeta')
  assert(!localStorage.getItem(prefix+next),'no resurrection before seal')
  // A parked draft stays recoverable, even if the same code is registered elsewhere.
  const parked='FL-AC710013',second='FL-AC710014'
  run("go('"+parked+"');$('#description').value='Nháp buổi sáng';changedPaper()")
  await B('draft')
  go(parked);$('#description').value='Phiếu buổi chiều';changedPaper()
  $('#paper').requestSubmit();await A('bind')
  await wait(()=>run("!!$('.draftBox button')&&$('.draftBox').textContent.includes('Cần xem lại')"))
  assert(run("drafts['"+parked+"'].conflict&&drafts['"+parked+"'].description==='Nháp buổi sáng'"),'parked draft survives')
  run("go('"+second+"');$('#description').value='Món thứ hai';changedPaper()")
  assert(run("JSON.parse(sessionStorage.getItem(draftKey))['"+parked+"'].description==='Nháp buổi sáng'"),'parked draft persisted')
  await B('draft');await B('link:'+parked)
  assert(run("$('#description').value==='Nháp buổi sáng'&&!!$('.tabConflict')"),'recover original note')
  run("$('#paper').requestSubmit()")
  assert(run("$('[data-act=bind]').disabled"),'parked draft cannot overwrite')
  await B('discardLocal')
  assert(JSON.parse(localStorage.getItem(prefix+parked)).description==='Phiếu buổi chiều','winning record intact')
  // The shelf stays unchanged behind help, then refreshes and retains its filters.
  go(next);$('#paper').requestSubmit();await A('bind')
  run("go('my')")
  const labels=run("all('#rows button').map(b=>b.getAttribute('aria-label'))")
  assert(labels.some(n=>n.includes(parked)&&n.includes('Phiếu buổi chiều'))&&labels.some(n=>n.includes(next))&&new Set(labels).size===labels.length,'unique receipt names')
  run("$('#q').value='buổi chiều';$('#q').dispatchEvent(new Event('input'))")
  await B('help')
  // An iframe shares the parent's joint browser history. Remove the unsealed
  // record via storage, without navigating the parent after B opens help.
  // Actual deletion via the UI is exercised above and in independent tabs.
  localStorage.removeItem(prefix+parked)
  await wait(()=>run('shelfRefreshPending'))
  assert(run("!!$('.guide')&&$('#q').value==='buổi chiều'"),'help stays open')
  await B('cancel');await wait(()=>!run('guideURL'))
  assert(run("!shelfRefreshPending&&$('#q').value==='buổi chiều'&&$('#count').textContent.startsWith('0 /')"),'shelf refreshed with query')
  return 'tabs OK'
 }finally{frame.remove();for(const id of ['FL-AC710011','FL-AC710012','FL-AC710013','FL-AC710014'])localStorage.removeItem(prefix+id)}
}
