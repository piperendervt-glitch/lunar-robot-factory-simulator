import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Scene,Texture,Vector3} from 'three'
import {sensor,tourPrint} from '../src/sensor.mjs'

// Read the uniforms sent to both passes, including the eye-specific frustum.
let uniforms
const renderer={
 xr:{isPresenting:false},getDrawingBufferSize:size=>size.set(1920,1080),
 setRenderTarget(){},readRenderTargetPixels(){},
 render(mesh){if(mesh.material)uniforms=mesh.material.uniforms}
}
const world=new Scene(),camera=new PerspectiveCamera(60,16/9,.1,100)
const shadow={map:{texture:new Texture()},bias:0,matrix:new Matrix4().makeTranslation(.5,.5,.5)}
Object.assign(world.userData,{lunarGround:true,lensHood:true,solarSight:1,visorShadow:shadow})
const detector=sensor(renderer),projection=camera.projectionMatrix.elements
function sample(x,level='high',shift=0){
 renderer.xr.isPresenting=level==='vr'
 projection[8]=shift
 const light=new Vector3(x/projection[0],0,-1).normalize()
 detector.draw(world,camera,light,1,1/24,{graphics:{level,aa:0}},true)
 const {sun,hoodWeights,visorDepth}=uniforms
 if(hoodWeights.value.y>0)assert.equal(visorDepth.value,shadow.map.texture)
 return sun.value.z>0?hoodWeights.value.toArray():[0,0]
}
// Horizontal blade, clear sky. At the centre the angle in degrees is
// atan(x * 16/9 * tan(30°)). The blade adds 6.5% to the .39 / angle² term.
function centre(x){
 const [image,depth]=sample(x)
 const degrees=Math.atan(x*16/9/Math.sqrt(3))*180/Math.PI
 return (image+depth)*.39*1.065/(degrees*degrees)
}
const previous=globalThis.__QA__
globalThis.__QA__=false
try{
 const light=[.99,1,1.01].map(centre)
 const expected=[.0002009938397770623,.0001984723198653493,.0001955824195242619]
 for(let i=0;i<3;i++)assert.ok(Math.abs(light[i]-expected[i])<1e-14)
 for(const values of [light,light.map(tourPrint)])
  assert.ok(Math.max(...values)-Math.min(...values)<1/255)
 assert.equal(centre(1.7),0)
 // Even if the image sees half a disc and the shadow sees none, the
 // first derivative at the handoff is zero. Halving h quarters the loss.
 const loss=h=>.5*(1-sample(1+h)[0])
 assert.ok(Math.abs(loss(1e-6)/loss(5e-7)-4)<.001)
 const [image,depth]=sample(1.002)
 assert.ok(image>0&&depth>0&&image+depth<=1)
 assert.deepEqual(sample(-1.01,'photoreal'),sample(1.01))
 // The same beam falls inside one eye and just outside the other.
 assert.deepEqual(sample(1,'vr',.01),[1,0])
 const other=sample(1,'vr',-.01)
 assert.ok(other[0]===0&&other[1]>.99&&other[1]<1)
 world.userData.lensHood=false
 assert.deepEqual(sample(1.01,'vr'),[0,0])
 assert.deepEqual(sample(1.01),[1,0])
 assert.ok(uniforms.outside.value>0&&uniforms.outside.value<1)
}finally{
 if(previous===undefined)delete globalThis.__QA__
 else globalThis.__QA__=previous
}
console.log('PASS solar image, hood, centre flare and asymmetric eyes')
