"""Matched lighting pairs, detail and control views. Run after tests/performance.py."""
import json,sys,subprocess
from pathlib import Path

steps=[]
def shot(name,world='base',camera=None,script=''):
    js="""()=>{
     lab.cmd('gPreset:ultra');lab.cmd('close');lab.cmd('m:base')
     delete lab.u.focus;delete lab.u.observe
     lab.u.optics.photo=false;lab.u.clean=false;lab.u.contact=true
     Object.assign(lab.u,"""+json.dumps(camera or {})+""")
     lab.cmd('clean')
     """+script+"""
     lab.adapt(40)
     return [lab.w.t,lab.w.sun.el*180/Math.PI]
    }"""
    steps.append(dict(world=world,js=js,shot=name))

orbit=dict(focus=[-6,-8,.23],az=.04,alt=1.02,dist=34)
# Controlled 2 degree beam, identical terrain and receiver.
sun="""const a=.62,e=Math.PI/90
 Object.assign(lab.w.sun,{az:a,el:e,x:Math.sin(a)*Math.cos(e),y:Math.cos(a)*Math.cos(e),z:Math.sin(e)})
 """
for soft in ['false','true']:
    shot('penumbra-'+soft,camera=orbit,script=sun+'lab.u.graphics.soft='+soft)
    # Same 2° beam at the actual station. The camera is 500 m away in
    # plan view. A 3° field of view keeps the shadow receiver legible.
    shot('remote-'+soft,'remote',dict(focus=[0,0,14],observe='scope',fov=3,
         az=2.498091545,alt=.043,dist=500),sun.replace('a=.62','a=4.1')+'lab.u.graphics.soft='+soft)
near=dict(mode='drive',az=2.62,alt=.21,dist=2.68)
for ao in ['false','true']:
    shot('contact-'+ao,'drive',near,'lab.u.contact=lab.u.graphics.ao='+ao)
shot('camera','drive',near,'lab.u.optics.photo=true;lab.u.graphics.dof=lab.u.graphics.grain=true')
shot('tracks','drive',dict(mode='drive',az=-1.08,alt=1.14,dist=4))
shot('soil','drive',dict(focus=[1.87,-3.55,-.12],az=2.27,alt=.74,dist=1.65),'lab.run(2987)')
shot('cut','drive',dict(focus=[1.87,-3.55,-.12],az=2.27,alt=.74,dist=1.65),'lab.run(2987);'+sun.replace('a=.62','a=1.35').replace('e=Math.PI/90','e=.17'))
# On a flat patch at the remote site, look almost along the solar ray.
for angle in [0,30]:
    shot('opposition-'+str(angle),'remote',dict(alt=.065,dist=18),
         'lab.u.az=Math.PI-lab.w.sun.az+'+str(angle)+'*Math.PI/180;lab.u.outpost={x:-300,y:-400}')
# Keep the collector camera fixed. A prescribed laboratory beam above
# the local ridge isolates the shadow-hiding peak from polar terrain.
for angle in [0,30]:
    shot('backscatter-'+str(angle),script="""
     lab.cmd('look:0');lab.u.alt=.38;lab.u.az=Math.PI/2
     const a=Math.PI/2+"""+str(angle)+"""*Math.PI/180,e=.38
     Object.assign(lab.w.sun,{az:a,el:e,x:Math.sin(a)*Math.cos(e),y:Math.cos(a)*Math.cos(e),z:Math.sin(e)})
    """)
shot('settings',script="lab.cmd('lang');lab.cmd('graphics')")
subprocess.run([sys.executable,'tests/shot.py',str(Path('logs/visual17')),json.dumps(steps)],check=True)
