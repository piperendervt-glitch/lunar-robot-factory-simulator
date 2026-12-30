import assert from 'node:assert/strict'
import {geometry} from '../src/mesh.mjs'
import {crops,shapeLeaves,lampLines,lampReadings} from '../src/future-crops.mjs'
import {pack} from '../src/assemblies.mjs'
import {domeSpec as d} from '../src/future-dome-spec.mjs'
import {glazing} from '../src/future-glazing.mjs'
import {growingHouses} from '../src/future-dome.mjs'
import {domeRoom,firstHouse} from '../src/room-dome.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {Mesh,MeshStandardMaterial,FrontSide,BackSide,ShaderLib,Group,Scene,Vector3} from 'three'

{
 const {points,faces,edges}=glazing()
 const use=new Map(),lengths=[]
 const key=(a,b)=>Math.min(a,b)*points.length+Math.max(a,b)
 for(const [x,y,z] of points)assert.ok(Math.abs(Math.hypot(x,y,z+d.radius-d.height)-d.radius)<1e-9)
 for(const [a,b,c] of faces){
  const [p,q,r]=[points[a],points[b],points[c]]
  assert.ok((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1])>0)
  for(const [i,j] of [[a,b],[b,c],[c,a]])use.set(key(i,j),(use.get(key(i,j))||0)+1)
 }
 for(const [a,b] of edges){
  const p=points[a],q=points[b]
  assert.equal(use.get(key(a,b)),p[2]===0&&q[2]===0?1:2)
  use.delete(key(a,b))
  lengths.push(Math.hypot(...p.map((x,k)=>x-q[k])))
 }
 assert.equal(use.size,0)
 assert.equal(points.length-edges.length+faces.length,1)
 const shortest=Math.min(...lengths),longest=Math.max(...lengths)
 assert.ok(shortest>=2&&longest<=2.6)
 console.log('PASS cap struts', {count:edges.length,shortest,longest,total:lengths.reduce((a,b)=>a+b)})
}

// Integrate the actual upward tray floors and downward diffuser faces.
// Check the full profile so no pole, lamp housing or branch pierces glass.
let plants=0
for(const index of [0,1]){
 let beds=0,lamps=0,outer=0,leaves=0
 for(const lit of [false,true]){
  const mesh=geometry(()=>crops(index,lit))
  for(let p=0;p<mesh.length;p+=18){
   const x=mesh[p],y=mesh[p+1]
   const area=.5*((mesh[p+6]-x)*(mesh[p+13]-y)-(mesh[p+7]-y)*(mesh[p+12]-x))
   for(let i=p;i<p+18;i+=6){
    assert.ok(mesh[i+2]>=-1e-6)
    outer=Math.max(outer,Math.hypot(mesh[i],mesh[i+1],mesh[i+2]+d.radius-d.height))
   }
   if(lit){
    assert.ok(area<0)
    lamps-=area/Math.cos(Math.PI/6)
    continue
   }
   const rgb=[mesh[p+3],mesh[p+4],mesh[p+5]]
   const pigment=rgb.reduce((sum,v)=>256*sum+Math.round(v*255),0)
   if(pigment===0x494642&&area>0)beds+=area
   const [r,g,b]=rgb.map(v=>v**2.17)
   if(g>r*1.5&&g>b*1.5&&r<.06){
    assert.ok(r>=.04&&b>=.04&&b<=.06&&g>=.1&&g<=.15)
    leaves++
    plants++
   }else if([0x496039,0x544233,0x645337,0x624d38,0x97602d,0x56633c,0x786d41,0x977d53,0x787443,0x76683d].includes(pigment))plants++
  }
 }
 assert.ok(outer<d.radius-.25)
 assert.ok(Math.abs(beds-d.bedArea)<.001)
 assert.ok(Math.abs(lamps-d.lampArea)<.001)
 assert.ok(leaves>10000)
 const bedsMesh=pack(()=>crops(index,false))
 shapeLeaves(bedsMesh)
 const {position,bladeST,normal}=bedsMesh.attributes
 let shoots=0,blades=0
 for(let i=0;i<position.count;i++){
  const type=bladeST.getZ(i)
  if(!type)continue
  assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5)
  if(i>0&&i%3)continue
  const s=bladeST.getX(i+1),t=bladeST.getY(i+1)
  assert.equal(bladeST.getZ(i+2),type)
  assert.equal(s,1)
  assert.equal(bladeST.getX(i+2),1-t)
  if(!t){
   shoots++
   blades+=type>.75?3:5
  }
 }
 assert.ok(2*shoots>=leaves&&blades>40000)
 console.log('PASS foliage',{shoots,blades})
 console.log('PASS terraced crops', {index,beds,lamps,outer,leaves})
}
assert.ok(plants<60000)
console.log('PASS crop triangle budget', {plants})

// Sum the incoherent reflections one interface at a time. Compare
// the recursion with the closed form used on both sides of the glass.
for(let i=0;i<=90;i++){
 const c=Math.cos(i*Math.PI/180),t=Math.sqrt(1-(1-c*c)/2.25)
 const rs=((c-1.5*t)/(c+1.5*t))**2,rp=((1.5*c-t)/(1.5*c+t))**2
 const r=(rs+rp)/2,R=6*r/(1+5*r),T=(1-R)*.95**(1/t)
 let reflected=r
 if(i<90){
  for(let k=1;k<6;k++)reflected+=r*(1-reflected)**2/(1-r*reflected)
  assert.ok(Math.abs(reflected-R)<1e-12)
 }
 if(!i)assert.ok(Math.abs(T-d.glassTransmission)<1e-12)
 assert.ok(R>=.2-1e-12&&T>=0&&T+R<=1+1e-12)
}
{
 const material=new MeshStandardMaterial()
 const root=growingHouses(plan,{ground:futureGround,mesh(fn){
  const mesh=new Mesh(pack(fn),material)
  mesh.castShadow=true
  return mesh
 }})
 let draws=0,casts=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  draws++
  if(o.castShadow)casts++
 })
 // The six visible meshes are unchanged. Plants now join the frame
 // and caretaker in both existing solar cascades.
 assert.equal(draws,6)
 assert.equal(casts,3)
 const front=root.getObjectByName('laminated-glazing'),back=root.getObjectByName('inner-glazing')
 assert.equal(front.geometry,back.geometry)
 assert.equal(front.material.side,FrontSide)
 assert.equal(back.material.side,BackSide)
 assert.equal(front.geometry.attributes.position.count,2*360*3)
 const sh={...ShaderLib.standard,uniforms:{}}
 front.material.onBeforeCompile(sh)
 assert.ok(sh.uniforms.poles.value.length>0)
 assert.equal(sh.uniforms.rimHeight.value.length,64)
 const lights=back.material.uniforms.lines.value
 assert.deepEqual(lights.map(v=>v.toArray()),lampLines())
 assert.ok(Math.abs(4*lights.reduce((sum,v)=>sum+v.y-v.x,0)*d.lampWidth-d.lampArea)<1e-9)
 console.log('PASS greenhouse glass and two shadow maps',{draws,casts})
 const bed=root.getObjectByName('cultivation'),near=bed.geometry
 const step=(q,range)=>{
  root.userData.update({x:q.x,y:q.y-d.span-range,z:q.z})
  return bed.geometry
 }
 const [a,b]=plan.domes
 assert.equal(step(a,41),near)
 const far=step(a,43)
 assert.notEqual(far,near)
 assert.equal(step(a,41),far)
 assert.equal(step(b,40),near)
 assert.equal(step(b,44),far)
 assert.equal(step(a,12),near)
 const triangles=g=>g.attributes.position.count/3
 assert.ok(triangles(far)<.4*triangles(near))
 // The survey reads the original linear stream. Reconstruct every
 // rendered triangle from the GPU index, including all material seams.
 for(const g of [near,far]){
  const index=g.index.array
  assert.equal(index.length,g.attributes.position.count)
  let shared=0
  for(let i=0;i<index.length;i++){
   const j=index[i]
   if(i===j)continue
   assert.ok(j<i&&g.attributes.bladeST.getZ(i)>.25)
   for(const {array,itemSize} of Object.values(g.attributes)){
    for(let k=0;k<itemSize;k++)assert.equal(array[i*itemSize+k],array[j*itemSize+k])
   }
   shared++
  }
  assert.ok(shared>index.length*.14)
 }
 // Indexed leaves must still get the cutout camera-depth prepass.
 const depth=[],camera={isPerspectiveCamera:true,layers:bed.layers,matrixWorldInverse:bed.matrixWorld}
 const item={object:bed,geometry:near,material:bed.material}
 root.getObjectByName('pressure-rings').onBeforeRender({
  renderLists:{get:()=>({opaque:[item]})},
  renderBufferDirect:(camera,scene,g,m,o)=>depth.push({g,m,o})
 },{},camera)
 assert.equal(depth.length,1)
 assert.equal(depth[0].g,near)
 assert.equal(depth[0].o,bed)
 assert.equal(depth[0].m.colorWrite,false)
 assert.equal(depth[0].m.onBeforeCompile,bed.customDepthMaterial.onBeforeCompile)
 assert.ok(far.attributes.normal.array.every(Number.isFinite))
 assert.ok(far.attributes.bladeST.array.some(k=>k>0))
 assert.equal(bed.castShadow,true)
 assert.equal(bed.receiveShadow,true)
 assert.equal(root.getObjectByName('pressure-rings').castShadow,true)
 const cropsShader={...ShaderLib.standard,uniforms:{}}
 bed.material.onBeforeCompile(cropsShader)
 const {plantAtlas,stripFlux,stripLine,distantBeds}=cropsShader.uniforms
 assert.equal(distantBeds.value,false)
 assert.equal(step(a,43),far)
 assert.equal(distantBeds.value,true)
 assert.equal(step(a,41),far)
 assert.equal(distantBeds.value,true)
 assert.equal(step(b,40),near)
 assert.equal(distantBeds.value,false)
 // An indoor transfer enters from an old exterior view. Change LOD
 // after crossing the threshold, then check both cuts on leaving.
 const scene=new Scene()
 scene.add(root)
 const room=domeRoom({root:new Group(),mesh:new Mesh(),uniforms:{place:{value:new Vector3()}},
  room:{grip:[0,0,1],walk:{levels:[0]}}})
 const cuts=[near,far,back.geometry,root.getObjectByName('horticultural-lighting').geometry]
 const saved=cuts.map(g=>({...g.drawRange}))
 for(const i of [0,1]){
  const place=plan.domes[i]
  assert.equal(step(place,44),far)
  room.enter({scene},i)
  for(const g of [far,near]){
   assert.equal(step(place,g===near?12:44),g)
   const boundary=firstHouse(g)
   assert.ok(boundary>0&&boundary<g.index.count)
   assert.deepEqual(g.drawRange,i?{start:0,count:boundary}:{start:boundary,count:Infinity})
  }
  room.leave()
  assert.deepEqual(cuts.map(g=>g.drawRange),saved)
 }
 assert.equal(d.reflectedLeafShare,.70)
 assert.match(cropsShader.fragmentShader,/directLight.color\*=solarVisibility\(\);\s*directLight.color\*=0.76;/)
 assert.deepEqual(stripLine.value.map(q=>q.toArray()),lampLines())
 assert.deepEqual(back.material.uniforms.level.value.map(q=>q.toArray()),lampReadings())
 const flux=stripFlux.value.reduce((total,cd,i)=>total+4*Math.PI*cd*(lights[i].y-lights[i].x),0)
 assert.ok(Math.abs(flux-11506880/.82)<.001)
 const {width,height,data}=plantAtlas.value.image
 assert.equal(width,2*height)
 assert.ok(28/height>=.03&&28/height<=.04)
 function at(x,y,id=0){
  const k=4*(width*Math.floor((y+14)*height/28)+height*id+Math.floor((x+14)*height/28))
  return [data[k]/40,data[k+1]/40,data[k+2]/40,data[k+3]/16]
 }
 const beer=(base,top,area,z)=>Math.exp(-.6*area*
  Math.max(0,Math.min(1,(top-z)/Math.max(.12,top-base))))
 const {bladeST,position}=near.attributes
 for(const id of [0,1]){
  let upper=0,lower=0
  const d=plan.domes[id]
  for(let i=0;i<position.count;i++){
   if(!bladeST.getZ(i))continue
   const x=position.getX(i)-d.x,y=position.getY(i)-d.y,z=position.getZ(i)-d.z
   if(Math.abs(x)>14)continue
   const [base,,top,area]=at(x,y,id)
   const fraction=beer(base,top,area,z+.025)
   if(fraction>.95)upper++
   if(fraction<.3)lower++
  }
  assert.ok(upper>100&&lower>100)
  assert.ok(at(2.9,6,id)[1]>2.4) // raised reflector
  assert.equal(at(2.9,6,id)[0],.9) // separate tray
  assert.equal(at(4.2,9.6,id)[0],.025) // deck
  console.log('PASS leaf transmission',{id,upper,lower})
 }
 // An isolated 4.4 m lettuce light, 1.1825 m above the horizontal
 // canopy. Integrate cos(theta)^2 from -t to +t for the hand result.
 const line=lights[8],h=line.w-1.19,t=Math.atan((line.y-line.x)/(2*h))
 const exact=stripFlux.value[8]*Math.cos(Math.PI/6)/h*(t+Math.sin(2*t)/2)
 let estimate=0
 for(let i=0;i<4;i++){
  const dx=h*Math.tan((i+.5)*t/2-t)
  estimate+=stripFlux.value[8]*t/(2*h)*(.8660254*h+.5*.01299)*h/(h*h+dx*dx+.01299**2)
 }
 assert.ok(Math.abs(exact-16147.78)<.01&&Math.abs(estimate/exact-1)<.025)
 // In the distance, merge the paths from the two narrow faces. The
 // projected angular product contains only 1, cos(2t) and sin(2t).
 // Choose symmetric equal-weight nodes to match their integrals.
 const twoNodes=(start,end)=>{
  const span=end-start,mid=.5*(start+end)
  const offset=.5*Math.acos(Math.sin(span)/span)
  return [mid-offset,mid+offset]
 }
 const distant=stripFlux.value[8]*Math.cos(Math.PI/6)*t/h*
  twoNodes(-t,t).reduce((sum,x)=>sum+Math.cos(x)**2,0)
 assert.ok(Math.abs(distant-exact)<1e-8)
 for(const [lo,hi] of [[-.98,.44],[.3,1.08],[-1.3,1.37]]){
  const nodes=twoNodes(lo,hi)
  const weighted=fn=>(hi-lo)*.5*(fn(nodes[0])+fn(nodes[1]))
  const cos2=(Math.sin(2*hi)-Math.sin(2*lo))*.5
  const sin2=(Math.cos(2*lo)-Math.cos(2*hi))*.5
  assert.ok(Math.abs(weighted(x=>Math.cos(2*x))-cos2)<1e-10)
  assert.ok(Math.abs(weighted(x=>Math.sin(2*x))-sin2)<1e-10)
 }
 // A .6 slope shifts a ray only .3 m at .5 m height. The actual deck
 // under the lettuce tray is blocked, as is the narrow 30 cm aisle
 // between the last two beds. Test rays to both bordering fixtures.
 assert.ok(.6*.5<2.1/2)
 for(const [x,y,index] of [[2.9,6,8],[4.2,9.6,11],[4.2,9.6,13]]){
  const lamp=lights[index]
  const blocked=Array.from({length:7},(_,k)=>{
   const s=((k+.55)/7)**2
   return at(x,y+s*(lamp.z-y))[0]>.025+s*(lamp.w-.025)+.057
  })
  assert.ok(blocked.some(Boolean))
 }
 // Halfway down a vine with 3 m2 of leaves per m2 of tray.
 assert.ok(Math.abs(beer(1.03,2.45,3,1.74)-.40657)<.00001)
 // Reintegrate all seven intervals with the 25 mm self-shadow bias
 // and quantised heights. Compare to the exact homogeneous column.
 let start=1.74,lai=0
 for(let k=0;k<7;k++){
  const stop=1.74+(lights[1].w-1.74)*((k+1)/7)**2
  lai+=3*Math.max(0,Math.min(stop,2.45-.025)-Math.max(start,1.025))/(2.45-1.025)
  start=stop
 }
 assert.ok(Math.abs(Math.exp(-.6*lai)-.40657)<.015)
 console.log('PASS quantised vine column',{transmission:Math.exp(-.6*lai)})
 // 19 tufts per drill, seven drills. Integrate this wheat bed up
 // to the tray rim, excluding tips overhanging into the aisles.
 let wheat=0
 for(let j=0;j<height;j++){
  const y=(j+.5)*28/height-14
  if(y<=7.35||y>=9.45)continue
  for(let i=0;i<height;i++){
   const x=(i+.5)*28/height-14
   if(x>.55&&x<5.1)wheat+=at(x,y)[3]*(28/height)**2
  }
 }
 const expected=19*7*18*6*.41*.014*.75
 assert.ok(Math.abs(wheat/expected-1)<.035)
 console.log('PASS nearly vertical wheat area',{wheat,expected})
 console.log('PASS strip integral, tray, aisle and vine shade',{exact,estimate,distant,flux})
 console.log('PASS two-level crops',{near:triangles(near),far:triangles(far)})
}
