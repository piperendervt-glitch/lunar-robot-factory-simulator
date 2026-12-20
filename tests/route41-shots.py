"""Take the same planning views at desktop and phone widths with shot.py."""
import json,sys,subprocess
from pathlib import Path
out=Path('logs/ryugu41')
# Real base, recovered with the version migration used in the release.
subprocess.run(['node','--input-type=module','-e',"""import{startWorld}from'./src/starts/index.mjs'
import {writeFileSync}from'node:fs'
writeFileSync('logs/ryugu41/ready.json',JSON.stringify(await startWorld('ready')))"""],check=True)
steps=[
 {'world':'ready','js':"""()=>{if(document.documentElement.lang!=='ja')lab.cmd('lang');lab.cmd('ryugu');lab.cmd('ryPick:1494,369,0')}""",'shot':'flight-ja'},
 {'js':"""()=>{lab.cmd('ryRoute:earth')}""",'shot':'earth-ja'},
 {'js':"""()=>{lab.cmd('ryTab:back')}""",'shot':'return-ja'},
 {'js':"""()=>{lab.cmd('ryPick:1887,250,1');document.querySelector('#rySite').scrollIntoView({block:'center'})}""",'shot':'site-ja'},
 {'viewport':[390,844],'js':"""()=>{lab.cmd('close');lab.cmd('lang');lab.cmd('ryugu');lab.cmd('ryRoute:driver');lab.cmd('ryPick:1494,369,0')}""",'shot':'phone-en'},
 {'js':"""()=>{const r=document.querySelector('.ryDesk');for(let s of r.querySelectorAll('details'))s.open=true; r.querySelector('[data-section=ryParts]').scrollIntoView({block:'center'});return [...r.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.getBoundingClientRect().right+1&&e.clientWidth).map(e=>[e.tagName,e.className,e.innerText.slice(0,50),e.getBoundingClientRect().right])}""",'shot':'phone-details'},
 {'viewport':[1280,720],'js':"""()=>{lab.cmd('ryRoute:lander');lab.cmd('ryPick:1494,369,0')}""",'shot':'flight-en'},
 {'world':'arrival','js':"""()=>{lab.cmd('ryugu')}""",'shot':'overhead-en'}
]
subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps)],check=True)
