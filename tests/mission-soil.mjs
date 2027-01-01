// CPU-only check. The physical mission keeps its surveyed grid, soil
// pressure and excavation ledger while the rendering style changes.
import assert from 'node:assert/strict'
import * as T from 'three'
import {solarShader} from '../src/shadows.mjs'
import {faceNormals} from '../src/ground-grid.mjs'
import {missionSoil} from '../src/mission-soil.mjs'
import {terrainState,STRIDE} from '../src/terrain.mjs'
import {stoneField,selectStones,stoneMesh} from '../src/stones.mjs'
import {reliefSurface,missionRelief} from '../src/soil-shader.mjs'
import {grainSlopes,grains} from '../src/cinematic-soil-shader.mjs'
import {photoFlag} from '../src/photo-light.mjs'

const w={terrain:terrainState(),lines:[],buildings:[]}
const initial=structuredClone(w)
const plane=(x,y)=>.10*x-.05*y
const eye={x:14,y:4,z:2}
const view={eye,lens:0,projection:0,axis:new T.Vector3(),cone:0}
const tile={i:1,j:0}
const choose=(mission,where=tile)=>selectStones(where,w,3,plane,{...view,mission},null,true).list
const previous=choose(false),detailed=choose(true)
assert.ok(detailed.length>100)
assert.deepEqual(detailed.map(s=>[s.x,s.y,s.z,s.d]),previous.map(s=>[s.x,s.y,s.z,s.d]))
assert.deepEqual(choose(false),previous)
assert.deepEqual(choose(true,{i:1,j:0}),detailed)
assert.deepEqual(choose(true,{i:7,j:0}),[])

function exposed(list){
 const {parts,position,normal}=stoneMesh(list,plane)
 assert.equal(parts.length,list.length)
 assert.ok(normal.every(Number.isFinite))
 let sum=0
 for(const s of parts){
  assert.equal(s.z,plane(s.x,s.y))
  let low=Infinity,high=-Infinity
  for(let k=s.from*3;k<s.to*3;k+=3){
   const h=position[k+2]-plane(position[k],position[k+1])
   low=Math.min(low,h);high=Math.max(high,h)
  }
  assert.ok(low<=0&&high>0&&high<.04)
  sum+=high
 }
 return sum/parts.length
}
assert.ok(exposed(detailed)>2*exposed(previous))
assert.deepEqual(w,initial)

// Change quality with another wave of geometry still in progress, then
// leave via the hidden headset field and recover the exact first tile.
const terrain=new T.MeshStandardMaterial()
const stones=stoneField(new T.Scene(),{},{value:new T.Vector4(1,0,0,0)},{})
const toggle=missionSoil(terrain,stones.material)
for(const m of [terrain,stones.material])photoFlag(m,'PHOTO_TILES',true)
const programs=()=>[terrain,stones.material].map(m=>Object.keys(m.defines))
const legacy=programs()
const step=density=>stones.update(w,10,0,density,plane,true,eye)
function first(){
 step(3)
 const visible=stones.group.children.filter(t=>t.visible)
 assert.equal(visible.length,1)
 assert.ok(stones.busy()>0)
 return visible[0].geometry.attributes.position.array.slice()
}
const base=first()
toggle(true)
const versions=[terrain.version,stones.material.version]
toggle(true)
assert.deepEqual([terrain.version,stones.material.version],versions)
assert.ok(programs().every(keys=>keys.includes('PHOTO_MISSION')))
assert.notDeepEqual(first(),base)
step(3)
toggle(false)
step(0)
assert.equal(stones.group.visible,false)
assert.deepEqual(programs(),legacy)
assert.deepEqual(first(),base)
assert.deepEqual(w,initial)

// Pressed and excavated cells both suppress loose stones without changing
// the random stream in the next cell. Changes are in metres and pascals.
const selected=detailed.find(s=>s.d>.08)
const left=Math.floor(selected.x*10),bottom=Math.floor(selected.y*10)
for(const [bed,value] of [['pressure',8000],['dz',-.03]]){
 for(let i=left;i<=left+1;i++)for(let j=bottom;j<=bottom+1;j++)w.terrain[bed][i+j*STRIDE]=value
 const next=choose(true)
 assert.ok(!next.some(s=>s.x===selected.x&&s.y===selected.y))
 assert.ok(next.length>detailed.length*.9)
 w.terrain[bed]={}
}
assert.deepEqual(choose(true),detailed)

// Stones use the same solar shader and PHOTO_MISSION flag but do not
// provide the survey origin or a vertex attribute for excavated soil.
for(const [active,desktop] of [[false,true],[true,true],[false,false],[false,true],[false,false]]){
 toggle(active,desktop)
 for(const [m,grid] of [[terrain,true],[stones.material,false]]){
  const sh={...T.ShaderLib.standard,defines:m.defines,uniforms:grid?{uOrigin:{}}:{}}
  solarShader(sh,true)
  assert.equal(!!m.defines.PHOTO_MISSION,active)
  assert.equal(!!m.defines.PHOTO_LANDING_SLOPE,desktop&&grid)
  if(desktop&&grid){
   assert.match(sh.vertexShader,/landingGradient\(position.xy\)\*normal.z/)
   assert.match(sh.vertexShader,/disturbed==0\./)
   assert.match(sh.vertexShader,/vNormal=normalize\(transformedNormal\+normalMatrix\*correction\)/)
  }else assert.equal(sh.vertexShader,T.ShaderLib.standard.vertexShader)
 }
}
assert.deepEqual(programs(),legacy)

// Compare the six-neighbour gradient against Three's actual triangle
// winding. Removing the 6 mm ripple must retain the supporting incline.
const patch=new T.PlaneGeometry(4,4,40,40)
const {position,normal}=patch.attributes
const ripple=(x,y)=>.006*Math.sin(6*x+2*y)*Math.cos(5*y)
for(let i=0;i<position.count;i++){
 const x=position.getX(i),y=position.getY(i)
 position.setZ(i,plane(x,y)+ripple(x,y))
}
faceNormals(patch)
for(let j=1;j<40;j++)for(let i=1;i<40;i++){
 const k=i+j*41,x=position.getX(k),y=position.getY(k)
 const a=ripple(x+.1,y)-ripple(x-.1,y),b=ripple(x,y+.1)-ripple(x,y-.1)
 const c=ripple(x+.1,y+.1)-ripple(x-.1,y-.1)
 assert.ok(Math.abs(normal.getX(k)/normal.getZ(k)+(2*a-b+c)/.6+.10)<1e-6)
 assert.ok(Math.abs(normal.getY(k)/normal.getZ(k)+(2*b-a+c)/.6-.05)<1e-6)
}
patch.dispose()

// The same grain filters are used in the tour and on the landing site.
// Neither the lookout's permanent road nor its bends are part of the game.
assert.ok(grains.includes(grainSlopes('-bedAxes*rakeAxis')))
assert.ok(missionRelief.includes(grainSlopes('longStep')))
assert.doesNotMatch(missionRelief,/lunarSummit|lunarHill|talusPoint/)
assert.doesNotMatch(reliefSurface,/lunarChip|lunarBand|looseBed/)
console.log('PASS Mission soil follows the bed, respects wheel pressure and restores the previous geometry')
