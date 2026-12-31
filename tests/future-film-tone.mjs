import assert from 'node:assert/strict'
import {graphicsPanel,manualLevels,preferences,preset} from '../src/graphics.mjs'
import {excursionDesk} from '../src/future-ui.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'
import {writeMission} from '../src/save.mjs'
import {init,SAVE_VERSION} from '../src/sim.mjs'

const world=init()
const bytes=()=>{
 let data
 writeMission(s=>{data=Buffer.from(s)},world)
 return data
}
const before=bytes()
assert.equal(SAVE_VERSION,40)
assert.equal(preferences(null).filmTone,false)
assert.equal(preferences({level:'high',preset:'custom'}).filmTone,false)
assert.equal(preferences({level:'high',filmTone:'true'}).filmTone,false)
const saved=new Map()
const previousDay=seenUtc()
const temporary=(k,value)=>{
 saved.set(k,Object.getOwnPropertyDescriptor(globalThis,k))
 Object.defineProperty(globalThis,k,{configurable:true,value})
}
let overlay
const home={inert:false}
const ui=ja=>({
 D:(en,jp)=>ja?jp:en,
 button:(key,title)=>'<button data-key="'+key+'">'+title+'</button>'
})
try{
 temporary('__QA__',true)
 temporary('window',{addEventListener(){}})
 temporary('document',{fullscreenEnabled:true,getElementById:()=>home,
  createElement:()=>({remove(){overlay=null}}),body:{append(el){overlay=el}}})
 for(const level of manualLevels){
  const g=preset(level)
  assert.equal(g.filmTone,false)
  for(const name of [level,'custom','auto'])for(const filmTone of [false,true]){
   const profile=preferences(JSON.parse(JSON.stringify({...g,preset:name,filmTone})))
   assert.equal(profile.filmTone,filmTone)
   const html=graphicsPanel(profile,ui(true))
   assert.match(html,/映画の色調/)
   assert.ok(html.includes('<output>'+(filmTone?'ON':'OFF')+'</output><input type="checkbox" data-graphics="filmTone"'+(filmTone?' checked':'')+'>'))
  }
 }
 for(const vr of [false,true])for(const chosen of [false,true]){
  const device=Object.freeze({...preset('photoreal'),filmTone:!chosen}),drawn=[],hud={}
  const view={
   preload(){},*prepare(){},*screenPrograms(){yield;yield},
   draw({graphics}){drawn.push(graphics.filmTone)},
   ground:{busy:()=>false},models:{},renderer:{info:{render:{}}}
  }
  const stage={excursion:()=>view,endXR(){this.xr=false}}
  const enter=({prepare})=>{stage.xr=true;return prepare(()=>true)}
  const desk=excursionDesk(ui(vr),stage,hud,()=>{},()=>{},()=>device,null,enter)
  const key=(code,options={})=>desk.key({code,preventDefault(){},...options})
  await desk.action()
  assert.match(desk.card()[1],vr?/映画の色調 ON/:/Film colour ON/)
  assert.equal(desk.u.graphics.filmTone,true)
  if(!chosen)await desk.action('filmTone')
  await desk.action('blur')
  await desk.action('3')
  await desk.action(vr?'vr':'flat')
  assert.ok(desk.entered&&hud.hidden)
  assert.equal(desk.u.graphics.filmTone,chosen)
  assert.notEqual(desk.u.graphics,device)
  const {az,alt}=desk.u
  key('KeyF')
  key('KeyF',{repeat:true})
  key('KeyF',{ctrlKey:true})
  assert.ok(!overlay)
  assert.deepEqual([desk.u.az,desk.u.alt],[az,alt])
  // The first desktop frames still use the headset preview profile.
  for(let i=0;i<4;i++)desk.tick(.02)
  assert.deepEqual(drawn.slice(-4),Array(4).fill(!chosen))
  if(!vr){
   key('KeyH');assert.match(overlay.textContent,/F for film colour/);key('KeyH')
   await desk.photo(null,'high',1)
   assert.equal(drawn.at(-1),!chosen)
   assert.ok(desk.u.freeze&&desk.u.manual)
   desk.u.freeze=false
   desk.tick(.02)
   assert.equal(desk.u.manual,false,'restore the live light meter after taking a still')
  }
  key('KeyF')
  assert.equal(desk.u.graphics.filmTone,chosen)
  assert.equal(device.filmTone,!chosen)
  desk.stop()
  assert.ok(!home.inert&&!hud.hidden)
 }
 // Even a low density cinematic customization needs the film scene.
 // A monitor fallback must not reset the ride clock or keep the XR program.
 {
  let resume,prepared
  const desktop={...preset('cinematic'),density:1,scale:85,filmTone:false}
  const view={preload(){},*prepare(u){prepared=u.graphics},draw(){}}
  const tour=excursionDesk(ui(false),{excursion:()=>view},{},()=>{},()=>{},()=>desktop,null,
   ({prepare,flat})=>{resume=flat;return prepare(()=>true)})
  await tour.action()
  for(let i=0;i<5;i++)tour.tick(.01)
  assert.ok(!tour.view,'do not precompile a disposable headset scene')
  await tour.action('vr')
  const frame=tour.state
  assert.ok(tour.u.graphics.tourVR)
  await resume()
  assert.ok(tour.entered&&prepared.cinematic&&!tour.u.graphics.tourVR)
  assert.equal(tour.state,frame)
  assert.equal(tour.u.renderScale,85)
  assert.equal(tour.u.graphics.filmTone,false)
  tour.stop()
 }
 // An early click can fall in the middle of assembly. Esc must cancel
 // it even if the next animation frame arrives after a new card opens.
 const pending=[]
 temporary('requestAnimationFrame',f=>pending.push(f))
 let assembled=false,draws=0
 const stage={excursion(){
  if(!assembled)return
  return {preload(){},*prepare(){},draw(){draws++}}
 }}
 const hud={}
 const desk=excursionDesk(ui(false),stage,hud,()=>{},()=>{},()=>preset('low'))
 await desk.action()
 const entering=desk.action('flat')
 assert.match(home.textContent,/Preparing the view/)
 assert.ok(!desk.entered&&!hud.hidden)
 desk.key({code:'Escape',preventDefault(){}})
 assert.ok(!desk.active&&!home.inert)
 await desk.action()
 assembled=true
 pending.shift()()
 await entering
 assert.equal(draws,0)
 await desk.action('flat')
 assert.ok(desk.entered&&hud.hidden)
 assert.equal(draws,1)
 desk.stop()
}finally{
 setSeen(previousDay)
 for(const [key,old] of saved){
  if(old)Object.defineProperty(globalThis,key,old)
  else delete globalThis[key]
 }
}
assert.deepEqual(bytes(),before)
console.log('PASS device film colour, independent tour card and keyboard in desktop and VR, identical mission bytes')
