import assert from 'node:assert/strict'
import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {sunGrid,servicePools} from '../src/future-sun-grid.mjs'
import {sunPatches} from '../src/future-apron-light.mjs'
import {firedBody} from '../src/future-print.mjs'
import {wallVolume} from '../src/future-wall-light.mjs'
import {inspectionKW,inspectionRows} from '../src/future-terraces.mjs'
import {dryFace,clearLiner,lockSources,lockVolume,lockRows} from '../src/future-lock-light.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {SENSOR} from '../src/exposure.mjs'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b])
near(firedBody(.1008),.0225)
near(firedBody(.105),.035)
near(firedBody(.1092),.0475)
const u=Math.SQRT1_2,sun={x:u,y:-u,z:0}
const hall={x:552,y:-2000,z:-200,length:12,width:16,height:24}
const layout={hall,terraces:[],homes:[],greenhouses:[],lamps:[]}
const survey=sunGrid(()=>-204,sun,layout)
// Normal incidence on a square means exactly 576 projected square
// metres. Check both the folded indexed stock and the packed triangles.
for(const folded of [false,true]){
 const square=new T.PlaneGeometry(24,24)
 const g=folded?square:square.toNonIndexed()
 g.rotateX(Math.PI/2);g.rotateZ(Math.PI/4)
 if(folded)g.setAttribute('course',new T.Float32BufferAttribute(Array(4).fill([.5,0,0,1]).flat(),4))
 else{
  g.setAttribute('joint',new T.Float32BufferAttribute(Array(6).fill(9),1))
  g.setAttribute('color',new T.Float32BufferAttribute(Array(18).fill(.105),3))
 }
 const o=new T.Mesh(g)
 o.castShadow=true
 o.position.set(392-80*u,-2024+80*u,-191.5)
 const {patches}=sunPatches(sun,survey,[o])
 near(patches.reduce((s,p)=>s+p.area,0),576,.01)
 near(patches.reduce((s,p)=>s+p.flux,0),20.16,.001)
}
survey.dispose()
const plain={image:{data:new Float32Array(512*640*4).fill(-204)}}
function bank(z,terraces=[]){
 const source={x:520,y:-2000,z,nx:1,ny:0,nz:0,flux:2,area:36,bank:true}
 const volume=wallVolume({...layout,terraces},[source],plain)
 const {width,height,data}=volume.image
 const i=4*(36+width*(19+height*4))+width*2
 const lx=136000*T.DataUtils.fromHalfFloat(data[i])/SENSOR
 volume.dispose()
 return lx
}
// Source 24 m away and 8 m above the receiver. Both cosines are
// 24 / sqrt(640). Lower sources are already in the soil integral.
near(bank(-176),136000*2*.9/(Math.PI*640+36),.2)
assert.equal(bank(-176,[{...hall,x:532,width:8,height:32}]),0)
assert.equal(bank(-192),0)
const rows=inspectionRows(plan.terraces)
assert.equal(rows.filter(q=>q.foot).length,7)
near(inspectionKW(plan.terraces),112*.66+40*1.2)
// At the foot of the first water-plant valve inspection light, sum
// the heads within the housing cutoff. Each texture step is 31.25 lx.
let pool=0
servicePools(plan,459,-1970.12,1,1,1,(_,v)=>pool+=v)
const h2=3.413**2
const point=d=>144000*h2/(Math.PI*(h2+d*d+2.24/Math.PI)**2)
near(pool*31.25,point(0)+point(6)+point(12),3*15.625)

// A closed end has an observation port surrounded by white enamel,
// then a dark gasket and bare structural metal.
near(dryFace(0,1.748),.012)
near(dryFace(.8,1.433),.45)
near(dryFace(1.2,1.433),.025)
near(dryFace(1.5,1.433),.065)
near(clearLiner(3,1.34,.03),0)
near(clearLiner(3,.105,.01),0)
near(clearLiner(3,Math.PI/2,.03),1)
const lock={sun:lunarSky(plan.utc),apron:0,fittings:true}
const cells=lockSources(lock,1),bare=lockSources({...lock,fittings:false},1)
assert.ok(cells.length<bare.length)
const flux=p=>p.reduce((s,a)=>s+a[7],0)
assert.ok(flux(cells)>0&&flux(cells)<flux(bare))
const data=new Float32Array(4*76*lockRows*16)
for(const _ of lockVolume(data,76,lockRows,0,lock)){}
// Independently sum individual ray cells on a south-wall patch at
// (4,-3,2), +Y hemisphere, without the secondary and electric terms.
let E=0
for(const [x,y,z,a,b,c,A,w] of cells){
 const X=4-x,Y=-3-y,Z=2-z,r2=X*X+Y*Y+Z*Z
 E+=136000*w*Math.max(0,-Y)*Math.max(0,a*X+b*Y+c*Z)/(r2*(Math.PI*r2+A))
}
near(data[4*(14+76*(37+10*lockRows))+1],E,.01)
console.log('PASS fired stock, bank, ledges, screened dry end',E.toFixed(2),'lx')
