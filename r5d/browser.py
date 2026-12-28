"""Fresh cluster per suite. All instrumentation stays in the browser tests."""
import os
from time import monotonic
from playwright.sync_api import sync_playwright
from r5c import browser as prev
from r5c.browser import paper, pantry, quick, ram, OUT, record
from .site import local_site


def run(suite):
    with paper.cluster() as f, paper.serve(local_site, f) as root, sync_playwright() as pw:
        b = pw.chromium.launch(args=['--disable-gpu'], env={k:v for k,v in os.environ.items() if not k.startswith('PG')})
        try:
            print('R5d', suite, b.version, f.db.execute('show server_version').fetchone()[0])
            if suite == 'entry':
                return prev.entry(b, root, f)
            if suite == 'family':
                from r5c.family import invitations
                invitations(b, f, root)
                assert not pantry.errors
                return
            a = f.bff.login('', 'mai')
            if suite == 'ram':
                ram.seed(f, a)
                ram.run(b, root)
                ram.tab_cases(b, f, root, ram.OUT)
                ram.histories(pw, root, ram.WATCH, ram.OUT)
                return
            paper.fixture(f, a)
            rows = f.bff.pantry(a, dict(paper.ALL, query='cá trùng'))['items']
            def bag(n):
                return next(r['first_serial'] for r in rows if r['alias']=='Túi cá '+str(n))
            paper.OUT.mkdir(parents=True, exist_ok=True)
            paper.reader.OUT = paper.OUT
            if suite == 'security':
                prev.security(b, root, f, a, bag)
            else:
                paper.QR = OUT/(suite+'-qr.png')
                paper.SAMPLE = OUT/(suite+'-patch.png')
                paper.labels(bag(9))
                if suite == 'proxy':
                    from .proxy import journeys
                    journeys(b, root, f, rows, bag)
                else:
                    from .screens import screens, decisions
                    before = f.counts(), paper.counts(f)
                    {'screens':screens, 'decisions':decisions}[suite](b, root, f, bag)
                    assert before == (f.counts(), paper.counts(f))
            assert not pantry.errors
        finally:
            b.close()


if __name__ == '__main__':
    start = monotonic()
    run(os.environ['R5D_SUITE'])
    print('R5d completed', os.environ['R5D_SUITE'], round(monotonic()-start, 2))
