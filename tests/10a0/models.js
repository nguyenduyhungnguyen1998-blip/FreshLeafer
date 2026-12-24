// v1. Inject only into an isolated test page. All distances here are squared sRGB bytes.
function models10(baseline) {
  const rgb = hex => hex.slice(1).match(/../g).map(s=>parseInt(s,16))
  const hex = p => '#'+p.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()
  const d = (a,b) => (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
  function closest(points,score) {
    let best, min=Infinity
    for(const p of points){
      const value=score(p)
      if(value<min){min=value;best=p}
    }
    return best // deterministic first occurrence in scan order
  }
  const retry=()=>({error:'Chọn lại giữa ô màu, tránh viền và chữ.'})
  function run(k,bytes){
    const b=baseline(bytes)
    if(!k||b.error)return b
    const median=rgb(b.hex), pts=[]
    for(let j=0;j<bytes.length;j+=4)
      if(bytes[j+3]>=240)pts.push([bytes[j],bytes[j+1],bytes[j+2]])
    const n=pts.length
    if(k===1)return {hex:hex(closest(pts,p=>d(p,median)))}
    if(k===2){
      const m=Math.min(64,n)
      const sample=Array.from({length:m},(_,i)=>pts[Math.floor((i+.5)*n/m)])
      return {hex:hex(closest(sample,p=>sample.reduce((s,q)=>s+Math.sqrt(d(p,q)),0)))}
    }
    if(k===4){
      // Minimum support for the existing median. No new color is emitted.
      let votes=0
      for(const p of pts)if(d(p,median)<=18**2)votes++
      return votes*5>=3*n?b:retry()
    }
    if(k!==3)throw Error('unknown model')
    // Greedy, at most four fixed radius clusters, stable ties, no random restarts.
    const groups=[]
    for(const p of pts){
      const g=closest(groups,g=>d(g.center,p))
      if(g&&d(g.center,p)<=24**2)g.items.push(p)
      else if(groups.length<4)groups.push({center:p,items:[p]})
    }
    const a=groups.sort((x,y)=>y.items.length-x.items.length)[0].items
    if(a.length*10<7*n)return retry()
    const mean=[0,1,2].map(c=>a.reduce((s,p)=>s+p[c],0)/a.length)
    if(a.reduce((s,p)=>s+d(p,mean),0)>a.length*16**2)return retry()
    return {hex:hex(closest(a,p=>d(p,mean)))}
  }
  return [0,1,2,3,4].map(k=>bytes=>run(k,bytes))
}
