// Ships of the giant class at the base. The body, crane and boxes are the
// cargo lander of the tour. Its feet are rigid: on a slope the ship leans.
import * as T from 'three'
import {cargoLander,FEET} from './cargo-lander.mjs'
import {exhaust} from './lander-exhaust.mjs'
import {pack} from './assemblies.mjs'
import {SUPPLY,supplyHeight,clamp} from './physics.mjs'
import {tag} from './selection.mjs'

const V=(...a)=>new T.Vector3(...a),up=V(0,0,1)
// The hoist sets both boxes down 10.4 m north of the axis in this time.
const START=81,DONE=150
export function footing(x,y,road){
 const [a,b,c,d]=FEET.map(([u,v])=>V(x+u,y+v,road(x+u,y+v)))
 const n=c.clone().sub(a).cross(d.clone().sub(b)).normalize()
 return {z:(a.z+b.z+c.z+d.z)/4,turn:new T.Quaternion().setFromUnitVectors(up,n)}
}
export function giantShips({scene,metal}){
 const kit={hydrogen:true,mesh:fn=>new T.Mesh(pack(fn),metal)},fleet=new Map()
 let clock
 return (sites,w,road,cam,density,lod=1)=>{
  const active=new Set(),dt=clock===undefined?0:Math.max(0,w.t-clock)
  clock=w.t
  for(const [i,ship] of sites.entries())if(ship?.tier==='giant'){
   const key=ship.x+','+ship.y,flying=ship.left>0
   active.add(key)
   let a=fleet.get(key)
   if(!a){
    const root=new T.Group()
    root.name='giant-ship'
    scene.add(root)
    fleet.set(key,a={root,hull:[],hoist:null})
    a.fire=exhaust(root,kit.mesh)
   }
   const h=supplyHeight(ship.left||0),{z,turn}=footing(ship.x,ship.y,road)
   a.root.position.set(ship.x,ship.y,z+h);a.root.quaternion.copy(turn)
   const d=Math.hypot(ship.x-cam.x,ship.y-cam.y,cam.z-z-h-6)*lod
   const fine=density>=2?d<(a.fine?128:112):density>0&&d<(a.fine?40:34)
   a.fine=fine
   if(!a.hull[+fine]){
    const body=a.hull[+fine]=cargoLander({},kit,fine,true)
    a.root.add(body)
   }
   for(const k of [0,1])if(a.hull[k])a.hull[k].visible=k===+fine
   // The boxes come down after a landing and go back up on a filled ship.
   const goal=flying||ship.fuelled?START:DONE
   a.hoist=a.hoist===null||flying?goal:a.hoist+clamp(goal-a.hoist,-dt,dt)
   a.hull[+fine].userData.flight(a.hoist,0)
   a.fire.visible=flying&&h>0
   tag(a.root,'lander',Math.min(i,w.landers.length))
  }
  for(const [key,a] of fleet)if(!active.has(key)){
   scene.remove(a.root);fleet.delete(key)
  }
 }
}
