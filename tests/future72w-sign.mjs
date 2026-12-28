import assert from 'node:assert/strict'
import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {signLayout,legends,stationSigns} from '../src/future-signs.mjs'
import {steady,offsets} from '../src/steady.mjs'
import {sampleProjection} from '../src/sensor.mjs'
import {motionShader} from '../src/shutter.mjs'

const plates=legends(signLayout(plan)),art=plates.get('road70')
assert.deepEqual([art.w,art.h],[650,250])
assert.deepEqual(art.lines.slice(1),[['0.9 km',407,76,38,110],['RIDGE ROAD',36,196,32]])
// Exercise the actual panel attributes and onBeforeCompile callbacks.
const ctx=new Proxy({},{get:()=>()=>{}})
const original=globalThis.document
const kit={mesh:draw=>new T.Mesh(pack(draw))}
let root
try{
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 root=stationSigns(plan,kit,{capabilities:{getMaxAnisotropy:()=>8}}).root
}finally{
 if(original===undefined)delete globalThis.document
 else globalThis.document=original
}
const plate=root.getObjectByName('road70').children[0].material
const tagged=[]
root.traverse(o=>{
 if(o.material!==plate)return
 const {routePanel,position}=o.geometry.attributes
 assert.equal(routePanel.count,position.count)
 if(routePanel.getX(0))tagged.push(o.parent.name)
 assert.ok(routePanel.array.every(n=>n===routePanel.getX(0)))
})
assert.deepEqual(tagged.sort(),['road690','road70'])
const sh={...T.ShaderLib.physical,uniforms:{}}
plate.onBeforeCompile(sh)
assert.match(sh.fragmentShader,/textureGrad\(map,pointInk,dxInk,dyInk\)/)
assert.match(sh.fragmentShader,/if\(inkCentre\)gl_FragColor.a=.25;/)
// Include the inner edge of the white stroke (8 + 4/2) on both
// boards, with room for the two-pixel reconstruction footprint.
assert.match(sh.fragmentShader,/card\.x\*\(10\.\/650\.\)\+2\.\*d/)
for(const key of ['road70','road690'])assert.ok(plates.get(key).w*10/650>=8+4/2)
const camera=new T.PerspectiveCamera(60,16/9,.055,13000)
camera.userData.moving=[]
let code
const blend=steady({setRenderTarget(){},render(mesh){
 if(mesh.material.uniforms.jitter)code=mesh.material.fragmentShader
}})
const offset=()=>{
 plate.onBeforeRender(null,null,camera)
 return sh.uniforms.panelShift.value.toArray()
}
// For an oblique panel a pixel projects to the parallelogram spanned
// by these two vectors (atlas texels). No temporal phase may move its
// centroid. The variance in each local axis is 1/12, including the
// width of each of the nine filtered third-pixel subareas.
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,[a,b])
const dx=[3.2,-.3],dy=[.1,2.7]
for(const [i,phase] of offsets.entries()){
 camera.userData.rideTime=i/96
 const restore=blend.aim(camera,1920,1080)
 const [x,y,active]=offset()
 assert.deepEqual([x,y,active],[...phase,1])
 const centre=new T.Vector3(0,0,-3).project(camera)
 const u=-960*centre.x,v=-540*centre.y
 for(let k=0;k<2;k++){
  const s=[]
  for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++)
   s.push((u-x+l/3)*dx[k]+(v-y+j/3)*dy[k])
  near(s.reduce((a,b)=>a+b,0)/9,0)
  const width=dx[k]**2+dy[k]**2
  near(s.reduce((a,b)=>a+b*b,0)/9+width/108,width/12)
 }
 restore()
 assert.deepEqual(offset(),[0,0,0])
 blend.resolve({texture:new T.Texture()},camera,1920,1080)
}
assert.match(code,/if\(coverage&&!inkCentre\)c=clamp/)
// While driving, the surrounding ground is filtered independently.
// A linear ramp must keep its centre and a fixed second moment.
assert.match(code,/integrated\+=c\*\(wx\[x\+1\]\*wy\[y\+1\]\)/)
for(const jitter of offsets.flat()){
 const w=[.5*(.5+jitter)**2,.75-jitter*jitter,.5*(.5-jitter)**2]
 for(let k=0;k<3;k++)near(w.reduce((s,a,i)=>s+a*(i-1+jitter)**k,0),[1,0,.25][k])
}
assert.match(code,/history=mix\(history,1\.\/clamp\(movement,1\.\/history,1\.\),stroke\);/)
// A supersampled still retains its own 8x8 subpixel offsets.
const restore=sampleProjection(camera,1920,1080,{x:.4375,y:-.4375})
assert.deepEqual(offset(),[0,0,0])
restore()

// Integrating the triangle across one pixel gives weights 1/8, 3/4,
// 1/8. Over a longer shutter every sample on the fully traversed span
// has the same weight. Compare with dense numerical quadrature of the
// developed image of a single stroke, including fractional endpoints.
assert.match(motionShader,/float shutterArea\(float x\)/)
assert.match(motionShader,/return x<0\.\?\.5\*d\*d:1\.-\.5\*d\*d;/)
const area=x=>{
 const d=Math.max(0,1-Math.abs(x))
 return x<0?.5*d*d:1-.5*d*d
}
const weight=(i,width)=>(area(i+.5*width)-area(i-.5*width))/width
assert.deepEqual([-1,0,1].map(k=>weight(k,1)),[.125,.75,.125])
// The shutter follows the main direction. The other pixel axis has
// a one-pixel width for any shutter length.
const across=[-1,0,1].map(k=>weight(k,1))
near(across[2]-across[0],0)
near(across[0]+across[2],.25)
for(const width of [.65,1.5,3.1,5.9,7.6,23,32]){
 const end=Math.ceil(.5*width)
 let mass=0,centre=0,last=1
 for(let k=-end;k<=end;k++){
  const w=weight(k,width)
  mass+=w;centre+=w*k
  if(k>=0){assert.ok(w<=last+1e-12);last=w}
  let sum=0
  const n=8192
  for(let i=0;i<n;i++)sum+=Math.max(0,1-Math.abs(k+width*((i+.5)/n-.5)))
  assert.ok(Math.abs(w-sum/n)<1e-6)
 }
 near(mass,1);near(centre,0)
}
console.log('PASS road lettering, jitter phases, ink footprint, film grid and integrated shutter')
