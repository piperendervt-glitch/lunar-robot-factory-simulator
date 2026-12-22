"""Reproducible, offline camera inputs for play/qa.html?manual.

Call setup once per view, then refresh after each graphics change. Only setup
may replace the test fixture or issue a command to an instrument. No simulation
steps, movement or re-aiming between variants.
"""
import json
import subprocess
from functools import lru_cache

SCENES = ('day', 'low-sun', 'lamps', 'earthshine', 'base', 'base-close',
          'rover', 'remote', 'launch', 'flight', 'ryugu', 'ryugu-close',
          'rock', 'catalog')


@lru_cache(None)
def lighting():
    # Hold the landing hardware fixed. Change the sky clock, not the
    # direction, colour or brightness of individual sources by hand.
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
        import {sky,terrainLight} from './src/physics.mjs'
        import {init,ground} from './src/sim.mjs'
        const w=init(), at=t=>({t,sun:sky(t,undefined,w)})
        const night=at(11383200)
        if(night.sun.vis||!night.sun.earthVis||terrainLight(night.sun,-3.1,-.47,20,w))
          throw Error('Earthshine and a fully shaded tower required')
        const z=ground(-3.1,-.47,w)+.5
        let low
        for(let t=0;t<16000000;t+=21600){
          const s=sky(t,undefined,w)
          if(s.el>0&&s.el<Math.PI/180&&s.vis===1&&terrainLight(s,-3.1,-.47,z,w)===1){
            low={t,sun:s}
            break
          }
        }
        if(!low)throw Error('No low solar disc')
        console.log(JSON.stringify({'low-sun':low,lamps:night,earthshine:night}))
    """]))


@lru_cache(None)
def landed():
    # The lunar base and Ryugu surface are simultaneous in this campaign.
    # Preserve the old campaign file. Recreate it in memory when its schema
    # predates the current simulator, as on a fresh checkout.
    return subprocess.check_output(['node', '--input-type=module', '-e', """
        import {existsSync,readFileSync} from 'node:fs'
        import {startWorld} from './src/starts/index.mjs'
        import {SAVE_VERSION,advanceTicks,command} from './src/sim.mjs'
        const file='logs/ryugu48/states/landed.json'
        const cached=existsSync(file)&&readFileSync(file,'utf8')
        if(cached&&JSON.parse(cached).v===SAVE_VERSION){
          process.stdout.write(cached)
        }else{
          const w=await startWorld('direct')
          const orders=[{action:'touch',speed:.02}]
          const error=command(w,'ryugu',['plan',{orders}])
          if(error)throw Error(error)
          advanceTicks(w,Math.round((160625800-w.t)*30))
          process.stdout.write(JSON.stringify(w))
        }
    """]).decode('utf8')


def setup(page, name):
    if name not in SCENES:
        raise ValueError(name)
    developed = name in ('base', 'base-close', 'ryugu', 'ryugu-close', 'rock')
    if developed and not page.evaluate('!!window.photo49Landed'):
        page.evaluate("data=>{window.photo49Landed=data}", landed())
    light = lighting()[name] if name in ('low-sun', 'lamps', 'earthshine') else None
    page.evaluate("""([name,developed,light])=>{
        const {w,u,cmd}=lab
        window.photo49Landing??=JSON.stringify(w)
        const source=JSON.parse(developed?window.photo49Landed:window.photo49Landing)
        if(source.v!==w.v||developed&&source.ryuguReport?.mission.surface.z!==0)
          throw Error('Wrong photography fixture')
        cmd('close')
        if(u.clean)cmd('clean')
        for(const key of ['focus','observe','ryugu','pan','inspectFocus'])delete u[key]
        for(const key of Object.keys(w))delete w[key]
        Object.assign(w,source,light)
        Object.assign(u,{mode:'base',az:2.1,alt:.28,dist:16.5,fov:52,snap:true})
        u.optics.photo=false
        if(name==='launch'||name==='flight'){
          lab.launch(name==='launch'?4.75:52)
          return
        }
        // Use the same catalog fixture as tests/graphics.py.
        if(name==='catalog')w.realism.structure=true
        lab.render(9)
        cmd('m:base')
        if(name==='lamps'||name==='earthshine'){
          cmd('lamp:all:0:'+(name==='lamps'))
          if(w.lights.base!==(name==='lamps'))throw Error('Lamp command')
          cmd('close')
        }
        if(name==='catalog')cmd('m:build')
        else if(name==='remote'){
          cmd('look:0')
          // Turn the rover camera toward the lander.
          Object.assign(u,{az:.52,alt:-.12,fov:68})
        }else if(name==='rock'||name.startsWith('ryugu')){
          cmd('ryView:'+(name==='ryugu'?'ryuguBody':'ryugu'))
          if(name!=='ryugu')Object.assign(u,{az:0,alt:-.21,fov:42})
        }else{
          const [focus,az,alt,dist]=({
            base:[[0,-11,.5],.32,.84,48],
            'base-close':[[2,.3,1.65],.65,.38,9.7],
            rover:[[-1,-3.6,.51],1.05,.21,2.85]
          })[name]||[[-3.1,-.47,1.78],2.1,.28,16.5]
          Object.assign(u,{focus,az,alt,dist})
        }
    }""", [name, developed, light])
    if name == 'rock':
        # Repeat the rock inspection from tests/ryugu48.py. The anchor is
        # measured from the principal point in units of the image height.
        x, y = page.evaluate("""()=>{
            lab.adapt(12)
            const {panelWidth=0,panelHeight=0}=lab.u.ryugu
            const h=innerHeight
            return [(innerWidth-panelWidth)/2-150*h/900,
                    (h-(panelWidth?0:panelHeight))/2-228*h/900]
        }""")
        page.mouse.dblclick(x, y)
        page.evaluate("Object.assign(lab.u,{az:.2,alt:-.12,fov:26});void 0")


def refresh(page, name):
    page.evaluate("""name=>{
        const {u,cmd}=lab
        if(lab.modal)cmd('close')
        if(name==='catalog'){
          if(u.clean)cmd('clean')
          cmd('shapes')
        }else if(!u.clean)cmd('clean')
        // Settle exposure on this exact image, with the QA synchronous
        // meter. These frames are never part of a timing sample.
        lab.adapt(40)
        lab.adapt(40)
        if(name==='remote'&&(u.observe!=='rover'||lab.w.camera!==0||u.offline))
          throw Error('Rover camera offline')
        if(name==='catalog'&&document.querySelectorAll('#shapeList img').length!==8)
          throw Error('Incomplete construction previews')
    }""", name)
    if name == 'catalog':
        page.wait_for_function("""()=>lab.iconStats.waiting===0 &&
         [...document.querySelectorAll('#shapeList img')].every(i=>i.src)""")
        page.evaluate("Promise.all([...document.querySelectorAll('#shapeList img')].map(i=>i.decode()))")
