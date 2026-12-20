"""Chrome QA captures. Set QA_HTML to the archived HTML for the old edit."""
import json
import os
from pathlib import Path
import subprocess
import sys

out = Path('logs/34')
os.environ.update(PYTHONUTF8='1', PW_CHANNEL='chrome')
old = 'QA_HTML' in os.environ


def run(directory, steps):
    subprocess.run([sys.executable, 'tests/shot.py', str(out/directory), json.dumps(steps)], check=True)


if __name__ == '__main__':
    shots = [('pad',1.6),('launch',4.75),('ascent',17),('stage',20.8),('injection',40),
             ('earth',48),('crescent',49),('coast',52),('moon',56.8),('descent',70.7),
             ('braking',72),('contact',80.2)]
    steps = [dict(js="""()=>{if(document.documentElement.lang!=='ja')lab.cmd('lang');lab.home()}""",shot='home'),
             dict(click='[data-key=liftoff]')]
    for label,t in shots:
        seek = f'launch({t})' if t<76 else f'render({t-76})'
        steps.append(dict(js=f'()=>{{lab.{seek};lab.adapt(2)}}', wait=240, shot=label))
    steps.append(dict(js='()=>lab.render(9)' if old else '()=>lab.film(91)',shot='goal'))
    if not old:
        steps.extend([dict(click='[data-key=begin]',js='()=>lab.render()',shot='lesson'),
                      dict(click='#tools [data-key=menu]',shot='menu'),
                      dict(click='#modal [data-key=settings]',shot='settings'),
                      dict(click='#modal [data-key=lang]'),
                      dict(click='#modal [data-key=close]',js='()=>lab.render()',shot='lesson-en'),
                      dict(js="""()=>{lab.cmd('lang');lab.run(1);lab.run(.5);lab.cmd('menu')}"""),
                      dict(click='#modal [data-key=quit]',shot='confirm'),
                      dict(js="""()=>{window.close=()=>{window.tried=true}}"""),
                      dict(click='#modal [data-key="confirm:quit"]',js="""()=>{
                       if(!window.tried||!document.querySelector('#exitNotice'))throw Error('Missing exit notice')
                      }""",shot='exit')])
    run('before' if old else 'after',steps)

    if not old:
        run('after',[
            dict(js="""()=>{lab.render(9);lab.cmd('helm');lab.cmd('clean')
                lab.cmd('point:A');lab.advance(160);lab.cmd('tool:down');lab.advance(30)
                lab.cmd('point:B');lab.advance(565);lab.cmd('tool:up');lab.advance(40)
                lab.cmd('point:H');lab.advance(394);lab.cmd('tool:align');lab.advance(92)
                lab.cmd('tool:dump');lab.advance(65)
                Object.assign(lab.u,{focus:[-2.7,-1.9,.97],dist:4.6,az:-1.18,alt:.25})
                lab.render(9);return [lab.w.rovers[0].tipping.air.length,lab.w.raw]}""",wait=800,shot='sand'),
            dict(js="""()=>{Object.assign(lab.u,{focus:[-2.7,-1.5,1.34],dist:2,az:-1.33,alt:.15})
                lab.render(9)}""",shot='sand-detail'),
            dict(js="""()=>{lab.advance(45);lab.render(9);return lab.w.raw}""",shot='sand-pile')])
