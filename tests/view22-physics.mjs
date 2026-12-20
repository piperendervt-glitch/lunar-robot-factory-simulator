import assert from 'node:assert/strict'
import {Group,Vector3,PerspectiveCamera} from 'three'
import {iceIntensity,foldPose,reflectedCamera} from '../src/optical-view.mjs'
import {winding} from '../src/glass-view.mjs'

const near=(v,q)=>assert.ok(Math.abs(v-q)<1e-9*Math.max(1,Math.abs(q)),v+' != '+q)
// r^2 in mm² goes from 2500 to 11025. At mid-batch, (2500+11025)/2.
near(winding(0).radius,.05)
near(winding(.5).radius,Math.sqrt(6762.5)/1000)
near(winding(1).radius,.105)
near(winding(1/28).guide,.065)
near(winding(1/14).guide,0)
near(winding(3/28).guide,-.065)
near(winding(.25).turn,21*Math.PI)
near(winding(.50).turn,42*Math.PI)
near(winding(.75).turn,63*Math.PI)
// Midpoints for the riser, gimbal, translation and final seating stroke.
near(foldPose(0).height,.435)
near(foldPose(.155).height,1.1875)
near(foldPose(1).height,1.94)
near(foldPose(.425).tilt,.5)
near(foldPose(.72).spread,.5)
near(foldPose(.95).level,.5)
// 136.1 W / 4 m² = 1/40 sunlight. A drop / distance of 1, 1/2,
// 1/10 makes the surface-normal irradiance 1/40, 1/20, 1/4 of sunlight.
near(iceIntensity(.1361,10,10),3072*100/40)
near(iceIntensity(.1361,10,5),3072*100/20)
near(iceIntensity(.1361,40,4),3072*1600/4)
// Mirror in the xy plane. A real eye at (2,1,3) has its conjugate at
// (2,1,-3). A ray from (x,y,0) to (2x−2,2y−1,3) projects to (−x,y).
const hub=new Group(),cam=new PerspectiveCamera(60,1,.1,1400)
reflectedCamera(cam,hub,new Vector3(2,1,3))
near(cam.position.z,-3)
for(const [x,y] of [[0,0],[.47,-.56],[-.82,.15]]){
 const p=new Vector3(2*x-2,2*y-1,3).project(cam)
 near(p.x,-x);near(p.y,y)
}
console.log('PASS  Fibre winding, tracker stroke, reflector projection and irradiance')
