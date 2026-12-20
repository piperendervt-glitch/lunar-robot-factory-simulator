"""Check the equipment sheet in the QA build, without a mission fixture."""
import json
import os
import subprocess
import sys
from pathlib import Path

Path('logs/ryugu41').mkdir(parents=True, exist_ok=True)
subprocess.run(['node', '--input-type=module','-e',"""
import {startWorld} from './src/starts/index.mjs'
import {writeFileSync} from 'node:fs'
writeFileSync('logs/ryugu41/ready-craft.json',JSON.stringify(await startWorld('ready')))
"""],check=True)

show = """() => {
 const a=document.querySelector('.ryCraft')
 a.scrollIntoView({block:'start'})
 const scroll=document.querySelector('#modal .modal')
 return [a.offsetWidth, a.scrollWidth, scroll.offsetWidth, scroll.scrollWidth,
   a.querySelector('.ryMetrics').textContent]
}"""
steps = [
    dict(world='ready-craft',js="""()=>{if(document.documentElement.lang!=='ja')lab.cmd('lang')
                     lab.cmd('close');lab.cmd('earth');lab.cmd('ryugu');lab.cmd('ryPick:1494,369,0')}"""),
    dict(js=show,shot='craft-ja'),
    dict(js="""()=>{lab.cmd('ryRoute:earth');lab.cmd('ryPreset:heavy')}"""),
    dict(js=show,shot='craft-heavy-ja'),
    dict(js="""()=>{lab.cmd('lang');lab.cmd('earth');lab.cmd('ryugu')}"""),
    dict(viewport=[800,560],js=show,shot='craft-en'),
    dict(viewport=[390,760],js=show,shot='craft-en-small')
]
subprocess.run([sys.executable,'tests/shot.py','logs/ryugu41',json.dumps(steps)],
               env=dict(os.environ,PW_CHANNEL='chrome',PYTHONIOENCODING='utf-8'),check=True)
