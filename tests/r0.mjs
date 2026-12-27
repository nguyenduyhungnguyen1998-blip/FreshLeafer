// Execute actual production functions without a DOM, clock reads or storage.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const events={addEventListener(){},querySelector(){},getElementById(){}}
const api=runInNewContext(['dashboard.js','reader.js','customer.js','camera.js'].map(f=>readFileSync(f,'utf8')).join('\n')+
 '\n;({remainingStorage,careDecision,timing,decisionView,vnDay,colorView,parseLabel})',
 {window:events,document:events,dayms:86400000,URL,location:new URL('https://example.invalid/')})
const day='2026-12-26'
const receipt=Object.freeze({type:0,storage:0,bought:'2026-12-23',exp:'2026-12-27'})
const view=(fields={},options={})=>api.decisionView({...receipt,...fields},{day,continuous:true,...options})
const expected=[
 [{},{},'review','2026-12-26'],
 [{type:2},{},'review','2026-12-24'],
 [{type:2},{interval:[3,5]},'review','2026-12-26'],
 [{type:5,bought:'2026-12-25'},{},'monitor','2026-12-27'],
 [{bought:'2026-12-25'},{},'monitor','2026-12-27'],
 [{exp:null},{},'review','2026-12-26'],
 [{exp:'2026-12-26'},{},'label','2026-12-26'],
 [{exp:'2026-12-24'},{},'label','2026-12-24'],
 [{bought:'2026-12-28',exp:'2026-12-27'},{},'verify',null],
 [{bought:'2026-12-27',exp:null},{},'verify',null],
 [{bought:null},{},'verify',null],
 [{bought:'2026-11-31'},{},'verify',null],
 [{bought:'2025-02-29'},{},'verify',null],
 [{exp:'invalid'},{},'verify',null],
 [{type:21},{},'verify',null],
 [{type:99},{},'verify',null],
 [{storage:4},{},'verify',null],
 [{storage:null},{},'verify',null],
 [{storage:1},{},'frozen',null],
 [{storage:2},{},'urgent',null],
 [{storage:3},{},'thawed',null],
 [{},{continuous:null},'verify',null],
 [{},{continuous:false},'verify',null],
 [{},{day:null},'verify',null],
 [{},{day:'2026-02-30'},'verify',null],
 [{bought:'2024-02-27',exp:null},{day:'2024-02-29'},'monitor','2024-03-01'],
 [{bought:'2026-12-30',exp:null},{day:'2027-01-02'},'review','2027-01-02'],
 [{bought:'2026-04-29',exp:null},{day:'2026-05-01'},'monitor','2026-05-02'],
 [{},{context:'sample'},'example',null]
]
for(const interval of [null,[],[5,3],[-1,2],[1.5,3],[1,Infinity],[1,2,3]])expected.push([{}, {interval},'verify',null])
for(const [fields,options,priority,date] of expected){
 const v=view(fields,options)
 assert.equal(v.priority,priority,JSON.stringify([fields,options]))
 assert.equal(v.date,date)
 if(v.date&&v.labelDate)assert(v.date<=v.labelDate)
 if(date===null)assert(!/\d+ ngày/.test(v.value))
}
for(const type of [0,2])for(const opts of [{},{continuous:null},{continuous:false}]){
 const v=api.decisionView({...receipt,type},{day,...opts})
 assert.deepEqual([v.priority,v.early,v.late,v.date,v.source,v.reference],['verify',null,null,null,null,''])
 assert(v.missing.includes('coldChain')&&!v.cooking&&v.sourceURL)
 assert.equal(v.action,'Kiểm tra việc giữ lạnh và hạn trên bao bì.')
 assert.equal(v.labelDate,receipt.exp)
 const due=api.decisionView({...receipt,type},{day:receipt.exp,...opts})
 assert.deepEqual([due.priority,due.source,due.date],['label','label',receipt.exp])
}
const d=view()
assert.deepEqual([d.early,d.late,d.capped,d.expiry],['2026-12-26','2026-12-28',true,1])
assert.equal(view({bought:'2026-12-25'}).source,'label')
assert.equal(view({type:2}).reference,'Đã qua thời gian bảo quản khuyến nghị')
assert.equal(view({}, {interval:[3,5]}).reference,'Đã đến mốc sớm')
assert.equal(view({type:2},{interval:[3,5]}).reference,d.reference)
assert.equal(view({storage:1}).purchaseDate,view({storage:0}).purchaseDate)
assert.equal(view({exp:'2026-12-22'}).priority,'label')
assert(view({exp:'2026-12-22'}).missing.includes('dates'))
assert.equal(api.timing(receipt,Date.parse(day),true),d.reference)
assert.match(d.reference,/Đã đến mốc sớm/)
assert.equal(api.careDecision(receipt,Date.parse(day),true).action,d.action)
assert.equal(api.remainingStorage(receipt,Date.parse(day),true).value,'Đến mốc sớm · tối đa 1 ngày')
for(const [instant,want] of [['2026-12-25T16:59:59.999Z','2026-12-25'],['2026-12-25T17:00:00Z',day],['2026-12-31T17:00:00Z','2027-01-01']]){
 assert.equal(api.vnDay(Date.parse(instant)),want)
}
for(const manual of [true,false,undefined,null,1,'true']){
 const result=Object.freeze({hex:'#a871aB',manual})
 const observed=api.colorView('personal',result)
 assert.equal(observed.source,manual===true?'manual':manual===false?'photo':'unknown')
 assert.equal(observed.quality,'unknown')
 const {observed:actual,...rest}=view({result},{observed})
 const {observed:none,...same}=d
 assert.deepEqual(rest,same)
 assert.equal(actual.hex,'#A871AB')
 assert.equal(result.hex,'#a871aB')
}
for(let k=1;k<=8;k++){
 const code='FL-8348000'+k
 for(const raw of [code,'https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/#'+code,
  'https://nguyenduyhungnguyen1998-blip.github.io/FreshLeafer/index.html#'+code])assert.equal(api.parseLabel(raw),code)
}
console.log('R0 decision table',expected.length,'dates / cold chain, source invariance, VN rollover, 8 printed IDs × 3 forms OK')
