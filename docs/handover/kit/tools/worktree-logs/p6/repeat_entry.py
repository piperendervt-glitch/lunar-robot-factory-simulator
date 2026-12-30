"""Repeat full forward and reverse pairs without replacing earlier samples."""
from pathlib import Path
import os,sys,subprocess
here=Path(__file__).resolve().parent
for n in sys.argv[1:]:
    assert n.isnumeric() and int(n)>1
    # Alternate which baseline and which route is measured first across runs.
    for key,version in [('entry-a','qa-p6a-soft.html'),('entry-base','qa-m51.html')][::1 if int(n)%2==0 else -1]:
        folder=here/(key+'-'+n)
        folder.mkdir()
        env=dict(os.environ,FIRST_PAGE=version,M1_OUTPUT=str(folder))
        order=['landing','tour'][::1 if int(n)%2==0 else -1]
        print('pair',folder.name,flush=True)
        subprocess.run([sys.executable,'-u','-B',str(here/'entry_pairs.py'),*order],env=env,check=True)

