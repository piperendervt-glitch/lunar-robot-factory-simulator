"""Strictly serial runs in work. Each process closes its page before returning."""
import subprocess,os,sys,time
from pathlib import Path
here=Path(__file__).resolve().parent
os.environ.update(PP_WORK='work4',PYTHONUTF8='1',PYTHONDONTWRITEBYTECODE='1')
for cmd in sys.argv[1:]:
    command=cmd.split()
    key=command[0]
    with (here/'batch.log').open('a',encoding='utf8') as log:
        print(time.strftime('%H:%M:%S'),cmd,flush=True)
        print(time.strftime('%H:%M:%S'),cmd,file=log,flush=True)
        code=subprocess.run([sys.executable,'-u','-B',str(here/(key+'.py')),*command[1:]],stdout=log,stderr=subprocess.STDOUT).returncode
        print(time.strftime('%H:%M:%S'),cmd,code,flush=True)
        print(time.strftime('%H:%M:%S'),cmd,code,file=log,flush=True)
        if code and key in ['trial','pace','lock']:
            print((here/'batch.log').read_text(encoding='utf8')[-600:],flush=True)
