// Root product uses the device civil calendar. Test its existing dayNow and
// displayed observation time together at civil-midnight/year boundaries,
// without changing the clock, persisted observation, or V2's VN calendar.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../customer.js'),'utf8');
const calendar=source.match(/^const dayNow=.*$/m)?.[0];
const stamp=source.match(/^function readingStamp\(time\).*$/m)?.[0];
assert(calendar&&stamp,'actual root calendar/display functions');
const cases=[
 // Each pair is just before and at a civil midnight in one tested zone.
 ['2026-12-31T09:59:59.999Z','2026-12-31T10:00:00.000Z'], // Kiritimati
 ['2026-12-31T16:59:59.999Z','2026-12-31T17:00:00.000Z'], // Vietnam
 ['2026-12-31T23:59:59.999Z','2027-01-01T00:00:00.000Z'], // UTC
 ['2027-01-01T07:59:59.999Z','2027-01-01T08:00:00.000Z'], // Los Angeles
].flat();
const original=process.env.TZ;
try{
 for(const [tz,offset] of Object.entries({'UTC':0,'Asia/Ho_Chi_Minh':7,'America/Los_Angeles':-8,'Pacific/Kiritimati':14})){
  process.env.TZ=tz;
  for(const instant of cases){
   const t=Date.parse(instant);
   class FixedDate extends Date{constructor(...args){super(...(args.length?args:[t]))} static now(){return t}}
   const context=vm.createContext({Date:FixedDate});
   vm.runInContext(calendar+'\n'+stamp,context);
   // Compute an independent expected device civil day from explicit offset.
   const local=new Date(t+offset*3600000);
   const expectedDay=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate());
   assert.equal(vm.runInContext('dayNow()',context),expectedDay,tz+' '+instant);
   const display=vm.runInContext('readingStamp('+t+')',context);
   assert.equal(display,new Date(t).toLocaleString('vi-VN'),tz+' '+instant+' exact stamp');
   // vi-VN implementations can place date before or after time. Compare
   // actual date and time independently so the expectation is order-agnostic.
   const date=display.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
   const time=display.match(/(\d{1,2}):(\d{2}):(\d{2})/);
   assert(date&&time,display);
   assert.deepEqual(date.slice(1).map(Number),[local.getUTCDate(),local.getUTCMonth()+1,local.getUTCFullYear()],tz+' '+instant);
   assert.deepEqual(time.slice(1).map(Number),[local.getUTCHours(),local.getUTCMinutes(),local.getUTCSeconds()],tz+' '+instant);
  }
  console.log('Root device calendar + saved timestamp PASS',tz,cases.length,'boundary instants');
 }
}finally{if(original===undefined)delete process.env.TZ;else process.env.TZ=original}
