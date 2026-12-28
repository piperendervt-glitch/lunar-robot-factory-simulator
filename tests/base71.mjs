// The crewed base at NASA's published size: homes that join the rooms of
// the base, the printed shell, the pressurised rover and the empty month.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {heavyQuote,serving} from '../src/heavy-build.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {CRUISER} from '../src/heavy-spec.mjs'
import {initializeCrane,printQuote} from '../src/crane-work.mjs'
import {shellBill,share,initializeShelter,HEAD,HEAP,SHELL,HOME,headAt,shellSand,shellOver} from '../src/shelter.mjs'
import {settleHome,roomsOf,trialDays} from '../src/home.mjs'
import {cruiserLeg,besideHome} from '../src/cruiser.mjs'
import {pressureCase} from '../src/habitat-physics.mjs'
import {readiness} from '../src/habitat.mjs'
import {shelter} from '../src/building-space.mjs'
import {spaceDoseRate} from '../src/reactor.mjs'
import {seatPark} from '../src/park.mjs'
import {parkBoxCapacity as PARK_SOIL} from '../src/park-parts.mjs'
import {crewQuote} from '../src/crew.mjs'
import {slabPlan} from '../src/slabs.mjs'
import {SOIL} from '../src/physics.mjs'
import {close,DAY,copy,order,site,slab,world,home,shell,add,supply} from './base71-site.mjs'

{
 // By hand (logs of the study): 784 / 1,600 t for one, 2,330 / 4,653 for four.
 for(const [n,print,fill,mwh] of [[1,784,1600,1176],[2,1298,2618,1948],[4,2330,4653,3495]]){
  const b=shellBill(n)
  close(b.print/1e3,print,.004*print);close(b.fill/1e3,fill,.004*fill);close(b.kwh/1e3,mwh,.004*mwh)
  close(Array.from({length:n},(_,i)=>share(n,i)).reduce((a,c)=>a+c),1,1e-12)
 }
 // 190 m³ at 70.3 kPa: 46.5 kg of oxygen and 112.8 kg of nitrogen.
 const c=['floor1','floor2','floor3'].map(k=>pressureCase(k,'base'))
 close(c.reduce((n,a)=>n+a.volume,0),190,0);close(c.reduce((n,a)=>n+a.o,0),46.5,.2);close(c.reduce((n,a)=>n+a.n,0),112.8,.3)
 close(c[1].hoop,228.5,.1);close(c[1].stress,28.6,.1)
 // Outside dose 114 mSv a year falls to about 1.
 close(spaceDoseRate(false,0)*8.766e6,114,1);assert.ok(spaceDoseRate(false,shellSand*SOIL.rho)*8.766e6<2)
 for(const [kind,lunar] of [['home',18300],['shelter',1200],['cruiser',6000]])assert.equal(kitKg(shopKit(kind)),lunar)
 const w=world(),q=heavyQuote(w,{kind:'cruiser',x:40,y:-60})
 assert.equal(q.err,'');close(q.kg,CRUISER.mass,1e-6)
 const h=heavyQuote(w,{kind:'home',x:60.2,y:-60});console.log('home',h.kg,h.imported,h.cr,h.trips,h.eta/DAY)
 assert.equal(h.err,'');assert.equal(h.at.x,60)
 assert.equal(heavyQuote(w,{kind:'shelter',x:60,y:-60}).err,'homes')
}
{
 const w=world()
 for(const x of [60,70,80,90])home(w,x,-60)
 const q=heavyQuote(w,{kind:'shelter',x:72,y:-55})
 console.log('shelter',q.err,q.at.x,q.at.units,q.kg)
 assert.equal(q.err,'');assert.equal(q.at.x,75);assert.equal(q.at.units,4);assert.equal(q.kg,4*(1200+3*42+2*14+90))
 // The four ground floors are one building.
 const floors=w.habitats.filter(h=>h.room==='floor1')
 assert.deepEqual(floors.map(h=>h.doors.length),[3,4,4,3])
}
{
 // Every point of the wall is within reach of the crane beside it.
 const w=world()
 for(const x of [60,70,80,90])home(w,x,-60)
 const e=shell(w,{x:60,y:-60})
 let last,far=0,near=99
 for(let i=0;i<4;i++)for(let c=0;c<26;c++)for(const part of ['print','tile','fill'])for(let k=0;k<=20;k++){
  e.stretches[i]={course:c,part,q:0,by:null}
  const r=shellBill(4).rows[c],n=share(4,i)*(part==='print'?r.print:part==='tile'?r.tiles:r.fill)
  e.stretches[i].q=n*k/20
  const p=headAt(e,i),d=Math.hypot(p.x-(e.x+(i-1.5)*11.5),p.y-e.y-HEAD.off)
  far=Math.max(far,d);near=Math.min(near,d)
  if(k&&(i===0||i===3))assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<3.2)
  last=p
 }
 console.log('reach',near,far);assert.ok(near>6.47&&far<24.9)
}
{
 const w=world(),t=home(w,60,-60),e=shell(w,{x:60,y:-60})
 const c=add(w,'crane',58,-45.5)
 w.equipment.magnetron=7;w.equipment.cableReel=1
 assert.equal(printQuote(w,c,{shelter:e.id}).err,'head')
 assert.equal(command(w,'heavy',[{work:'head',id:c.id}]),'')
 c.refit=false;c.head=HEAD.kg
 const q=printQuote(w,c,{shelter:e.id});console.log('print',q.err,q.margin,q.ballast,q.seconds/DAY,q.kwh)
 assert.equal(q.err,'');assert.ok(q.margin<1);assert.ok(q.ballast.ok)
 c.ballast=q.ballast.kg+500
 e.soil=HEAP
 supply(w,10)
 assert.equal(command(w,'heavy',[{work:'print',id:c.id,shelter:e.id}]),'')
 for(let i=0;i<100&&c.print?.stage!=='work';i++)advanceTicks(w,1800)
 assert.equal(c.print?.stage,'work');assert.ok(c.margin>1.3)
 close(c.x,60,.06);close(c.y,-45.5,.06)
 const t0=w.t,p0=e.printed
 advanceTicks(w,30*3600*24)
 console.log('rate',(e.printed-p0)/(w.t-t0)*3600,e.kwh,w.grid,w.gen,w.draw,c.slew,c.reach,c.hook,c.kwh)
}
{
 // The last course: print, tiles, fill, then the shell is closed. The same
 // work in one call and in uneven slices.
 const make=()=>{
  const {w,t,e,c}=site(),r=shellBill(1).rows
  e.stretches[0].course=25;e.printed=r.slice(0,25).reduce((n,a)=>n+a.print,0);e.filled=r.slice(0,25).reduce((n,a)=>n+a.fill,0)
  e.soil=HEAP
  order(w,{work:'print',id:c.id,shelter:e.id})
  return {w,t,e,c}
 }
 const a=make(),b=make(),r=shellBill(1).rows[25]
 console.log('top course',r)
 const n=30*3600*Math.ceil(r.print/80+r.tiles*180/3600+r.fill/43200+2)
 advanceTicks(a.w,n)
 for(let left=n,i=0;left;i++){const k=Math.min(left,[977,50000,333333][i%3]);advanceTicks(b.w,k);left-=k}
 console.log(a.e.stretches,a.e.closed,a.c.phase,a.w.t/3600)
 assert.ok(a.e.closed);close(a.e.printed,shellBill(1).print,1e-3);close(a.e.filled,shellBill(1).fill,1e-3)
 close(HEAP-a.e.soil,r.print+r.fill,1e-3)
 for(const k of ['printed','filled','soil','kwh'])close(a.e[k],b.e[k],1e-6*Math.max(1,a.e[k]))
 assert.ok(shelter(a.w,60,-60).buried&&shelter(a.w,60,-67));assert.equal(shelter(a.w,60,-72),null)
 assert.equal(a.c.lead,null)
}
{
 // No soil, no wall. No lead, no heat. Half the power, half the speed.
 const {w,e,c}=site()
 order(w,{work:'print',id:c.id,shelter:e.id})
 advanceTicks(w,30*3600)
 assert.equal(c.print.stage,'work');assert.equal(e.printed,0)
 e.soil=1000;w.span=null
 advanceTicks(w,30*3600);close(e.printed,80,.1)
 order(w,{work:'stop',id:c.id});const kg=e.printed
 advanceTicks(w,30*3600);assert.equal(e.printed,kg)
 order(w,{work:'resume',id:c.id});advanceTicks(w,60*3600);assert.ok(e.printed>kg+60)
 // Too little soil in the tail box: the head pulls the crane over.
 const v=site();v.c.ballast=0;v.e.soil=HEAP
 order(v.w,{work:'print',id:v.c.id,shelter:v.e.id});advanceTicks(v.w,30*3600)
 assert.ok(v.c.fallen);assert.equal(v.c.fault,'tipped')
}
{
 // The excavator unloads onto the heap and waits there while it is full.
 const {w,e,c}=site(),x=add(w,'excavator',95,-60,{a:Math.PI})
 e.soil=HEAP-3000
 order(w,{work:'dig',id:x.id,x:100,y:-85,width:6,height:6,shape:'rect',depth:.5,dump:{shelter:e.id}})
 advanceTicks(w,30*7200)
 console.log(x.phase,x.load,e.soil,x.fault,x.x,x.y)
 assert.equal(x.phase,'queue');close(e.soil,HEAP,1e-6);const load=x.load
 order(w,{work:'print',id:c.id,shelter:e.id})
 advanceTicks(w,30*3600*Math.ceil((load+400)/80))
 console.log(x.phase,x.load,e.soil,e.printed,x.fault)
 assert.notEqual(x.phase,'queue')
}
