// Original 91 R4 fixture cases retained from r4/check.mjs at ec05d5995e3f040d85788e7a3576c8196945ff01 (blob e52887ca59051dee1d3dc75e64ab6e85e1b5461c).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {propose as modulePropose} from '../v2/parse.mjs'
const parserSource=readFileSync(new URL('../v2/parse.mjs',import.meta.url),'utf8')
const wrapper=readFileSync(new URL('../quick-parse.js',import.meta.url),'utf8')
assert.equal(wrapper,'// Generated from v2/parse.mjs by tools/generate-quick-parser.py; do not edit.\nconst quickParse=(()=>{\n'+parserSource.replace(/export /g,'')+'\nreturn Object.freeze({limit,tooLong,propose})\n})();\n','generated parser exact canonical source')
const quickParse=runInNewContext(wrapper+'\nquickParse')
function propose(raw,today){
 const actual=JSON.parse(JSON.stringify(quickParse.propose(raw,today)))
 assert.deepEqual(actual,modulePropose(raw,today),'root/V2 parser parity')
 return actual
}
const day='2026-12-28'
const fixtures=[
 ['sáng nay mua ba lạng thịt heo xay ở chợ, bỏ ngăn mát','Heo xay|300|cool|2026-12-28|chợ'],
 ['nửa ký thịt ba chỉ hôm qua ở siêu thị để đông','Thịt ba chỉ|500|frozen|2026-12-27|siêu thị'],
 ['mua hai trăm gram tôm sú lúc chiều, để ngăn mát','Tôm sú|200|cool',/ngày mua/],
 ['cá lóc một ký, mua hôm kia ở chợ','Cá lóc|1000||2026-12-26|chợ'],
 ['thịt lợn băm hai lạng, nhà ngoại cho hôm nay','Thịt lợn băm|200',/được cho/],
 ['ba rọi nửa cân để ngăn đông','Ba rọi|500|frozen'],
 ['nửa kí thịt bò, để mát, không nhớ mua hôm nào','Thịt bò|500|cool',/ngày mua/],
 ['hôm nay mua trứng, mười quả','Trứng|||2026-12-28',/số lượng/],
 ['thịt gà, 0,75 ký','Thịt gà|750'],
 ['một ký rưỡi cá thu','Cá thu|1500'],
 ['tôm 300, mua ở chợ','Tôm||||chợ',/khối lượng/],
 ['mua hai ký... à không, nửa ký thịt bò','Thịt bò|500',/vừa sửa/],
 ['hôm nay hay hôm qua nhỉ, thịt heo xay','Heo xay',/ngày mua/],
 ['không để đông, chỉ để ngăn mát','||cool'],
 ['mua từ hôm 12 tháng 5, để tủ lạnh','',/ngày mua.*nơi đang/],
 ['thịt heo với cá rô, mỗi thứ nửa ký',null,/một gói/],
 ['nửa ký thịt nạc cái túi hôm qua giống cái bên cạnh','Thịt nạc|500',/ngày mua/],
 ['đã rã đông nửa gói để nấu',null],
 ['màu giấy xanh rồi, chắc còn ngon',null],
 ['đổi nhà sang nhà mẹ rồi thêm thịt heo',null],
 ['400g tôm, mua siêu thị, ủa chợ mới đúng','Tôm|400|||chợ',/vừa sửa/],
 ['nửa cân với một lạng thịt heo','Thịt heo',/khối lượng/],
 ['hủy, không lưu gì hết',null,/Hủy/],
 ['mất mạng, thịt bò hai lạng, ngăn mát',null]
]
const extra=[
 ['không chỉ để đông',''],['không 200g',''],['mười hai lạng',''],['1.001kg','|1001'],
 ['hôm nay nửa ký tôm','Tôm|500'],['nửa ký thịt bò để mát hôm nay','Thịt bò|500|cool'],
 ['mua hôm qua?',''],['tôm được cho','Tôm'],['ngăn đông?',''],['hôm nay sẽ mua tôm','Tôm'],
 ['không để đông',''],['chưa để ngăn mát',''],['không để đông chỉ để ngăn mát','||cool'],
 ['TÔM SÚ 0.25KG'.normalize('NFD'),'Tôm sú|250'],['1g cá hồi','Cá hồi|1'],
 ['999999g','|999999'],['1000000g',''],['0g',''],['-3g',''],['2.5g',''],['1/2 kg',''],
 ['mua hôm qua, tôm và cá lóc',null],['hôm nay được tặng cá hồi','Cá hồi'],
 ['cá hồi 1kg, 2kg','Cá hồi'],['mua tôm 12/5','Tôm'],['để tủ lạnh',''],
 ['đậu hũ để ngoài tủ','Đậu hũ||room'],['ngăn đông hay ngăn mát',''],
 ['tôm <img onerror=alert(1)>',null],['a'.repeat(241),null],['cá hồi\u202e',null],
 ['tôm '+ 'A'.repeat(12),null],['mã kích hoạt',null],['D1-abc',null],['',null],
 ['tôm, HSD hôm kia',null],['không mua thịt gà',null],['bánh tráng 350g','|350']
]
for(const [i,[text,out,hint]] of [...fixtures,...extra].entries()){
 const {fields,hints,blocked}=propose(text,day)
 const expected=Object.fromEntries((out||'').split('|').map((v,i)=>[['name','grams','place','bought','shop'][i],v]).filter(([,v])=>v))
 assert.deepEqual(fields,expected,'fields '+(i+1))
 assert.equal(blocked,out===null,'blocked '+(i+1))
 if(hint)assert.match(hints.join(' '),hint)
}
for(const [d,y] of [['2024-03-01','2024-02-29'],['2027-01-01','2026-12-31']])
 assert.equal(propose('mua hôm qua',d).fields.bought,y)
console.log('PASS',fixtures.length,'specified text cases +',extra.length,'variants + 2 date edges')

const p1=[
 ['tôm 300g, mai để ngăn đông',{name:'Tôm',grams:'300'}],
 ['tôm 300g, lấy từ ngăn đông',{name:'Tôm',grams:'300'}],
 ['mới lấy từ tủ đông',{}],
 ['thịt bò 500g, không mang ra chợ',{name:'Thịt bò',grams:'500'}],
 ['đi ngang siêu thị',{}],
 ['mua tôm hôm qua ở nhà, gần chợ',{name:'Tôm',bought:'2026-12-27'}],
 ['thịt bò, 1.5 kg rưỡi',{name:'Thịt bò'}],
 ['cá trắm, tôm 300g',null],
 ['tôm 300g, thịt vịt',null],
 ['tôm 300g, rau cải',null],
 ['tôm 300g, chưa rõ ngày mua, để ngăn mát',{name:'Tôm',grams:'300',place:'cool'}],
 ['cá hồi, nhận hôm nay ở chợ',{name:'Cá hồi'}],
 ['được cho tôm ở siêu thị',{name:'Tôm'}],
 ['ngày mai mua ở chợ',{}],
 ['đã từng để ngăn đông',{}],
 ['không để đông, chưa rõ ngăn mát',{}],
 ['lấy ra khỏi ngăn mát',{}],
 ['để ngăn đông hay ngăn mát',{}],
 ['để ngăn đông, để mát',{}],
 ['hôm qua ở siêu thị',{shop:'siêu thị'}],
 ['đang để ngăn đông',{place:'frozen'}],
 ['tôm 300g, mai sẽ để mát',{name:'Tôm',grams:'300'}],
 ['tôm, 0,5 ký rưỡi',{name:'Tôm'}],
 ['rau dền, cá trắm',null],
 ['Tôm 300g'.padEnd(239),{name:'Tôm',grams:'300'}],
 ['Tôm 300g'.padEnd(240),null],
 ['Tôm 300g'.padEnd(249)+'thịt vịt',null]
]
for(const [i,[phrase,expected]] of p1.entries()){
 const result=propose(phrase,day)
 assert.deepEqual(result.fields,expected||{},'P1 '+(i+1))
 assert.equal(result.blocked,expected===null,'P1 '+(i+1))
 if(i>=7&&i<=9)assert.match(result.hints[0],/một gói/)
}
console.log('PASS P1',p1.length,'including 10 QA cases')


// Independently test the real root adapter's constrained field plan with the
// actual root catalog/date validator, not an approximation of the mapping.
const customer=readFileSync(new URL('../customer.js',import.meta.url),'utf8')
const entry=readFileSync(new URL('../quick-entry.js',import.meta.url),'utf8')
const plan=runInNewContext(customer.slice(0,customer.indexOf('const usedCodes='))+'\n'+entry+'\nquickEntryPlan',{window:{addEventListener(){}}})
const blank={description:'',grams:'',buy:'',expire:'',placeKind:'unknown',place:'',condition:'4',foodGroup:'other',which:'21',buyMax:day,badInput:{}}
function selected(raw,s=blank,today=day){
 const result=plan(propose(raw,today),s,today)
 return {blocked:result.blocked,fields:Object.fromEntries(result.entries.map(e=>[e.key,e.value])),notes:Array.from(result.notes)}
}
assert.deepEqual(selected('sáng nay mua ba lạng thịt heo xay ở chợ, bỏ ngăn mát').fields,{description:'Heo xay',grams:'300',buy:day,placeKind:'market'})
assert.match(selected('đang để ngăn đông').notes[0],/Chọn điều kiện bảo quản/)
assert.deepEqual(selected('đang để ngăn đông').fields,{})
assert.deepEqual(selected('99999g').fields,{grams:'99999'})
assert.deepEqual(selected('100000g').fields,{})
assert.deepEqual(selected('mua hôm qua',{...blank,expire:'2026-12-26'}).fields,{})
assert.deepEqual(selected('mua hôm qua',{...blank,expire:'2026-12-27'}).fields,{buy:'2026-12-27'})
assert.deepEqual(selected('mua hôm nay',{...blank,buyMax:'2026-12-27'}).fields,{})
assert.deepEqual(selected('mua hôm qua',{...blank,badInput:{expire:true}}).fields,{})
assert.deepEqual(selected('300g',{...blank,badInput:{grams:true}}).fields,{})
assert.deepEqual(selected('300g',{...blank,grams:'350'}).fields,{})
assert.deepEqual(selected('mua ở chợ',{...blank,placeKind:'supermarket'}).fields,{})
const namedPurchase={...blank,place:'Chợ Bến Thành'}
assert.deepEqual(selected('mua ở siêu thị',namedPurchase).fields,{})
assert(selected('mua ở siêu thị',namedPurchase).notes.includes('Giữ nguyên nơi mua đã nhập.'))
assert.deepEqual(selected('300g',namedPurchase).fields,{grams:'300'})
assert(!selected('300g',namedPurchase).notes.includes('Giữ nguyên nơi mua đã nhập.'))
assert.deepEqual(selected('mua ở siêu thị',{...blank,place:'  '}).fields,{placeKind:'supermarket'})
const manual={...blank,description:'Thịt bò',grams:'350',buy:'2026-12-26',placeKind:'supermarket',place:'Tên cửa hàng',condition:'1'}
assert.deepEqual(selected('thịt bò 500g, mua hôm qua ở chợ',manual).fields,{})
assert.equal(selected('tôm 300g',manual).blocked,true)
const meat={...blank,foodGroup:'meat',which:'0'}
assert.equal(selected('tôm 300g',meat).blocked,true)
assert.equal(selected('thịt heo 300g',meat).blocked,true) // no guessing exact taxonomy
const poultry={...blank,foodGroup:'poultry',which:'4'}
assert.deepEqual(selected('thịt gà 300g',poultry).fields,{grams:'300'})
assert.deepEqual(selected('300g',meat).fields,{grams:'300'})
assert.equal(selected('tôm HSD hôm kia').blocked,true)
assert.equal(selected('Tôm 300g'.padEnd(239)).blocked,false)
assert.equal(selected('Tôm 300g'.padEnd(240)).blocked,true)
assert.equal(selected('Tôm 300g'.padEnd(257)).blocked,true)
const future=plan({blocked:false,fields:{bought:'2026-12-29'}},blank,day)
assert.equal(future.entries.length,0)
assert.equal(plan({blocked:false,fields:{bought:'2026-02-30'}},blank,day).entries.length,0)
console.log('PASS root quick-entry policy: empty-only fields, exact package metadata, conflicting name, safe dates and weights, no storage inference')
