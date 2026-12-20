"""Render UI panels from a completed run with the offline Edge harness."""
import json, subprocess, sys

subprocess.run(['node','tests/compute30-scene.mjs','--shots'],check=True)
steps = [
    dict(world='intro-buried', viewport=[1440, 1020], js="""()=>{
      lab.cmd('lang');lab.cmd('gPreset:high');lab.cmd('close')
      const h=lab.w.habitats.at(-1)
      for(let i=0;i<150&&!h.radiator;i++)lab.run(60)
      lab.cmd('rooms:'+h.id)
      lab.render();lab.adapt(10)
      document.querySelector('.deepSection').scrollIntoView({block:'center'})
      return document.querySelector('#inspect').innerText
    }""", shot='section'),
    dict(world='iron-proof', js="""()=>{
      lab.cmd('rooms:'+lab.w.habitats[0].id)
      lab.render(); lab.adapt(8)
      document.querySelector('.shell30').scrollIntoView({block:'center'})
    }""", shot='proof-test'),
    dict(world='intro-parts',js="""()=>{
      lab.cmd('town:iron')
      Object.assign(lab.u.town,{mode:'oxygen',mm:1,x:-1,y:-9})
      lab.render()
      document.querySelector('#inspect').scrollTop=0
      return document.querySelector('#inspect').innerText
    }""",shot='comparison'),
    dict(world='../crew28/report',js="lab.run(130);lab.cmd('inquiry')",shot='inquiry'),
    *[dict(world=name,viewport=[1380,975],js="""()=>{
      lab.cmd('ops')
      lab.render()
      document.querySelector('#compute30').open=true
      document.querySelector('#compute30').scrollIntoView({block:'center'})
    }""",shot=name) for name in ['division-outage','division']],
]
subprocess.run([sys.executable,'tests/shot.py','logs/deep30',json.dumps(steps)],check=True)
