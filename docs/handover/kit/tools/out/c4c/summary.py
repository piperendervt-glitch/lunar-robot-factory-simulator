"""Tables from my quiet-PC runs for checkpoint 4 (checkpoint 3 page against the final page): python summary.py"""
import json, statistics
from pathlib import Path
R = Path('C:/dev/lunar-robot-factory-simulator/logs/photoperf/work/logs/c4c')
def read(n):
    f = R / (n + '.json')
    return json.loads(f.read_text(encoding='utf8')) if f.exists() else None
print('ENTRY')
for t in ('tour', 'landing'):
    rows = [x for q in ('q1', 'q2') for x in (read(f'entry-{t}{q}') or [])]
    for p in ('qa-c3b.html', 'qa-final.html'):
        v = [x['entered'] for x in rows if x['page'] == p]
        if v: print(f' {t:8s} {p:20s} n={len(v)} median {statistics.median(v):.2f}  all {[round(a,1) for a in v]}  programs {sorted(set(x["programs"] for x in rows if x["page"]==p))}')
def table(title, names, trips, line=.3, ride_only=False):
    print(title)
    worst = []
    for trip in trips:
        runs = [read(f'{n}-{trip}') for n in names]
        if not all(runs): print(' missing', trip, [bool(r) for r in runs]); continue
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
table('PLACES  median ms (p95)   c3-a final-a final-b c3-b | (final - c3) of means', ('c3q1', 'postq1', 'postq2', 'c3q2'), ('tour', 'arrival'))
table('DUST    median ms (p95)   light-a fine-a fine-b light-b | (fine - light) of means', ('lightq1', 'fineq1', 'fineq2', 'lightq2'), ('tour',), .5, True)
print('DAY')
for n in ('c3q1', 'postq1', 'postq2', 'c3q2'):
    d = read('day-' + n)
    if d: print(' ', n, round(d['seconds'], 2), round(d['all'], 2), 'cpu', d.get('cpu'), 'errors', len(d.get('errors', [])), (d.get('bake') or {}).get('surveyMs'))
for name in ('traceq-tour', 'traceq-arrival', 'tracefineq-tour'):
    c = read(name + '.checks')
    if c: print('TRACE', name, 'frames', c['frames'], 'faults', c['faults'], 'errors', c['errors'], c['counts'], {k: c['observed'][k] for k in ('programs', 'geometries')})
