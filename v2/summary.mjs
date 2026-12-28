// A calendar day is an integer here. No host-local midnight or parsed date strings.
const vn=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});
const ms=86400000;
export function printed(value){
 const m=typeof value==='string'&&/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
 if(!m)return null;
 const [,d,month,y]=m.map(Number);
 if(!y)return null;
 const date=new Date(0);
 date.setUTCFullYear(y,month-1,d);
 return date.getUTCFullYear()===y&&date.getUTCMonth()===month-1&&date.getUTCDate()===d ? date.getTime()/ms : null;
}
export const vnDay=(now=new Date())=>printed(vn.format(now));
export const formatDay=n=>vn.format(new Date(n*ms));
export function expiryNote(value,day){
 const n=printed(value);
 if(n===null)return '';
 return n<day?'Đã qua hạn':n===day?'Hạn hôm nay':n===day+1?'Hạn ngày mai':'';
}
export function overview(rows,day=vnDay()){
 const locations={cool:0,frozen:0,room:0,other:0,'':0};
 const days=Array.from({length:7},(_,i)=>({date:formatDay(day+i),count:0}));
 let missing=0,past=0,later=0;
 for(const row of rows){
  locations[Object.hasOwn(locations,row.place)?row.place:'']++;
  const n=printed(row.expiry);
  if(n===null)missing++;
  else if(n<day)past++;
  else if(n>=day+7)later++;
  else days[n-day].count++;
 }
 return {total:rows.length,locations,days,missing,past,later};
}
const colors={cool:'#0DA581',frozen:'#568CDF',room:'#DB9742',other:'#9473C9','':'#A8B5C6'};
export function charts(summary,places){
 const {total,locations,days,missing,past,later}=summary;
 let edge=0;
 const stops=[],legend=[];
 for(const [k,n] of Object.entries(locations)){
  if(!n)continue;
  const start=edge;
  edge+=100*n/total;
  stops.push(colors[k]+' '+start+'% '+edge+'%');
  legend.push(`<li><i style="background:${colors[k]}"></i>${places[k]}<b>${n} gói</b><span>${Math.round(100*n/total)}%</span></li>`);
 }
 const max=Math.max(2,...days.map(d=>d.count));
 const columns=days.map(({date,count})=>`<li><div style="--amount:${100*count/max}%"><b>${count}</b><i></i></div><span>${date.slice(0,5)}</span><span class="sr">/${date.slice(-4)}</span></li>`).join('');
 return `<section><h2>Nơi cất thực phẩm</h2><p>Toàn tủ · ${total} gói</p>
 <div class="distribution"><div class="donut" aria-hidden="true" style="background:${total?'conic-gradient('+stops.join(',')+')':'#e2e8f0'}"><div><b>${total}</b>gói</div></div>
 ${total?'<ul class="legend">'+legend.join('')+'</ul>':'<p>Chưa có gói nào</p>'}</div></section>
 <section><h2>Hạn trên bao bì</h2><p>Toàn tủ · 7 ngày từ ${days[0].date}</p>
 <ol class="bars" aria-label="Số gói đến hạn theo ngày">${columns}</ol>
 <p class="balance">${past} đã qua hạn · ${later} sau 7 ngày · ${missing} chưa ghi hạn</p></section>`;
}
