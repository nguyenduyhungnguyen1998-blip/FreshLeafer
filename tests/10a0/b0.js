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
 if(n<25||n<pixels.length*.20||white>n*.18||black>n*.18)return {error:'Chỗ này quá sáng, quá tối hoặc không rõ màu. Kéo vòng sang chỗ khác hoặc đổi ảnh.'}
 channels.forEach(a=>a.sort((a,b)=>a-b))
 if(channels.some(a=>a[Math.floor(n*.9)]-a[Math.floor(n*.1)]>55))return {error:'Chỗ này có nhiều màu. Hãy chạm vào giữa ô đổi màu, tránh viền và chữ.'}
 return {hex:'#'+channels.map(a=>a[Math.floor(n/2)].toString(16).padStart(2,'0')).join('').toUpperCase()}
}
