import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,Vector3} from 'three'
import {convexDistances} from '../src/surface-chart.mjs'
import {cabLight,cabPitch,cabWidth,cabHeight,cabPenumbra} from '../src/future-cab-light.mjs'
import {rolledArea,rolledRadius,slopeDensity} from '../src/future-polish.mjs'
import {lensProfile} from '../src/sensor.mjs'

const close=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b}`)
// Hand arithmetic with the rounded radius 0.267 degrees. The engine
// carries the original 0.2666 degrees. Tolerance is in millimetres.
for(const [d,w] of [[.5,4.660],[1,9.320],[2,18.640],[12,111.84]])
 close(1000*cabPenumbra(d),w,.002*w)
assert.ok(cabPitch<=.002)
close(cabWidth*cabPitch,3.84)
close(cabHeight*cabPitch,2.88)
// A change of eye alone must not regenerate the passengers' shadows.
const root=new Group(),g=new BoxGeometry(1,2,.25).toNonIndexed()
g.setAttribute('color',g.attributes.normal.clone())
convexDistances(g)
const dist=g.attributes.edgeDist
// Two physical boundaries, one planar diagonal on each triangle.
for(let i=0;i<dist.count;i+=3){
 const d=new Vector3().fromBufferAttribute(dist,i)
 const e=new Vector3().fromBufferAttribute(dist,i+1)
 const f=new Vector3().fromBufferAttribute(dist,i+2)
 assert.equal(d.min(e).min(f).toArray().filter(x=>x===0).length,2)
}
const part=new Mesh(g)
part.castShadow=true
root.add(part)
let pass=0,target
const renderer={xr:{enabled:true},getRenderTarget:()=>target,setRenderTarget:t=>target=t,
 render(scene,camera){
  assert.ok(!this.xr.enabled&&target.depthTexture)
  close((camera.right-camera.left)/target.width,cabPitch)
  close((camera.top-camera.bottom)/target.height,cabPitch)
  pass++
 }}
const lamp=cabLight(renderer,new Vector3(1,0,0)),s={uniforms:{},fragmentShader:'float solarVisibility(){return 1.;}'}
lamp.bind(s)
lamp.update(root,true)
lamp.update(root,true)
assert.equal(pass,1)
part.position.x=.002
lamp.update(root,true)
assert.equal(pass,2)
assert.equal(renderer.xr.enabled,true)
assert.equal(target,undefined)
assert.ok(s.fragmentShader.includes('cabDisc('))
lamp.update(root,false)
assert.ok(!s.uniforms.cabEnabled.value)
// 2.4 mm in a 24 mm pixel, and 0.5 at the boundary of a resolved
// roll. Integrate through subpixel phases to check the mean area.
close(rolledArea(.012,.024),.1)
close(rolledArea(.0024,.001),.5)
for(const width of [.0006,.006,.024,.076]){
 const dx=(width+rolledRadius)/10000
 let area=0
 for(let i=0;i<10000;i++)area+=dx*rolledArea((i+.5)*dx,width)
 close(area,rolledRadius)
}
for(const a of [.052,.125]){
 close(slopeDensity(0,a),.5/a)
 let integral=0
 for(let i=-10000;i<10000;i++)integral+=slopeDensity((i+.5)*.001,a)*.001
 // Primitive t/(2 sqrt(t²+a²)) at ±10.
 close(integral,10/Math.hypot(10,a))
}
const [c,s1,s2,s4]=lensProfile()
close(c+4*(s1+s2+s4),1)
assert.ok(c>s1&&s1>s2&&s2>s4&&s4>0)
close(s4/c,1/(1+4/(1.08**2))**3)
console.log('PASS cab projection, penumbra, rolled edge energy, disc and PSF',lensProfile())
