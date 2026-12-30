"""Check entire M1 XR traces from trial.py. Outputs *.checks.json beside each input."""
import itertools
import json
import math
from pathlib import Path
import sys


def check_trace(path, *, legacy=False):
    data = json.loads(path.read_text(encoding='utf8'))
    meta, trace = data['_meta'], data['_trace']
    arrival = meta['arrival']
    faults = []

    def check(ok, what):
        if not ok:
            faults.append(what)

    check(not meta['errors'], 'Page exceptions '+str(meta['errors'][:3]))
    for key in ('links','registered','disposed','indices','images','gl'):
        check(trace['counts'][key] == 0, f"{key} +{trace['counts'][key]}")
    hud = trace.get('hud')
    if hud:
        uploads = [item for item in hud['uploads'] if not item['update']]
        check(uploads and all(not item['entered'] for item in uploads), 'Missing early menu upload')
        if meta['arrival']:
            check('bridge-list' in hud['visible'], 'No visible list on bridge')
            check(all(item.get('room')!='cabin' for item in hud['visible'].values()),'Visible list in cabin')
    samples = [meta['entry'],*trace['checkpoints'],*[v for k,v in data.items() if not k.startswith('_')],trace['end']]
    observed = {k:sorted(set(s[k] for s in samples)) for k in ('programs','geometries','gl')}
    for label, values in observed.items():
        check(len(values)==1, f'{label} changed {values}')
    check(observed['gl']==[0], 'GL error')
    required = ['home','control','works','dome']
    if arrival:
        required += ['cabin-high','cabin-mid','cabin-low','cabin-down','bridge-list','bridge','hall',
                     'outside','hall-return','tube','home-tube','home10','cabin-return','hatch','cabin-final']
    else:
        required += ['lock','foot','leg0-50','leg0-155','lookout','stop','stop-back','stop-pad','stop-works','stop-return']
        required += [f'{step}{leg}' for step in ('board','leave') for leg in range(4)]
    for point in required:
        check(point in data,'Missing '+point)
    for room in ('home','control','works','dome'):
        check(data.get(room,{}).get('room') == room, 'Not in '+room)
    if arrival:
        check(meta['entry']['room']=='cabin' and not meta['entry']['guide'], 'First view')
        for point in ('cabin-high','cabin-mid','cabin-low','cabin-down'):
            r = data.get(point,{})
            check(r.get('room')=='cabin' and not r.get('guide'), point+' seat or guide')
            check((r.get('landed') is not None)==(point=='cabin-down'),point+' touchdown')
        check(data.get('bridge-list',{}).get('guide'),'Docking guide not shown')
        check(data.get('home-tube',{}).get('name')=='Home 10','Tube destination')
        for row in samples:
            if row['stage']!='foot' or row['fade']!=0:
                continue
            # Left and right rails at the hatch, the airlock and the Home 10 tube.
            # Use --legacy for recordings made before adding the left tube rail.
            expected = {'bridge':5 if legacy else 6,'cabin':1,'dome':2,'control':1,'works':1,'home':1 if legacy else 3,None:None}
            check(row['rails']==expected[row['room']], 'Rail count '+str((row['room'],row['rails'])))
        check(trace['end']['room']=='cabin','Last view')
    else:
        check(meta['entry']['guide'] and meta['entry']['stage']=='lock','Lock guide')
        for i, stop in enumerate(('stop','stop-pad','stop-works','stop-return')):
            r = data.get(stop,{})
            check(data.get('board'+str(i),{}).get('stage')=='seat','Board '+str(i))
            check(data.get('leave'+str(i),{}).get('stage')=='foot','Leave '+str(i))
            check(r.get('leg')==i and math.isclose(r['run'],meta['lengths']['legs'][i]),'End of leg '+str(i))
        check(trace['end']['room'] is None,'Last view')
    report = []
    for phase, frames in itertools.groupby(trace['passes'],lambda q:q['phase']):
        frames = list(frames)
        hold = frames[0]['hold']
        windows = [r for r in frames if r['t']>=.4]
        check(all(r['fade']==1 for r in windows if not r['loaded'] or not r['moved'] or (r['n'] or 0)<=4),
              phase+' became visible too early')
        check(all(not r['moved'] or r['loaded'] for r in frames),phase+' moved before loading')
        clear = [r for r in windows if 0 < r['fade'] < 1-1e-8]
        check(len(clear)>1 and clear[-1]['fade']<=clear[-1]['dt']/.62+1e-8,phase+' incomplete fade')
        check(all(r['t']>=hold+.4 for r in clear),phase+' short hold')
        check(all(math.isclose(a['fade']-b['fade'],b['dt']/.62,abs_tol=1e-8)
                  for a,b in zip(clear,clear[1:])),phase+' wrong fade rate')
        if phase=='dock':
            check(all(r['moved'] or not r['guide'] for r in frames) and all(r['guide'] for r in clear),
                  'Docking guide onset')
        report.append(dict(phase=phase,hold=hold,at=frames[0].get('at'),room=frames[0]['room'],
                           out=frames[0]['out'],loadingFrames=sum(not r['loaded'] for r in windows),
                           firstClear=round(clear[0]['t'],3) if clear else None,clearFrames=len(clear),
                           fadeSeconds=round((clear[-1]['t']-clear[0]['t'])/(clear[0]['fade']-clear[-1]['fade']),5)
                           if len(clear)>1 and clear[0]['fade']>clear[-1]['fade'] else None))
    check(len(report)==(17 if arrival else 8), 'Door count '+str(len(report)))
    summary = dict(source=path.name,arrival=arrival,frames=trace['end']['frames'],checkpoints=len(trace['checkpoints']),hud=hud,
                   observed=observed,counts=trace['counts'],errors=meta['errors'],doors=report,faults=faults)
    path.with_suffix('.checks.json').write_text(json.dumps(summary,ensure_ascii=False,indent=1),encoding='utf8')
    print(path.name, 'frames',summary['frames'],'doors',len(report),observed,trace['counts'],faults[:8])
    return not faults


if __name__ == '__main__':
    result = [check_trace(Path(name),legacy='--legacy' in sys.argv)
              for name in sys.argv[1:] if name!='--legacy']
    if not result or not all(result):
        raise SystemExit(1)
