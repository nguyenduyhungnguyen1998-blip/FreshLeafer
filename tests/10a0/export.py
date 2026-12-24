"""Export the complete dev manifest, model decisions and paired JPEG observations."""
import csv,json
from pathlib import Path
from hashlib import sha256

root=Path(__file__).parent
def load(name):return json.loads(Path(name+'.json').read_text())
def hx(c):return '#'+bytes(c).hex().upper()
def dump(name,header,rows):
    with (root/name).open('w',newline='') as f:
        w=csv.writer(f,delimiter='\t',lineterminator='\n')
        w.writerow(header.split())
        w.writerows(rows)
data=load('dev-results')
assert len(data)==1200 and len(set(a['id'] for a in data))==1200
assert len(load('hue-pairs'))==576
dump('manifest.tsv','id seed class variant boundary expected_filter origin center_ref rgba_sha256',
     ([a['id'],a['seed'],a['label'],a['kind'],int(a['edge']),a['reason'],
       hx(a['raw']),hx(a['ref']) if a['label']=='V' else '-',a['sha']] for a in data))
dump('decisions.tsv','id B0 B1 B2 B3 B4',([a['id'],*[c or '-' for c in a['out']]] for a in data))
dump('paired.tsv','id q edge origin group decoded group_after',
     ([a['id'],a['q'],int(a['edge']),a['hex'],a['baseName'],a['after'],a['name']] for a in load('hue-pairs')))
for name in ['dev-manifest.json','dev-results.json','hue-pairs.json','timings.ndjson']:
    print(sha256(Path(name).read_bytes()).hexdigest(),name)
