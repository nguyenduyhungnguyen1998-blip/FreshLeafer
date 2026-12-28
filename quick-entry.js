// Optional local text-to-fields assistance. Nothing here binds, seals,
// guesses a storage condition or persists a phrase or a proposal.
const quickEntries=new WeakMap()
const quickPlaceLabels=Object.freeze({cool:'Ngăn mát',frozen:'Ngăn đông',room:'Nhiệt độ phòng'})
const quickShopValues=Object.freeze({'chợ':'market','siêu thị':'supermarket'})
function quickEntryPlan(result,s,today){
 const entries=[],notes=[]
 if(result.blocked)return {entries,notes,blocked:true}
 const f=result.fields
 // Do not apply even a plausible weight to a different manually chosen
 // food. Unknown taxonomy is allowed, with explicit review; a named
 // existing choice must match exactly rather than being reclassified.
 const normal=value=>value.normalize('NFC').trim().toLocaleLowerCase('vi')
 const unclassified=s.which===String(unknownFood)&&s.foodGroup==='other'
 if(f.name&&(!unclassified&&normal(catalog[+s.which]?.[0]||'')!==normal(f.name)||s.description&&normal(s.description)!==normal(f.name)))
  return {entries,notes,blocked:true,message:'Tên gợi ý: '+f.name+'. Kiểm tra lại món đang chọn hoặc nhập riêng khối lượng, ngày và nơi mua.'}
 const add=(key,value,label,display=value)=>entries.push({key,value,label,display})
 const blank=(key)=>s[key]===''&&!s.badInput[key]
 const filled=(key,label)=>notes.push('Giữ nguyên '+label+' đã nhập.')
 if(f.name){
  if(!blank('description'))filled('description','mô tả')
  else if(unclassified&&f.name.length<=60)add('description',f.name,'Mô tả món')
  else notes.push('Tên gợi ý: '+f.name+'. Chọn nhóm và loại món phù hợp, rồi ghi mô tả nếu cần.')
 }
 if(f.grams){
  if(!/^\d+$/.test(f.grams)||!Number.isSafeInteger(+f.grams)||+f.grams<1||+f.grams>99999)notes.push('Khối lượng: chọn từ 1 đến 99.999 g.')
  else if(blank('grams'))add('grams',f.grams,'Khối lượng',f.grams+' g')
  else filled('grams','khối lượng')
 }
 if(f.bought){
  if(!blank('buy'))filled('buy','ngày mua')
  else if(!validDay(f.bought)||f.bought>today||s.buyMax&&f.bought>s.buyMax||s.badInput.expire||s.expire&&(!validDay(s.expire)||s.expire<f.bought))notes.push('Kiểm tra ngày mua và hạn trên bao bì ở các ô bên dưới.')
  else add('buy',f.bought,'Ngày mua',dayText(f.bought))
 }
 if(f.shop&&Object.prototype.hasOwnProperty.call(quickShopValues,f.shop)){
  if(s.placeKind==='unknown'&&!s.place.trim())add('placeKind',quickShopValues[f.shop],'Nơi mua',f.shop==='chợ'?'Chợ':'Siêu thị')
  else notes.push('Giữ nguyên nơi mua đã nhập.')
 }
 if(f.place&&Object.prototype.hasOwnProperty.call(quickPlaceLabels,f.place))notes.push('Bạn nhắc đến '+quickPlaceLabels[f.place].toLocaleLowerCase('vi')+'. Chọn điều kiện bảo quản ở phần bên dưới.')
 return {entries,notes,blocked:false}
}
function clearQuickEntry(){
 const form=document.querySelector('#paper')
 if(form)quickEntries.get(form)?.clear()
}
function mountQuickEntry(form){
 if(typeof quickParse==='undefined'||!form||!personal||!tagPattern.test(tag)||state()!==tag)return
 const code=tag,host=form.closest('article'),pack=host?.parentElement?.querySelector('.pack')
 if(!host||!pack||quickEntries.has(form))return
 const fields=['description','grams','buy','expire','placeKind','place','condition','foodGroup','which']
 const snapshot=()=>{
  const s={badInput:{},buyMax:form.querySelector('#buy').max}
  for(const key of fields){const el=form.querySelector('#'+key);s[key]=el.value;s.badInput[key]=!!el.validity.badInput}
  return s
 }
 const eligible=()=>{
  if(!form.isConnected||document.querySelector('#paper')!==form||!personal||tag!==code||state()!==code||conflict||drafts[code]?.conflict||registry[code]||usedCodes.has(code)||overlay.firstChild||!durable)return false
  try{return localStorage.getItem(prefix+code)===null}catch{return false}
 }
 if(!eligible())return
 const button=document.createElement('button')
 button.type='button';button.className='quickEntryToggle';button.textContent='Nhập nhanh'
 button.setAttribute('aria-label','Nhập nhanh bằng một câu');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','quickEntry')
 pack.appendChild(button);pack.classList.add('hasQuickEntry')
 const panel=document.createElement('section')
 panel.id='quickEntry';panel.className='quickEntry';panel.hidden=true
 panel.setAttribute('aria-labelledby','quickTitle')
 // All markup below is static. Suggestions are inserted using textContent.
 panel.innerHTML='<h3 id="quickTitle">Nhập nhanh thông tin món</h3><label for="quickText">Gõ hoặc dùng mic trên bàn phím</label><textarea id="quickText" rows="3" autocomplete="off" autocapitalize="sentences" aria-describedby="quickHelp quickStatus" placeholder="Ví dụ: Mua 3 lạng thịt heo ở chợ sáng nay"></textarea><p id="quickHelp">Ghi tên món, khối lượng, ngày hoặc nơi mua của một gói.</p><div class="quickActions"><button type="button" class="quickReview outline" disabled>Xem gợi ý</button><button type="button" class="quickCancel textbtn">Hủy</button></div><p id="quickStatus" role="status" aria-live="polite"></p><div class="quickResult" hidden><h4>Kiểm tra trước khi điền</h4><dl class="quickValues"></dl><ul class="quickNotes"></ul><button type="button" class="quickApply mainbutton" disabled>Điền vào ô trống</button></div>'
 form.before(panel)
 const find=selector=>panel.querySelector(selector),input=find('#quickText'),status=find('#quickStatus'),review=find('.quickReview'),apply=find('.quickApply'),result=find('.quickResult'),values=find('.quickValues'),notes=find('.quickNotes')
 let prepared=null,composing=false
 const invalidate=()=>{
  prepared=null;result.hidden=true;values.replaceChildren();notes.replaceChildren();apply.disabled=true;status.textContent=''
  review.disabled=composing||!input.value.trim()||input.value.length>=quickParse.limit
  if(!composing&&input.value.length>=quickParse.limit)status.textContent=quickParse.tooLong
 }
 const clear=()=>{
  composing=false;input.value='';invalidate();panel.hidden=true;button.setAttribute('aria-expanded','false')
  if(conflict||drafts[code]?.conflict||registry[code]||usedCodes.has(code))button.disabled=true
 }
 quickEntries.set(form,{clear})
 button.addEventListener('click',()=>{
  if(!eligible()){clear();return}
  if(!panel.hidden){clear();return}
  panel.hidden=false;button.setAttribute('aria-expanded','true');invalidate();input.focus()
 })
 find('.quickCancel').addEventListener('click',()=>{clear();button.focus({preventScroll:true})})
 input.addEventListener('compositionstart',()=>{composing=true;invalidate()})
 input.addEventListener('compositionend',()=>{composing=false;invalidate()})
 input.addEventListener('input',invalidate)
 // The textarea and all buttons live outside #paper; Enter adds a newline,
 // including native keyboard dictation and IME, never submits #paper.
 input.addEventListener('keydown',event=>{if(event.key==='Enter')event.stopPropagation()})
 form.addEventListener('input',clear)
 form.addEventListener('change',clear)
 const append=(parent,tag,text)=>{
  const el=document.createElement(tag);el.textContent=text;parent.appendChild(el)
 }
 review.addEventListener('click',()=>{
  if(composing||review.disabled||!eligible()){invalidate();return}
  const today=iso(dayNow()),s=snapshot(),raw=input.value
  const parsed=quickParse.propose(raw,today),plan=quickEntryPlan(parsed,s,today)
  invalidate()
  if(plan.blocked){
   // The parser's text is fixed vocabulary, never a copied fragment. Its
   // activation-code hint belongs to V2; here the QR is already selected.
   status.textContent=plan.message||(parsed.hints[0]?.includes('Mã kích hoạt')?'Chỉ nhập thông tin món. Mã giấy thử nằm trên phiếu.':parsed.hints[0]||'Nhập thông tin của một gói.')
   return
  }
  result.hidden=false
  for(const item of plan.entries){append(values,'dt',item.label);append(values,'dd',item.display)}
  const suggestions=parsed.hints.map(h=>h.includes('ô Món gì')?'Chọn nhóm, loại hoặc ghi mô tả ở các ô bên dưới.':h)
  for(const hint of new Set([...plan.notes,...suggestions]))append(notes,'li',hint)
  if(!plan.entries.length){status.textContent='Bạn có thể tiếp tục điền các ô bên dưới.';return}
  status.textContent='Chọn đúng nhóm và loại thực phẩm ở phần bên dưới.'
  prepared={today,signature:JSON.stringify(s),raw,entries:plan.entries}
  apply.disabled=false
 })
 apply.addEventListener('click',()=>{
  if(!eligible()){clear();return}
  if(composing||!prepared||apply.disabled||input.value!==prepared.raw||iso(dayNow())!==prepared.today||JSON.stringify(snapshot())!==prepared.signature){
   invalidate();status.textContent='Thông tin đã thay đổi. Xem lại gợi ý trước khi điền.';return
  }
  // All four candidates were reviewed against the exact form/day snapshot.
  // The guards above also reject stale proposals before a storage event runs.
  const selected=prepared.entries
  for(const {key,value} of selected)form.querySelector('#'+key).value=value
  if(selected.some(({key})=>key==='description'||key==='grams'))form.querySelector('.extra').open=true
  const first=form.querySelector('#'+selected[0].key)
  clear()
  changedPaper() // Only confirmed field values join the existing local draft.
  first.focus({preventScroll:true})
 })
}
// BFCache/navigation and another tab's same-code update must never retain raw
// text. The existing conflict machinery still decides whether a form can save.
window.addEventListener('pagehide',clearQuickEntry)
window.addEventListener('popstate',clearQuickEntry)
window.addEventListener('hashchange',clearQuickEntry)
window.addEventListener('storage',event=>{
 const form=document.querySelector('#paper')
 if(form&&(event.key===null||event.key===prefix+tag))clearQuickEntry()
})
