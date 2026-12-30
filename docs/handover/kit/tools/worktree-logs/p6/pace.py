"""Alternate one page at a time. Use the same commanded poses in all runs."""
import os,sys,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
os.environ.update(PP_WORK='work4',PYTHONDONTWRITEBYTECODE='1',PYTHONUTF8='1')
for option in sys.argv[1:]:
    version,trial,key=option.split('/')
    page=dict(old='qa-m51',a='qa-p6a',soft='qa-p6a-soft',p6='qa',lit='qa-p6a-soft',final='qa')[version]+'.html'
    output=here/f'pace-{version}-{trial}-{key}.json'
    assert not output.exists()
    opts={'tour':'--only lock exit foot alight','arrival':'--arrival --only cabin bridge hall outside home10',
          'lock':'--only lock exit','foot':'--only lock exit foot'}
    cmd=[sys.executable,'-B','-u',str(here/'trial.py'),str(output),'--page',page,'--secs','5',*opts[trial].split()]
    print(option,flush=True)
    subprocess.run(cmd,check=True)
