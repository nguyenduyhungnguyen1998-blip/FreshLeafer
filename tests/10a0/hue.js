// Paired secondary probe for all G swatches. Does not change V/R/U or model ranking.
// "edge" is the design stratum before quantization, including neutral controls.
async function huePairs10(b0){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),data=[]
  for(let i=0;i<144;i++){
    const input=await dev10('G',i)
    const hex=b0(input.bytes).hex,baseName=hueFamily(hex)
    for(const q of [.95,.85,.65,.4]){
      ctx.fillStyle=hex;ctx.fillRect(0,0,64,64)
      const img=new Image()
      img.src=canvas.toDataURL('image/jpeg',q)
      await img.decode();ctx.drawImage(img,0,0)
      const bytes=ctx.getImageData(25,25,11,11).data
      const answers=models10(b0).map(m=>m(bytes).hex||null)
      if(!answers.every(v=>v===answers[0]))throw Error('unexpected uniform delta '+i)
      const after=answers[0]
      data.push({id:input.id,q,edge:input.edge,hex,baseName,after,name:after?hueFamily(after):null})
    }
  }
  return data
}
