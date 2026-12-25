import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {fastenerRow,inkAt,panelPlan,serial} from '../src/panel-layout.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {preset} from '../src/graphics.mjs'
import {pack} from '../src/assemblies.mjs'
import {box,withDetail} from '../src/mesh.mjs'
import {attachCharts} from '../src/surface-chart.mjs'

const plans=new Set()
let lids=0
for(let i=0;i<101;i++){
 const seed=i/4096
 assert.deepEqual(panelPlan(.11999,.7,seed),{corners:false})
 assert.deepEqual(panelPlan(.5,.12,seed),{corners:true})
 assert.deepEqual(panelPlan(.2199,.5,seed),{corners:true})
 assert.ok(Number.isInteger(panelPlan(.22,.5,seed).shape))
 assert.equal(panelPlan(.39999,.6,seed).hatch,false)
 const plan=panelPlan(.4,.6,seed,1,3)
 assert.deepEqual(plan,panelPlan(.4,.6,seed,1,3))
 plans.add(plan.shape)
 if(plan.hatch)lids++
}
const cover={label:true,white:true,part:.75}
assert.equal(panelPlan(.58,.449,.8,0,0,cover).number,null)
assert.equal(panelPlan(.58,.45,.8,0,0,cover).number,68)
assert.equal(panelPlan(.58,.45,.8,0,0,cover).shape,0)
assert.equal(panelPlan(.58,.45,.8,0,0,{...cover,plain:true}).number,null)
assert.equal(panelPlan(.58,.42,0,0,0,cover).shape,0)
assert.equal(panelPlan(.58,.37,.8,0,0,cover).shape,1)
assert.equal(lids,34)
assert.equal(plans.size,3)
// A square and a 2:1 panel take the same step as their neighbours.
assert.equal(panelPlan(.5,.5,.3).shape,panelPlan(.5,.5004,.3).shape)
assert.equal(panelPlan(.3,.6,.3).shape,panelPlan(.3,.6002,.3).shape)
const plates=()=>attachCharts(withDetail(()=>pack(()=>{
 box(0,0,0,.58,.49,.23,'242d38')
 box(1,1,1,.6,.52,.18,'f2f0e6')
}))).attributes
const a=plates(),b=plates()
const ids=new Map(),serials=new Set()
let numbered=0
for(let j=0;j<a.chart.count;j+=6){
 assert.equal(a.chartInfo.getX(j),b.chartInfo.getX(j))
 const part=a.chartInfo.getZ(j)
 assert.equal(serial(part),serial(b.chartInfo.getZ(j)))
 if(a.chartInfo.getW(j)){
  assert.ok(a.chart.getW(j)>.45)
  ids.set(part,(ids.get(part)||0)+1)
  // Orientation 1..4 with 16 times the digits, or 5..8 without a number.
  const lane=a.chartInfo.getW(j),turn=lane%16
  assert.ok(turn>=1&&turn<=8&&(turn<=4||lane<16))
  if(turn<=4){
   serials.add(part)
   numbered++
   // Both faces of the white plate carry its own two digits.
   assert.equal((lane-turn)/16,serial(part))
   assert.equal(a.color.getX(j)>.5,true)
  }
 }
}
assert.deepEqual([...ids.values()],[2,2])
assert.equal(serials.size,1)
// One number on each of the two opposite sides (two triangles each).
assert.equal(numbered,2)
assert.equal(serial(.75),68)
console.log('PASS 53 · deterministic press shapes, hatch fraction, size gates and serial carriers per connected part')

// Seven independent probe points on each outline, plus the open
// counter, stencil bridge, gap between strokes and exterior.
const probes=[[.11,.43],[.242,.25],[.242,-.25],[.11,-.43],[-.242,-.25],[-.242,.25],[.11,0]]
const bars=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
for(let d=0;d<10;d++){
 probes.forEach(([x,y],i)=>assert.equal(inkAt(d,x,y),bars[d].includes('abcdefg'[i]),d+' stroke '+i))
 for(const [x,y] of [[0,.43],[.03,.18],[.242,.015],[.35,.27],[0,0]])assert.equal(inkAt(d,x,y),false)
}
console.log('PASS 53 · all ten stencil digits, counters, bridges and stroke ends')

const row=fastenerRow(.58)
assert.equal(row.length,6)
assert.ok(row[0]>=.018&&row[0]<=.022)
assert.ok(.58-row.at(-1)>=.018&&.58-row.at(-1)<=.022)
for(let i=1;i<row.length;i++)assert.ok(row[i]-row[i-1]>=.1&&row[i]-row[i-1]<=.14)
const seats=new Set()
for(const x of row)for(const y of [row[0],row.at(-1)]){
 seats.add(x+','+y)
 seats.add(y+','+x)
}
assert.equal(seats.size,4*(row.length-1))
console.log('PASS 53 · 580 mm plate, 20 mm setbacks, 108 mm pitch, four shared corner fasteners')

const rig=hardwareFinish(),material=rig.panel()
function program(g){
 rig.detail(g.density,g.texture,g)
 const sh={...ShaderLib.physical,uniforms:{}}
 rig.compile(sh,0)
 assert.equal(!!material.defines.PRESSED_SHEET,g.level==='photoreal'&&g.photoFinish)
 assert.equal(sh.fragmentShader.includes('float stencil('),!!material.defines.PRESSED_SHEET)
 return sh
}
const custom={...preset('ultra'),photoFinish:true,specularAA:true}
// Keep checking the original 53 shader intact with the new overlay off.
const old=program(custom),formed=program({...preset('photoreal'),weathering:false})
assert.equal(old.vertexShader,formed.vertexShader)
const shader=formed.fragmentShader
const ink=shader.indexOf('mix(diffuseColor.rgb,ink')
assert.ok(ink>0)
assert.ok(shader.indexOf('.52*abrasion')>ink)
assert.ok(shader.indexOf('vec3(.1375,.1345,.1295),coating)')>ink)
// The 120, 220, 400 and 450 mm gates keep a 0.1 mm margin, and the aspect
// step a 0.001 one: an exact size must not flip from pixel to pixel.
assert.ok(shader.includes('shortSide>=.1199&&printed==0.'))
assert.ok(shader.includes('bool wide=narrow>=.2199'))
assert.ok(shader.includes('narrow>=.4499')&&shader.includes('narrow>=.3999'))
assert.ok(shader.includes('floor(max(size.x,size.y)/narrow+.001)'))
assert.deepEqual(Object.keys(old.uniforms),Object.keys(formed.uniforms))
assert.deepEqual(program(custom).fragmentShader,old.fragmentShader)
program({...preset('photoreal'),photoFinish:false})
console.log('PASS 53 · opt-in photoreal only, identical attributes and bindings, custom Ultra restored')
