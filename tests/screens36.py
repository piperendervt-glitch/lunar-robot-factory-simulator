"""Capture the same displayed world on both builds with the project's shot runner."""
from pathlib import Path
import json, os, subprocess, sys

screens = [
    ('production', 'production'), ('fleet', 'fleet'), ('earth', 'earth'),
    ('ops', 'ops'), ('power', 'power'), ('contracts', 'contracts'), ('supply', 'supply'),
    ('settings', 'settings'), ('guide', 'guide'), ('notices', 'notices'),
    ('experiment', 'notebook:lvdt'), ('elements', 'metals:12'), ('winter', 'winter:forecast'),
    ('people', 'people'), ('port', 'port'), ('spaceport', 'spaceport'), ('driver', 'driver'),
    ('delay', 'lab:errors'), ('rooms', 'rooms:0'),
    ('core','metals:13'), ('amp','metals:14'), ('annual','winter:task'),
]

if __name__ == '__main__':
    name = sys.argv[1] if len(sys.argv) > 1 else 'after'
    folder = Path('logs/screens36') / name
    folder.mkdir(exist_ok=True, parents=True)
    locale = 'en' if name.endswith('-en') else 'ja'
    steps = [{'js': f"""()=>{{lab.render(9); if(document.documentElement.lang!=='{locale}')lab.cmd('lang');
                          lab.cmd('close');lab.render(9);return document.documentElement.lang}}"""}]
    late = [('late-'+title, 'rooms:66' if title == 'rooms' else command)
            for title,command in screens
            if title in ('people','rooms','elements','winter','spaceport','driver','port')]
    for title, command in screens+late:
        if title == late[0][0]:
            steps.append({'world': '../../35/pass/intro/deepYear'})
        steps.append({'js': f"""()=>{{lab.cmd('close');lab.cmd('m:base');lab.cmd('{command}');if(!lab.modal)lab.adapt()
            const root=document.querySelector('#modal .modal')||document.querySelector('#inspect')
            return [lab.modal,root?.scrollWidth-root?.clientWidth,root?.innerText.slice(0,120)]}}""",
                      'shot': title})
    subprocess.run([sys.executable, 'tests/shot.py', str(folder), json.dumps(steps)], check=True,
                   env=dict(os.environ, PW_CHANNEL='chrome', PYTHONIOENCODING='utf-8'))
