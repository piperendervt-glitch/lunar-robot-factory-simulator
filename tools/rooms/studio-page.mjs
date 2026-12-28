// One baked room, drawn by the game's own room code and camera response.
import * as T from 'three'
import {sensor} from '../../src/sensor.mjs'
import {preset} from '../../src/graphics.mjs'
import {roomModel,roomScene} from '../../src/room-view.mjs'
const canvas=document.createElement('canvas');document.body.append(canvas)
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.shadowMap.enabled=true;renderer.toneMapping=T.ACESFilmicToneMapping
const detector=sensor(renderer)
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight,false)
const expose=(world,camera,light,rotation,dt,u,viewport,settings)=>{renderer.setRenderTarget(null);window.u.exposure=detector.draw(world,camera,light,1e-6,dt,u,true,viewport,settings,false)}
window.start=async(name,level='ultra')=>{
 const t=performance.now(),graphics={...preset(level),filmTone:true}
 const eva={x:0,y:-12,z:0,person:1,suit:{oxygen:1,kwh:1,water:1,damage:0,grit:.1},unlimited:true,move:{x:0,y:0},trail:[],distance:0}
 const u=window.u={graphics,renderScale:100,manual:true,az:0,alt:0,helmet:{stable:true},frame:{elapsed:12,fade:0},walker:{w:{crew:{eva,people:[]},status:null}}}
 const model=await roomModel(name,renderer),s=window.scene=roomScene(model,()=>({renderer,expose,viewport(){},detector}))
 for(const _ of s.prepare(u))await new Promise(r=>setTimeout(r))
 model.scans.prepare()
 for(let i=0;i<1500&&!model.scans.ready.value;i++)await new Promise(r=>setTimeout(r,10))
 return [Math.round(performance.now()-t),model.scans.ready.value]
}
window.look=async(c,n=26)=>{
 u.camera={eye:c.slice(0,3),target:c.slice(3,6),fov:c[6]||70}
 for(let i=0;i<n;i++){scene.draw(u,i?1/60:0);if(i%8===7)await new Promise(requestAnimationFrame)}
 return {calls:renderer.info.render.calls,tris:renderer.info.render.triangles,exposure:u.exposure}
}
