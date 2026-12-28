const tones=['#becdc5','#9861b1','#d66a86','#e69446'],names=['Chưa đọc','Tím','Hồng san hô','Cam nhạt']
function hueFamily(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16))
 const max=Math.max(r,g,b),min=Math.min(r,g,b),range=max-min
 if(max<32)return 'Đen'
 if(range<14||range/max<.09)return min>225?'Trắng':'Xám'
 const h=((max===r?(g-b)/range:max===g?2+(b-r)/range:4+(r-g)/range)*60+360)%360
 if(h<15||h>=345)return min>110?'Hồng':'Đỏ'
 if(h<45)return max<165?'Nâu':'Cam'
 if(h<70)return 'Vàng'
 if(h<160)return 'Xanh lá'
 if(h<195)return 'Xanh ngọc'
 if(h<255)return 'Xanh dương'
 if(h<305)return 'Tím'
 return 'Hồng'
}
function extractColor(pixels){
 const channels=[[],[],[]]
 let white=0,black=0
 for(let j=0;j<pixels.length;j+=4){
  if(pixels[j+3]<240)continue
  if(Math.min(pixels[j],pixels[j+1],pixels[j+2])>244)white++
  if(Math.max(pixels[j],pixels[j+1],pixels[j+2])<25)black++
  for(let k=0;k<3;k++)channels[k].push(pixels[j+k])
 }
 const n=channels[0].length
 if(n<25||n<pixels.length*.20||white>n*.18||black>n*.18){
  if(n<25)return {reason:'count',error:'Quá ít điểm màu. Kéo vòng vào giữa ô hoặc đổi ảnh.'}
  if(n<pixels.length*.20)return {reason:'fraction',error:'Vùng này có phần trong suốt. Kéo vòng sang phần có màu.'}
  if(white>n*.18&&black>n*.18)return {reason:'both',error:'Có cả vùng rất sáng và rất tối. Chọn chỗ sáng đều hơn.'}
  if(white>n*.18)return {reason:'bright',error:'Vùng này rất sáng. Kéo vòng sang chỗ ít sáng hơn.'}
  return {reason:'dark',error:'Vùng này rất tối. Chọn chỗ sáng hơn hoặc chụp lại.'}
 }
 channels.forEach(a=>a.sort((a,b)=>a-b))
 if(channels.some(a=>a[Math.floor(n*.9)]-a[Math.floor(n*.1)]>55))return {reason:'spread',error:'Chỗ này có nhiều màu. Hãy chạm vào giữa ô đổi màu, tránh viền và chữ.'}
 return {hex:'#'+channels.map(a=>a[Math.floor(n/2)].toString(16).padStart(2,'0')).join('').toUpperCase()}
}
export {tones,names,hueFamily,extractColor}
