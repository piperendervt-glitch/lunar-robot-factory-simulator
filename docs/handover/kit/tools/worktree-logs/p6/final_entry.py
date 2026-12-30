"""One pair in each direction per route and per reference with the XR-only queue."""
import os,sys,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
for sub,page in [('end-original','qa-m51.html'),('end-a','qa-p6a-soft.html')]:
    folder=here/sub
    folder.mkdir(exist_ok=True)
    env=dict(os.environ,FIRST_PAGE=page,M1_OUTPUT=str(folder))
    print('reference',page,flush=True)
    subprocess.run([sys.executable,'-u','-B',str(here/'entry_pairs.py')],env=env,check=True)

