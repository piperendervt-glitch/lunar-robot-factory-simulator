"""My quiet-PC pace runs for checkpoint 5 (after P8). python -B logs/c5/pace.py <tag>/<tour|arrival>[/only...] ...

A tag that starts with "c3" opens the page of checkpoint 3 (qa-c3b.html), "p8s" the page before P8
(qa-p8start.html, commit 4772e39), "p8a" the page with only part A (qa-p8a.html); any other tag opens
qa-final.html (a copy of the final qa.html, made before the runs).
"fine" or "mid" anywhere in the task picks the headset dust level 3 or 2; otherwise level 1.
"trace" in the tag records the work done after entering.
"""
from common import *
import trial
def read(file):
    return json.loads(file.read_text(encoding='utf-8'))
base=read(HERE.parent/'p6b'/'pace-before-tour-3.json')
angles={k:v['begin']['az'] for k,v in base.items() if k.startswith(('leg','stop'))}
for k,v in read(P6/'pace-final-tour-2.json').items():
    if k.startswith(('leg','stop')): angles.setdefault(k,v['begin']['az'])
# The cabin's heading is reset too: a head turned in the place before would change the picture timed.
for k,v in read(HERE.parent/'p7b'/'pre-arrival.json').items():
    if k.startswith('cabin-'):angles[k]=v['begin']['az']
p=' const t0=performance.now()'
assert trial.TIMING.count(p)==1
trial.TIMING=trial.TIMING.replace(p,' const angles='+json.dumps(angles)+';\n if(window.phase in angles)T.u.az=angles[window.phase];\n'+p)
q='return {...best,'
assert trial.TIMING.count(q)==1
trial.TIMING=trial.TIMING.replace(q,'return {tier:T.u.graphics.dustTier??1,...best,')
launch=pp.launch
def tier_launch(*args,**kwargs):
    b,p,errors=launch(*args,**kwargs)
    p.add_init_script("localStorage.setItem('lrfs40.vrDust','"+tier+"')")
    return b,p,errors
pp.launch=tier_launch
for task in sys.argv[1:]:
    tier='3' if 'fine' in task else '2' if 'mid' in task else '1'
    tag,trip,*opts=task.split('/')
    name=tag+'-'+trip
    page='qa-c3b.html' if tag.startswith('c3') else 'qa-p8start.html' if tag.startswith('p8s') else 'qa-p8a.html' if tag.startswith('p8a') else 'qa-final.html'
    before(name)
    sys.argv=['trial.py',str(HERE/(name+'.json')),'--page',page,'--secs','5']
    if trip=='arrival':sys.argv.append('--arrival')
    if 'trace' in tag:sys.argv+=['--trace','--units','--shots',str(HERE/('vr-'+('fine-' if tier=='3' else '')+trip))]
    if opts:sys.argv+=['--only',*opts]
    trial.main()
