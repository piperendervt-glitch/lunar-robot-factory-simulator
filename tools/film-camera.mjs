// Entry point of the offline page only. Neither ordinary bundle imports it.
import '../src/game.mjs'
import {clockOf,readLog} from '../src/play-lines.mjs'
import {preset} from '../src/graphics.mjs'
import {vertical,filtered,snapshot,sample,offsets} from './film-sample.mjs'
import {filmMotion,filmStance} from './film-motion.mjs'
import {reader,onScreen} from './film-rig.mjs'
import {hud} from './film-visor.mjs'
import {soundtrack} from './film-sound.mjs'

const wait=()=>new Promise(r=>setTimeout(r,4))
const graphics={...preset('photoreal'),filmTone:true}
// Inside a baked room the lens does not own the temporal sampler.
// Use fixed sample positions there too when integrating a single frame.
const roomGrid={...graphics,aa:4}

function integrator(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h)
 const pixels=new Uint8Array(w*h*4),sum=new Uint16Array(w*h*4)
 return {
  add(gl){
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   for(let i=0;i<sum.length;i++)sum[i]+=pixels[i]
  },
  finish(n){
   for(let y=0;y<h;y++){
    let b=(h-y-1)*4*w
    for(let a=y*4*w;a<(y+1)*4*w;a++)img.data[a]=sum[b++]/n
   }
   ctx.putImageData(img,0,0);sum.fill(0)
   return canvas
  }
 }
}

// The cabin is a live room. Between inputs its origin must travel the
// same fraction as the seat and hull. Leave the room's own anchor alone.
function carry(T,shot){
 const model=T.inside?.scene.model,a=shot.frame.arrival
 if(!model||a?.inside!=='cabin')return
 const pos=model.root.position,base=pos.clone(),live=T.u.frame.arrival.p
 for(const k of ['x','y','z'])pos[k]+=a.p[k]-live[k]
 model.uniforms.place.value.copy(pos)
 return ()=>{pos.copy(base);model.uniforms.place.value.copy(base)}
}

const paths=new WeakMap()
function checkpoint(T){
 const {u,trial,walk}=T,f=u.frame
 return JSON.stringify([u.az,u.alt,f.eye,f.rear,f.elapsed,f.door,f.fade,
  f.car.x,f.car.y,f.car.z,f.car.yaw,f.arrival?.p,u.hands,u.handWorld,
  walk.e.x,walk.e.y,walk.e.z,walk.e.distance,walk.e.suit,trial.stage,T.inside?.door.room])
}
function install(view){
 if(paths.has(view))return paths.get(view)
 const path=reader(view)
 if(view.capture){
  // Remote monitors use stills. The tower also needs its live view
  // through the glazing for the actual camera and each subsample.
  const capture=view.capture
  view.capture=(u,options)=>{
   const xr=view.renderer.xr,old=xr.isPresenting
   xr.isPresenting=false
   try{return capture({...u,frame:{...u.frame},graphics},options)}
   finally{xr.isPresenting=old}
  }
  view.capture.window=capture.window
 }
 paths.set(view,path)
 return path
}

async function prepare(view,u,path){
 if(path.ready)return
 await view.preload(graphics)
 for(const _ of view.prepare(u))await wait()
 path.ready=true
}

function take(T,opt){
 const integral=opt.grid>1&&integrator(innerWidth,innerHeight)
 let last,where
 return async(shot,time,id)=>{
  const {view}=T,room=T.inside?.scene,scene=room?.draw?room:view
  const path=install(view),camera=scene.camera,renderer=view.renderer
  const dt=scene!==where||last===undefined||time-last>.5?0:Math.max(0,time-last)
  const helmet={...T.u.helmet,off:!opt.helmet||T.u.helmet.off,stable:false}
  if(opt.vlog){
   // Only mask the film copy. Button presses on these displays must
   // still advance the live replay, even when the displays are hidden.
   helmet.guide=helmet.panel=helmet.debug=null
   shot.frame.blackNotice=''
  }
  shot.fov=vertical(opt.fov)
  // The flat renderer normally hides the lap until looking down. Always
  // fit it for this tracked eye. The actual lens is set by film-rig.
  const seated=shot.frame.seated||shot.frame.arrival?.chair
  const u={...T.u,frame:shot.frame,manual:true,renderScale:100,graphics:integral&&room?.draw?roomGrid:graphics,
   shot,hands:shot.hands,helmet,az:shot.bearing,alt:seated?Math.min(-.2,shot.pitch):shot.pitch}
  const undo=carry(T,shot)
  try{
   return await onScreen(renderer,async()=>{
    await prepare(view,u,path)
    const draw=scene===view?path.draw:install(scene).draw
    for(let i=0;;i++){
     draw(u,i?Number.EPSILON:dt)
     if(scene!==view||!view.ground.busy())break
     if(i===800)throw Error('Terrain worker did not finish')
     await wait()
    }
    for(const sub of offsets(opt.grid)){
     if(integral){
      u.filmSample={...sub,hold:true}
      // The first complete survey above meters the whole frame. Keep
      // that reading for all sample positions at the very same instant.
      draw(u,Number.EPSILON)
     }
     if(opt.hud)hud(renderer,camera,T.u.helmet)
     if(integral)integral.add(renderer.getContext())
    }
    last=time;where=scene
    if(renderer.getContext().isContextLost())throw Error('WebGL context lost')
    const canvas=integral?integral.finish(opt.grid**2):renderer.domElement
    if(id!==null)return canvas.toDataURL('image/png').split(',')[1]
   })
  }finally{undo?.()}
 }
}

// Chunked input keeps even a long visit below the browser protocol's
// single-message limit. A batch may end between an event and its picture.
const log=readLog('')
let pending=[],sound
function append(lines){
 const part=readLog(lines)
 log.head??=part.head;log.torn+=part.torn
 for(const a of part.anchors)log.anchors.push(a)
 for(const e of part.events)log.events.push(e)
 if(part.frames.length)part.frames[0].events.unshift(...pending)
 let tail=0
 for(const f of part.frames){log.frames.push(f);tail+=f.events.length}
 pending=part.frames.length?part.events.slice(tail-pending.length):pending.concat(part.events)
}

async function start(opt){
 const {head,frames,events}=log,T=lab.trial
 Object.assign(T.vrOptions,events.find(e=>e.name==='options')?.data)
 fakeHeadset.manual=true
 if(opt.game)sound=await soundtrack(T,head,opt.start,opt.count,opt.fps,opt.vlog)
 else if(opt.vlog){
  const mute=()=>{}
  Object.assign(T.sound,{start:mute,stop:mute,say:mute,event:mute,update:mute})
 }
 if(opt.vlog)return {frames:frames.length,torn:log.torn,clock:null,cleanPlate:true}
 const c=clockOf(log.anchors)
 return {frames:frames.length,torn:log.torn,clock:c&&log.anchors.map(a=>[a.sample,c.at(a.sample)-frames[0].now])}
}

async function run(opt){
 const T=lab.trial,{frames}=log,first=frames[0].now
 const motion=opt.vlog?filmMotion():null
 const paint=take(T,opt),stills=[],begin=performance.now()
 let quality
 let last,next=opt.resume,offset=[0,0,0],rendering=0,total=0,checked=0
 const at=()=>first+1000*(opt.start+next/opt.fps)
 const count=opt.verify||opt.stills?Infinity:frames.findIndex(f=>f.now>=first+1000*(opt.start+(opt.count-1)/opt.fps))
 // Warm the meter and previous pose on either side of a resume. No
 // rendered frame already on disk is overwritten.
 let preroll=Math.max(0,opt.start+next/opt.fps-2)
 const filmEnd=opt.vlog?opt.start+opt.count/opt.fps:undefined
 const result=await globalThis.replayVisit(log,{count:count<0?Infinity:count+1,filmEnd,before(f){
  install(T.view)
  if(T.inside?.scene.draw)install(T.inside.scene)
  sound?.tick((f.now-first)/1000)
 },async each(i,f){
  sound?.heel()
  for(const e of f.events)if(!log.head?.recenter&&e.name==='eyes'&&e.data.length===2){
   offset=e.data[0].at.map((x,k)=>(x+e.data[1].at[k])/2)
  }
  const live=snapshot(T.u,globalThis.walkBody,f,filtered(frames,i,opt),offset)
  motion?.(live)
  const seconds=(f.now-first)/1000
  async function draw(k,name,t){
   const shot=sample(last||live,live,k)
   if(motion)filmStance(shot)
   if(opt.fog&&!T.u.helmet.off)shot.breath=f.world[9]||0
   const before=performance.now(),original=opt.verify&&checkpoint(T)
   const png=await paint(shot,t,name)
   if(!quality){
    const {scene,renderer}=T.view
    quality={level:graphics.level,filmTone:graphics.filmTone,aa:opt.grid>1?'grid':graphics.aa,
     size:[renderer.domElement.width,renderer.domElement.height],vertical:shot.fov,
     maps:scene.children.filter(o=>o.isDirectionalLight&&o.castShadow).map(o=>o.shadow.mapSize.toArray()),
     baked:!!scene.userData.bakeStats}
   }
   if(opt.verify){
    if(original!==checkpoint(T))throw Error('The camera changed the replay at input '+i)
    checked++
   }
   // Commit only after restoring the live scene and checking it. Even the
   // last picture before a crash must have passed the same camera test.
   if(name!==null)await globalThis.saveImage(name,png,opt.verify&&opt.chunk?quality:null)
   if(typeof name==='number'){rendering+=performance.now()-before;total++}
  }
  if(next<opt.count&&seconds>=preroll&&f.now<at()){
   await draw(1,null,seconds);preroll=seconds+.1
  }
  let exact
  while(next<opt.count&&at()<=f.now+1e-6){
   const k=last&&f.now>last.point.now?Math.max(0,Math.min(1,(at()-last.point.now)/(f.now-last.point.now))):1
   if(Math.abs(at()-f.now)<1e-6)exact=next
   await draw(k,next,(at()-first)/1000)
   next++
   preroll=Infinity
  }
  if(opt.stills)for(const e of f.events)if(e.name==='test-shot'){
   if(exact===undefined)await draw(1,e.data,seconds)
   else await globalThis.saveImage(e.data,exact)
   stills.push({name:e.data,i,seconds})
  }
  last=live
 }})
 if(next!==opt.count)throw Error('The requested end lies beyond the last picture')
 return {...result,stills,sound:await sound?.finish(),rendered:total,checked,quality,
  secondsPerFrame:total?rendering/1000/total:null,elapsed:(performance.now()-begin)/1000}
}

globalThis.film={append,start,run}
