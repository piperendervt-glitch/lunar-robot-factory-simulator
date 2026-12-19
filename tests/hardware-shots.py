"""From the project root run node tests/hardware-worlds.mjs, then
python tests/hardware-shots.py before (or after) against the current QA build.
Pass a list of view names after the prefix for a partial shoot.
"""
import json, os, sys, subprocess
from pathlib import Path

root = Path(os.getenv('HW_WORLDS','logs/visual19'))
scenes = {}
def view(name,world,focus,az,alt,dist,run=''):
    scenes[name] = (world, dict(focus=focus,az=az,alt=alt,dist=dist), run)

drive = "lab.cmd('collect'); lab.advance(390);"
view('base','solar',[-3.6,-.3,2.31],.48,.27,16.5)
view('rover','base',[1.38,-3.55,.50],2.07,.245,2.83,drive)
view('reactor','station',[-300,-400,5.50],2.49,.23,7.12)
view('builder','locking',[.27,-.06,1.74],.56,.21,3.65)
view('supply','cargo',[-2,-13.3,1.91],2.39,.31,10.3)
view('stone','arch',[1.93,.31,.67],.23,.20,3.27)
view('tracks','base',[0,-3.62,-.03],.5,1.1,2.7,drive)
view('night','night',[-3.1,-.47,1.68],.4,.10,16)
view('dark','stars',[-3.1,-.47,1.68],.4,.10,16)
view('ice','base',[168,-244,-6.48],-2.35,.12,12)
view('warp','base',[-3.1,-.47,1.68],.55,.26,14.4,"lab.run(1000);")
view('polar','stars',None,-2.35,.12,12)

view('hull-side','solar',[-5.25,-.87,1.79],-.23,.28,6.3)
view('hull-aft','solar',[-6.5,.02,1.97],-1.95,.24,7.9)
view('hull-deck','solar',[-1.4,-.08,1.48],1.87,.57,7.35)
view('rover-low','base',[1.35,-3.55,.52],1.05,.12,2.74,drive)
view('rover-rear','base',[1.27,-3.54,.56],-1.29,.22,2.59,drive)
view('rover-deck','base',[1.36,-3.54,.62],2.2,.93,2.31,drive)
view('reactor-core','station',[-300,-400,5.24],2.18,.07,3.13)
view('reactor-back','station',[-300,-400,5.15],-.39,.34,4.3)
view('reactor-side','station',[-300,-400,5.35],1.58,.48,4.46)
view('builder-front','locking',[.25,0,1.75],1.32,.10,3.83)
view('builder-side','locking',[.29,-.05,1.69],-.05,.17,3.4)
view('builder-top','locking',[.29,-.1,1.83],.1,1.14,2.72)
view('supply-pod','cargo',[-.36,-13.56,.82],2.7,.21,2.84)
view('supply-aft','cargo',[-2,-15.22,1.68],-.38,.22,5.55)
view('supply-side','cargo',[-.63,-14.37,1.34],1.83,.58,4.65)
view('stone-arch','arch',[2,-.31,.896],.1,.17,1.19)
view('stone-column','arch',[2.91,.1,.816],1.28,.16,1.55)
view('stone-deck','arch',[1.8,.52,1.12],2.19,1.07,2.93)
view('mesh','base',[1.373,-3.10,.19],2.95,.34,.962,drive)
view('lens','base',[1.595,-3.19,1.022],1.83,.27,.67,drive)
view('kapton','station',[-300,-399.85,-7.54],2.84,.06,.93)
view('pore','arch',[2,-.4,1.015],-.28,.14,.411)
view('gear','locking',[.82,.12,2.31],.35,.16,1.1)
view('cells','solar',[-4.43,2.74,2.05],2.62,.28,3.41)
view('louvre','station',[-298.86,-400,-6.94],2.31,.26,1.21)
view('silver','station',[-300,-399.8,-8.23],2.76,.11,.89)
view('rover-sun','station',[-300,-398.42,-8.65],2.47,.18,2.9)
view('base-sun','solar',[-3.86,.1,2.37],2.10,.28,16.55)
view('joint','arch',[2.43,-.3,1.02],.9,.42,.52)
view('low','base',[1.38,-3.55,.50],2.07,.245,2.83,drive)

def setup(name,quality='ultra'):
    world,camera,run=scenes[name]
    if name=='low':
        quality='low'
    if name in ('ice','polar'):
        camera={**camera,'outpost':dict(x=28,y=-42),'focus':None}
    return """()=>{
      lab.cmd('gPreset:%s');lab.cmd('close');lab.cmd('m:base')
      if(lab.u.clean)lab.cmd('clean')
      delete lab.u.observe;delete lab.u.outpost
      lab.u.optics.photo=false
      %s
      Object.assign(lab.u,%s,{snap:true,mode:'%s'})
      lab.cmd('clean');lab.adapt(40);lab.adapt(40)
      return [lab.w.t,lab.u.exposure?.ev,lab.w.rovers[0]?.x,lab.w.rovers[0]?.y,lab.w.rovers[0]?.a]
    }"""%(quality,run,json.dumps(camera),'drive' if run==drive and camera['focus'] is None else 'base')

if __name__=='__main__':
    prefix=sys.argv[1]
    steps=[]
    for name in sys.argv[2:] or scenes:
        steps.append(dict(world=scenes[name][0],js=setup(name),shot=prefix+'-'+name))
    for i in range(0,len(steps),18):
        subprocess.run([sys.executable,'tests/shot.py',str(root),json.dumps(steps[i:i+18])],check=True)
