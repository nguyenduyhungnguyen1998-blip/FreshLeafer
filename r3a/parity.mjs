// Execute actual production functions without a DOM, clock reads or storage.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const events={addEventListener(){},querySelector(){},getElementById(){}}
const api=runInNewContext(['dashboard.js','reader.js','customer.js','camera.js'].map(f=>readFileSync(f,'utf8')).join('\n')+
 '\n;({remainingStorage,careDecision,timing,decisionView,vnDay,colorView,parseLabel})',
 {window:events,document:events,dayms:86400000,URL,location:new URL('https://example.invalid/')})
import {taskFor} from './task.mjs'
const task=(item,day)=>taskFor(api.decisionView,item,day)
const empty={place:null,bought:null,expiry:null,observation:null}
const before=api.vnDay(Date.parse('2028-02-28T16:59:59Z'))
const after=api.vnDay(Date.parse('2028-02-28T17:00:00Z'))
assert.equal(before,'2028-02-28')
assert.equal(after,'2028-02-29')
assert.equal(task(empty,before).priority,1)
const bag={...empty,place:'frozen',expiry:after}
assert.equal(task(bag,before).priority,2)
assert.equal(task(bag,after).priority,0)
assert.equal(task(bag,'2028-03-01').expiry,-1)
assert.equal(task(bag,after).location,'Bạn ghi: Ngăn đông')
for (const source of ['manual','photo']){
  const observation={source,hex:'#9861B1'}
  assert.equal(task({...bag,observation},before).priority,3)
  assert.equal(task({...bag,observation,place:'room'},after).priority,0)
  assert.equal(task({...bag,observation,place:'room'},before).priority,1)
}
const {items,day,counts}=JSON.parse(readFileSync(0,'utf8'))
const rows=items.map(item=>{
  const row=task(item,day)
  assert.equal(row.priority,item.priority)
  assert.equal(row.observed,item.observation)
  assert.equal(row.labelDate,item.expiry)
  assert.equal(row.purchaseDate,item.bought)
  return row
})
for(const flag of ['label','storage','unread','saved']){
  assert.equal(rows.filter(r=>flag==='saved'?!r.unread:r[flag]).length,counts[flag])
}
console.log('PASS R0b VN midnight/leap, nulls, location, source, SQL priority & counts',rows.length)
