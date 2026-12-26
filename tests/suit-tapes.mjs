// Inspect the actual cut before the rigid transforms, where the width
// and the straightness of a dyed strip can be measured in metres.
import assert from 'node:assert/strict'
import {Color,Line3,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {tapes} from '../src/suit-material.mjs'
import {thigh,legFit,jointPad} from '../src/suit-limbs.mjs'
import {sleeve} from '../src/suit-cloth.mjs'

let strips=0,rows=0,widthError=0,maxBow=0
function checkBand(parts,tape,arm,far){
 const {position,normal,color,clothUV}=parts[0][1].attributes
 const point=i=>new Vector3().fromBufferAttribute(position,i)
 const target=new Color('#'+tape)
 // Contact attenuation scales all three channels together.
 const dyed=i=>Math.abs(color.getX(i)/color.getY(i)-target.r/target.g)<1e-5
  &&Math.abs(color.getZ(i)/color.getY(i)-target.b/target.g)<1e-5
 const width=arm?.011:.013
 const centers=[]
 let previous
 for(let i=0;i<position.count;i+=6){
  const painted=dyed(i)
  for(let j=i+1;j<i+6;j++)assert.equal(dyed(j),painted,'partly tinted bay')
  if(!painted)continue
  // The strip is a continuous column of the garment itself. Its two
  // long edges must share positions and normals with undyed cloth.
  for(const [a,b] of [[i,i-5],[i+5,i-4],[i+1,i+6],[i+2,i+11]]){
   assert.ok(!dyed(b),'stripe wider than one bay')
   assert.deepEqual(point(a),point(b),'gap beside stripe')
   assert.deepEqual(new Vector3().fromBufferAttribute(normal,a),
    new Vector3().fromBufferAttribute(normal,b),'normal step beside stripe')
   if(!far)assert.ok(clothUV.getX(a)>0&&clothUV.getY(a)>0,'missing woven surface')
  }
  const a=point(i),b=point(i+1),c=point(i+2),d=point(i+5)
  if(previous)assert.deepEqual(previous,[a,b],'break in stripe')
  previous=[d,c]
  widthError=Math.max(widthError,Math.abs(a.distanceTo(b)-width),Math.abs(c.distanceTo(d)-width))
  centers.push(a.clone().lerp(b,.5))
  rows++
 }
 assert.equal(centers.length,arm?(far?2:12):(far?3:14),'stripe length in courses')
 centers.push(previous[0].clone().lerp(previous[1],.5))
 const axis=new Line3(centers[0],centers.at(-1))
 for(const center of centers){
  const closest=axis.closestPointToPoint(center,true,new Vector3())
  maxBow=Math.max(maxBow,closest.distanceTo(center))
 }
 strips++
}

assert.equal(tapes.length,4)
for(const side of [-1,1])for(const fallen of [false,true])for(const far of [false,true]){
 // Same standing bend and lateral inclination as suitModel.
 const fit=fallen?null:legFit(side,side>0?1:11,side>0?-4:-7,(side>0?-2:6)*Math.PI/180)
 for(const tape of tapes){
  checkBand(sleeve(far,side,tape,fallen),tape,true,far)
  checkBand(thigh(far,side,tape,fallen,fit),tape,false,far)
 }
}
assert.ok(widthError<1e-7,'varying tape width '+widthError)
assert.ok(maxBow<.001501,'wavy tape edge '+maxBow)

// In the fallen view the viewer can see the pole of the knee bearing.
// Probe off the triangulation centre, inside the old 1.66 mm opening.
for(const far of [false,true]){
 const [[,bearing]]=jointPad(far,true,117,1)
 const mesh=new Mesh(bearing,new MeshBasicMaterial())
 for(const s of [-1,1]){
  const eye=new Vector3(.0005,.0003,s*.108)
  const ray=new Raycaster(eye,new Vector3(0,0,-s),0,.0031)
  assert.ok(ray.intersectObject(mesh).length,'open pole on folded knee')
 }
}
console.log('PASS continuous identification strips and closed knees',{strips,rows,widthError,maxBow})
