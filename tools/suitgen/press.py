"""Blender 5.1, millimetre pattern pieces. Solve the shorter folds in material
space, before winding each course round the coarse inflated lining."""
import bpy
import numpy as np
from pathlib import Path
import time, sys

# laid circumference, length, machine seam positions (fractions of a turn
# from +X), then darts grouped by the point that pulls on the panel.
# Each group has a root (u, v), signed run in mm, rise/run, bow in mm,
# and number of main tucks. The workpiece's v axis points upwards.
leg=[2/48,21/48]
cuts = {
    'upper': (632,361,[],[
        (.393,.315,-212,.13,9,4),(.36,.535,-176,-.51,22,3),
        (.54,.41,184,.27,-8,3),(.915,.55,123,.41,18,2),(.956,.13,-133,-.42,5,2)]),
    'fore': (474,187,[5/40,37/40],[
        (.36,.72,-144,.24,5,3),(.934,.29,-124,-.29,-8,2),(.512,.34,92,.36,-8,2)]),
    'thigh': (690,428,leg,[
        (.436,.61,-162,-.36,6,3),(.44,.51,139,.47,11,2),
        (.572,.17,220,.37,7,3),(.961,.60,-175,.31,-14,2),(.024,.28,113,-.23,-7,2)]),
    'shin': (568,290,leg,[
        (.042,.118,169,.28,14,3),(.44,.14,-85,-.47,8,2),
        (.574,.788,188,-.31,-12,3),(.914,.175,-157,.12,-8,3),(.049,.56,-115,-.28,-6,2)]),
    'knee': (621,246,leg,[
        (.46,.44,131,-.42,3,2),(.578,.53,218,.22,12,4),
        (.656,.22,157,-.05,-5,2),(.06,.28,-79,-.53,-6,2)]),
    'elbow': (509,192,[.59,.91],[
        (.404,.41,-156,.11,-9,4),(.943,.52,98,.32,6,2),(.505,.71,72,-.33,-6,2)]),
    'boot': (620,180,[.53,.92],[
        (.035,.46,140,.37,12,2),(.47,.59,-119,-.17,5,3),
        (.841,.68,-135,.32,9,2),(.553,.41,66,-.26,-3,2)]),
    'hut': (1270,409,[12/76,26/76,49/76,65/76],[
        (.05,.59,161,.46,3,3),(.433,.582,-152,-.38,6,3),
        (.145,.13,-152,-.27,-11,2),(.386,.17,118,.38,6,2),
        (.687,.22,160,.18,-8,2),(.92,.76,-155,.41,8,2)]),
    'hips': (1220,291,[13/84,29/84,55/84,71/84],[
        (.151,.435,-129,.24,6,2),(.355,.44,138,-.29,-7,3),
        (.572,.49,144,.26,4,3),(.861,.29,-145,-.37,-9,2)])
}

def solve(name,side,seed):
    start=time.perf_counter()
    width,height,lines,groups=cuts[name]
    rng=np.random.default_rng(seed)
    uniform=rng.uniform
    # Lay out each quad with ~2.2 mm warp and weft. Scale the workspace
    # so Blender can resolve individual sub-millimetre contacts.
    nx,ny=np.ceil(np.array([width,height])/2.2).astype(int)+1
    y,x=np.mgrid[0:ny,0:nx].astype(np.float32)
    x*=width/(nx-1)
    y*=height/(ny-1)
    z=np.zeros_like(x)
    loose=np.zeros_like(x)
    def tuck(offset,t,amp,w):
        # Round the return towards the free edge. Both faces narrow as
        # they lose height. The slope goes to zero at both ends.
        weight=np.sin(np.pi*np.clip(t,0,1))**2
        f=offset/(1.12+(w-1.12)*np.sqrt(weight))
        z[:]+=amp*weight*(.69*np.exp(-.38*(f-1.72)**2)-np.exp(-1.22*f**2))
    for u,v,run,slope,bow,num in groups:
        cx=u*width+uniform(-5,5)
        cy=v*height+uniform(-9,9)
        dx=(x-cx+.5*width)%width-.5*width
        t=dx/run
        # All neighbours follow the same bent grain line. Order the
        # pleats along it and open them like a fan, without an X crossing.
        path=cy+dx*(slope+uniform(-.068,.068))+bow*np.sin(np.pi*t)
        loose+=np.exp(-(((t-.4)/.57)**2+((y-path)/(22+num*10))**2))
        pitch=uniform(20,28)
        for j in range(num):
            row=j-(num-1)*.5+uniform(-.094,.094)
            offset=y-path-row*(12+t*pitch)
            root=uniform(-.14,.04)
            w=uniform(3.5,6.9)
            span=uniform(.67,1.12)
            amp=w*uniform(.39,.82)
            a=(t-root)/span
            tuck(offset,a,amp,w)
            if j%2==0 and abs(run)>104:
                # A daughter crease starts on this one, then bends away,
                # stopping short of the neighbouring valley.
                branch=(a-uniform(.21,.41))/.64
                tuck(offset-18*branch,branch,.61*amp,.66*w)
    seam=np.full_like(x,100)
    if name=='upper':
        # The cap is cut as an arch above the sleeve join. Mirror the
        # whole stock only at bake time, including this curved stitch.
        dx=((x/width+1/48+.5)%1-.5)*48/5
        dy=(y/height-23/48)*48/14
        r=np.hypot(dx,np.maximum(0.,dy))
        seam=np.minimum(abs(y-height*23/48),np.where(dy<0,100,abs(r-1)*width*5/48))
    for u in lines:
        seam=np.minimum(seam,abs(x-u*width))
        dx=x-u*width
        for cy in np.arange(2,height,8.1):
            d=dx*rng.choice([-1,1])
            tuck(y-cy+uniform(-3,3)+d*uniform(-.33,.33),
                 (d+5)/uniform(15,37),uniform(.22,.82),uniform(1.6,3.3))
    edges=np.minimum(y,height-y)
    hold=np.clip(.58*np.exp(-(seam/3.8)**2)+.32/(1+loose*4),0,1)
    hold[(edges<2)|(x<1)|(x>width-1)]=1
    z*=np.minimum(1,edges/11)
    z+=rng.normal(0,.036,size=z.shape)*(.2+np.minimum(loose,1))
    # Make the zero-stress shape from the creased stock. The clamped
    # warp then feeds into the seam as the pins move closer together.
    density=np.clip(loose,0,1)
    # Different amounts are caught into each run of stitches. A uniform
    # feed over the entire width would make parallel accordion pleats.
    feed=np.cumsum(.039*density,axis=0)
    skew=np.cumsum(.016*density,axis=1)
    rest=np.stack([x+skew,y+feed,z],-1).reshape(-1,3)*.01
    ids=np.arange(nx*ny).reshape(ny,nx)
    quads=np.stack([ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]],-1).reshape(-1,4)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(rest.tolist(),[],quads.tolist())
    mesh.update()
    ob=bpy.data.objects.new(name,mesh)
    scene=bpy.context.scene
    scene.collection.objects.link(ob)
    pin=ob.vertex_groups.new(name="stitches")
    weights=np.rint(hold.ravel()*32)
    for k in range(1,33):
        if np.any(weights==k):
            pin.add(np.flatnonzero(weights==k).tolist(),k/32,'REPLACE')
    ob.shape_key_add(name='Pressed')
    key=ob.shape_key_add(name='Fitted')
    key.data.foreach_set('co',(np.stack([x,y,z],-1)*.01).ravel())
    key.value=0
    key.keyframe_insert(data_path="value",frame=1)
    key.value=1
    key.keyframe_insert(data_path="value",frame=4)
    cloth=ob.modifiers.new('outer cloth','CLOTH')
    s=cloth.settings
    s.quality=4
    s.mass=.014
    s.tension_stiffness=52
    s.compression_stiffness=43
    s.shear_stiffness=16
    s.bending_stiffness=.33
    s.air_damping=2
    s.vertex_group_mass=pin.name
    s.pin_stiffness=18
    s.effector_weights.gravity=0
    c=cloth.collision_settings
    c.use_collision=False
    c.use_self_collision=True
    c.self_distance_min=.0048
    c.self_friction=3
    c.collision_quality=3
    cloth.point_cache.frame_end=6
    graph=bpy.context.evaluated_depsgraph_get()
    for frame in range(1,7):
        scene.frame_set(frame)
        evaluated=ob.evaluated_get(graph)
    xyz=np.empty((ny,nx,3),np.float32)
    evaluated.data.vertices.foreach_get("co",xyz.ravel())
    xyz*=100
    assert np.isfinite(xyz).all() and abs(xyz[:,:,2]).max()<34
    target=directory/(name+str(side)+'.npz')
    np.savez(target,p=xyz,size=[width,height],lines=lines,pressed=z)
    print(target.name,nx*ny,'nodes','max depth',round(float(abs(xyz[:,:,2]).max()),2),round(time.perf_counter()-start,1),'s',flush=True)
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    scene.frame_set(1)

args=sys.argv[sys.argv.index('--')+1:]
directory=Path(args[0])
directory.mkdir(parents=True,exist_ok=True)
for i,name in enumerate(cuts):
    for side in ([0] if name in ('hut','hips') else [1,-1]):
        if len(args)==1 or name+str(side) in args[1:]:
            solve(name,side,82713+31*i+side)
