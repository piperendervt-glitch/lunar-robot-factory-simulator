import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {init,command,advanceTicks,SAVE_VERSION} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {loadMission} from '../src/save.mjs'
import {excavate,ground,SCALE,STRIDE,terrainState} from '../src/terrain.mjs'
import {initEarth,earthDisplay} from '../src/earth.mjs'
import {chartFrame} from '../src/atlas-terrain.mjs'
import {departure} from '../src/departure.mjs'
import {trials,starts,startWorld} from '../src/starts/index.mjs'
import {easyHub,pageOf} from '../src/easy-ui.mjs'
import {placeOf} from '../src/screen-map.mjs'
import {keepsTime} from '../src/windows.mjs'
import {surveyTrial} from '../src/mapping-trial.mjs'
import {feel,cellAt} from '../src/mapping-record.mjs'
import {breakCar} from '../src/mapping.mjs'
import {estimate,phase,nextStep,reason,stepText} from '../src/mapping-next.mjs'
import {mountGroundMap,groundReading,sizeError} from '../src/mapping-ui.mjs'
import {mapSlope,slopeColor,slipColor,freshness,watchRadius} from '../src/mapping-chart.mjs'

const start=performance.now(),en=s=>s,ja=(_,s)=>s
const ui=D=>({D,ja:D===ja,ico:()=>'',txt:k=>k,button:(k,s)=>'<button data-key="'+k+'">'+s+'</button>'})
const japanese=/[ぁ-んァ-ヶ一-龠]/
function check(s,D){
 assert.ok(s&&!/undefined|NaN|Infinity/.test(s),s)
 if(D===en)assert.doesNotMatch(s,japanese)
 else assert.doesNotMatch(s.replace(/<[^>]+>/g,''),/\b(?:worm|pillar|lane|tile|cell)s?\b/i)
}
const one=estimate({x0:0,y0:0,x1:60,y1:40},1),three=estimate({x0:-30,y0:-10,x1:70,y1:90},3)
assert.deepEqual([one.count,one.longest,one.hours,one.watts,one.kwh.toFixed(4)],[4,270,1.5,33.3,'0.0526'])
assert.deepEqual([three.count,three.longest,three.hours.toFixed(2),three.total,three.kwh.toFixed(3)],[10,490,'2.72',1210,'0.236'])
assert.equal(watchRadius.toFixed(3),'24.495')
for(const [days,v] of [[.5,1],[7.5,.725],[14,.45],[30,.45]])assert.ok(Math.abs(freshness(days*86400)-v)<1e-10)
assert.deepEqual([8,12,17.5,17.51].map(slopeColor),[null,'#e8c15a','#f08a3c','#e2504a'])
assert.equal(new Set([.4,.401,.6,.601].map(slipColor)).size,3)
assert.equal(slipColor(.401),slipColor(.6))

// Centre the ramps across tile seams. An edit after a reading cannot
// change the slope until the site is surveyed again.
const ramp={terrain:terrainState(),t:0}
for(const [rise,angle,color] of [[.10,5.7,null],[.20,11.3,'#e8c15a'],[.25,14,'#f08a3c'],[.35,19.3,'#e2504a']]){
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  ramp.terrain.dz[(x+y*STRIDE)*SCALE]=x*rise-.42-ground(x,y)
  feel(ramp,x,y,{by:1,slip:.63})
 }
 const slope=mapSlope(ramp,0,0)
 assert.equal(+slope.toFixed(1),angle)
 assert.equal(slopeColor(slope),color)
 ramp.terrain.dz={}
 assert.equal(mapSlope(ramp,0,0),slope)
}
assert.equal(mapSlope(ramp,5,5),null)
for(const D of [en,ja]){
 const detail=groundReading(ramp,{x:0,y:0},D)
 check(detail,D)
 assert.match(detail,/-0\.42 m.+19.+63 %/)
 assert.match(sizeError({x0:0,y0:0,x1:13,y1:212},D),/7 m.+12 m/)
 assert.equal(sizeError({x0:-1,y0:1,x1:19,y1:201},D),'')
}

const began=performance.now(),w=surveyTrial(),trialMs=performance.now()-began
assert.ok(trialMs<500)
const same=surveyTrial()
assert.notEqual(same.mapping,w.mapping)
assert.equal(JSON.stringify(same),JSON.stringify(w))
assert.equal(JSON.stringify(await startWorld('survey')),JSON.stringify(w))
assert.equal(w.realism.preset,'standard')
assert.ok(w.terrain.rough)
assert.deepEqual([w.mapping.worms.length,w.mapping.pillars.length,w.equipment.groundWorm,w.equipment.watchPillar],[3,4,0,0])
assert.equal(placeOf('groundMap').group.id,'fleet')
assert.equal(pageOf('groundMap'),'groundMap')
assert.ok(keepsTime('groundMap'))
for(const D of [en,ja]){
 const visit=departure(true,ui(D),starts,trials,'visit'),hub=easyHub(w,ui(D))
 check(visit+hub,D)
 assert.equal(visit.match(/startBase:survey/g)?.length,1)
 assert.equal(hub.match(/easy:open:groundMap/g)?.length,1)
 for(const code of ['invalid','missing','busy','power','space','route','lead','grade','traffic','radio','down','state','fault','unknown','steep','rock','blocked','hold']){
  const text=reason(code,D)
  check(text,D)
  assert.notEqual(text,code)
  assert.notEqual(text,reason('futureCode',D))
  assert.match(text,D===ja?/。$/:/\.$/)
  if(D===ja)assert.match(text,japanese)
 }
 assert.doesNotMatch(reason('futureCode',D,k=>k),/futureCode/)
 assert.ok(reason('futureCode',D,()=>D('Wait.','待ってください。')).includes(D('Wait.','待ってください。')))
 for(const key of ['idle','survey','repair','home','resume','charge','back','hold','wait','blocked','post','fold','raise','watch']){
  check(phase({phase:key},D),D)
  if(D===ja)assert.match(phase({phase:key},D),japanese)
 }
 assert.equal(phase({phase:'survey',walk:true},D),phase({phase:'survey',leg:{walk:true}},D))
}
function step(world,kind,action,draft={}){
 const before=JSON.stringify(world),s=nextStep(world,draft)
 assert.equal(JSON.stringify(world),before)
 assert.deepEqual([s.kind,s.action],[kind,action])
 for(const D of [en,ja]){
  const {text,label}=stepText(s,D)
  check(text,D)
  assert.equal(!!label,!!action)
  if(label)check(label,D)
  if(D===ja)assert.match(text,japanese)
 }
 return s
}
const area={x0:25,y0:-15,x1:55,y1:15}
step({},'orderWorm','order')
assert.equal(step({equipment:{groundWorm:1,watchPillar:1}},'unpack','unpack').unit,'worm')
assert.equal(step({equipment:{watchPillar:1}},'unpack','unpack').unit,'pillar')
step(w,'draw','')
step(w,'send','send',{area})
{
 const m=same.mapping,t=m.worms[0],p=m.pillars[0]
 const complete={...area,id:18,lanes:[],known:1,t:0}
 m.areas=[complete,{...complete,id:19}]
 assert.equal(step(same,'choose','choose',{selectedArea:19}).area.id,19)
 m.pillars=[p]
 p.phase='blocked'
 p.why='route'
 assert.equal(step(same,'trouble','choose').id,p.id)
 p.phase='home'
 p.why=''
 step(same,'moving','')
 p.phase='watch'
 p.post={x:32,y:0}
 p.next=23*60
 assert.equal(step(same,'watch','').minutes,23)
 p.sleep=true
 assert.equal(step(same,'watch','').minutes,null)
 m.pillars=[]
 step(same,'orderTower','order')
 for(const [why,action] of [['route','go'],['grade','home'],['traffic','locate'],['radio','order']]){
  t.phase=['traffic','radio'].includes(why)?'wait':'blocked'
  t.why=why
  step(same,'trouble',action)
 }
 same.equipment.watchPillar=1
 step(same,'trouble','unpack')
 m.pillars=[{...p,phase:'post'}]
 step(same,'trouble','locate')
 m.pillars=[{...p,phase:'idle',post:null}]
 assert.equal(step(same,'trouble','choose').id,p.id)
}

// Check even indirect calls with or without a world argument. Isolate
// this import chain from the simulator already loaded by the test suite.
const tag='?chart100',stop='/terrain.mjs'+tag
let intercepted=false
const hook=registerHooks({
 resolve(name,ctx,next){
  const r=next(name,ctx)
  if(ctx.parentURL?.endsWith(tag)&&!ctx.parentURL.endsWith(stop)&&r.url.endsWith('.mjs'))return {...r,url:r.url+tag}
  return r
 },
 load(url,ctx,next){
  if(!url.endsWith(stop))return next(url,ctx)
  intercepted=true
  return {format:'module',shortCircuit:true,source:"export * from './terrain.mjs'\nexport function ground(){throw Error('Unobserved terrain')}"}
 }
})
let overlay
try{overlay=(await import('../src/mapping-chart.mjs?chart100')).groundOverlay}
finally{hook.deregister()}
assert.ok(intercepted)

let pending,canvases=0
function context(){
 const g={labels:[],images:0,arcs:[],boxes:0,fills:0,
  fillRect(){this.fills++},
  drawImage(){this.images++},arc(x,y,r){this.arcs.push(r)},strokeRect(){this.boxes++},
  fillText(s){this.labels.push(s)},measureText:s=>({width:s.length*7}),
  createImageData:(x,y)=>({data:new Uint8ClampedArray(4*x*y)})}
 return new Proxy(g,{get:(a,k)=>a[k]??(()=>{})})
}
const dom={
 document:{createElement(){
  canvases++
  const g=context()
  return {getContext:()=>g}
 }},
 ResizeObserver:class{observe(){} disconnect(){}},devicePixelRatio:1,
 requestAnimationFrame:f=>pending=f,cancelAnimationFrame:()=>{pending=null}
}
const saved=Object.keys(dom).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
function chart(){
 const F=chartFrame({x:0,y:0,span:140},640,480),g=context()
 overlay(g,F,{},{D:en})
 assert.equal(g.labels.length+g.images+g.fills+canvases,0)
 const before=JSON.stringify(ramp)
 overlay(g,F,ramp,{D:en,unknown:true})
 assert.equal(JSON.stringify(ramp),before)
 assert.ok(g.images>0)
 const n=canvases
 overlay(g,F,{...structuredClone(ramp),t:30*86400},{D:en})
 assert.equal(canvases,n,'age and worker snapshots must not rebuild tiles')
 feel(ramp,0,0,{by:1,slip:.30})
 overlay(g,F,ramp,{D:en})
 assert.equal(canvases,n+1)
 const small=context()
 overlay(small,chartFrame({x:0,y:0,span:2000},640,480),ramp,{D:en})
 assert.equal(small.images,0)
 assert.ok(small.fills>0)
}

// Capture HTML at the same boundary as refreshPage. Layout and focus on
// individual nodes are checked against an actual browser in the Python test.
function desk(world,D,{simple,trial}={}){
 const events={},g=context(),draft={},orders=[]
 const slots={canvas:{style:{},addEventListener:(k,f)=>events[k]=f,setPointerCapture(){},
  getContext:()=>g,getBoundingClientRect:()=>({left:0,top:0}),isConnected:true,clientWidth:640,clientHeight:480}}
 const root={querySelector:k=>slots[k]??={tagName:'TEMPLATE',attributes:[],cloneNode:()=>({attributes:[]}),
  scrollIntoView(){},replaceChildren(){this.innerHTML=''}}}
 function issue(p){
  orders.push(p)
  const err=p.do==='break'?breakCar(world,p.id,p.k):command(world,'mapping',[p])
  return {err,w:world}
 }
 const before=JSON.stringify(world)
 const live=mountGroundMap(root,world,draft,ui(D),{issue,simple,trial})
 const html=()=>root.innerHTML+Object.values(slots).map(s=>s.innerHTML||s.textContent||'').join('')
 function tap(x,y){
  const [clientX,clientY]=chartFrame(draft.view,640,480).pixel({x,y})
  for(const type of ['pointerdown','pointerup'])events[type]({type,clientX,clientY,pointerId:1,button:0,preventDefault(){}})
 }
 function press(map){
  assert.ok(html().includes('data-map="'+map+'"'),map)
  root.onclick({target:{closest:()=>({dataset:{map}})}})
  check(html(),D)
 }
 const type=(name,value)=>root.oninput({target:{name,value:String(value),valueAsNumber:Number(value)}})
 function update(){
  live.refresh(world)
  pending?.()
  check(html()+g.labels.join(''),D)
 }
 function close(){
  live.dispose()
  assert.equal(root.oninput,null)
  assert.equal(root.onclick,null)
 }
 update()
 assert.equal(JSON.stringify(world),before)
 assert.equal(orders.length,0)
 assert.match(html(),D===ja?/次の一手/:/Next step/)
 return {draft,orders,html,update,tap,press,type,close}
}
function openings(){
 const fresh=init(),old=structuredClone(fresh)
 old.v=SAVE_VERSION-1
 for(const k of ['groundWorm','watchPillar']){
  delete old.equipment[k]
  delete old.plan.items[k]
 }
 const restored=loadMission(k=>k==='lrfs'+old.v+'.world'?JSON.stringify(old):null).world
 for(const world of [fresh,restored])for(const D of [ja,en]){
  const d=desk(world,D)
  assert.match(d.html(),/item:groundWorm/)
  assert.match(d.html(),D===ja?/岩やくぼ地/:/smooth ground/)
  assert.doesNotMatch(d.html(),/data-map="break"/)
  d.close()
  assert.ok(!world.mapping)
 }
 for(const D of [ja,en]){
  const d=desk(w,D,{simple:true})
  d.tap(25.2,-14.9)
  d.tap(55.1,14.7)
  assert.deepEqual(d.draft.area,area)
  assert.match(d.html(),/data-map="send"/)
  assert.doesNotMatch(d.html(),/<input|name="night:|data-map="hold:|<figure/)
  d.close()
 }
 fresh.equipment.groundWorm=1
 fresh.equipment.watchPillar=1
 const d=desk(fresh,en)
 d.press('unpack')
 d.press('unpack')
 assert.deepEqual(d.orders,[{do:'unpack',kind:'worm'},{do:'unpack',kind:'pillar'}])
 assert.doesNotMatch(d.html(),/data-map="break"/)
 d.close()
}
function service(){
 const world=surveyTrial(),m=world.mapping,q=m.tenders[0],t=m.worms[0]
 const d=desk(world,en,{trial:true})
 assert.match(d.html(),/item:groundCars/)
 assert.match(d.html(),/item:serviceRobot/)
 d.press('hold:'+q.id)
 assert.equal(q.phase,'hold')
 d.press('go:'+q.id)
 d.press('standby:'+q.id)
 d.update()
 d.tap(12,2)
 d.press('post')
 assert.deepEqual(q.post,{x:12,y:2})
 d.press('home:'+q.id)
 assert.deepEqual(q.post,q.home)
 d.type('length:'+t.id,9)
 d.press('length:'+t.id)
 assert.equal(t.target,9)
 advanceTicks(world,300*30)
 d.update()
 assert.equal(t.cars.length,9)
 d.close()
 const base=init()
 for(const key of ['watchPillarShort','watchPillarTall','serviceRobot','groundCars'])base.equipment[key]=1
 const fresh=desk(base,ja)
 for(let i=0;i<4;i++)fresh.press('unpack')
 assert.deepEqual(base.mapping.pillars.map(p=>p.size),[1.8,5])
 assert.equal(base.mapping.stock.length,5)
 assert.equal(base.mapping.tenders.length,1)
 fresh.press('move:'+base.mapping.pillars[0].id)
 fresh.type('tower',base.mapping.pillars[1].id)
 assert.equal(fresh.draft.tower,base.mapping.pillars[1].id)
 fresh.close()
}
function journey(){
 const m=w.mapping,t=m.worms[0],p=m.pillars[0]
 const d=desk(w,ja,{trial:true})
 assert.equal(d.html().match(/<figure>/g)?.length,3)
 const cars=d.html().match(/<select name="car">(.*?)<\/select>/)[1]
 assert.equal(cars.match(/<option/g).length,9)
 assert.doesNotMatch(cars,/value="0"/)
 d.tap(10,5)
 d.tap(20,7)
 assert.match(d.html(),/10 m 足りません.+18 m 足りません/)
 for(const [name,v] of Object.entries(area))d.type(name,v)
 d.type('n',1)
 d.press('in')
 const view={...d.draft.view}
 d.update()
 assert.deepEqual(d.draft.view,view)
 assert.equal(d.draft.n,1)
 d.type('n',3)
 d.press('send')
 assert.deepEqual(d.orders[0],{do:'area',...area,worms:m.worms.map(q=>q.id)})
 step(w,'survey','')
 d.press('hold:'+t.id)
 step(w,'trouble','go')
 d.press('go:'+t.id)
 advanceTicks(w,300*30)
 d.update()
 d.type('car',4)
 d.press('break')
 assert.equal(t.phase,'repair')
 assert.ok(!d.draft.done[2])
 advanceTicks(w,300*30)
 d.update()
 assert.equal(t.cars.length,9)
 assert.ok(d.draft.done[2])
 advanceTicks(w,1800*30,undefined,()=>m.areas[0].lanes.every(l=>l.done))
 d.update()
 assert.ok(d.draft.done[0])
 step(w,'choose','choose')
 d.press('choose')
 d.update()
 assert.ok(d.draft.posts.length)
 d.tap(40,21)
 assert.equal(cellAt(w,40,21),null)
 assert.match(d.html(),/まだ測っていません/)
 assert.match(d.html(),/data-map="post"[^>]*disabled/)
 d.press('site:0')
 d.update()
 assert.equal(d.draft.site,d.draft.posts[0])
 assert.equal(p.post,null)
 d.press('post')
 step(w,'moving','locate')
 assert.equal(m.pillars.filter(q=>q.post).length,1)
 advanceTicks(w,1800*30,undefined,()=>p.phase==='watch')
 d.update()
 assert.ok(d.draft.done[1])
 step(w,'watch','')
 d.type('night:'+p.id,'relay')
 assert.equal(p.night,'relay')
 // A returning train or service camera can see the cut before the next
 // tower sweep. Wait until they are home so the tower is the observer.
 advanceTicks(w,7200*30,undefined,()=>m.worms.every(t=>!t.area&&['idle','charge'].includes(t.phase))&&
  !m.left.length&&!m.tenders[0].rack.length&&!m.tenders[0].job)
 assert.equal(t.cars.length,10)
 assert.equal(m.left.length,0)
 excavate(w,{x:p.x+4,y:p.y},250,.8)
 advanceTicks(w,3700*30)
 d.update()
 assert.ok(d.draft.done[3])
 assert.ok(m.news.some(e=>e.by===p.id&&Math.hypot(e.x-p.x-4,e.y-p.y)<2))
 d.press('news:0')
 assert.equal(d.draft.view.x,m.news[0].x)
 assert.equal(d.draft.view.y,m.news[0].y)
 d.close()
 desk(w,en,{trial:true}).close()
 const patch={...m.news[0],n:14,max:-.38}
 for(const D of [ja,en]){
  const ledger=desk({...w,mapping:{...m,news:[patch]}},D)
  assert.match(ledger.html(),/14 (squares|マス).+−38 cm/)
  ledger.close()
 }
 const F=chartFrame({x:p.x,y:p.y,span:90},640,480),before=JSON.stringify(w)
 for(const D of [ja,en]){
  const g=context()
  overlay(g,F,w,{D,area:m.areas[0],unknown:true})
  assert.ok(g.arcs.includes(watchRadius*F.scale))
  assert.ok(g.boxes>0)
  check(g.labels.join(''),D)
 }
 const old=context()
 overlay(old,F,{...w,t:w.t+86401},{D:en})
 assert.equal(old.boxes,0)
 assert.equal(JSON.stringify(w),before)
}
// Exercise the same 60 Hz fallback budget as play(). Count the CPU work
// needed to submit the chart and refresh the desk, without a GPU driver.
function pace(){
 const world=surveyTrial(),d=desk(world,en,{trial:true})
 for(const [k,v] of Object.entries({x0:55,y0:1,x1:98,y1:31}))d.type(k,v)
 d.press('send')
 const frames=[]
 while(world.t<1800){
  const start=performance.now()
  const {used,reason}=simulate(world,{speed:10000,ticks:5000,budget:12,steer:[0,0,0],off:{}})
  assert.ok(used||reason)
  d.update()
  frames.push(performance.now()-start)
 }
 assert.equal(world.mapping.areas[0].lanes.length,3)
 assert.ok(Object.keys(world.mapping.rocks).length)
 const sorted=frames.slice().sort((a,b)=>a-b)
 let run=0,max=0
 for(const t of frames)max=Math.max(max,run=t>50?run+1:0)
 console.log('10000x survey, CPU only, '+frames.length+' frames: median '+sorted[frames.length>>1].toFixed(1)+
  ' ms, max '+sorted.at(-1).toFixed(1)+' ms, longest run over 50 ms: '+max)
 d.close()
}
function reports(){
 const copy=structuredClone(w)
 copy.realism.earthOnly=true
 for(const k of ['worms','pillars'])Object.assign(copy.mapping[k][0],{x:43.3214,y:-9.1238,a:.4764})
 initEarth(copy)
 const sent=copy.downlink.report.mapping
 for(const k of ['tiles','origins','owners','rocks'])assert.ok(!(k in sent))
 for(const k of ['worms','pillars']){
  const q=sent[k][0]
  assert.deepEqual([q.x,q.y,q.a],[21661*.002,-4562*.002,476*.001])
  assert.equal(q.phase,copy.mapping[k][0].phase)
  assert.ok(!q.path&&!q.leg)
  copy.mapping[k][0].x=0
  assert.equal(earthDisplay(copy).mapping[k][0].x,q.x)
 }
 const display=earthDisplay(copy)
 assert.deepEqual(display.mapping.tiles,copy.mapping.tiles)
 assert.notEqual(display.mapping.tiles,copy.mapping.tiles)
 const received=structuredClone(display.mapping.tiles)
 feel(copy,250,250,{by:1})
 assert.deepEqual(earthDisplay(copy).mapping.tiles,received)
 assert.ok(Object.keys(display.mapping.tiles).length)
 desk(display,en).close()
}
try{
 Object.assign(globalThis,dom)
 chart()
 openings()
 service()
 journey()
 reports()
 if(process.argv.includes('--pace'))pace()
}finally{
 for(const [k,old] of saved)if(old)Object.defineProperty(globalThis,k,old)
 else delete globalThis[k]
}
console.log('PASS 100c survey desk, overlay, trial and Earth reports in',Math.round(performance.now()-start),'ms (trial',trialMs.toFixed(1),'ms)')
