import assert from 'node:assert/strict'
import {init,command,quote,builderIssue,request,restorePower} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {configure} from '../src/power.mjs'
import {buildPower} from '../src/energy-ui.mjs'
import {materials,problemText,snapPart,chooseBuilder,deckPoint} from '../src/construction.mjs'
import {radioDesk,operatorEvents} from '../src/control-voice.mjs'
import {machineSymbol} from '../src/atlas.mjs'

const w=fieldLaunch(init()),before=structuredClone(w)
const ui={D:(a,b)=>b,name:k=>k,button:(cmd,s)=>cmd+s,txt:k=>k,ja:true}
const u={sel:0,k:'',dir:0,h:1,shape:'frame'}
assert.equal(deckPoint({z:3},{z:0},2),null)
assert.equal(deckPoint({z:3},{z:1},2),null)
for(const [x,y,dir] of [[1.1,-.1,0],[-1,0,1],[0,.8,2],[.1,-1,3]])
 assert.deepEqual(snapPart(w.cells,u,()=>({x,y})),{sel:0,dir})
assert.equal(snapPart(w.cells,u,()=>({x:500,y:10})).detached.x,500)
assert.deepEqual(snapPart(w.cells,{...u,k:'film'},()=>({x:.2,y:0})),{sel:0,dir:0})
assert.ok(!materials(w,u,ui)[0].ok)
for(const [k,kg,parts] of [['belt',30,16],['coil',45,41],['fab',60,50],['block',120,0]]){
 const list=materials(w,{...u,k},ui)
 assert.equal(list[0].need,kg)
 assert.equal(list[1]?.need||0,parts)
}
assert.ok(materials(w,{...u,k:'film'},ui)[0].ok)
const reasons=['stock','ship','taken','detached','busy','worker','space'].map(issue=>problemText(w,quote(w,0,0),issue,ui))
assert.equal(new Set(reasons).size,reasons.length)
assert.match(reasons[0],/findMachine:hopper.*findMachine:sieve/)
assert.match(problemText(w,{k:'belt'},'detached',ui),/フレームの上/)
assert.equal(quote(w,0,0).err,'stock')
assert.equal(quote(w,0,1).err,'ship')
assert.equal(quote(w,0,0,1,'belt').err,'taken')
const stages=[]
buildPower(w,quote(w,0,0),ui.D,0,stages)
assert.deepEqual(stages.map(s=>s.kw),[8,.3])
assert.deepEqual(w,before)
const service={...w,maintenance:{active:{actor:'builder0'}}}
assert.equal(chooseBuilder(service,-1),1)
assert.equal(chooseBuilder(service,0),0)
assert.equal(builderIssue(service,0),'busy')
w.feed=60
configure(w,'furnace',1,'off')
const off=[]
buildPower(w,quote(w,0,0),ui.D,0,off)
assert.ok(off[0].blocked)
assert.equal(request(w,0,0,1,'',chooseBuilder(w,-1)),'')
assert.equal(chooseBuilder(w,-1),1)
simulate(w,{ticks:120,steer:[0,0],speed:1})
assert.equal(w.jobs[0].p,0)
assert.equal(w.feed,30)
configure(w,'furnace',1,'all')
const copy=JSON.parse(JSON.stringify(w))
restorePower(copy)
for(const current of [w,copy]){
 simulate(current,{ticks:6000*30,steer:[0,0],speed:1})
 assert.equal(current.cells.length,2)
}
assert.deepEqual(JSON.parse(JSON.stringify(w)),JSON.parse(JSON.stringify(copy)))
const occupied=quote(w,0,0)
assert.equal(occupied.err,'taken')
assert.match(problemText(w,occupied,occupied.err,ui),/取り付け済み/)
const cut=fieldLaunch(init())
command(cut,'operate',[0,'cut'],0)
assert.equal(simulate(cut,{ticks:600,steer:[0,0],speed:1}).cutting,true)
assert.equal(cut.rovers[0].load,200)
assert.notEqual(machineSymbol('builder1'),machineSymbol('sieve'))
const played=[],audio={say:id=>played.push(id),hold(){},speaking:false}
const desk=radioDesk(audio,true)
const ids=['rover','hopper','sieve','kiln','builder','electric','route','delay','bucket','map'].map(k=>'guide-'+k)
desk.introduce(ids[0])
desk.update(null,0)
audio.speaking=true
for(const id of ids)desk.introduce(id)
desk.update(null,30000)
assert.deepEqual(played,[ids[0]])
audio.speaking=false
desk.hold(true,30000)
desk.update(null,50000)
assert.deepEqual(desk.pending,ids)
desk.hold(false,50000)
for(let i=0;i<ids.length;i++)desk.update(null,50000+i*9000)
assert.deepEqual(played,ids)
assert.deepEqual(desk.pending,[])
const events=operatorEvents(true),r=cut.rovers[0]
events(cut,[],0)
cut.accounts.paid.frame={t:1}
cut.landers.push({})
r.sliding=true;r.spilled=.01
assert.deepEqual(events(cut,[],10).map(e=>e.type),['guide-landing','guide-slide','guide-spill'])
r.sliding=false
assert.deepEqual(events(cut,[],11),[])
r.sliding=true;r.spilled=.02
cut.landers.push({})
assert.deepEqual(events(cut,[],12).map(e=>e.type),['guide-landing','guide-spill'])
console.log('PASS 36 construction, stock, builder selection, forecasts, save and first-use voice queue')
