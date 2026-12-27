"""Validate categorical observations against the fixture and the read-only fence."""
from hashlib import sha256
from pathlib import Path


def check_header(a,expected,*,start=None,control=False):
    trace=a['header']
    assert sum(r[2]=='frame' for r in trace)==a['visible']
    if start:
        trace=trace[next(i for i,r in enumerate(trace) if r[2]==start):]
    elif any(r[2]=='departed' for r in trace):
        trace=trace[max(i for i,r in enumerate(trace) if r[2]=='departed'):]
    frames=[r for r in trace if r[2]=='frame']
    assert frames and any(r[2]=='mutation' for r in trace)
    for _,index,event,_,grant in trace:
        if event=='authorized':
            # Ordered evidence: a successful bounded GET and matching bounded context.
            n=a['net'][:index]
            assert n[-1][3:]==['/context','epoch-same'] and grant
            assert n[-2][3:]==['/context',200,True] and n[-3][3:]==['/context','sent',True]
            assert n[-4][3:]==['/bootstrap','session-same']
            assert n[-5][3:]==['/bootstrap',200,True] and n[-6][3:]==['/bootstrap','sent',True]
    bad=[r for r in trace if r[3] and (r[3]!=expected or r[3]!=r[4])]
    a['headerCounts']=dict(frames=len(frames),current=sum(r[3]==expected and bool(expected) for r in frames),
                           mutations=sum(r[2]=='mutation' for r in trace),wrong=len(bad))
    if control:
        assert sum(r[2]=='frame' and r[3]=='A' for r in bad)>=5
    else:
        assert not bad
        if expected:
            assert frames[-1][3:]==[expected,expected] and any(r[2]=='authorized' for r in trace)
    if start:
        assert [r[2] for r in trace if r[2] in ('held','rotating','rotated','delivered','terminal')]==[
            'held','rotating','rotated','delivered','terminal']


def previous(route):
    # Only the isolated control page receives the exact pre-fix module (278669f).
    source=(Path(__file__).parents[1]/'r3a/pantry.js').read_bytes()
    old=b''.join(line for line in source.splitlines(True) if not line.strip().startswith(
        (b'// The household and role', b'const label=', b'label.replaceChildren(')))
    assert sha256(old).hexdigest()=='a9e16d536738c4ebad8d8d25df2e5db451f424ffdafdaeb4e656485513ca5c78'
    route.fulfill(status=200,body=old,content_type='text/javascript',headers={'Cache-Control':'no-store'})
