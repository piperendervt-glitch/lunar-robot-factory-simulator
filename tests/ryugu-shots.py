"""Use only the recorded run and the standard QA screenshot harness."""
import json
import os
import subprocess
import sys

steps = [
    dict(world='plan', js="""()=>{
      if(document.documentElement.lang!=='ja')lab.cmd('lang')
      lab.cmd('gPreset:high')
      lab.cmd('close')
      lab.cmd('earth')
      lab.cmd('ryugu')
      lab.cmd('ryPick:19,386,0')
      return [lab.w.v, document.querySelector('.ryDesk')?.scrollWidth]
    }""", shot='plan'),
    dict(js="()=>{lab.cmd('ryTab:back'); lab.cmd('ryPick:1032,440,1')}", shot='windows'),
    dict(world='water', js="()=>{lab.cmd('ops'); lab.cmd('ryugu')}", shot='operations')
]
for name, world, camera in [
    ('launch','launch','ryugu'), ('encounter','approach','ryugu'), ('approach','approach','ryuguBody'),
    ('contact','touch','ryugu'), ('landed','landed','ryugu'), ('fixed','fixed','ryugu'),
    ('mine','mine','ryugu'), ('heat','heat','ryugu'),
    ('sky','fixed','ryuguSky'), ('map','fixed','ryuguMap'), ('return','return','ryugu')
]:
    steps.append(dict(world=world, shot=name, js="""()=>{
        lab.cmd('ryView:%s')
        lab.adapt(12); lab.adapt(12)
        return [lab.u.observe,lab.w.t,lab.u.ryugu?.mission.phase,lab.u.ryugu?.mission.surface?.phase]
    }""" % camera))
steps.extend([
    dict(world='home', shot='received', js="""()=>{
        lab.cmd('earth'); lab.cmd('ryugu')
        return [lab.w.ryugu.phase,lab.w.ryuguLog.landings[0]?.carbon]
    }"""),
    dict(shot='home', js="()=>{lab.cmd('ryHome');lab.adapt(12);lab.adapt(12)}"),
    dict(shot='project', js="""()=>{
        lab.cmd('winter:task')
        const section=document.querySelector('[data-section="ryuguCarbon"]')
        section.open=true
        section.scrollIntoView({block:'end'})
        return section.innerText
    }""")
])
subprocess.run([sys.executable, 'tests/shot.py', 'logs/ryugu40', json.dumps(steps)], check=True,
               env=dict(os.environ, PW_CHANNEL='chrome', PYTHONIOENCODING='utf-8'))
