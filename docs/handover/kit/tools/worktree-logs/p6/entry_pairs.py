"""Execute the original ../entry.py in the specified order and record nvidia-smi alongside it."""
import json, os, subprocess, sys, time
import psutil
from pathlib import Path
from entry_landing import Smi,baseline
HERE=Path(os.environ.get('M1_OUTPUT',Path(__file__).resolve().parent))
os.environ.update(PP_WORK='work4',PYTHONDONTWRITEBYTECODE='1',PYTHONUTF8='1')
def pair(trial, order):
    script='../entry.py' if trial=='tour' else 'logs/p6/entry_landing.py'
    cmd=[sys.executable,'-u','-B',script,*order]
    print(script,*order,flush=True)
    start=baseline()
    with Smi() as gpu:
        proc=subprocess.Popen(cmd,stdout=subprocess.PIPE,text=True)
        lines=[]
        def chrome():
            pids=set()
            for child in psutil.Process(proc.pid).children(recursive=True):
                try:
                    if child.name()=='chrome.exe' and not any(x.startswith('--type=') for x in child.cmdline()):
                        pids.add(child.pid)
                except (psutil.NoSuchProcess,psutil.AccessDenied):
                    continue
            return pids
        for line in proc.stdout:
            print(line.strip(),flush=True)
            lines.append(dict(json.loads(line),tick=len(gpu.samples)))
            if len(lines)==1 and trial=='tour':
                prior=chrome()
                deadline=time.monotonic()+15
                while not chrome()-prior and time.monotonic()<deadline:time.sleep(.02)
                second_tick=len(gpu.samples)
        if proc.wait()!=0 or len(lines)!=2:raise RuntimeError('entry')
    # The first Chrome closes after printing. The next one starts in a new Playwright process.
    # Keep the complete series, including the gap between copies of Chrome.
    if trial=='tour':
        a,b=lines
        b['launchTick']=second_tick
        second=gpu.samples[second_tick-1]
        for m,load in zip(lines,(start,second)):m.update(gpuBefore=load,otherWork=load>30)
    return dict(pages=lines,series=gpu.samples,start=start)
if __name__=='__main__':
    for trial in sys.argv[1:] or ['tour','landing']:
        order=[os.getenv('FIRST_PAGE','qa-m51.html'),os.getenv('LAST_PAGE','qa.html')]
        groups=[]
        for names in [order,list(reversed(order))]:
            groups.append(pair(trial,names))
            (HERE/f'entry-{trial}.json').write_text(json.dumps(groups,indent=1),encoding='utf8')
            time.sleep(2)
