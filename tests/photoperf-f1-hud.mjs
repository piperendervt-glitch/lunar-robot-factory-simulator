// Drive the actual helmet, menu and reserve canvases without WebGL or a DOM.
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Matrix4,Quaternion,Vector3,Vector4} from 'three'
import {helmetView} from '../src/helmet.mjs'
import {ink} from '../src/visor-ink.mjs'
import {suitJob} from '../src/visor-suit.mjs'
import {openSuit,SUIT} from '../src/eva-physics.mjs'

assert.equal(suitJob({fallen:true},{target:'rover3'}),'RISE')
assert.equal(suitJob({auto:'return'},{}),'return')
assert.equal(suitJob({},{target:'rover3'}),'ROVER 04')
assert.equal(suitJob({},{target:'habitat7'}),'HAB 7')

const canvases=[]
function canvas(){
 const sheet={words:[],paints:0}
 const skip=()=>{}
 const ctx={save:skip,restore:skip,beginPath:skip,closePath:skip,moveTo:skip,lineTo:skip,
  roundRect:skip,fill:skip,stroke:skip,fillRect:skip,drawImage:skip,
  clearRect(){sheet.words=[]},
  measureText:text=>({width:text.length*16}),
  fillText(text,x,y){sheet.words.push([text,this.fillStyle,x,y]);sheet.paints++}}
 sheet.getContext=()=>ctx
 canvases.push(sheet)
 return sheet
}
const camera=new PerspectiveCamera(95,1,.047,13000)
const transform=x=>({position:new Vector3(x,0,0),orientation:new Quaternion(),matrix:new Matrix4().makeTranslation(x,0,0).elements})
const views=[-.032,.032].map(x=>({transform:transform(x),projectionMatrix:camera.projectionMatrix.elements}))
const viewer={views,transform:transform(0)},session={},frame={session}
const tracking={viewer,time:0,frame,dim:0}
const v={session,tracking,gait:{},body:0,yaw:0,visit:true,ja:false}
const u={az:0,helmet:v},suit=openSuit()
const eva={person:1,suit,x:8,y:-7,task:{action:'replace',stage:1},phase:'outside',visor:true}
const state={remaining:3661,back:1500,entrance:{x:5,y:-11},grip:126,pressure:SUIT.pressure}
const w={crew:{eva},status:()=>state,radio:{mbps:4},teleop:{delay:true,path:'mars',minutes:3,processing:.25,relay:.5}}
const xr={enabled:true,isPresenting:true,getFrame:()=>frame,getCamera:()=>({cameras:views.map(()=>({viewport:new Vector4(0,0,1651,1766)}))})}
// Three binds indices and textures only for a visible material. A zero
// draw range still binds both, but contributes no triangles to either eye.
const buffers=new Set(),maps=new Map(),transfers=[],materials=new Set()
let seen,visited
const renderer={xr,shadowMap:{autoUpdate:true},getRenderTarget(){},setRenderTarget(){},render(scene){
 scene.traverseVisible(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  for(const a of Object.values(g.attributes))buffers.add(a)
  if(!o.material.visible)return
  materials.add(o.material)
  if(g.index)buffers.add(g.index)
  const map=o.material.map||o.material.uniforms?.map?.value
  if(!map)return
  visited.push(map.image)
  if(maps.get(map)!==map.version){
   maps.set(map,map.version)
   transfers.push(map.image)
  }
  if(g.drawRange.count>0)seen.push({image:map.image,opacity:o.material.opacity})
 })
}}
const scene=new Scene(),helmet=helmetView(scene,renderer)
const has=(image,text,color)=>image.words.some(([word,c])=>word===text&&(!color||color===c))
const sheet=width=>canvases.find(c=>c.width===width)
function draw(view=helmet){
 tracking.time+=.3
 view.update(w,u,camera)
 seen=[];visited=[]
 view.draw(u,camera,eye=>{eye.userData.shutterFade=u.frame?.fade||0})
}
function warning(text){
 const pair=seen.filter(s=>s.image===sheet(1320))
 assert.equal(pair.length,2,'reserve visible in both eyes')
 for(const {image,opacity} of pair){
  assert.equal(opacity,.98)
  assert.ok(has(image,text,ink.amber),text)
 }
}
const previous=globalThis.document
try{
 globalThis.document={createElement:canvas}
 draw()
 const count=canvases.length,strip=sheet(1320),list=sheet(1200)
 assert.equal(sheet(840),undefined)
 assert.ok(!scene.children.some(o=>o.userData.debugArm))
 assert.ok(!seen.some(o=>o.image===list))
 assert.equal(visited.filter(c=>c===list).length,1,'first preview eye only')
 const uploads=()=>transfers.filter(c=>c===list).length
 assert.equal(uploads(),1)
 assert.ok(has(list,'CONTROLS'),'preview uploads the painted list')
 const resources=()=>[buffers.size,maps.size,materials.size]
 const prepared=resources(),initial=list.paints,notice=sheet(1024)
 assert.equal(transfers.filter(c=>c===notice).length,1)
 assert.ok(!seen.some(o=>o.image===notice))
 assert.ok(has(strip,'100%')&&has(strip,'29.6')&&has(strip,'01:01'))
 draw()
 assert.ok(!visited.includes(list),'closed sheet skipped in both eyes after preview')
 assert.equal(list.paints,initial)
 assert.ok(!visited.includes(notice))
 Object.assign(tracking,{notice:'LOCK',until:tracking.time+1,dim:.5})
 draw()
 assert.equal(seen.filter(o=>o.image===notice).length,2)
 assert.deepEqual(resources(),prepared,'first notice and contact shading reuse preview resources')
 // Deliberately overlap all the late sheets with both closed eyes.
 Object.assign(tracking,{hintUntil:5,confirmUntil:5})
 v.gait.turn=true
 u.frame={fade:1}
 const submit=renderer.render
 let passes=0
 renderer.render=scene=>{
  passes++
  assert.equal(scene.children.filter(o=>o.visible).length,1)
  submit(scene)
 }
 draw()
 assert.equal(passes,0)
 u.frame.blackNotice='Preparing the room'
 draw()
 assert.equal(passes,2)
 assert.equal(seen.length,2)
 assert.ok(seen.every(o=>has(o.image,u.frame.blackNotice)&&o.opacity===1))
 renderer.render=submit
 delete u.frame
 tracking.hintUntil=tracking.confirmUntil=0
 v.gait.turn=false
 tracking.until=tracking.dim=0
 v.guide={page:0}
 tracking.grips={left:{position:new Vector3(-.2,0,-.4)}}
 draw()
 assert.equal(seen.filter(o=>o.image===list).length,2)
 assert.equal(uploads(),1,'opening with unchanged data reuses the preview texture')
 for(const text of ['CONTROLS','FIT 2/3   /   VISOR DOWN','O2 1.20 kg','BATT 1.20 kWh','H2O 4.00 kg',
  'GRIP 126 N','X 8.0 m','Y -7.0 m','LOCK 5.0 m','LINK 180.75s / 0s','R STICK PUSH'])assert.ok(has(list,text),text)
 assert.ok(has(strip,'01:01:01')&&has(strip,'00:25:00'))
 const paints=list.paints
 draw()
 assert.equal(list.paints,paints,'unchanged readings reuse the controls sheet')
 v.guide=null;tracking.grips=null
 for(const key of ['oxygen','kwh','water']){
  suit[key]=SUIT[key]*.2
  draw()
  assert.ok(!has(strip,'LOW RESERVE'))
  suit[key]=SUIT[key]*.19
  draw()
  warning('LOW RESERVE')
  assert.ok(has(strip,'19%',ink.amber))
  suit[key]=SUIT[key]
 }
 state.pressure=19.9;draw();warning('LOW RESERVE')
 assert.ok(!visited.includes(list),'closed after fading out')
 const closed=uploads(),closedPaints=list.paints
 state.pressure=SUIT.pressure
 state.remaining=state.back+600;draw();assert.ok(!has(strip,'RETURN NOW'))
 state.remaining-=1;draw();warning('RETURN NOW')
 assert.equal(uploads(),closed)
 assert.equal(list.paints,closedPaints)
 eva.phase='seat';v.ja=true;v.guide={page:0};w.radio.mbps=0
 camera.position.set(8,-15,1.57)
 state.speed=1;state.remaining=604
 draw();warning('帰還注意')
 assert.ok(has(list,'通信なし')&&has(list,'握力 126 N'))
 assert.ok(has(list,'Y -15.0 m')&&has(list,'LOCK 5.0 m')&&has(strip,'00:00:05'))
 assert.equal(state.back,1500)
 const room=new Scene(),indoors=helmetView(room,renderer)
 eva.phase='outside';w.room=true;eva.visor=false;state.back=0;state.remaining=333
 v.lockRails=[[1,0,1],[9,-7,1]]
 draw(indoors);warning('帰還注意')
 assert.ok(has(list,'LOCK 1.0 m')&&has(list,'FIT 2/3   /   日よけ 上'))
 assert.equal(canvases.length,count,'same visor sheets across scenes')
 assert.deepEqual(resources(),prepared,'no new HUD buffers, textures or materials after entry')
 v.off=true;draw(indoors)
 assert.ok(!seen.some(o=>o.image===strip))
 assert.ok(has(list,'FIT 2/3   /   ヘルメットなし'))
 // Switching from a flat view must also hide both arms and leave that
 // instrument untouched, even if telemetry changes during the XR session.
 v.off=false;v.guide=null;w.room=false;xr.isPresenting=false
 draw()
 const wrist=sheet(840),before=wrist.paints
 assert.ok(before&&has(wrist,'FIT 2/3')&&has(wrist,'LOCK 5.0 m'))
 assert.equal(scene.children.filter(o=>o.userData.debugArm&&o.visible).length,2)
 assert.equal(seen.length,0,'flat view has no visor HUD')
 xr.isPresenting=true
 suit.oxygen=.04;draw()
 assert.equal(wrist.paints,before)
 assert.ok(!scene.children.some(o=>(o.userData.debugGuide||o.userData.debugArm)&&o.visible))
 xr.isPresenting=false;draw()
 assert.ok(wrist.paints>before)
}finally{
 if(previous===undefined)delete globalThis.document
 else globalThis.document=previous
}
console.log('PASS F1 · headset suit readings, reserve warnings, desktop wrist and scene transitions')
