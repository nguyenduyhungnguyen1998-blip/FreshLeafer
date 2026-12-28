// Generated from v2/parse.mjs by tools/generate-quick-parser.py; do not edit.
const quickParse=(()=>{
// All suggestions come from a small vocabulary, numeric conversions or a civil date.
// Unknown dishes stay free text in the regular form. Never echo arbitrary fragments.
const dishes=['thịt heo xay','thịt lợn xay','thịt lợn băm','thịt heo băm','thịt ba chỉ',
 'ba chỉ','ba rọi','thịt nạc','thịt bò','thịt gà','thịt heo','thịt lợn','cá hồi','cá lóc',
 'cá thu','cá rô','cá basa','cá trích','tôm sú','tôm','trứng gà','trứng','đậu hũ','rau muống']
const digits=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín']
const number=digits.slice(1).join('|')
const amount=new RegExp('(?<![\\p{L}\\d.,+/-])((?:'+number+')(?: trăm)?|nửa|\\d+(?:[.,]\\d+)?) *(ki lô gam|ki lô|kg|kí|ký|cân|lạng|gam|gram|g)( rưỡi)?(?![\\p{L}\\d])','gu')
const dish=new RegExp('(?<!\\p{L})('+dishes.join('|')+')(?!\\p{L})','gu')
function grams(m){
 const [,n,u,half]=m
 const scale=/^(g|gam|gram)$/.test(u)?1:u==='lạng'?100:1000
 const value=n==='nửa' ? 0.5:/^\d/.test(n)?Number(n.replace(',','.')):digits.indexOf(n.split(' ')[0])*(n.endsWith(' trăm')?100:1)
 // Decimal digits beyond the unit resolution must not round into a valid gram.
 const fraction=n.split(/[.,]/)[1]?.replace(/0+$/,'')||''
 if(fraction.length>Math.log10(scale))return ''
 const g=Math.round((value+(half ? 0.5:0))*scale)
 if(!Number.isSafeInteger(g)||g<1||g>999999||half&&(n==='nửa'||/[.,]/.test(n)))return ''
 return String(g)
}
const days={'hôm nay':0,'sáng nay':0,'hôm qua':1,'hôm kia':2}
function offset(today,n){
 const d=new Date(today+'T00:00:00Z')
 d.setUTCDate(d.getUTCDate()-n)
 return d.toISOString().slice(0,10)
}
const limit=240
const tooLong='Câu quá dài. Chỉ nhập một gói dưới 240 ký tự.'
function propose(raw,today){
 const fields={}, hints=[]
 const stop=message=>({fields:{},hints:[message],blocked:true})
 if(typeof raw!=='string'||raw.length>=limit)return stop(tooLong)
 const s=raw.normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/gu,' ').trim()
 if(!s)return stop('Nhập vài thông tin về một gói trước nhé.')
 if(/hủy|huỷ|không lưu|bỏ qua/.test(s))return stop('Chưa thay đổi gì. Chọn Hủy để bỏ câu vừa nhập.')
 if(/mất mạng/.test(s))return stop('Nếu mất mạng, hãy chờ kết nối lại.')
 if(/[<>{}\p{Cf}]|https?:|mã|kích hoạt|qr|d1-|(?:^|[^a-z0-9])(?:[a-z0-9]{4}[- ]?){2}[a-z0-9]{4}(?![a-z0-9])/u.test(s))
  return stop('Chỉ ghi thông tin món. Mã kích hoạt có ô riêng bên dưới.')
 if(/rã đông|hạn dùng|hạn đến|còn tươi|dùng trước|ăn được|an toàn|chất lượng|đổi nhà|sang nhà|gia đình|nhà mẹ|thêm món|màu|giấy|còn ngon|hsd|hạn sử dụng|hết hạn|xóa|xoá/.test(s))
  return stop('Chỉ ghi tên và thông tin của một gói. Hạn trên bao bì điền riêng.')
 const names=[...s.matchAll(dish)]
 const many='Mỗi giấy dùng cho một gói. Chọn một gói rồi nhập lại nhé.'
 if(names.length>1||/mỗi thứ|mỗi loại|(?:hai|ba|[2-9]) (?:gói|túi|món)|[;]| và | cùng | cộng | hoặc | \+ /.test(s))return stop(many)
 // Count dish-like clauses without guessing the name of an unfamiliar food.
 const clauses=s.split(/(?<!\d),|,(?!\d)|[.!](?!\d)/u).map(c=>c.trim())
 const foodClauses=clauses.filter(c=>c.search(dish)>=0||/(?:^| )(?:cá|thịt|rau|củ|đậu|trứng|tôm|mực|gà|vịt|bò)(?: |$)/u.test(c))
 if(foodClauses.length>1)return stop(many)
 const combo=/ với /.test(s)
 if(combo&&!/^(nửa|một|\d+) (cân|ký|kí|kg) với (một|\d+) lạng /.test(s))return stop(many)
 if(/không mua|chưa mua|đừng|không phải/.test(s))return stop('Hãy ghi lại món và thông tin bạn muốn dùng.')
 if(names.length){
  const name=names[0][1].replace(/^thịt heo xay$/,'heo xay')
  fields.name=name[0].toUpperCase()+name.slice(1)
 }else hints.push('Điền tên món ở ô Món gì nếu còn trống.')
 const weights=[...s.matchAll(amount)]
 const corrected=weights.length===2&&/à không[ ,]+$/.test(s.slice(0,weights[1].index))
 const extra=s.replace(amount,' ').replace(/hôm \d+ tháng \d+/g,' ')
 const negated=weights.some(m=>/(không|chưa|đừng|không phải|tầm|khoảng|âm|hơn|gần|đến|dưới|trên|từ|ít nhất|mười|trăm|mươi|lẻ|[-+])\s*$/.test(s.slice(0,m.index)))
 const unitless=negated||/\d|quả|trái|chiếc|miếng|vỉ|chai|con |gói |khoảng |hơn |gần |không đến |không đủ |không \d|mười |mươi |rưỡi|(?:^| )trăm | mươi | mười |[-/]\s*\d/.test(extra)
 if(!unitless&&!combo&&(weights.length===1||corrected)){
  const g=grams(weights.at(-1))
  if(g)fields.grams=g
  if(corrected)hints.push('Bạn vừa sửa khối lượng. Kiểm tra lại số gam nhé.')
 }
 if(!fields.grams&&(unitless||weights.length||combo))hints.push('Chưa rõ khối lượng. Chỉ điền số gam khi biết, không cần đổi từ số lượng.')
 const dates=[...s.matchAll(/hôm nay|sáng nay|hôm qua|hôm kia/g)]
 const gift=/cho(?: |$)|tặng|biếu|nhận|được gửi/.test(s)
 if(gift)hints.push('Ngày được cho có thể khác ngày mua. Ô ngày mua để trống.')
 else if(dates.length===1&&!/hay |nhỉ|nhớ|không|chắc|có lẽ|hình như|mai|dự định|tính mua|sẽ mua|chưa|mới lấy|mang về|cất|rã|[?]|túi|giống|bên cạnh|tháng|ngày|[0-9][/:-]|lúc |hôm qua nữa|đã để|nấu|giao|bỏ vào/.test(s)&&
   (!s.includes('để')||dates[0].index<s.indexOf('để'))&&
   (/mua/.test(s)||weights.length&&names.length&&/hôm (qua|kia) ở (siêu thị|chợ)/.test(s)))
  fields.bought=offset(today,days[dates[0][0]])
 else if(dates.length||/hôm|tháng|ngày|chiều|sáng|tối|\d[/:-]\d/.test(s))hints.push('Chưa rõ ngày mua. Bạn có thể để trống.')
 const shops=[...s.matchAll(/siêu thị|chợ/g)]
 const purchase=clauses.find(c=>
  !/không|chưa|hay |nhớ|chắc|định|sẽ |mai |ngang|gần |mang |ghé |đi qua|[?]/.test(c)&&
  /(?:^| )(?:mua (?:ở |tại )?|(?:mua .*|hôm qua|hôm kia|hôm nay) (?:ở|tại) )(?:chợ|siêu thị)(?= |$)/.test(c))
 if(purchase&&!gift){
  if(shops.length===1)fields.shop=shops[0][0]
  else if(shops.length===2&&/^ủa (siêu thị|chợ) mới đúng$/.test(clauses.at(-1))){
   fields.shop=shops[1][0];hints.push('Kiểm tra lại nơi mua vừa sửa.')
  }
 }
 if(shops.length&&!fields.shop)hints.push('Chưa rõ nơi mua.')
 // Require a present placement in its own clause. A source or plan is not a location.
 const places=new Set()
 for(const clause of clauses){
  if(/không chỉ/.test(clause))continue
  for(const part of clause.split(/(?:^| )chỉ /)){
   const location=part.replace(/(?:hôm qua|hôm kia|hôm nay) (?:ở|tại) (?:siêu thị|chợ) (?=để )/,'')
   if(/không|chưa|đừng|hay |nhớ|chắc|định|từng|trước|sẽ |mai|lát |sau|hôm qua|hôm kia|[?]|lấy|từ |khỏi|ra |tránh|đã |chuyển|muốn|mang|đem|nhận|cho |có lẽ|có thể|gửi|dự tính|sắp/.test(location))continue
   const c=location.replace(dish,' ').replace(amount,' ').replace(/\s+/g,' ').trim()
   const m=c.match(/^(?:(?:hiện|hiện tại|bây giờ) )?(?:đang )?(?:(?:để|bỏ|cất) (?:vào |ở )?|ở )?(ngăn mát|mát|ngăn đông|đông|tủ đông|ngoài tủ|nhiệt độ phòng)(?: hôm nay)?$/)
   if(m&&(!/^(mát|đông)$/.test(m[1])||c.includes('để ')))
    places.add(m[1].includes('mát')?'cool':m[1].includes('đông')?'frozen':'room')
  }
 }
 if(places.size===1)fields.place=[...places][0]
 else if(/đông|mát|tủ|nhiệt độ/.test(s))hints.push('Chọn nơi đang để món nếu biết.')
 return {fields,hints,blocked:false}
}

return Object.freeze({limit,tooLong,propose})
})();
