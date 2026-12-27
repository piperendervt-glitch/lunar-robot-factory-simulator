import assert from 'node:assert/strict'
import * as T from 'three'
import {factories} from '../src/future-factory.mjs'
import {ports} from '../src/future-ports.mjs'
import {terraceBuildings} from '../src/future-retaining.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {tourPrint} from '../src/sensor.mjs'
import {SENSOR} from '../src/exposure.mjs'
import {worksLamps,hallLamps,roomBeams} from '../src/future-task-lights.mjs'
import {entrySpots} from '../src/future-hatch.mjs'

const kit={metal:new T.MeshStandardMaterial(),terrain:new T.MeshStandardMaterial(),ground:futureGround,
 mesh(fn,fine){return new T.Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)}}
const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' / '+b)
for(const [list,split,parts] of [[worksLamps,150,3],[hallLamps,28,2]]){
 assert.equal(list.filter(lamp=>roomBeams(lamp).length===parts).length,split)
 for(const lamp of list){
  const beams=roomBeams(lamp)
  near(beams.reduce((s,b)=>s+b[6],0),lamp[6],1e-9)
  if(beams.length===1)continue
  near(beams[0][6],lamp[6]*31/32)
  for(const b of beams.slice(1))near(b[6]*32*(parts-1),lamp[6])
  if(parts===3){
   for(const [i,[x,y,z,u,v,w]] of beams.slice(1).entries()){
    near(x+u,i?-11:11)
    near(y+v,146)
    near(z+w,.3)
   }
  }
 }
}
// Integrate the actual packed shader parameters over solid angle,
// including the second lobe or the cubic falloff of a live spot.
const integrals=new Map()
function flux(n,g){
 const key=n<0?[n,g].join(','):n
 if(!integrals.has(key)){
  const count=65536
  let sum=0
  for(let j=0;j<count;j++){
   const mu=(j+.5)/count
   sum+=n<0?T.MathUtils.smoothstep(mu,-n,g):mu**n
  }
  integrals.set(key,2*Math.PI*sum/count)
 }
 return integrals.get(key)
}
for(const [spot,w] of [[entrySpots.top,800],[entrySpots.side,225]]){
 near(flux(-spot.outer,spot.inner)*spot.peak,w*150,.01)
}
const expected={
 workLenses:[128,17760*150+20*100*100],
 workProjectors:[201,(26520+60000)*150+11*100*100],
 bridgeLens:[2,220*150],
 hallLenses:[126,22288*150],
 hallCraneLens:[2,240*150],
 hallProjectors:[7,4480*150],
 hallDoorLights:[6,6*100*100],
 'inspection-lighting':[79,6816000],
 'service-deck-strips':[264,14630400]
}
const seen=new Set(),booms=[]
for(const assemble of [factories,ports,terraceBuildings]){
 const {root}=assemble(plan,kit)
 root.updateMatrixWorld()
 root.traverse(m=>{
  if(!m.geometry?.attributes.beam)return
  const {beam,guide,otherGuide,peak,faceX,faceY,faceZ,centre,position,color}=m.geometry.attributes
  const sample=new T.Vector3(.3,.7,-1).normalize()
  // Unoccluded radiance from the last viewpoint before pixel integration.
  const eye=m.worldToLocal(new T.Vector3(639.64347,-2209.10228,-199.22596))
  const loading=m.worldToLocal(new T.Vector3(639.64345,-2205.99666,-199.27875))
  const rows=[0,0]
  let lm=0,count=0,ends=0
  for(let i=0;i<position.count;i+=36){
   const n=beam.getW(i),g=guide.getW(i)
   if(!n)continue // the separate cylinder and window circuit
   const vector=(attr,j=0)=>new T.Vector3().fromBufferAttribute(attr,i+j)
   const area=ray=>[faceX,faceY,faceZ].reduce((s,f)=>s+Math.abs(vector(f).dot(ray)),0)
   // Projection derived independently from front-facing triangles.
   let projected=0
   const centreOfBox=new T.Vector3()
   for(let j=0;j<36;j+=3){
    const a=vector(position,j),b=vector(position,j+1),c=vector(position,j+2)
    centreOfBox.add(a).add(b).add(c)
    projected+=.5*Math.max(0,b.sub(a).cross(c.sub(a)).dot(sample))
   }
   near(centreOfBox.divideScalar(36).distanceTo(vector(centre)),0,.0002)
   near(projected/area(sample),1,.005)
   near(vector(color).dot(new T.Vector3(.2126,.7152,.0722)),1)
   near(vector(beam).length(),1)
   if(peak.getY(i))near(vector(guide).length(),1)
   const pair=vector(otherGuide).length()
   near(pair,g===512?1:0)
   lm+=flux(n,g)*peak.getX(i)+flux(g)*peak.getY(i)*(pair?2:1)
   count++
   if(g===512){
    const ray=loading.clone().sub(vector(centre)).normalize()
    const lobe=a=>Math.max(0,vector(a).dot(ray))**g
    const cd=peak.getY(i)*(lobe(guide)+lobe(otherGuide))
    const L=cd/area(ray)
    if(tourPrint(Math.min(65504/SENSOR,L/136000)*47.33532)*255>220)rows[Number(centre.getX(i)>0)]++
   }else if((m.name==='hallLenses'&&n===128)||m.name==='hallDoorLights'){
    const ray=eye.clone().sub(vector(centre)).normalize()
    const cd=peak.getX(i)*Math.max(0,vector(beam).dot(ray))**n
    const L=cd/area(ray)
    const value=tourPrint(Math.min(65504/SENSOR,L/136000)*138.6745)*255
    assert.ok(value>220&&value<241,value)
    ends++
   }
  }
  if(m.name==='hallLenses')assert.equal(ends,28)
  if(m.name==='hallDoorLights')assert.equal(ends,6)
  if(m.name==='workLenses'||m.name==='workProjectors')assert.ok(Math.min(...rows)>=15,rows.join('/'))
  if(m.name==='boomLens'){
   booms.push(peak.getX(0)/136000)
   near(lm,[15078.2322,25130.387,53944.4617][booms.length-1]*150,2)
   return
  }
  const [heads,total]=expected[m.name]
  assert.equal(count,heads)
  near(lm,total,2)
  seen.add(m.name)
 })
}
assert.deepEqual(seen,new Set(Object.keys(expected)))
assert.equal(booms.length,3)
for(const [i,cd] of booms.entries())near(cd,[9,15,38][i])
console.log('PASS lamp ratings, projected areas, floor shares and resolved aisle lights')
