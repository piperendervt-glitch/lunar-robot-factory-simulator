import os, sys, psutil, json, time
from pathlib import Path
HERE=Path(__file__).resolve().parent
P6=HERE.parent/'p6'
sys.path.insert(0,str(P6))
sys.dont_write_bytecode=True
os.environ['PP_WORK']='work4'
from entry_landing import pp, ROOT, FAKE, Smi, baseline, sync_playwright
def before(name):
    d=dict(time=time.strftime('%Y-%m-%d %H:%M:%S'),name=name,gpu=baseline(),cpu=psutil.cpu_percent(.65))
    print(d,flush=True)
    with (HERE/'load.jsonl').open('a',encoding='utf8') as f:
        f.write(json.dumps(d)+'\n')
    return d
if __name__=='__main__':before(' '.join(sys.argv[1:]))

sys.path.insert(0,str(P6))
