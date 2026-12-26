// Run from repo root. No browser data, timers or live records.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const today=Date.UTC(2026,11,26), dayms=86400000
const events={addEventListener(){}}
const api=runInNewContext(readFileSync('customer.js','utf8')+
 '\n;({remainingStorage,careDecision,timing,catalog})',
 {window:events,document:events,dayms,base:today,offset:s=>(Date.parse(s)-today)/dayms})
const receipt={type:0,storage:0,bought:'2026-12-23',exp:'2026-12-27'}
for(const type of [0,2]){
 const p={...receipt,type}
 const observed=[api.catalog[type][5],api.remainingStorage(p,today).value,api.careDecision(p,today).state,api.timing(p,today)]
 console.log(observed.join(' | '))
 if(type===0)assert.deepEqual(observed,['pork.cut','Đến mốc sớm · tối đa 1 ngày','Ưu tiên kiểm tra','Chưa đến mốc bảo quản khuyến nghị · Mua cách đây 3 ngày'])
 else assert.equal(observed[1],'Đã qua mốc bảo quản')
}
// A hypothetical interval for the reported ground-pork example, isolated to this VM.
api.catalog[2].splice(3,2,3,5)
const custom={...receipt,type:2}
assert.match(api.remainingStorage(custom,today).value,/Đến mốc sớm/)
assert.match(api.timing(custom,today),/^Chưa đến/)
console.log('R0a reproduced divergent early vs upper-bound messages')
