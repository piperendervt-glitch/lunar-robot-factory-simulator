import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {init,step,quote,route,balance,loads,cell,shoes,request,remove,order,target,survey,DT,WARP,ground,specs,frameMass,ROVER,PLANT} from '../src/sim.mjs'
import * as P from '../src/physics.mjs'
import {compare} from '../validation/compare.mjs'
await import('./physics.mjs')
let n=0
const ok=(condition,title)=>{assert.ok(condition,title);console.log('PASS '+(++n)+'  '+title)}
function run(w,s){for(let i=0;i<Math.round(s/DT);i++)step(w)}
function until(w,test,max=900){let i=0;while(!test()){step(w);assert.ok(++i<max/DT,'timeout')}return i*DT}
function build(w,a,d=0,h=1,k=''){
 let msg=request(w,a,d,h,k)
 assert.equal(msg,'',JSON.stringify({msg,a,d,h,k}))
 let id=w.jobs.at(-1).dest.id
 until(w,()=>!w.jobs.length)
 return id
}
// One manual haul: drive to the nearest dig site, fill the bin, return, sieve.
function collect(w){
 const r=w.rovers[0],before=w.feed
 assert.ok(target(w,0));until(w,()=>r.dig);until(w,()=>!r.dig)
 const kg=r.load;assert.ok(kg>0)
 target(w,0,'dock');until(w,()=>!r.load&&!w.raw)
 assert.ok(Math.abs(w.feed-before-kg*PLANT.yield)<1e-6)
 return kg
}
const stock=(w,kg)=>{while(w.feed<kg)collect(w)}
let w=init()
ok(w.rovers.length===1&&w.sites.length===3&&w.feed===0,'opening inventory')
ok(request(w,0)==='stock'&&!w.jobs.length,'no free print')
let r=w.rovers[0],peak=0,slip=0
target(w,0);let trip=until(w,()=>{peak=Math.max(peak,r.v);return r.dig}),dug=until(w,()=>!r.dig)
ok(peak>.9&&peak<ROVER.vmax&&trip>2,'rover accelerates through wheel slip and stays under rim speed')
// Scoop 0.6 m x 0.15 m at 0.15 m/s in 1500 kg/m3 soil is 20.25 kg/s, so 200 kg takes 9.9 s.
ok(Math.abs(dug-ROVER.cap/20.25)<.2&&Math.abs(r.load-200)<1e-6,'bin fills at the scoop cutting rate')
target(w,0,'dock');until(w,()=>{slip=Math.max(slip,r.slip);return !r.load})
ok(r.sink>.0104&&r.sink<.0107&&slip>.1,'empty rover sinks 10.5 mm and a loaded one needs slip to move')
until(w,()=>!w.raw)
ok(Math.abs(w.feed-100)<1e-6,'sieve keeps half of a 200 kg load')
stock(w,frameMass(1)*2+frameMass(.5))
let first=build(w,0),second=build(w,first)
ok(quote(w,second,0,1).err==='soil','reject terrain intersection on ridge')
let third=build(w,second,0,.5)
ok(w.cells.length===4&&w.cells.every(c=>c.z===1.18),'short frame maintains datum')
ok(remove(w,first)==='bridge','prevent stranded branch')
ok(quote(w,first,0,1,'hotel').err==='lock','free-build lock')
stock(w,specs.belt.print+specs.coil.print+specs.fab.print+PLANT.kit)
build(w,third,0,1,'belt');build(w,second,0,1,'coil')
// 60 kg at 0.8 MJ/kg on a 3.5 kW line is 13,714 mission seconds, 22.9 s of play.
request(w,first,0,1,'fab');until(w,()=>w.progress>0);let made=until(w,()=>w.free)
until(w,()=>!w.jobs.length)
ok(w.made===1&&w.rovers.length===2&&w.credits>=125&&Math.abs(made-22.9)<.2,'end-to-end tutorial from empty inventory, assembly paced by line power')
let units=w.delivered;run(w,60)
ok(w.delivered>units,'new collector automatically retrieves material')
ok(!route(w,second),'equipment blocks transit')
ok(order(w,'core')===''&&order(w,'feed')==='busy','budget and supply lane reservations')
run(w,PLANT.flight/WARP-1);ok(w.cores===1&&w.order,'cargo is still in transit just under three days out')
run(w,2);ok(w.cores===3&&!w.order,'second flight delivers cores')
stock(w,4*30+22+specs.mine.print+specs.driver.print)
let c1=build(w,0,2),c2=build(w,c1,0),c3=build(w,c2,0)
let c4=build(w,c3,0,.5)
build(w,c4,0,1,'mine');build(w,c3,0,1,'driver')
until(w,()=>w.sent>=1,2000)
// 2 mg of He-3 is 1170 MJ of fusion heat, 162.5 kWh of electricity at 50 %.
ok(Math.abs(w.energy-162.5*w.sent)<.01&&w.score===50*w.made+163*w.sent&&w.last>0,'He-3 chain: regolith mass to launch energy to delivered kWh')
stock(w,38+22)
let c5=build(w,c2,4,1.5),c6=build(w,c5,3,.5)
ok(route(w,c6)?.includes(c5)&&cell(w,c6).z-cell(w,c6).h-cell(w,first).z>.74,'use a roof over a blocked machine')
ok(remove(w,c5)==='bridge'&&remove(w,c6)==='','release only a detachable frame')
let before=w.feed;ok(remove(w,c3)===''&&Math.abs(w.feed-before-specs.driver.print)<1e-9&&w.cores===3,'recover precision cores and print mass')
let s=init();s.feed=5000
ok(request(s,0,0)===''&&request(s,0,0)==='taken','the second builder cannot double-book a target')
ok(request(s,0,2)===''&&s.jobs[1].who!==s.jobs[0].who,'staged second job and alternate builder')
run(s,2);let save=JSON.parse(JSON.stringify(s));run(s,90);run(save,90)
assert.deepEqual(save,s);ok(s.cells.length===3,'save/resume determinism, including active reservations')
ok(quote(s,0,1).err==='ship','hull exclusion')
let id=build(s,s.cells[1].id,4,1.5)
for(let i=0;i<10;i++)id=build(s,id,0,1)
// The column foot governs. Ten 30 kg frames 1 ... 10 m from it: 30 x 1.624 x 55 = 2680 N m of a 3600 N m rating.
ok(Math.abs(loads(s).stress-2679.6/3600)<.001,'cantilever root moment matches the hand sum')
// An eleventh frame (3215 N m) with the 60 kg carriage parked 10 m out (974 N m) exceeds the rating.
ok(quote(s,id,0,1).err==='load'&&request(s,id,0,1)==='load','an eleventh frame would overload the root joint')
let tilt=balance(s);ok(tilt.ok&&tilt.pitch>0&&tilt.pitch<.01,'east overhang settles the pads towards the load')
let y=init();y.feed=5000;y.free=true;y.cores=20;y.store=1
let a=build(y,0,3),b=build(y,a,0),c=build(y,0,2),p=build(y,c,0)
build(y,b,0,1,'ai');build(y,a,0,1,'ai');build(y,p,0,1,'ai')
run(y,20);ok(y.store<.001&&y.grid<1&&y.draw>12,'12 kW of compute on a 10 kW supply empties storage and browns out')
build(y,c,0,1,'reactor')
run(y,30);ok(y.store>5&&y.grid===1,'a second fission unit restores the bus')
// Day and night: tracking arrays follow the Sun, the ground follows its radiative balance.
let d=init();d.feed=5000;d.free=true;d.cores=9
let e=build(d,0,3);build(d,e,0,1,'solar')
let gain=d.gen-PLANT.firm;ok(Math.abs(gain-6*.3*1.361)<.01,'6 m2 array gives 2.45 kW in full Sun')
const noon=-P.START_HOUR/(2*Math.PI)*P.MOON.synodic/WARP
run(d,noon-d.t+60);let hot=d.temp,derate=d.cool
ok(hot>370&&hot<387&&derate<.8&&derate>.65,'noon ground near 380 K cuts radiator capacity to about 73 %')
run(d,P.MOON.synodic/WARP/2);ok(d.gen===PLANT.firm&&d.temp<130&&d.cool===1&&d.sun.vis===0,'lunar night: no solar power, cold ground, full radiator capacity')
ok(d.draw>PLANT.base+.1,'survival heaters draw power in the cold')
ok([-.06,0,.06].every(x=>shoes(x,.074,.25)>0)&&shoes(0,.26,.25)===0,'contact spacing vs unpowered joint')
let z=init();for(let i=0;i<60;i++)survey(z)
ok(z.sites.length>20&&z.sites.every(a=>z.sites.every(b=>a===b||Math.hypot(a.x-b.x,a.y-b.y)>=1.7)),'surveyed dig sites keep their spacing')
let sample=read('validation/sample.csv','utf8'),report=compare(sample)
ok(report.source==='synthetic'&&report.test===4&&!report.fitted_test_misses.length,'independent bench checker with synthetic holdout')
assert.throws(()=>compare(sample.replace('synthetic','measured')))
ok(true,'reject mixed evidence provenance')
console.log(n+' checks complete')
