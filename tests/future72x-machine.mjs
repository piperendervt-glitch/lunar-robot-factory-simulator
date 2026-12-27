import assert from 'node:assert/strict'
import {ShaderChunk} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import * as stock from '../src/heavy-geometry.mjs'
import {excavationFinish} from '../src/future-digger.mjs'
import {retainedCover,shiftFinish} from '../src/future-machine-finish.mjs'
import {medianRadius,projectedArea} from '../src/future-grain-launch.mjs'
import {access} from '../src/future-vehicle-visibility.mjs'
import {shellFinish} from '../src/fold-optics.mjs'
import {scanFinish} from '../src/scan-finish.mjs'
import {photoFinish} from '../src/photo-finish.mjs'

// Use the mass-to-area conversion of the visible grains. Account for
// overlap once: doubling a layer squares its remaining clear fraction.
for(const grams of [0,1,3,31,72,140,390]){
 const clear=1-retainedCover(grams)
 assert.ok(Math.abs(clear-Math.exp(-projectedArea(grams/1000,medianRadius)))<1e-10)
 assert.ok(Math.abs(clear**2+retainedCover(2*grams)-1)<1e-10)
}

function finish(part,level=2){
 const make=()=>pack(()=>part==='screw'||part==='motor'
  ?stock.screw(level,part==='screw'):stock[part](level,level===2))
 const g=level===2?withDetail(make):make()
 if(['upper','wheel','chassis','arm'].includes(part))excavationFinish(g,part)
 if(['upper','wheel','chassis'].includes(part))access(g,'excavator',part)
 const {position:p,normal:n,visibility:hull}=g.attributes
 const initial=p.array.slice(),normals=n.array.slice()
 shiftFinish(g,part,null,level)
 assert.deepEqual(p.array,initial)
 assert.deepEqual(n.array,normals)
 assert.equal(g.index,null)
 const {color,finish,dust,weather,surf,visibility}=g.attributes
 const rows=[]
 for(let i=0;i<p.count;i++){
  const id=finish.getX(i)
  assert.equal(id,finish.getX(i-i%3))
  assert.equal(id&224,96)
  const cover=dust.getX(i)
  assert.ok(cover>=0&&cover<=1)
  assert.ok(Math.abs(cover-weather.getX(i))<.51/65535)
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),open=visibility?.getY(i)??1
  if(hull)assert.ok(open<=hull.getY(i))
  rows.push({x,y,z,r:Math.hypot(x,y),up:n.getZ(i),side:n.getY(i),open,cover,id:id&31,
   metal:surf.getX(i),rough:surf.getY(i),red:color.getX(i),green:color.getY(i),blue:color.getZ(i),contact:weather.getZ(i)})
 }
 return rows
}
function mean(rows,key){
 assert.ok(rows.length>0)
 return rows.reduce((sum,row)=>sum+row[key],0)/rows.length
}

for(const level of [0,1,2]){
 const wheel=finish('wheel',level)
 const hub=wheel.filter(p=>p.r<.5&&p.z>.39&&p.up>.98)
 const side=wheel.filter(p=>p.r>.91&&p.z>.37&&p.up>.98)
 assert.ok(mean(hub,'green')>mean(side,'green')+.15)
 if(!level)continue
 const web=wheel.filter(p=>p.r>.98&&p.r<1.065&&Math.abs(p.up)<.1&&Math.abs(p.z)<.27)
 const lands=wheel.filter(p=>p.contact>.98)
 const shoulder=side.filter(p=>p.open>.99&&p.green<.05&&p.contact===0)
 // A smooth, outward facing shoulder receives no downward flux.
 // The back of the wire mesh keeps its much larger impacted layer.
 assert.ok(mean(shoulder,'cover')<.004)
 assert.ok(mean(web,'cover')>.35&&mean(lands,'cover')<.05)
 assert.ok(mean(lands,'green')>mean(web,'green')+.3)
}
const drum=finish('drum')
for(const parts of [drum,finish('drum',1)]){
 const plate=parts.filter(p=>Math.abs(p.z-1.750)<.0001&&p.up>.99&&p.r>.79)
 assert.ok(mean(plate,'green')<.05&&mean(plate,'metal')>.9)
}
const ribs=drum.filter(p=>Math.abs(p.z-1.778)<.0001&&p.up>.99&&p.id===3)
assert.ok(mean(ribs,'green')>.45)
const teeth=drum.filter(p=>p.r>.925)
const roots=drum.filter(p=>p.r<.69&&Math.abs(p.z)<1.6)
assert.ok(mean(teeth,'cover')<.05&&mean(roots,'cover')>.9)
assert.ok(mean(teeth,'open')>.65&&mean(roots,'open')<.12)

const panels=finish('upper').filter(p=>p.id===6)
const lots=panels.filter(p=>Math.abs(p.y-1.2375)<.001&&p.side>.99)
const paint=new Set(lots.map(p=>p.green))
assert.equal(paint.size,6)
assert.ok(Math.min(...paint)>.655*.84&&Math.max(...paint)<.655*1.16)
assert.ok(Math.max(...paint)-Math.min(...paint)>.655*.20)
const roof=panels.filter(p=>p.z>2.8&&p.up>.99)
const face=panels.filter(p=>p.z>2.8&&Math.abs(p.up)<.01&&p.open>.5)
assert.ok(mean(roof,'cover')>mean(face,'cover')+.1)
// The tyres can block the ground without forming a trap on the
// vertical enamel above them. The open camera side is cleaner still.
assert.ok(mean(lots,'cover')<.17&&mean(face,'cover')<.04)
const arm=finish('arm'),loom=arm.filter(p=>p.id===7),foil=arm.filter(p=>p.id===5)
const stripe=arm.filter(p=>p.id===11),line=arm.filter(p=>p.id===2)
assert.ok(mean(loom,'green')<.01&&mean(loom,'metal')===0&&mean(loom,'cover')<.02)
assert.ok(mean(line,'green')<.06&&mean(line,'metal')>.95)
assert.ok(mean(stripe,'red')>4*mean(stripe,'green')&&mean(stripe,'green')>8*mean(stripe,'blue'))
assert.ok(mean(foil,'green')>.55&&mean(foil,'metal')>.8)
const motor=finish('motor').filter(p=>p.id===6),slide=finish('screw').filter(p=>p.id===3)
assert.ok(mean(slide,'rough')<.25&&mean(slide,'metal')>.95&&mean(slide,'cover')<.01)
assert.ok(mean(motor,'rough')>.45&&mean(motor,'green')>.6&&mean(motor,'metal')===0)
// Check the two shader edits against the actual shell and Three
// chunks. Both must remain absent from the ordinary play program.
for(const tour of [false,true]){
 const sh={uniforms:{},vertexShader:'#include <begin_vertex>',
  fragmentShader:'varying vec4 vSheetInfo;\nvec3 across=cross(normal,tbn[0]);\n'+ShaderChunk.lights_physical_fragment+'\n#include <opaque_fragment>'}
 shellFinish(sh,true)
 scanFinish(sh,{},tour,true)
 assert.equal(sh.fragmentShader.includes('floor(vFinish.x+.5)!=107.'),tour)
 assert.equal(sh.fragmentShader.includes('vec3 aroundS='),tour)
 // The photo preset expands Three's geometry term into declarations
 // shared by the clearcoat. They must stay in the material scope.
 const material={customProgramCacheKey:()=>'machine',onBeforeCompile:()=>{}}
 photoFinish(material,{photoFinish:true,specularAA:true},'paint')
 material.onBeforeCompile(sh)
 const filter=sh.fragmentShader.slice(sh.fragmentShader.indexOf('PhysicalMaterial material;'))
 const nx=filter.indexOf('vec3 nx=dFdx(normal),ny=dFdy(normal);')
 assert.ok(nx>0&&!/else\s*$/.test(filter.slice(0,nx)))
 assert.ok(filter.includes('float variance=(dot(nx,nx)+dot(ny,ny))/12.;'))
 assert.ok(filter.includes('pow2(pow2(material.clearcoatRoughness))+variance'))
 assert.equal(filter.slice(0,nx).split('{').length,filter.slice(0,nx).split('}').length)
 assert.ok(filter.includes('material.roughness=max(material.roughness+geometryRoughness,'))
}
console.log('PASS tour machine stocks, projected deposit, cavity access and LOD')
