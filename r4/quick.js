import {limit,propose,tooLong} from './parse.mjs'

// Sibling of #entry. No named controls, draft, proof, session or transport access.
export function quickEntry(form,today,labels,places,current){
 const box=document.createElement('section')
 box.id='quick'
 box.innerHTML=`<button type="button" id="expand" aria-expanded="false" aria-controls="compose">Nói hoặc gõ vài thông tin</button>
 <div id="compose" hidden>
  <label for="phrase">Thông tin một gói</label>
  <textarea id="phrase" rows="3" placeholder="Ví dụ: Hôm nay mua ba lạng tôm, để ngăn mát" autocomplete="off" spellcheck="false" aria-describedby="dictation"></textarea>
  <p id="dictation">Có thể dùng mic trên bàn phím nếu có. Nhập mã kích hoạt ở ô riêng.</p>
  <button type="button" id="suggest">Điền thông tin</button>
  <div id="proposals"></div>
  <button type="button" id="cancelQuick" class="text">Hủy</button>
 </div><div id="quickStatus" role="status" tabindex="-1"></div>`
 form.before(box)
 const $=s=>box.querySelector(s)
 const open=$('#expand'),panel=$('#compose'),input=$('#phrase'),out=$('#proposals'),status=$('#quickStatus')
 input.maxLength=limit
 const active=()=>box.isConnected&&current()&&!document.hidden&&navigator.onLine&&!panel.hidden
 const focus=el=>{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
 function reset(){
  for(const el of out.querySelectorAll('input,select'))el.value=''
  out.replaceChildren()
 }
 function close(){
  reset();input.value='';panel.hidden=true;status.textContent=''
  open.setAttribute('aria-expanded','false')
 }
 function cancel(){
  close();focus(open)
 }
 function network(){
  close()
  open.disabled=!navigator.onLine
  if(open.disabled)status.textContent='Kết nối lại để nhập nhanh.'
 }
 network()
 open.onclick=()=>{
  if(!panel.hidden)return cancel()
  if(!current()||!navigator.onLine||document.hidden||!box.isConnected)return
  status.textContent='';panel.hidden=false
  open.setAttribute('aria-expanded','true');focus(input)
 }
 $('#cancelQuick').onclick=cancel
 function escape(e){
  if(e.key==='Escape'&&!e.isComposing&&!panel.hidden){
   e.preventDefault();e.stopImmediatePropagation();cancel()
  }
 }
 // Native maxlength may already have discarded a second dish.
 function capped(){
  if(input.value.length<limit)return false
  reset();status.textContent=tooLong
  return true
 }
 input.oninput=()=>{reset();status.textContent='';capped()}
 // Refuse a truncated paste, which could otherwise hide a second package.
 input.onpaste=e=>{
  const size=input.value.length-input.selectionEnd+input.selectionStart
  if(size+e.clipboardData.getData('text').length>=limit){
   e.preventDefault();reset();input.value=''
   status.textContent=tooLong
  }
 }
 function add(parent,tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
 }
 $('#suggest').onclick=()=>{
  if(!active()||capped())return
  reset();status.textContent=''
  const day=today()
  const {fields,hints,blocked}=propose(input.value,day)
  const entries=Object.entries(fields)
  const available=entries.filter(([key])=>!form.elements[key].value)
  const heading=add(out,'strong',blocked?'Kiểm tra câu vừa nhập':available.length?'Xem lại gợi ý':'Chưa có ô nào để điền')
  heading.tabIndex=-1
  if(entries.length>available.length)add(out,'p','Giữ nguyên các ô bạn đã điền.')
  for(const hint of hints)add(out,'p',hint)
  if(!available.length)return focus(heading)
  const grid=add(out,'div','')
  grid.className='formgrid'
  const controls=available.map(([key,value])=>{
   const label=add(grid,'label',labels[key])
   const el=add(label,key==='place'?'select':'input','')
   el.dataset.field=key;el.autocomplete='off'
   if(key==='place'){
    for(const [v,title] of Object.entries(places))el.add(new Option(title,v))
   }else{
    el.maxLength=64
    if(key==='bought'){
    el.type='date';el.max=day
    const date=add(label,'small','')
    el.oninput=()=>{date.textContent=el.value.split('-').reverse().join('/') }
   }
    if(key==='grams'){el.inputMode='numeric';el.pattern='[1-9][0-9]{0,5}'}
   }
   el.value=value
   if(key==='bought')el.oninput()
   return el
  })
  const apply=add(out,'button','Áp dụng vào ô trống')
  apply.type='button';apply.id='applyQuick';apply.className='primary'
  apply.onclick=()=>{
   if(!active()||!out.contains(apply)||capped())return
   if(fields.bought&&day!==today()){
    reset();status.textContent='Đã sang ngày mới. Hãy kiểm tra lại ngày mua.';return focus(input)
   }
   for(const el of controls)if(!el.reportValidity())return
   const changed=[]
   for(const el of controls){
    const target=form.elements[el.dataset.field]
    if(!target.value&&el.value.trim()){
     target.value=el.value.trim();changed.push(target)
    }
   }
   close()
   if(changed.length){
    if(changed.some(el=>el.closest('details')))form.querySelector('details').open=true
    form.dispatchEvent(new Event('input'))
   }
   status.textContent=changed.length?'Đã điền '+changed.length+' ô. Bạn có thể sửa trước khi xem lại phiếu.':'Giữ nguyên các ô trên phiếu.'
   focus(status)
  }
  focus(heading)
 }
 const life=new AbortController(), opts={signal:life.signal}
 document.addEventListener('keydown',escape,{capture:true,...opts})
 window.addEventListener('offline',network,opts)
 window.addEventListener('online',network,opts)
 // Discard the isolated utterance before the existing focus fence.
 window.addEventListener('blur',close,opts)
 return ()=>{life.abort();close();box.remove()}
}
