import assert from 'node:assert/strict'
import {model,pack,scoopAt,updateNormals} from '../src/assemblies.mjs'
import {coverage,stain} from '../src/deposition.mjs'
import {hatch,nose,reflector,wing} from '../src/hardware.mjs'
import {box,withDetail} from '../src/mesh.mjs'
import {settledDust} from '../src/microstructure.mjs'
import {writeMission} from '../src/save.mjs'
import {init,SAVE_VERSION} from '../src/sim.mjs'
import {attachCharts,retainPose} from '../src/surface-chart.mjs'
import {weatherVertices} from '../src/weather-vertices.mjs'

const rich=fn=>withDetail(()=>pack(fn))
const close=(x,y)=>assert.ok(Math.abs(x-y)<1/65535,x+' vs '+y)
const w=init(),r=w.rovers[0]
Object.assign(r,{wheel:800,dust:{rear:583,front:.05,scoop:1.2}})
const saved=()=>{
 let bytes
 writeMission(data=>{bytes=Buffer.from(data)},w)
 return bytes
}
const before=saved(),rig=withDetail(()=>model('rover'))
const wheel=rig.parts.wheels[0]
function expose(g,kind,owner){
 stain(g,kind,owner)
 const raw=g.attributes.dust.array.slice()
 weatherVertices(g,kind,owner)
 assert.deepEqual(g.attributes.dust.array,raw)
 return g.attributes.weather
}
const rolling=expose(wheel.geometry,'wheel',r),first=rolling.array.slice()
wheel.rotation.z+=1.73
wheel.updateMatrixWorld()
// Force a fresh evaluation, including a different spin angle and
// brand-new GPU buffers. Both histories are past the contact plateau.
const fresh=wheel.geometry.clone()
fresh.deleteAttribute('weather')
assert.deepEqual(expose(fresh,'wheel',{...r,wheel:1234}).array,first)
assert.deepEqual(expose(wheel.geometry,'wheel',r).array,first)
let tip=false
const p=wheel.geometry.attributes.position
for(let i=0;i<p.count;i++){
 const radius=Math.hypot(p.getX(i),p.getY(i))
 if(radius<.14)assert.equal(rolling.getZ(i),0)
 if(radius>.159&&rolling.getZ(i)>.9)tip=true
}
assert.ok(tip)
const idle=expose(wheel.geometry,'wheel',{...r,wheel:0})
for(let i=0;i<idle.count;i++){
 assert.equal(idle.getZ(i),0)
 assert.equal(idle.array[i*idle.itemSize],first[i*idle.itemSize])
}
console.log('PASS 52 · rolling angle preserves the dust field, only contact polishes the rim and grousers')

const tool=rig.parts.tool.geometry
const home=expose(tool,'scoop',r).array.slice()
assert.ok(home.some((v,j)=>j%4===2&&v>60000))
attachCharts(tool)
retainPose(tool)
const raised=rich(()=>scoopAt([.07,.25,.9],1.2))
tool.attributes.position.copyArray(raised.attributes.position.array)
updateNormals(tool)
const unused=expose(tool,'scoop',{...r,cutKg:0})
assert.ok(!unused.array.some((v,j)=>j%unused.itemSize===2&&v))
assert.deepEqual(expose(tool,'scoop',r).array,home)
console.log('PASS 52 · bucket contact follows the home-pose teeth after articulation and a late toggle')

for(const tint of ['e4e7e9','204968','223b60']){
 const g=rich(()=>box(0,0,0,.5,.5,.5,tint))
 settledDust(g,583)
 weatherVertices(g,'builder')
 const {normal,weather}=g.attributes
 const face=new Map()
 for(let i=0;i<normal.count;i++)face.set(normal.getZ(i),weather.getX(i))
 if(tint==='e4e7e9'){
  assert.ok(face.get(1)>face.get(0)&&face.get(0)>face.get(-1))
 }else assert.deepEqual([...face.values()],[1,1,1])
 settledDust(g,0)
 weatherVertices(g,'builder')
 for(let i=0;i<normal.count;i++)assert.equal(weather.getX(i),0)
}
const panel=rich(wing)
for(const c of [.1,.3,.6]){
 const data={plantDust:Array(8).fill(-Math.log1p(-c))}
 const field=expose(panel,'array',data),{finish}=panel.attributes
 let cells=0
 for(let i=0;i<finish.count;i++)if((finish.getX(i)&31)===8){
  assert.equal(field.getY(i),1)
  close(field.getX(i),c)
  cells++
 }
 assert.ok(cells>0)
}
console.log('PASS 52 · only structure retains less by orientation, windows and photovoltaic cells keep their dose')

for(const [kind,g] of [['mirror',rich(reflector)],['radiator',rich(()=>{hatch(1);nose(1)})]]){
 weatherVertices(g,kind,{plantDust:Array(8).fill(1),coating:1})
 const {weather}=g.attributes
 let active=0
 for(let i=0;i<weather.count;i++){
  if(weather.getY(i)>.5){close(weather.getX(i),coverage(1));active++}
  else assert.equal(weather.getX(i),0)
 }
 assert.ok(active>0&&active<weather.count)
 weatherVertices(g,kind,{})
 for(let i=0;i<weather.count;i++)assert.equal(weather.getX(i),0)
}
assert.equal(SAVE_VERSION,40)
assert.equal(w.v,40)
assert.deepEqual(saved(),before)
console.log('PASS 52 · mirror and radiator records stay on their apertures, clear on reload, and preserve v40 bytes')
