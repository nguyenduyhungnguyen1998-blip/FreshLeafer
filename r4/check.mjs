import assert from 'node:assert/strict'
import {propose} from './parse.mjs'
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
