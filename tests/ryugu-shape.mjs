import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gamePoint,survey,convert} from '../tools/ryugu-shape.mjs'
import {STEP,VOLUME,radius} from '../src/ryugu-shape.mjs'

const close=(x,y,tolerance)=>assert.ok(Math.abs(x-y)<=tolerance,x+' vs '+y)
const rad=Math.PI/180
const direction=(lat,lon)=>[Math.cos(lat*rad)*Math.cos(lon*rad),Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad)]
const model=survey(),{stats:obj,ray}=model
assert.equal(obj.sha256,'012421d8fc981cede420b71ca34805cf71e6abfef26cdb750534600cc3adbd16')
assert.deepEqual([obj.vertices,obj.faces,obj.back],[25350,49152,23])
assert.deepEqual(obj.ranges.flat().map(x=>+x.toFixed(5)),[-.50584,.51273,-.51332,.50588,-.47563,.48863])
close(obj.volume,377267000,500)
close(obj.area,2741014,.5)
close(obj.mean,448.250,.0005)
close(obj.min,377.56,.005)
close(obj.max,525.53,.005)
assert.deepEqual(obj.centroid.map(x=>+x.toFixed(3)),[.361,.160,.013])
close(obj.medianEdge,11.36,.005)

// OBJ records 1, 1719 and 22524, rounded to 10^-5 km. X in metres,
// -Y in metres, -Z in metres. Include both hemispheres and signs of Y.
for(const [n,km,metres] of [
 [1,[-.25781,.24971,.25936],[-257.81,-249.71,-259.36]],
 [1719,[-.04237,.08536,.48863],[-42.37,-85.36,-488.63]],
 [22524,[-.00013,-.11183,-.47563],[-.13,111.83,475.63]],
 [18982,[.39665,-.34474,-.00106],[396.65,344.74,1.06]]
]){
 gamePoint(km).forEach((x,i)=>close(x,metres[i],1e-10))
 model.vertices[n-1].forEach((x,i)=>close(x,metres[i],.0001))
}
const {stats:grid,data}=convert(model)
// Windows checkouts can use CRLF throughout. Compare every byte, including
// the final newline, and reject mixed endings as well as changes to the grid.
const checkedIn=readFileSync(new URL('../src/ryugu-data.mjs',import.meta.url),'utf8')
const expected=checkedIn.includes('\r\n')?data.replaceAll('\n','\r\n'):data
assert.ok(expected===checkedIn,'Rebuild the radial grid with node tools/ryugu-shape.mjs')
assert.ok(grid.bytes<300000)
assert.equal(grid.samplesCount,258482)
assert.equal(VOLUME,Math.round(grid.volume))
close(grid.volume/obj.volume,1,.00005)
close(grid.area/obj.area,1,.005)
close(grid.mean,obj.mean,.01)
close(grid.min,obj.min,.01)
close(grid.max,obj.max,1)
assert.ok(grid.maxError<=.01&&grid.rms<.006)
assert.throws(()=>radius(45),RangeError)
for(const [lat,lon,r] of [[0,0,503.44],[0,90,510.42],[0,-90,480.66],[0,180,498.18],[90,0,441.62],[-90,0,433.44]])
 assert.equal(radius(lat,lon),r)
for(let lon=-360;lon<=360;lon+=.25)for(const lat of [-90,90]){
 assert.equal(radius(lat,lon),radius(lat,0))
 close(radius(lat-Math.sign(lat)*1e-8,lon),radius(lat,0),1e-5)
}
for(let lat=-90;lat<=90;lat+=.25)for(const lon of [0,180]){
 assert.equal(radius(lat,lon),radius(lat,lon-360))
 close(radius(lat,lon-1e-8),radius(lat,lon-360+1e-8),1e-5)
}
const hits=[]
ray(direction(76.5,90),hits)
assert.deepEqual(hits.sort((a,b)=>a-b).map(x=>+x.toFixed(3)),[422.129,429.349,488.921])
assert.equal(radius(76.5,90),488.92)

// Error in radius. Each sample counts once (the OBJ repeats some
// seam vertices). Report the outer intersection and original face
// separately because a single radius cannot represent an overhang.
function measure(){
 const errors=[]
 let squared=0,worst={error:-1}
 return {
  add(lat,lon,expected,actual){
   const error=Math.abs(expected-actual)
   errors.push(error)
   squared+=error*error
   if(error>worst.error)worst={error,lat,lon,expected,actual}
  },
  result(){
   errors.sort((a,b)=>a-b)
   const count=errors.length,percentile=q=>errors[Math.ceil(count*q)-1]
   return {count,above1m:errors.filter(x=>x>1).length,rms:Math.sqrt(squared/count),p95:percentile(.95),p99:percentile(.99),worst}
  }
 }
}
function compare(points){
 const outer=measure(),raw=measure()
 let hidden=0
 for(const p of points){
  const r=Math.hypot(...p),u=p.map(x=>x/r),[x,y,z]=u
  const lat=Math.atan2(z,Math.hypot(x,y))/rad,lon=Math.atan2(y,x)/rad
  const actual=radius(lat,lon),expected=ray(u)
  if(expected-r>1e-4)hidden++
  outer.add(lat,lon,expected,actual)
  raw.add(lat,lon,r,actual)
 }
 return {outer:outer.result(),raw:raw.result(),hidden}
}
const vertices=compare(model.vertices)
const faces=compare(model.faces.map(([a,b,c])=>a.map((x,i)=>(x+b[i]+c[i])/3)))
const centres=measure()
let folds=0
for(let lat=-90;lat<=90;lat+=STEP)for(let lon=0;lon<360;lon+=STEP){
 const distances=[]
 close(radius(lat,lon),ray(direction(lat,lon),distances),.01)
 if(Math.max(...distances)-Math.min(...distances)>1e-4)folds++
 if(lat<90){
  const y=lat+STEP/2,x=lon+STEP/2
  centres.add(y,x,ray(direction(y,x)),radius(y,x))
 }
}
const cells=centres.result()
if(process.argv[1]?.endsWith('ryugu-shape.mjs'))console.log(JSON.stringify({obj,grid,vertices,faces,cells,folds},null,2))
assert.deepEqual([vertices.hidden,faces.hidden,folds],[18,42,181])
assert.ok(vertices.outer.rms<.81&&vertices.outer.worst.error<63)
assert.ok(faces.outer.rms<.36&&faces.outer.worst.error<31)
assert.ok(cells.rms<.54&&cells.worst.error<63&&cells.p99<.58)
assert.ok(vertices.raw.rms<1.65&&vertices.raw.worst.error<72)
assert.ok(faces.raw.rms<1.21&&faces.raw.worst.error<72)
console.log('PASS 46 OBJ geometry, axes, outer intersections, packed radius grid, interpolation and seams')
