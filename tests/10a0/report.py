from bench import sync_playwright,js,here,os,json,Path,math
from color import verify,lab,de
from hashlib import sha256
from itertools import combinations

def digest(data):return sha256(data).hexdigest()
def rgb(s):return list(bytes.fromhex(s[1:]))
def diff(c,ref):return de(lab(rgb(c)),lab(ref))
def quant(a):return round(sorted(a)[math.ceil(.95*len(a))-1],4) if a else None
def ratio(n,m):
    if not m:return '—'
    p=n/m;z=1.96;h=1+z*z/m
    mid=(p+z*z/(2*m))/h
    w=z*math.sqrt((p*(1-p)+z*z/(4*m))/m)/h
    return f'{n}/{m} [{100*(mid-w):.1f},{100*(mid+w):.1f}]'
def capture():
    assert digest(js('b0.js').encode())=='d28b640fde29c9a40cb91d54e6f8ce233af511bbc6c31ad272367e2d457c9374'
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-gpu'])
        page=b.new_page()
        page.goto(Path('dist/Freshleaf-8B1b.html').resolve().as_uri())
        page.evaluate('window.frozen10=('+js('b0.js')+');void 0')
        page.evaluate(js('models.js')+'\n'+js('dev.js')+"""
        window.prepare10=async()=>{
          window.inputs10=[]
          for(let [j,n] of counts10.entries())for(let i=0;i<n;i++)
            inputs10.push(await dev10('ABCDEFGHIJ'[j],i))
          return inputs10.map(({bytes,...meta})=>meta)
        }
        window.measure10=()=>{
          const models=models10(frozen10)
          return inputs10.map(({bytes,raw,reason,id})=>{
            const name=x=>hueFamily('#'+x.map(v=>v.toString(16).padStart(2,'0')).join(''))
            const out=models.map(m=>m(bytes).hex||null)
            const live=extractColor(bytes)
            if((live.hex||null)!==out[0]||(!live.error&&!live.hex)||
              (reason&&(live.reason||'pass')!==reason))throw Error('runtime parity '+id)
            return [out,name(raw),out.map(c=>c?hueFamily(c):null)]
          })
        };void 0""")
        rows=page.evaluate('prepare10()')
        assert len(rows)==1200
        manifest=json.dumps(rows,sort_keys=True,separators=(',',':')).encode()
        Path('dev-manifest.json').write_bytes(manifest)
        print('Chromium',b.version,'manifest',digest(manifest),'unique RGBA',len(set(a['sha'] for a in rows)))
        results=page.evaluate('measure10()')
        for row,(out,orig,names) in zip(rows,results):
            row.update(out=out,orig=orig,names=names)
            if row['reason']:assert bool(out[0])==(row['label']=='V'),row
            if not out[0]:assert not any(out)
        pairs=page.evaluate(js('hue.js')+'\nhuePairs10(frozen10)')
        Path('hue-pairs.json').write_text(json.dumps(pairs,ensure_ascii=False,separators=(',',':')))
        for edge in [True,False]:
            for q in [.95,.85,.65,.4]:
                sub=[a for a in pairs if a['edge']==edge and a['q']==q]
                refused=[a['id'] for a in sub if not a['after']]
                flips=[a['id'] for a in sub if a['after'] and a['name']!=a['baseName']]
                n=len(sub)-len(refused)
                print('G paired JPEG',edge,q,'rejected',refused,'flips',len(flips),'/',n,flips,
                      'FAIL' if not edge and (not n or len(flips)>.01*n) else 'diagnostic')
        b.close()
        return rows

def report(rows):
    print('Family | model | FRR V [Wilson %] | FAR R [Wilson %] | U accepted | DE00 p95 ref / origin | max E∞ ref | exact mismatch incl refusal | hue flips accepted vs raw')
    losses=[];gates=[]
    for f in ['A','B','C','D','E','F','G','G-edge','G-stable','H','H-png','H-jpeg85+','I','J','ALL']:
        group=[a for a in rows if f=='ALL' or a['id'][0]==f[0]]
        if f.startswith('G-'):group=[a for a in group if a['edge']==(f=='G-edge')]
        if f=='H-png':group=[a for a in group if a['kind']=='png1']
        if f=='H-jpeg85+':group=[a for a in group if a['kind'] in ['jpeg0.95','jpeg0.85']]
        V,R,U=([a for a in group if a['label']==s] for s in 'VRU')
        for k in range(5):
            acc=[a for a in V if a['out'][k]]
            fr=len(V)-len(acc);fa=sum(bool(a['out'][k]) for a in R)
            err=[diff(a['out'][k],a['ref']) for a in acc]
            origin=[diff(a['out'][k],a['raw']) for a in acc]
            mx=max((max(abs(x-y) for x,y in zip(rgb(a['out'][k]),a['ref'])) for a in acc),default=None)
            flip=sum(a['names'][k]!=a['orig'] for a in acc)
            miss=fr+sum(rgb(a['out'][k])!=a['raw'] for a in acc)
            print(f,k,ratio(fr,len(V)),ratio(fa,len(R)),f"{sum(bool(a['out'][k]) for a in U)}/{len(U)}",quant(err),quant(origin),mx,miss,f'{flip}/{len(acc)}',sep=' | ')
            bad=[]
            if f in ['C','D','E','F','J'] and fa:bad.append('FAR')
            if f in ['E','F'] and fr:bad.append('decision')
            if f in ['A','G','H-png'] and miss:bad.append('exact')
            if f=='G-stable' and (not acc or flip>.01*len(acc)):bad.append('hue')
            limit={'B':.03,'C':.05,'J':.08}.get(f)
            if limit and fr>limit*len(V):bad.append('FRR')
            bound={'B':3,'C':3,'D':3,'E':3,'H-jpeg85+':3,'I':1,'J':4}.get(f)
            if bound and (not err or sorted(err)[math.ceil(.95*len(err))-1]>bound):bad.append('DE')
            if f=='ALL' and fr-sum(not a['out'][0] for a in V)>.02*len(V):bad.append('FRR+2pp')
            if bad:gates.append((f,k,bad))
    print('Failed goals',gates)
    print('Per-ID losses and exploratory differences vs B0. V higher DE, new refusal, raw E∞/hue loss or R newly accepted. U has no correctness oracle.')
    for a in rows:
        b=a['out'][0]
        if not b:continue
        for k,c in enumerate(a['out'][1:],1):
            if b==c:continue
            labl=a['label'];reasons=[]
            if labl=='U':reasons.append('U-change')
            if labl=='V':
                if not c:reasons.append('refused')
                else:
                    for field in ['ref','raw']:
                        if diff(c,a[field])>diff(b,a[field])+1e-9:reasons.append('DE-'+field)
                        def einf(h):return max(abs(x-y) for x,y in zip(rgb(h),a[field]))
                        if einf(c)>einf(b):reasons.append('Einf-'+field)
                    if a['names'][0]==a['orig']!=a['names'][k]:reasons.append('hue')
            if reasons:losses.append([a['id'],k,b,c,','.join(reasons)])
    for item in losses:print(*item)
    print('Loss rows including U',len(losses))
    Path('dev-results.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
if __name__=='__main__':
    print('max vector error',verify())
    print('min separation',min(de(lab(a),lab(b)) for n in range(-4,4) for a,b in combinations([[128+n+(j==k)*50 for j in range(3)] for k in range(3)],2)))
    report(capture())
