import assert from 'node:assert/strict'
import {BufferGeometry,ShaderLib} from 'three'
import {finishMap,hardwareFinish} from '../src/finish.mjs'
import {surfaceMap} from '../src/surface-map.mjs'
import {coverage} from '../src/deposition.mjs'
import {pack} from '../src/assemblies.mjs'
import {wing} from '../src/hardware.mjs'
import {withDetail} from '../src/mesh.mjs'
import {attachCharts} from '../src/surface-chart.mjs'
import {preset} from '../src/graphics.mjs'
import {attachRecess,depositArea,ridgeClearance,wornLayers} from '../src/weathering.mjs'

const map=surfaceMap(finishMap(512),true)
let next
do{next=map.next()}while(!next.done)
const {data,width:n,depth}=next.value.image
assert.equal(depth,4)
const cover=[coverage(.01),.1,.3,.6,1],means=cover.map(()=>0)
let powder=0
for(let i=12*n*n;i<data.length;i+=4){
 const b=data[i+2]/255,a=data[i+3]/255
 assert.ok(b<=a)
 // Density in the first tenth of the dose. This is a derivative,
 // including the clear spaces between agglomerates.
 powder+=10*b
 let prev=0
 for(const [j,c] of cover.entries()){
  const area=depositArea(c,b,a)
  assert.ok(area>=prev&&area<=1)
  means[j]+=area
  prev=area
 }
}
assert.ok(Math.abs(powder/(n*n)-1)<.02)
for(const [j,c] of cover.entries()){
 means[j]/=n*n
 assert.ok(Math.abs(means[j]-c)<=.03)
}
assert.ok(means[0]<=.02)
// Integrate the actual clipped solar cells, not just a complete texture
// repeat. Rotating the drive leaves these local chart coordinates intact.
const panel=attachCharts(withDetail(()=>pack(wing)))
const {chart:uv,chartInfo,finish,normal}=panel.attributes
const fract=x=>x-Math.floor(x)
function sample(x,y){
 const p=(3*n*n+Math.floor(n*fract(x))+n*Math.floor(n*fract(y)))*4
 return [data[p+2]/255,data[p+3]/255]
}
const solar=[0,0,0],levels=[.1,.3,.6],steps=24
let area=0
for(let i=0;i<uv.count;i+=3){
 if((finish.getX(i)&31)!==8||normal.getZ(i)<.999)continue
 const x=uv.getX(i),y=uv.getY(i)
 const dx=uv.getX(i+1)-x,dy=uv.getY(i+1)-y,ex=uv.getX(i+2)-x,ey=uv.getY(i+2)-y
 const weight=Math.abs(dx*ey-dy*ex)/(2*steps**2)
 const key=Math.round((chartInfo.getX(i)+.49*fract(63*.618034))*4096)/4096,t=fract(key*7.23)
 for(let a=0;a<steps;a++)for(let b=0;b<steps;b++){
  let u=(a+.5)/steps,v=(b+.5)/steps
  if(u+v>1){u=1-u;v=1-v}
  const s=x+u*dx+v*ex,r=y+u*dy+v*ey
  const [d,f]=sample(s*1.08+key,r*1.08+t),[g,h]=sample(r*.317-key,s*.317-t)
  for(let j=0;j<3;j++)solar[j]+=weight*depositArea(levels[j],.73*d+.27*g,.73*f+.27*h)
  area+=weight
 }
}
assert.ok(area>4)
for(let j=0;j<3;j++){
 solar[j]/=area
 assert.ok(Math.abs(solar[j]-levels[j])<.03)
}
console.log('52 · solar cell area (m²) and coverage',area,solar)
console.log('PASS 52 · filtered dust footprints preserve panel area and dilute deposits',powder/(n*n),means)

const g=new BufferGeometry()
g.attributes.position={count:3}
g.userData.recess=new Float32Array([1,.2,2,.3])
attachRecess(g)
const encoded=[3,7,11].map(i=>g.attributes.weather.array[i])
assert.deepEqual(encoded.map(v=>v&7),[6,6,6])
for(const [i,h] of [0,.2,.3].entries()){
 const q=encoded[i]>>3
 assert.ok(Math.abs(q/(8191-q)-h)<.0002)
}
for(const tooth of [-1,-.5,0,.5,1]){
 const remaining=coverage(583)*(1-.94*ridgeClearance(0,.002,tooth))
 assert.ok(remaining<.1)
 assert.ok(depositArea(remaining,1,1)<1)
 assert.equal(ridgeClearance(.02,.002,tooth),0)
}
console.log('PASS 52 · independent concave distances and exposed convex rim after saturation')

const areas=[]
for(const use of [0,.3,.7,1]){
 let under=0,metal=0
 for(let i=0;i<100;i++)for(let j=0;j<64;j++){
  const d=i*.0002,tooth=j/31.5-1
  const [a,b]=wornLayers(use,d,tooth,0,.0015)
  assert.ok(b<=a)
  assert.deepEqual(wornLayers(use,d,tooth,1,.0015),[0,0])
  if(!use){
   const mix=(v,p,m)=>(v*(1-a)+a*p)*(1-b)+m*b
   assert.deepEqual([mix(.42,.245,.58),mix(.08,0,.94),mix(.4,.68,.235)],[.42,.08,.4])
  }
  under+=a;metal+=b
 }
 if(use)assert.ok(under>areas.at(-1)[0]&&metal>areas.at(-1)[1])
 areas.push([under,metal])
}
console.log('PASS 52 · intact new surface, monotone primer and metal exposure, no inward chips')

const rig=hardwareFinish(),m=rig.panel()
const program=g=>{
 rig.detail(g.density,g.texture,g)
 const sh={...ShaderLib.physical,uniforms:{}}
 rig.compile(sh,0)
 assert.equal(!!m.defines.WEATHERED,g.level==='photoreal'&&g.weathering)
 return sh.fragmentShader
}
const photo=preset('photoreal'),off={...photo,weathering:false}
const original=program(off)
assert.ok(original.includes('.52*abrasion'))
for(const photoFinish of [true,false]){
 const shader=program({...photo,photoFinish})
 assert.ok(!shader.includes('.52*abrasion'))
 const heat=shader.indexOf('vec3(.84,.57,.42),temper')
 const chip=shader.indexOf('float primer=')
 assert.ok(heat>0&&chip>heat&&shader.indexOf('lunarCover=coating;')>chip)
 assert.ok(shader.includes('usage>0.||contact>0.'))
 assert.ok(shader.includes('vContact.x<.5'))
 assert.equal(program(off),original)
}
console.log('PASS 52 · heat, abrasion and granular layer order, with or without the panel option, reversible switch')
