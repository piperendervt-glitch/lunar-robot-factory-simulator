import assert from 'node:assert/strict'
import {stoneCount,perMetre,diameter,stonesOf,stoneMesh,smallestAt,gone,SMALLEST,LARGEST} from '../src/stones.mjs'
import {axis,indexAt,terrainMesh,drawnHeight,N} from '../src/ground-grid.mjs'
import {terrainState,pressed,STRIDE} from '../src/terrain.mjs'

const near=(a,b,e,what)=>assert(Math.abs(a-b)<=e,`${what}: ${a} instead of ${b}`)
// By hand from N = 3e5 y^-1.77 on 100 m², times 0.35.
// 30 mm: ln 30 = 3.4012, times 1.77 = 6.0201, e^ = 411.6, 105000/411.6/100 = 2.551
near(stoneCount(30),2.551,.002,'stones of 30 mm and more on 1 m²')
// 100 mm: 4.6052*1.77 = 8.1512, e^ = 3467, 105000/3467/100 = 0.3029
near(stoneCount(100),.3029,.0003,'stones of 100 mm and more')
// 140 mm: 4.9416*1.77 = 8.7467, e^ = 6290, 105000/6290/100 = 0.1669
near(stoneCount(140),.1669,.0003,'stones of 140 mm and more')
// The source: about one block 1 m across on 100 m². 3e5/e^(6.9078*1.77) = 1.47
near(100*stoneCount(1000)/.35,1.47,.01,'Surveyor 1 blocks of 1 m')
near(diameter(0),LARGEST/1000,1e-9,'largest');near(diameter(1),SMALLEST/1000,1e-9,'smallest')
// Halfway: ((1/411.6+1/6290)/2)^(-1/1.77) = 772.6^(0.56497) = 42.8 mm
near(diameter(.5),.0428,.0001,'median stone')
console.log('PASS Stone sizes follow the Surveyor 1 count')

let n=0,big=0
for(let i=0;i<200;i++)for(let j=0;j<200;j++)for(const s of stonesOf(i-100,j+300)){
 n++;if(s.d>=.1)big++
 assert(s.x>=i-100&&s.x<i-99&&s.d>=.0299&&s.d<=.1401)
}
// 40,000 m²: 95,360 expected. Patches of 9 m leave about 500 of them, so the
// mean of the pattern is known to 1.5/sqrt(12)*0.7/sqrt(500), 1.4 percent.
near(n/40000/perMetre,1,.05,'mean number')
near(big/n,(stoneCount(100)-stoneCount(140))/perMetre,.01,'share of large ones')
assert.deepEqual(stonesOf(7,-3),stonesOf(7,-3))
near(smallestAt(0,3),.03,1e-9,'near');near(smallestAt(44,3),.12,1e-9,'far')
console.log('PASS A place always has the same stones, in the expected number')

const one={x:900,y:-700,z:5,d:.1,shape:3,turn:1,long:.9,flat:.7,sunk:.25,tone:.5,lean:0,near:1}
const m=stoneMesh([one,{...one,x:901,near:30}]),z=[]
for(let i=m.parts[0].from;i<m.parts[0].to;i++){
 z.push(m.position[3*i+2]-5)
 assert(Math.hypot(m.position[3*i]-900,m.position[3*i+1]+700)<.056)
 near(Math.hypot(...m.normal.slice(3*i,3*i+3)),1,1e-5,'normal')
}
// Half height .05*.7 = 35 mm, raised by half of that: at most 52.5 mm, times
// 1.1 for the waves. A quarter of the height is in the ground.
const top=Math.max(...z)
assert(top>.03&&top<.0578,'top '+top)
assert(Math.min(...z)<-.005,'the foot is in the ground')
assert(m.parts[0].to>2*(m.parts[1].to-m.parts[1].from),'fewer triangles far away')
console.log('PASS A stone stands a few centimetres out of the ground')

for(const i of [0,40,130,131,150,192,-131,-192])near(indexAt(axis(i)),i,1e-6,'index of '+i)
const {mesh,xy}=terrainMesh(),p=mesh.attributes.position
const plane=(x,y)=>.3*x-.2*y+1
for(let i=0;i<p.count;i++)p.setZ(i,plane(xy[2*i],xy[2*i+1]))
for(const [x,y] of [[0,0],[1.234,-5.678],[13.2,20.7],[-39.3,44.1],[46,-46]])near(drawnHeight(p,x,y),plane(x,y),1e-4,'height')
// One node lifted by a metre: the middle of its cell's diagonal is a half,
// the middle of the other half cell is not touched.
const mid=(N-1)/2,at=mid+N*mid
p.setZ(at+1,p.getZ(at+1)+1)
near(drawnHeight(p,.05,-.05)-plane(.05,-.05),.5,1e-4,'diagonal')
near(drawnHeight(p,.05,-.09)-plane(.05,-.09),.1,1e-4,'lower triangle')
console.log('PASS Stones rest on the ground as it is drawn')

const w={terrain:terrainState(),lines:[],buildings:[]}
assert(!gone(w,3.02,4.02))
for(const i of [30,31])for(const j of [40,41])w.terrain.pressure[i+STRIDE*j]=8000
near(pressed(w,3.05,4.05),8000,1e-6,'pressure under a wheel')
assert(gone(w,3.05,4.05)&&!gone(w,3.5,4.05))
console.log('PASS A stone goes into the ground under a wheel')
