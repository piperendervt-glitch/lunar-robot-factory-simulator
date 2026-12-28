import assert from 'node:assert/strict'
import {ShaderChunk} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import * as stock from '../src/excavator-shapes.mjs'
import {retainedCover,plantFinish} from '../src/future-machine-finish.mjs'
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
 const draw={screw:stock.plunger,motor:stock.sleeve}[part]??stock[part],make=()=>pack(()=>draw(level))
 const g=level===2?withDetail(make):make()
 if(['upper','wheel','chassis'].includes(part))access(g,'excavator',part)
 const {position:p,normal:n,visibility:hull}=g.attributes
 const initial=p.array.slice(),normals=n.array.slice()
 plantFinish(g,part,null,level)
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

for(const level of [1,2]){
 const wheel=finish('wheel',level)
 // The folded bars run on their crowns. Between them the skin keeps soil.
 const lands=wheel.filter(p=>p.contact>.98),skin=wheel.filter(p=>p.r>1.015&&p.r<1.03&&Math.abs(p.up)<.1&&Math.abs(p.z)<.372)
 assert.ok(mean(lands,'cover')<.05&&mean(skin,'cover')>5*mean(lands,'cover'))
 // A smooth, outward facing side of a rim receives no downward flux.
 const shoulder=wheel.filter(p=>p.r>.9&&p.r<1.05&&p.z>.36&&p.up>.98&&p.open>.99)
 if(level===2)assert.ok(mean(shoulder,'cover')<mean(skin,'cover')/3)
 // Five colours of paint and stock survive under the soil.
 const disc=wheel.filter(p=>p.id===17&&p.red>.3&&p.r<.9)
 assert.ok(mean(disc,'red')>5*mean(disc,'blue')&&mean(disc,'metal')===0)
}
const drum=finish('drum')
const lips=drum.filter(p=>p.r>.905),bed=drum.filter(p=>p.r>.5&&p.r<.78&&Math.abs(p.z)<1.6)
assert.ok(mean(lips,'cover')<.12&&mean(bed,'cover')>.6)
assert.ok(mean(lips,'open')>.5&&mean(bed,'open')<.3)

// Tyres can block the ground without forming a trap on the enamel above
// them. Upward faces collect more than upright ones, high ones least.
const upper=finish('upper').filter(p=>p.id===6),belly=finish('chassis').filter(p=>p.id===6||p.id===17)
const roof=upper.filter(p=>p.z>2.2&&p.up>.99),face=upper.filter(p=>p.z>2.2&&Math.abs(p.up)<.01&&p.open>.5)
assert.ok(mean(roof,'cover')>mean(face,'cover')+.1&&mean(face,'cover')<.08)
assert.ok(mean(belly,'cover')>3*mean(face,'cover'))
const arm=finish('arm'),loom=arm.filter(p=>p.id===7)
assert.ok(mean(loom,'metal')===0&&mean(loom,'cover')<mean(arm,'cover'))
const rod=finish('screw').filter(p=>p.metal>.8),sleeve=finish('motor').filter(p=>p.id===6)
assert.ok(mean(rod,'cover')<.01&&mean(rod,'rough')<.45&&mean(sleeve,'green')>.6)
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
