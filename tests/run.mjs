import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {init,step,quote,route,foundation,balance,cell,shoes,request,remove,order,target,DT,ground,future} from '../src/sim.mjs'
import {compare} from '../validation/compare.mjs'
let n=0
const ok=(condition,title)=>{assert.ok(condition,title);console.log('PASS '+(++n)+'  '+title)}
function run(w,s){for(let i=0;i<Math.round(s/DT);i++)step(w)}
function build(w,a,d=0,h=1,k=''){
 let msg=request(w,a,d,h,k)
 assert.equal(msg,'',JSON.stringify({msg,a,d,h,k}))
 let id=w.jobs.at(-1).dest.id
 run(w,Math.max(15,5+w.cells.length*2))
 return id
}
let w=init()
ok(w.rovers.length===1&&w.rocks.length===3&&w.feed===0,'opening inventory')
ok(request(w,0)==='stock'&&!w.jobs.length,'no free print')
function collect(w){
 let before=w.feed
 assert.ok(target(w,0));run(w,12)
 let units=w.rovers[0].load
 assert.ok(units>0)
 target(w,0,'dock');run(w,14)
 assert.equal(w.feed,before+units/2)
}
collect(w)
ok(w.feed===6,'drive, pick up, unload, refine 12 to 6')
let first=build(w,0),second=build(w,first)
ok(quote(w,second,0,1).err==='soil','reject terrain intersection on ridge')
let third=build(w,second,0,.5)
ok(w.cells.length===4&&w.feed===1&&w.cells.every(c=>c.z===1.18),'short frame maintains datum')
ok(remove(w,first)==='bridge','prevent stranded branch')
ok(quote(w,first,0,1,'hotel').err==='lock','free-build lock')
collect(w);collect(w)
build(w,third,0,1,'belt');build(w,second,0,1,'coil');build(w,first,0,1,'fab')
ok(w.free&&w.made===1&&w.rovers.length===2&&w.credits>=125,'end-to-end tutorial from empty inventory')
let units=w.delivered;run(w,35)
ok(w.delivered>units,'new collector automatically retrieves material')
ok(!route(w,second),'equipment blocks transit')
ok(order(w,'core')===''&&order(w,'feed')==='busy','budget and supply lane reservations')
run(w,13);ok(w.cores===3&&!w.order,'second flight delivers cores')
let c1=build(w,0,2),c2=build(w,c1,0),c3=build(w,c2,0)
let c4=build(w,c3,0,.5)
build(w,c4,0,1,'mine');build(w,c3,0,1,'driver')
run(w,20);ok(w.sent>=1&&w.score>50&&w.last>0,'He-3 chain, income, score and supply feedback')
let c5=build(w,c2,4,1.5),c6=build(w,c5,3,.5)
ok(route(w,c6)?.includes(c5)&&cell(w,c6).z-cell(w,c6).h-cell(w,first).z>.74,'use a roof over a blocked machine')
ok(remove(w,c5)==='bridge'&&remove(w,c6)==='','release only a detachable frame')
let before=w.feed;ok(remove(w,c3)===''&&w.feed===before+12&&w.cores===3,'recover precision cores and print units')
let s=init();s.feed=500
ok(request(s,0,0)===''&&request(s,0,0)==='taken','the second builder cannot double-book a target')
ok(request(s,0,2)===''&&s.jobs[1].who!==s.jobs[0].who,'staged second job and alternate builder')
run(s,2);let save=JSON.parse(JSON.stringify(s));run(s,20);run(save,20)
assert.deepEqual(save,s);ok(s.cells.length===3,'save/resume determinism, including active reservations')
ok(quote(s,0,1).err==='ship','hull exclusion')
let id=build(s,s.cells[1].id,4,1.5)
for(let i=0;i<13;i++)id=build(s,id,0,1)
console.log("cantilever",s.stress,s.pitch)
ok(s.stress>.7&&Math.abs(s.pitch)>.025,'long cantilever deflects the base')
let y=init();y.feed=100;y.free=true;y.cores=20
let a=build(y,0,3),b=build(y,a,0)
build(y,b,0,1,'driver');build(y,a,0,1,'hotel')
run(y,24);ok(y.power<.01&&y.grid<1,'battery drain and brownout')
let p=build(y,0,2);build(y,p,0,1,'reactor')
run(y,10);ok(y.power>5&&y.grid===1,'return to full power')
ok([-.06,0,.06].every(x=>shoes(x,.074,.25)>0)&&shoes(0,.26,.25)===0,'contact spacing vs unpowered joint')
let sample=read('validation/sample.csv','utf8'),report=compare(sample)
ok(report.source==='synthetic'&&report.test===4&&!report.fitted_test_misses.length,'independent bench checker with synthetic holdout')
assert.throws(()=>compare(sample.replace('synthetic','measured')))
ok(true,'reject mixed evidence provenance')
console.log(n+' checks complete')
