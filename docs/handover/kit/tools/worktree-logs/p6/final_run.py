"""Rebuild both pages, then repeat full resource traces with the final XR queue."""
import os,sys,subprocess,shutil
from pathlib import Path
here=Path(__file__).resolve().parent
prev=here/'initial-queue'
prev.mkdir(exist_ok=True)
for p in [*here.glob('trace-*'),*here.glob('units-*.md')]:
    if not (prev/p.name).exists():shutil.copyfile(p,prev/p.name)
for flag in [['--qa'],[]]:
    subprocess.run(['node','build.mjs',*flag],check=True)
os.environ['PP_WORK']='work4'
for cmd in [
    'trial logs/p6/trace-tour.json --page qa.html --trace --units',
    'trial logs/p6/trace-arrival.json --page qa.html --arrival --trace --units',
    'check_trace logs/p6/trace-tour.json logs/p6/trace-arrival.json',
    'unit_table logs/p6/trace-tour.units.json logs/p6/trace-arrival.units.json',
]:
    k,*args=cmd.split()
    print('start',cmd,flush=True)
    subprocess.run([sys.executable,'-B','-u',str(here/(k+'.py')),*args],check=True)

