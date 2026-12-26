// Front camera as in the comparison stage. Rasterize the assembled mesh
// on a 0.5 mm grid at the focus plane and label every visible hose bay.
// Charge the entire centreline segment even for a sliver of visible wrap.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {suitModel} from '../src/suit-model.mjs'
import {consoleParts} from '../src/suit-torso.mjs'

const a=new Vector3(),b=a.clone(),c=a.clone()
const range=2.01/(2*Math.tan(10.5*Math.PI/180))
const tilt=5*Math.PI/180,co=Math.cos(tilt),si=Math.sin(tilt)
const step=.0005,w=1400,h=1000
function project(v){
 const height=v.z-.897,d=range-co*v.y-si*height
 return v.set(w/2+range*v.x/d/step,100+range*(co*height-si*v.y)/d/step,1/d)
}
for(const far of [false,true]){
 const root=suitModel({far})
 const p=root.children[0].geometry.attributes.position
 const depth=new Float32Array(w*h),visible=new Int32Array(w*h).fill(-1)
 for(let i=0;i<p.count;i+=3){
  project(a.fromBufferAttribute(p,i))
  project(b.fromBufferAttribute(p,i+1))
  project(c.fromBufferAttribute(p,i+2))
  const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(w,Math.max(a.x,b.x,c.x))
  const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(h,Math.max(a.y,b.y,c.y))
  if(x0>=x1||y0>=y1)continue
  b.sub(a)
  c.sub(a)
  const area=b.x*c.y-b.y*c.x
  if(Math.abs(area)<1e-7)continue
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x+.5-a.x,dy=y+.5-a.y
   const u=(dx*c.y-dy*c.x)/area,v=(dy*b.x-dx*b.y)/area
   if(u<0||v<0||u+v>1)continue
   const z=a.z+b.z*u+c.z*v,k=y*w+x
   if(z>depth[k]){
    depth[k]=z
    visible[k]=i
   }
  }
 }
 const parts=consoleParts(far),n=far?6:16
 let start=root.userData.links.find(l=>l.name==='console').first
 for(const [index,[,g]] of parts.entries()){
  const end=start+g.attributes.position.count
  if(index===4||index===5){
   const shown=new Set()
   for(const i of visible)if(i>=start&&i<end)shown.add(Math.floor((i-start)/(6*n)))
   function midpoint(i){
    const centre=new Vector3()
    for(let j=0;j<n;j++)centre.add(a.fromBufferAttribute(p,i+6*j))
    return centre.multiplyScalar(1/n)
   }
   let projected=0,exposed=0
   for(const row of shown){
    const i=start+row*6*n
    const u=midpoint(i),v=midpoint(i+1)
    exposed+=u.distanceTo(v)
    project(u).z=0
    project(v).z=0
    projected+=u.distanceTo(v)*step
   }
   console.log({far,index,exposed,projected})
   assert.ok(projected>.035&&projected<=.15,'visible line length '+projected)
   assert.ok(exposed>.035&&exposed<=.15,'exposed hose length '+exposed)
  }
  start=end
 }
}
console.log('PASS projected hose lengths')
