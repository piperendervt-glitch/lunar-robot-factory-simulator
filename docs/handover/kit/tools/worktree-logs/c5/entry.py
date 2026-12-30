from common import *
import subprocess, statistics
def check(trial,page,tag):
    script='../entry.py' if trial=='tour' else 'logs/p6/entry_landing.py'
    idle=before(tag+' '+trial+' '+page)
    with Smi() as smi:
        result=json.loads(subprocess.check_output([sys.executable,'-B',script,page],encoding='utf-8'))
    result.update(idle=idle,gpuBusy=result.get('gpuBusy',smi.value))
    print(trial,{k:result[k] for k in ('page','entered','ready','programs','pc','gpuBusy')},flush=True)
    return result
for task in sys.argv[1:] or ['tour','landing']:
    trial,_,tag=task.partition('/')
    fn=HERE/('entry-'+trial+tag+'.json')
    order=[os.environ.get('C5_BEFORE','qa-p8start.html'),'qa-final.html']
    samples=json.loads(fn.read_text(encoding='utf-8')) if fn.exists() else []
    for page in ((order+order[::-1])*(1 if tag else 2))[len(samples):]:
        samples.append(check(trial,page,tag))
        fn.write_text(json.dumps(samples,indent=1),encoding='utf-8')
        time.sleep(1)
    print('middle',[statistics.median(v['entered'] for v in samples if v['page']==name) for name in order])
