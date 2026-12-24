"""Report separate medians of session quantiles. Keep raw worst samples per session."""
import json
from statistics import median
from pathlib import Path
records=[json.loads(line) for line in Path('timings.ndjson').read_text().splitlines()]
assert len(records)==30
runs=[r['rec'] for r in records]
assert len(set((r['k'],r['rate'],r['rep']) for r in runs))==30
for rate in [4,1]:
    print('CPU slowdown',rate,'times. ms. Each cell = median p50 / median p95 / worst session p95 / max raw')
    for k in range(5):
        a=[r for r in runs if r['rate']==rate and r['k']==k]
        assert len(a)==(5 if rate==4 else 1)
        def show(data):
            return '/'.join(str(v) for v in [median(x[1] for x in data),median(x[2] for x in data),max(x[2] for x in data),max(x[4] for x in data)])
        print('B'+str(k),'T1[r35]',show([r['t1'][-1] for r in a]),'T2',show([r['t2'] for r in a]),
              'drag JS',show([r['drag'] for r in a]),'T3',show([r['frames'] for r in a]),
              'slow',sum(r['slow'] for r in a),'/',sum(r['frames'][0] for r in a),
              'long tasks',sum(len(r['tasks']) for r in a))
        for r in a:
            b=next(v for v in runs if v['rate']==rate and v['k']==0 and v['rep']==r['rep'])
            t=r['t2'][2];base=b['t2'][2]
            flags=[]
            if r['t1'][-1][2]>4:flags.append('T1-aspiration')
            if t>10:flags.append('T2-budget')
            if t>base*1.15 and t-base>1:flags.append('T2-vs-B0')
            if r['frames'][2]>20 or r['slow']>.02*r['frames'][0]:flags.append('T3')
            if r['tasks']:flags.append('long-task-unattributed')
            if flags:print('  rep',r['rep'],*flags)
print('Detailed sessions in order. Each timing array = n,p50,p95,p99,max,index of max (0-based). T1 radii 3,8,16,35. Tasks = start,duration.')
for r in runs:print(json.dumps(r,separators=(',',':')))
