"""Tables from the quiet-PC runs after P8 (step 9), made by out/c5/check.sh: python out/c5/summary.py
Page before = qa-p8start.html (4772e39, checkpoint 4), page after = qa-final.html, part A alone = qa-p8a.html.
A missing file is printed as missing; it is never counted as a pass."""
import json, statistics
from pathlib import Path
HERE = Path(__file__).resolve().parent
R = HERE.parent.parent / 'work4' / 'logs' / 'c5'
def read(n):
    f = R / (n + '.json')
    return json.loads(f.read_text(encoding='utf8')) if f.exists() else None
steps = HERE / 'steps.txt'
if steps.exists():
    rows = steps.read_text(encoding='utf8', errors='replace').splitlines()
    print('STEPS (the newest run of check.sh may be only the last lines)')
    for r in rows:
        if ' exit ' in r and ' exit 0 ' not in r: print('  FAILED', r)
    print('  last line:', rows[-1] if rows else '(empty)')
else:
    print('STEPS no steps.txt: check.sh has not run')
print('ENTRY  seconds from "enter VR" to the first place; lines of the brief: tour 26.5, landing 21.5')
for tags, before in ((('q1', 'q2'), 'qa-p8start.html'), (('c3q1',), 'qa-c3b.html')):
    for t in ('tour', 'landing'):
        rows = [x for q in tags for x in (read(f'entry-{t}{q}') or [])]
        if not rows: print(f' missing {t} {tags}'); continue
        for p in (before, 'qa-final.html'):
            v = [x['entered'] for x in rows if x['page'] == p]
            if v: print(f' {t:8s} {p:20s} n={len(v)} median {statistics.median(v):.2f}  all {[round(a,1) for a in v]}  programs {sorted(set(x["programs"] for x in rows if x["page"]==p))}')
def table(title, names, trips, line=.3, ride_only=False):
    print(title)
    worst = []
    for trip in trips:
        runs = [read(f'{n}-{trip}') for n in names]
        if not all(runs): print(' missing', trip, dict(zip(names, [bool(r) for r in runs]))); continue
        for k in runs[0]:
            if k.startswith('_') or not all(k in r for r in runs): continue
            a = [r[k]['all'] for r in runs]
            d = (a[1]['p50'] + a[2]['p50'] - a[0]['p50'] - a[3]['p50']) / 2
            d95 = (a[1]['p95'] + a[2]['p95'] - a[0]['p95'] - a[3]['p95']) / 2
            az = [round(r[k]['begin'].get('az') or 0, 2) for r in runs] if k.startswith(('leg', 'stop', 'cabin')) else ''
            tiers = [r[k].get('tier') for r in runs]
            flag = '  <<<' if d > line or (ride_only and d95 > line) else ''
            worst.append((d, d95, k))
            print(f' {k:12s} ' + '  '.join(f"{x['p50']:5.1f} ({x['p95']:4.1f})" for x in a) + f' | {d:+.2f} p95 {d95:+.2f}  calls {[r[k]["calls"] for r in runs]} pc {[r[k]["pcLoad"] for r in runs]} tier {tiers} {az}{flag}')
    if worst:
        print('  largest median rise', max(worst)[::2], ' largest p95 rise', max((b, c) for a, b, c in worst))
table('PLACES  median ms (p95)   before-a final-a final-b before-b | (final - before) of means', ('p8sq1', 'postq1', 'postq2', 'p8sq2'), ('tour', 'arrival'))
table('A ONLY  median ms (p95)   before-a A-a A-b before-b | (A alone - before) of means; line: no rise above 0.5 in median or p95', ('p8sq3', 'p8aq1', 'p8aq2', 'p8sq4'), ('tour',), .5, True)
table('DUST    median ms (p95)   light-a fine-a fine-b light-b | (fine - light) of means', ('lightq1', 'fineq1', 'fineq2', 'lightq2'), ('tour',), .5, True)
print('DAY')
for n in ('p8sq1', 'postq1', 'postq2', 'p8sq2'):
    d = read('day-' + n)
    print(' ', n, *((round(d['seconds'], 2), round(d['all'], 2), 'cpu', d.get('cpu'), 'errors', len(d.get('errors', [])), (d.get('bake') or {}).get('surveyMs')) if d else ('missing',)))
for name in ('traceq-tour', 'traceq-arrival', 'tracefineq-tour', 'tracefineq-arrival'):
    c = read(name + '.checks')
    if c: print('TRACE', name, 'frames', c['frames'], 'faults', c['faults'], 'errors', c['errors'], c['counts'], {k: c['observed'][k] for k in ('programs', 'geometries')})
    else: print('TRACE', name, 'missing')
