import assert from 'node:assert/strict';
import {printed,vnDay,formatDay,overview,charts,expiryNote} from '../v2/summary.mjs';
for(const tz of ['UTC','America/Los_Angeles','Asia/Ho_Chi_Minh','Pacific/Kiritimati']){
 process.env.TZ=tz;
 const d=vnDay(new Date('2026-12-31T16:59:59.999Z'));
 assert.equal(formatDay(d),'31/12/2026');
 assert.equal(vnDay(new Date('2026-12-31T17:00:00Z')),d+1);
 assert.equal(printed('31/12/2026'),d);
 assert.equal(formatDay(printed('29/02/2024')+1),'01/03/2024');
 for(const v of [null,undefined,0,'','31/04/2026','29/02/2025','01/13/2025','00/12/2026','1/2/2026','2026-12-31','01/01/0000',' 01/01/2027','01/01/2027x'])assert.equal(printed(v),null);
 assert.deepEqual([-1,0,1,2].map(i=>expiryNote(formatDay(d+i),d)),['Đã qua hạn','Hạn hôm nay','Hạn ngày mai','']);
 assert.equal(expiryNote('',d),'');
 const empty=overview([],d);
 assert.equal(empty.total,0);
 assert.ok(!/NaN|Infinity|undefined/.test(charts(empty,{})));
 const inputs=[-1,0,1,1,6,7,null].map((i,j)=>({expiry:i===null?'':formatDay(d+i),place:['room','cool','frozen','other','unknown','','cool'][j]}));
 const s=overview(inputs,d);
 assert.deepEqual(s.locations,{cool:2,frozen:1,room:1,other:1,'':2});
 assert.deepEqual(s.days.map(x=>x.count),[1,2,0,0,0,0,1]);
 assert.equal(s.days[6].date,'06/01/2027');
 assert.deepEqual([s.past,s.later,s.missing],[1,1,1]);
 assert.equal(s.days.reduce((a,x)=>a+x.count,0)+s.missing+s.past+s.later,s.total);
 assert.equal(Object.values(s.locations).reduce((a,x)=>a+x),s.total);
 console.log('V5 calendar, buckets, empty, rollover PASS',tz);
}
