import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {Mesh,Vector3} from 'three'
import {carSpec,tourCar} from '../src/future-car.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {layers,substrates,scanStock,scanLevel} from '../src/scan-assets.mjs'
import {rockLevel,unpackRock,restRock} from '../src/scan-rocks.mjs'
import samples from '../src/scan/rocks.json' with {type:'json'}
import {detailScale,shutter,sweep} from '../src/optical-scale.mjs'

const file=name=>new URL('../'+name,import.meta.url)
const read=name=>readFileSync(file(name))
const near=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y)

const car=tourCar(carSpec,{mesh:(fn,fine)=>new Mesh(fine?withDetail(()=>pack(fn)):pack(fn))})
function hasDetail(distance,fov,vr=false){
 car.select({density:2,tourVR:vr},new Vector3(distance,0,0),detailScale(fov,vr))
 let detailed=false
 car.root.traverseVisible(o=>{if(o.geometry?.userData.detailed)detailed=true})
 return detailed
}
// The vertical span at the 11 m transition is 22 / sqrt(3) metres.
// Divide by twice the tangent of half the field for another lens.
for(const [fov,distance] of [[60,11],[30,23.701706],[8,90.821429],[90,6.350853]]){
 const factor=detailScale(fov)
 near(11/factor,distance)
 // Leave the hysteresis band before measuring the approach threshold.
 assert.equal(hasDetail(distance*1.25,fov),false)
 assert.equal(hasDetail(distance+.001,fov),false)
 assert.equal(hasDetail(distance-.001,fov),true)
 assert.equal(detailScale(fov,true),1)
}
assert.equal(hasDetail(30,8,true),false)
assert.equal(hasDetail(30,8),true)
const finishes=new Set()
car.root.traverseVisible(o=>{
 const a=o.geometry?.attributes
 if(!a?.finish)return
 for(let i=0;i<a.finish.count;i+=3){
  const code=a.finish.getX(i)
  finishes.add(code&31)
  assert.equal(code,a.finish.getX(i+1))
  assert.equal(code,a.finish.getX(i+2))
  near(a.weather.getX(i),a.dust.getX(i),1/65535)
 }
})
for(const id of [4,5,10,17,18,19,20,21,22,23])assert.ok(finishes.has(id),'missing tender finish '+id)
assert.deepEqual([14,15,51,52,111,112].map(rockLevel),[-1,2,2,1,1,0])
// Arc lengths during a 1/48 s exposure are 83.33, 41.67 and -62.5 mm.
assert.equal(shutter,1/48)
for(const [speed,radius,degrees] of [[4,.55,8.681179],[2,.16,14.920776],[-3,1.1,-3.255442],[0,.55,0]])
 near(sweep(speed,radius)*180/Math.PI,degrees)
for(const level of ['low','medium','high','ultra','photoreal']){
 assert.equal(scanLevel({level}),['high','ultra','photoreal'].includes(level))
 assert.equal(scanLevel({level,tourVR:true}),false)
}

// Check real JPEG frame sizes and byte counts as well as the manifest.
const embedded={}
function asset(path,size){
 assert.ok(!Object.hasOwn(embedded,path),path)
 const b=read('src/scan/'+path)
 assert.equal(b.length,size,path)
 embedded[path]=b.toString('base64')
 return b
}
function jpeg(path,size,pixels){
 const b=asset(path,size)
 assert.equal(b.readUInt16BE(0),0xffd8,path)
 assert.equal(b.readUInt16BE(b.length-2),0xffd9,path)
 for(let i=2;i+10<b.length;i+=2+b.readUInt16BE(i+2)){
  assert.equal(b[i],255,path)
  if(b[i+1]!==0xc0)continue
  assert.deepEqual([b.readUInt16BE(i+7),b.readUInt16BE(i+5)],pixels,path)
  assert.equal(b[i+9],3,path)
  return
 }
 assert.fail('Missing JPEG frame in '+path)
}
// Width in metres followed by the finish IDs. Wipes and dirt are
// overlays, independent of the selected substrate.
const spec={
 Foil002:[.4,4,5],PaintedMetal001:[.35,6,11,17,21],Metal038:[.5,3,16,22],
 Metal009:[.3,1,12,15,18,23],Metal062C:[.6,2,14,20],Fabric048:[.48,10],
 Fabric019:[.06,19],Plastic018B:[.5,7,13],Concrete034:[1.6,24],
 Scratches005:[.4,8,9],Smear001:[.25],SurfaceImperfections015:[.5]
}
assert.deepEqual(layers,Object.keys(spec))
assert.equal(substrates.length,25)
assert.equal(substrates[0],null)
for(const [name,[width,...ids]] of Object.entries(spec)){
 for(const id of ids)assert.equal(substrates[id],name)
 const m=scanStock[name],w=ids.length?1024:512
 assert.deepEqual(m.sizeM,[width,name==='Concrete034'?.8:width])
 assert.deepEqual(m.pixels,[w,name==='Concrete034'?512:w])
 assert.equal(m.source,'https://ambientcg.com/view?id='+name)
 for(const [i,map] of [m.A,m.B].entries())jpeg(map,m.bytes[i],m.pixels)
}
assert.equal(scanStock.PaintedMetal001.bg,'wear')
assert.equal(scanStock.Metal062C.heightMM,0)
assert.equal(scanStock.Smear001.tile,false)

// Weld the duplicate texture seam by the decoded position, independently
// of the loader's vertex remap. The oriented neighbours at every vertex
// must form one cycle. This catches both open edges and pinched vertices.
function closed(g,lod){
 const {position,normal}=g.attributes
 const vertices=[],byPoint=new Map(),corners=[]
 for(let i=0;i<position.count;i++){
  const p=new Vector3().fromBufferAttribute(position,i),key=p.toArray().join(',')
  if(!byPoint.has(key)){
   byPoint.set(key,vertices.length)
   vertices.push(p)
  }
  corners.push(byPoint.get(key))
  near(new Vector3().fromBufferAttribute(normal,i).length(),1)
 }
 assert.equal(vertices.length,lod.vertices)
 assert.equal(g.index.count,3*lod.faces)
 const around=vertices.map(()=>new Map()),edge=new Vector3(),other=new Vector3()
 let volume6=0
 for(let i=0;i<g.index.count;i+=3){
  const face=[0,1,2].map(j=>corners[g.index.getX(i+j)])
  const [a,b,c]=face.map(j=>vertices[j])
  edge.subVectors(b,a).cross(other.subVectors(c,a))
  assert.ok(edge.lengthSq()>0,lod.path)
  volume6+=a.dot(edge)
  for(let j=0;j<3;j++){
   const fan=around[face[j]],to=face[(j+1)%3]
   assert.ok(!fan.has(to),lod.path)
   fan.set(to,face[(j+2)%3])
  }
 }
 assert.ok(volume6>0,lod.path)
 const connected=new Set([0])
 for(const vertex of connected)for(const next of around[vertex].keys())connected.add(next)
 assert.equal(connected.size,vertices.length,lod.path)
 for(const fan of around){
  const first=fan.keys().next().value
  let i=first
  do{
   const next=fan.get(i)
   assert.ok(fan.delete(i),lod.path)
   i=next
  }while(i!==first)
  assert.equal(fan.size,0,lod.path)
 }
 assert.equal(vertices.length-lod.faces/2,2,lod.path)
}
const numbers=['60019-4','60025-241','60639-0','65035-0','67016-2']
// The sawed face of 60025-241 spans over a fifth of its bounding
// rectangle. Check that actual triangles, independent of the recorded
// cut normal, lie flat and at least 20% of the height under the soil.
function buriedPlane(g,span){
 let area=0
 for(let i=0;i<g.index.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i+j)))
  if(Math.max(a.z,b.z,c.z)>-.2*span.z)continue
  const cross=b.sub(a).cross(c.sub(a))
  if(cross.z<-.995*cross.length())area-=.5*cross.z
 }
 assert.ok(area>.2*span.x*span.y,'60025-241 saw cut')
}
assert.deepEqual(Object.keys(samples),numbers)
assert.equal(samples['60025-241'].cutType,'plane')
for(const item of Object.values(samples)){
 for(const field of ['color','normal'])jpeg(item[field],item.photo[field+'Bytes'],[1024,1024])
 assert.deepEqual(item.lods.map(l=>l.faces),[12000,2000,300])
 const forms=item.lods.map(lod=>{
  const g=unpackRock(item,lod,asset(lod.path,lod.bytes))
  closed(g,lod)
  return g
 })
 const {align,span}=restRock(item,forms)
 if(item.cutNormal)near(new Vector3(...item.cutNormal).applyMatrix3(align).z,-1)
 for(const g of forms){
  g.computeBoundingBox()
  const {min,max}=g.boundingBox,burial=-min.z/(max.z-min.z)
  assert.ok(.2<=burial&&burial<=.4)
  if(item.cutType==='plane')buriedPlane(g,span)
 }
}

const sources=read('docs/scan.md').toString()
for(const m of Object.values(scanStock))assert.ok(sources.includes(m.source),m.source)
for(const id of numbers)assert.ok(sources.includes(id),id)
assert.match(sources,/CC0 1\.0/)
assert.ok(sources.includes('https://ares.jsc.nasa.gov/astromaterials3d/faqs.htm'))
assert.ok(sources.includes('Apollo Lunar Sample Credit: NASA/These 3D reconstructed image data were produced at the Lunar Sample Laboratory Facility for Astromaterials 3D in NASA’s Acquisition & Curation Office and were funded by NASA Planetary Data Archiving, Restoration, and Tools Program, Proposal No.: 15-PDART15_2-0041.'))
for(const name of ['README.md','README.ja.md'])assert.ok(read(name).includes('docs/scan.md'))

const inventory=readdirSync(file('src/scan/'),{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
assert.equal(inventory.length,2+Object.keys(embedded).length)
const budget=15_000_000
const payload=Buffer.byteLength(JSON.stringify(embedded))+read('src/scan/rocks.json').length+read('src/scan/materials.json').length
assert.ok(payload<=budget)
// The QA build is optional. Check every built page's total size against
// the corresponding pre-scan baseline and check the actual embedded data.
const growth={}
for(const [name,baseline] of [['qa',48_142_995],['LunarRobotFactorySimulator',47_989_791]]){
 const path='play/'+name+'.html'
 if(!existsSync(file(path)))continue
 const page=read(path)
 growth[name]=page.length-baseline
 // The scans have their own budget above. Later rounds may add to the
 // page, but one file stays under the 100 MB a repository accepts. The
 // rooms and the voices of the visit (docs/visit87.md) took 19 MB of it.
 assert.ok(page.length<=90_000_000,name+' '+page.length)
 for(const [path,bytes] of Object.entries(embedded))assert.ok(page.includes(bytes),name+' '+path)
}
assert.ok(Object.keys(growth).length,'Build a local page before testing the embedded data')

console.log('PASS scan sources, physical scales, 15 closed samples, lens and shutter',{payload,growth})
