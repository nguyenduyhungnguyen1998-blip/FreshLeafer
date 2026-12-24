// Disposable profile only. Fixtures reflect the B5 persisted shapes, including a partial draft.
function checkLegacy(){
 const before=new Map()
 for(let k=0;k<9;k++){
  const code='FL-7B00000'+k
  const record={code,type:k,bought:'2026-01-01',exp:'2026-01-05',weight:350,storage:0,
   fields:{title:'Bữa tối '+k,source:'Sạp cũ '+k,slot:'Kệ trên'},
   result:{hex:'#A871AB',manual:false,time:1767302100000}}
  before.set(prefix+code,JSON.stringify(record))
 }
 const spent='FL-7BAAAAAA'
 before.set(prefix+spent,JSON.stringify({code:spent,deleted:true}))
 for(const [key,raw] of before)localStorage.setItem(key,raw)
 const old={code:'FL-7BBBBBBB',partial:true,type:7,storage:4,bought:'',exp:'',weight:'',fields:{source:'Quầy cá'}}
 sessionStorage.setItem(draftKey,JSON.stringify({[old.code]:old}))
 return 'seeded'
}
function verifyLegacy(){
 const check=(condition,message)=>{if(!condition)throw Error(message)}
 const expected=['pork.cut','beef.cut','pork.ground','beef.ground','chicken','salmon','fish.other','shrimp','squid']
 const groups=['meat','meat','meat','meat','poultry','seafood','seafood','seafood','seafood']
 go('my')
 check(JSON.stringify(sizes.slice(0,3))==='[4,4,1]','old counts')
 for(let k=0;k<9;k++){
  const code='FL-7B00000'+k,raw=localStorage.getItem(prefix+code)
  go(code)
  const p=packages[index]
  check(mode==='saved'&&!$('#paper')&&p.type===k&&p.foodId===expected[k]&&p.groupId===groups[k],'old mapping '+k)
  check(p.placeKind==='unknown'&&p.description===''&&p.fields.source==='Sạp cũ '+k&&p.fields.slot==='Kệ trên','old metadata '+k)
  check(p.result.hex==='#A871AB'&&p.result.time===1767302100000&&!p.result.manual&&p.exp==='2026-01-05'&&p.weight===350,'old result '+k)
  check(localStorage.getItem(prefix+code)===raw&&!('foodId' in JSON.parse(raw)),'read-only on open')
 }
 go('FL-7B000007');editLabel();$('#meta-kind').value='market';commitLabel()
 const edited=JSON.parse(localStorage.getItem(prefix+'FL-7B000007'))
 check(edited.type===7&&edited.foodId==='shrimp'&&edited.groupId==='seafood'&&edited.placeKind==='market'&&edited.fields.source==='Sạp cũ 7'&&edited.result.hex==='#A871AB'&&edited.fields.title==='Bữa tối 7','edit keeps B5 data')
 go('FL-7BAAAAAA');check(!$('#paper')&&main.textContent.includes('đã dùng'),'old tombstone')
 go('FL-7BBBBBBB');check($('#which').value==='7'&&$('#foodGroup').value==='seafood'&&$('#place').value==='Quầy cá'&&!$('#buy').value,'old partial draft')
 go('tu');check(foods.length===6&&!main.textContent.includes('Sạp cũ'),'sample isolation')
 return 'legacy OK'
}
