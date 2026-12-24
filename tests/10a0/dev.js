// Input generator. No model output is used to select strata or targets.
const counts10=[96,144,144,120,120,96,144,120,96,120]
const palette10=i=>[50+i*37%160,51+i*71%157,53+i*83%155]
const disks10=[3,8,16,35].map(r=>{
  let n=0
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r)n++
  return n
})
function hue10(i){
  if(i>=120)return [[30,31,30],[31,32,31],[225,225,225],[226,226,226],
    [100,113,100],[100,114,100],[200,183,183],[200,182,182],
    [164,90,40],[165,90,40],[200,110,110],[200,111,111]][i%12]
  const h=([15,45,70,160,195,255,305,345][Math.floor(i/15)]+
    [-6,-2,-1,-.5,-.1,0,.1,.5,1,2,6,-3,3,-.25,.25][i%15])/60
  return [5,3,1].map(n=>Math.round(210-160*Math.max(0,Math.min(1,2-Math.abs((n+h)%6-2)))))
}
function expected10(arr){
  const valid=arr.filter(p=>(p[3]??255)>=240),n=valid.length
  if(n<25)return 'count'
  if(n*5<arr.length*4)return 'fraction'
  const white=valid.filter(p=>p.slice(0,3).every(v=>v>=245)).length*100>18*n
  const black=valid.filter(p=>p.slice(0,3).every(v=>v<=24)).length*100>18*n
  if(white||black)return white&&black?'both':white?'bright':'dark'
  for(let j=0;j<3;j++){
    const s=valid.map(p=>p[j]).sort((a,b)=>a-b)
    if(s[Math.floor(n*9/10)]-s[Math.floor(n/10)]>55)return 'spread'
  }
  return 'pass'
}
async function dev10(f,i){
  const seed=10000*(f.charCodeAt(0)-64)+i
  let state=seed
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
  let raw=palette10(i%24),ref=null,arr,label='V',kind='',reason='',edge=false
  const tri=[[178,128,128],[128,178,128],[128,128,178]]
  if(f==='A'){
    raw=palette10(i>>2);arr=list(disks10[i%4],()=>raw)
  }else if(f==='B'){
    kind=['gauss','impulse','ramp','shadow'][i%4]
    arr=list(401,j=>{
      const a=i%4===1&&rand()<.025?70:i%4===2?20*(j/400-.5):i%4===3?-6*j/400:0
      return raw.map(x=>Math.round(x+a+(i%4===0?Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand())*4:0)))
    })
  }else if(f==='C'||f==='D'){
    const m=i% (f==='C'?6:5)
    const [u,v]=f==='C'?[[95,5],[85,15],[75,25],[65,35],[55,45],[50,50]][m]:
      [[80,10],[60,20],[40,35],[34,33],[33,33]][m]
    label=(f==='C'?'VVUURR':'VURRR')[m]
    const shift=i%3,delta=Math.floor(i/(f==='C'?6:5))%8-4
    const colors=tri.map(c=>c.map(x=>x+delta))
    raw=colors[shift];kind=u+'/'+v
    arr=list(u===33?99:100,j=>colors[(shift+(j<u?0:j<u+v?1:2))%3])
    for(let j=arr.length-1;j>0;j--){let k=Math.floor(rand()*(j+1));[arr[j],arr[k]]=[arr[k],arr[j]]}
  }else if(f==='E'){
    const n=[0,5,9,10,11,17,18,19,30,40][i%10],mode=Math.floor(i/10)%3
    const x=i<60?245:244,y=i<60?24:25
    raw=[120+i%11,126+i%17,123+i%23]
    arr=list(100,j=>j<n&&mode!==1?[x,x,x]:j<(mode===2?2*n:n)&&mode!==0?[y,y,y]:raw)
  }else if(f==='F'){
    const m=i%12,n=[24,25,26,100,100,100,100,100,100,100,100,100][m]
    const good=[24,25,26,79,80,81,100,100,100,24,79,100][m]
    const alpha=[239,240,241][Math.floor(i/12)%3]
    arr=list(n,j=>[...(m>=6&&m<=8&&j<25?[raw[0]+54+m-6,raw[1],raw[2]]:
      m>=9&&j<20?[255,255,255]:raw),j>=good?239:m===11?alpha:240+(i%2)])
  }else if(f==='G'){
    raw=hue10(i);edge=i>=120||![0,10,11,12].includes(i%15);arr=list(121,()=>raw)
  }else{
    const src=document.createElement('canvas');src.width=src.height=128
    const ctx=src.getContext('2d'),fmt=['png','webp','jpeg','jpeg','jpeg','jpeg'][i%6]
    const q=[1,.9,.95,.85,.65,.4][i%6]
    raw=palette10(f==='H'?Math.floor(i/6):Math.floor(i/4))
    function fill(c,x,y,w,h){ctx.fillStyle='rgb('+c.join(',')+')';ctx.fillRect(x,y,w,h)}
    fill(raw,0,0,128,128)
    let x=64,y=64,r=12,canvas=src
    if(f==='I'){
      kind=['crop','rotate','resize','edge'][i%4]
      fill([15,20,33],0,0,128,128);fill(raw,0,0,56,56)
      canvas=document.createElement('canvas');canvas.width=canvas.height=[48,128,192,128][i%4]
      const a=canvas.getContext('2d')
      if(kind==='rotate'){a.translate(128,0);a.rotate(Math.PI/2)}
      if(kind==='crop')a.drawImage(src,4,4,48,48,0,0,48,48)
      else a.drawImage(src,0,0,canvas.width,canvas.height)
      ;[x,y]=[[24,24],[103,24],[36,36],[12,12]][i%4]
    }else{
      kind=fmt+q
      if(f==='J'){
        label='VRU'[i%3];const shift=Math.floor(i/3)%3, offset=Math.floor(i/9)-6
        raw=tri[shift].map(x=>x+offset)
        for(let j=0;j<128;j++)fill(raw.map(v=>v+Math.round((j-64)/4)),j,0,1,128)
        fill(tri[(shift+1)%3].map(x=>x+offset),[75,64,69][i%3],0,64,128)
        fill(i%2?[245,245,245]:[24,24,24],53,60+i%8,2,3)
        kind='jpeg'+[.65,.85,.95][Math.floor(i/3)%3]
      }
      const image=new Image()
      image.src=src.toDataURL('image/'+(f==='J'?'jpeg':fmt),f==='J'?Number(kind.slice(4)):q)
      if(!image.src.startsWith('data:image/'+kind.split(/[0-9]/)[0]))throw Error(kind)
      await image.decode();ctx.drawImage(image,0,0)
    }
    const a=canvas.getContext('2d'),data=a.getImageData(x-r,y-r,2*r+1,2*r+1).data
    arr=[]
    for(let dy=-r,k=0;dy<=r;dy++)for(let dx=-r;dx<=r;dx++,k+=4)
      if(dx*dx+dy*dy<=r*r)arr.push(Array.from(data.subarray(k,k+3)))
    if(f==='I'&&arr.some(p=>p.some((v,j)=>v!==raw[j])))throw Error('mapping '+i)
    const patch=a.getImageData(x-1,y-1,3,3).data
    ref=[0,1,2].map(j=>Math.round(list(9,k=>patch[k*4+j]).reduce((a,b)=>a+b)/9))
  }
  if(f==='E'||f==='F'){
    reason=expected10(arr);label=reason==='pass'?'V':'R'
  }
  const bytes=Uint8ClampedArray.from(arr.flatMap(p=>p.length===4?p:[...p,255]))
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return {id:f+i,seed,label,kind,edge,reason,raw,ref:ref||raw,bytes,
    sha:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
}
