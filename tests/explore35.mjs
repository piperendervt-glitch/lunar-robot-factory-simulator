import assert from 'node:assert/strict'
import {init,restorePower,advanceTicks,command,rates,ROVER,dock} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {STRIDE} from '../src/terrain.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {instruments,instrumentPanel,cockpit,delaySeconds,roverState,routeLength} from '../src/cockpit.mjs'
import {possibilities,questions,basics,guideList} from '../src/explore.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {estimates} from '../src/timing.mjs'
import {drivingSound} from '../src/sound.mjs'
import {rule} from '../src/power.mjs'

const field=(preset='intro')=>fieldLaunch(init({...presets.standard,realism:{preset}}))
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const order=(w,cmd,args=[],i=0)=>assert.equal(command(w,cmd,args,i),'',cmd+' '+args)
const ui={D:(a,b)=>a,key:k=>k,button:(k,t)=>'['+k+']'+t,duration:n=>n+' s',txt:k=>k}
const offered=(w,id)=>possibilities(w,0,ui).find(a=>a.id===id)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const wait=(w,seconds,until)=>advanceTicks(w,seconds*30,undefined,until)
const target=(w,p,i=0)=>order(w,'target',[i,'point',null,p],i)
const cut=(w,i=0)=>order(w,'operate',[i,'cut'],i)
for(const preset of ['intro','standard','realistic']){
 const w=field(preset),r=w.rovers[0],start=[r.x,r.y,r.a]
 assert.ok(w.free&&earthDisplay(w).free)
 let checks=0
 wait(w,600,()=>{
  checks++
  assert.deepEqual([r.x,r.y,r.a],start)
  assert.ok(!drivingSound(r)&&!r.motor&&!r.goal&&!r.v&&!r.w&&!r.load)
 })
 assert.ok(checks>1&&w.t===600)
 const d=delaySeconds(w)
 assert.equal(d>0,preset!=='intro')
 const demo=copy(w)
 advanceTicks(demo,30,[0,-1])
 assert.equal(demo.rovers[0].y===start[1],d>0)
 advanceTicks(demo,60,[0,-1])
 assert.ok(demo.rovers[0].y<start[1]&&drivingSound(demo.rovers[0]))
 advanceTicks(demo,180)
 assert.ok(!drivingSound(demo.rovers[0]))
 cut(w)
 if(d){wait(w,1);assert.ok(!r.lift&&!r.lowered)}
 wait(w,5400,()=>r.load===ROVER.cap&&!r.lift&&!r.operation&&!r.w&&!r.v)
 assert.equal(r.load,ROVER.cap)
 assert.ok(!r.lift&&!r.lowered)
 const filled=w.t
 order(w,'operate',[0,'unload'])
 const seen=new Set()
 wait(w,900,()=>{
  seen.add(r.tipping?'tip':r.operation)
  return w.raw>=199.999&&!r.tipping
 })
 near(w.raw,200)
 assert.ok(seen.has('park')&&seen.has('align')&&seen.has('tip'))
 assert.ok(Math.hypot(r.x-dock.x,r.y-dock.y)<.08)
 near(Math.sin(r.a),-1)
 console.log('35',preset,'idle s 600, cut s',filled-600,'unload s',w.t-filled,'hopper kg',w.raw)
}
for(const slope of [.12,1]){
 // Synthetic ramp for testing the static friction limit, no player input.
 const w=field(),r=w.rovers[0]
 Object.assign(r,{x:20,y:20,a:0})
 for(let i=-12;i<=12;i++)for(let j=-6;j<=6;j++)w.terrain.dz[200+i+STRIDE*(200+j)]=i*slope/10
 w.terrain.rev++
 advanceTicks(w,12)
 assert.equal(r.sliding,slope===1)
 assert.ok(!drivingSound(r)&&!r.motor)
 assert.ok(slope===1?r.x<20&&r.v<0:r.x===20&&!r.v)
 assert.equal(roverState(w,r,0,ui.D),slope===1?'Sliding downhill':'Parked')
 console.log('35 ramp',slope,'moved m',r.x-20,'motor sound',drivingSound(r))
}
for(const preset of ['intro','realistic']){
 const source=field(preset),w=earthDisplay(source)
 for(const D of [ui.D,(a,b)=>b]){
  const view={...ui,D},bus=rates(w),list=instruments(w,D,bus)
  for(const id of ['rover0','sieve','furnace','generator','battery','lander','builder0','builder1','hopper']){
   const a=list.find(a=>a.id===id)
   assert.ok(a.name&&a.state&&a.description&&a.flow)
   const panel=instrumentPanel(w,a,view,bus,{fraction:1})
   assert.ok(panel.includes(a.name)&&panel.includes(a.state)&&!/(NaN|undefined)/.test(panel),id+' '+panel)
   if(a.circuit)assert.ok(panel.includes('supplySwitch:'+a.circuit)&&panel.includes('rank:'+a.circuit))
   if(id==='rover0')assert.ok(!panel.includes('sieve')&&!panel.includes('ふるい')&&panel.includes('teachMenu'))
   if(id==='hopper')assert.deepEqual(a.deck,[-2.7,-1.54,1.245])
  }
  for(const text of [basics(view),guideList(w,0,view),questions(w,view),cockpit(w,0,[],view,false)])
   assert.ok(!/(NaN|undefined|教示|具を|回収車)/.test(text),text)
 }
}
{
 const w=field(),r=w.rovers[0]
 assert.ok(!offered(w,'dig').why&&!offered(w,'record').why&&!offered(w,'buildfilm').why)
 assert.ok(offered(w,'hopper').why&&offered(w,'sieve').why&&offered(w,'build').why)
 order(w,'configure',['rover0',1,'off'])
 assert.ok(offered(w,'dig').why&&offered(w,'record').why)
 order(w,'configure',['rover0',2,'all'])
 assert.equal(rule(w,'rover0').rank,2)
 cut(w)
 wait(w,14,()=>r.load>35)
 cut(w)
 wait(w,8)
 assert.ok(r.load>0&&r.load<ROVER.cap&&!r.lift&&!r.lowered&&!r.v&&!r.operation&&!offered(w,'hopper').why)
 target(w,{x:3,y:-7})
 const eta=estimates(w).active
 assert.ok(routeLength(r,[...r.path,r.goal])>4)
 assert.match(cockpit(w,0,eta,ui,false),/ m · ETA [0-9]/)
 order(w,'stop')
 wait(w,10)
 assert.ok(!r.goal&&!r.path&&!r.motor)
}
{
 const w=field(),before=w.store
 order(w,'isolateBattery',[true],null)
 order(w,'onboardOff',[true],null)
 wait(w,600)
 near(w.store,before)
 assert.ok(w.grid<1)
 order(w,'isolateBattery',[false],null)
 wait(w,600)
 assert.ok(w.store<before&&w.grid===1)
}
{
 const w=field()
 cut(w);wait(w,25)
 assert.ok(offered(w,'dig').why&&!offered(w,'hopper').why)
 order(w,'operate',[0,'unload']);wait(w,25)
 assert.ok(!offered(w,'sieve').why&&offered(w,'hopper').why)
 const sorted=copy(w)
 order(sorted,'configure',['sieve',2,'all'],null)
 wait(w,600);wait(sorted,600)
 near(w.raw,200);near(w.feed,0)
 near(sorted.raw,170);near(sorted.feed,15);near(sorted.tailings,15)
 console.log('35 after 600 s, kg [hopper, feed, tailings]',[w,sorted].map(v=>[v.raw,v.feed,v.tailings]))
}
{
 const w=field('standard')
 assert.ok(rates(w).serviceKW>0)
 order(w,'serviceArray',[true],null)
 assert.equal(rates(w).serviceKW,0)
 order(w,'serviceArray',[false],null)
 assert.ok(rates(w).serviceKW>0)
}
{
 const w=field()
 order(w,'teach',['record0']);cut(w);wait(w,18)
 order(w,'operate',[0,'unload']);wait(w,23)
 order(w,'teach',['savePath'])
 near(w.raw,200)
 order(w,'teach',['once0']);wait(w,120)
 assert.ok(w.teaching.last.reason==='done'&&w.raw>200&&w.raw<400)
 console.log('35 E, Z as a demonstration, kg after replay',w.raw)
}
for(const sequence of ['BRT','RTB','TBR']){
 const w=field(),r=w.rovers[0]
 for(const op of sequence){
  if(op==='B')order(w,'request',[0,0,1,'film',0,'frame',false,''],null)
  if(op==='R')order(w,'teach',['record0'])
  if(op==='T'){
   target(w,{x:3,y:-7})
   wait(w,60,()=>!r.goal&&!r.v&&!r.w)
   assert.ok(Math.hypot(r.x-3,r.y+7)<.08)
  }
 }
 assert.ok(w.teaching.recording)
 if(sequence==='TBR'){
  target(w,{x:4,y:-8})
  wait(w,30)
 }
 wait(w,90)
 order(w,'teach',['savePath'])
 assert.ok(w.teaching.tape.length>=2)
 assert.ok(w.cells.some(c=>c.k==='film'))
 order(w,'teach',['once0'])
 const saved=copy(w)
 wait(w,50);wait(saved,50)
 assert.equal(w.teaching.last.reason,'done')
 assert.equal(JSON.stringify(w),JSON.stringify(saved))
 console.log('35 order',sequence,'cell',w.cells[0].k,'recorded actions',w.teaching.tape.length,'replay',w.teaching.last.reason)
}
{
 const w=fieldLaunch(init({tier:'heavy',items:{...presets.standard.items,reactor:0,rover:2}}))
 const [first,second]=w.rovers
 const y=second.y
 order(w,'teach',['record1'],1)
 advanceTicks(w,60,[0,-1,1])
 wait(w,8)
 assert.ok(second.y<y&&first.y===-3.6)
 order(w,'teach',['savePath'],1)
 assert.equal(w.teaching.tape.at(-1).y,second.y)
}
{
 // Split the same landing after a single cut, before any construction.
 // Neither the new frame nor the purchased equipment can appear immediately.
 const start=field()
 cut(start);wait(start,16)
 order(start,'operate',[0,'unload']);wait(start,18)
 order(start,'configure',['sieve',2,'all'],null);wait(start,1201)
 near(start.feed,30.025)
 for(const [dir,x,y,cargo,cost] of [[0,1,0,{battery:1},81.125],[2,0,1,{solar:1},85.875]]){
  const w=copy(start)
  order(w,'order',['small',cargo,null],null)
  near(start.credits-w.credits,cost)
  order(w,'request',[0,dir,1,'',0,'frame',false,''],null)
  wait(w,565)
  assert.equal(w.t,1800)
  assert.ok(w.jobs[0].p>0&&w.jobs[0].p<1&&w.cells.length===1)
  assert.ok(w.order.left>0&&!w.landers.length)
  assert.deepEqual(w.order.items,cargo)
  const halfHour=w.credits
  wait(w,7200)
  assert.deepEqual(w.cells.map(c=>[c.x,c.y]),[[0,0],[x,y]])
  near(w.feed,70)
  const equipment=[w.equipment.battery,w.equipment.solar]
  wait(w,Math.ceil(w.order.left)+10)
  assert.deepEqual(w.landers[0].items,cargo)
  assert.deepEqual([w.equipment.battery,w.equipment.solar],equipment)
  console.log('35 expansion and delivery',x,y,'cargo',JSON.stringify(cargo),'at 30 min Cr',halfHour.toFixed(2),
   'at',w.t,'s Cr',w.credits.toFixed(2),'on lander at',w.landers[0].x,w.landers[0].y)
 }
}
console.log('PASS 35 direct controls, friction, idle audio, equipment, guide, choice, unrestricted recording and route replay')
