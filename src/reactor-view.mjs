import * as T from 'three'
import {box as B,cyl as C,rod} from './mesh.mjs'
import {CABLE,REACTOR,thickness,reelRadius} from './reactor.mjs'
import {clamp} from './physics.mjs'

// The six central modules and the two folding wings arrive separately.
// Levelling jacks reference their individual terrain contacts.
export function reactorView({scene,add,make,group3,label}){
 const plant=group3(scene),modules=Array.from({length:8},()=>group3(plant))
 const dark='344450',white='d9dfdf',gold='dc992c',black='172630'
 const legs=[]
 for(const x of [-.46,.46])for(const y of [-.46,.46]){
  const leg=make(modules[0],()=>{
   C(0,0,-.5,.048,1,white,12)
   C(0,0,-.26,.078,.52,dark,12)
  },x,y)
  const pad=make(modules[0],()=>{
   C(0,0,.025,.123,.05,dark,12)
   C(0,0,.06,.1,.026,gold,12)
  },x,y)
  legs.push({x,y,leg,pad})
 }
 make(modules[0],()=>{
  B(0,0,.07,1.09,1.09,.14,white,.07,.03)
  B(0,0,.13,1.12,1.12,.05,dark,.075)
  for(const s of [-1,1])B(0,s*.56,.1,.68,.03,.065,gold)
 })
 for(let i=1;i<=3;i++)make(modules[i],()=>{
  C(0,0,.128,REACTOR.base,.256,i===2?gold:white,32,.018)
  C(0,0,.25,.313,.034,dark,32)
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6
   C(.3*Math.cos(a),.3*Math.sin(a),.125,.016,.23,dark,8)
  }
 },0,0,.156+(i-1)*.264)
 make(modules[4],()=>{
  C(0,0,.99,.4,.1,white,32,.02)
  B(0,0,1.155,.67,.67,.26,dark,.096)
  for(const s of [-1,1]){
   B(0,.336*s,1.15,.52,.021,.18,'e49835',.01)
   B(.34*s,0,1.15,.054,.41,.21,white,.02)
  }
 })
 for(const s of [-1,1]){
  const plate=add(modules[4],label('F S P    /    0 1',99),0,.349*s,1.155)
  plate.rotation.set(Math.PI/2,s>0?Math.PI:0,0)
  plate.scale.setScalar(.3)
 }
 make(modules[5],()=>{
  C(0,0,1.46,.25,.36,white,18,.02)
  C(0,0,1.63,.24,.094,gold,18)
  C(0,0,1.73,.192,.125,dark,18)
  for(const x of [-.25,.25]){
   rod([x,0,1.23],[x,0,2.86],.043,white,10)
   rod([x,0,1.45],[x*1.63,0,1.45],.051,gold,10)
   rod([x,0,2.85],[x*1.63,0,2.85],.051,gold,10)
   C(x,0,2.2,.07,.63,dark,10)
  }
 })
 const pilot=add(modules[5],new T.Mesh(new T.SphereGeometry(.058,12,8),new T.MeshBasicMaterial()),0,.24,1.54)
 const wings=[-1,1].map((s,i)=>Array.from({length:4},()=>make(modules[6+i],()=>{
  B(.25*s,0,1,.492,.048,1.99,'73848b',.008)
  for(let k=0;k<8;k++){
   B(.25*s,0,.146+.244*k,.45,.053,.225,'becad1')
   B(.25*s,0,.25+.244*k,.448,.059,.012,'64727a')
  }
  for(const z of [.032,1.968])B(.25*s,0,z,.49,.073,.078,dark)
  C(.485*s,0,1,.022,2,'435667',8)
  for(const z of [.27,1.68])C(.485*s,0,z,.038,.083,gold,8)
 })))
 const shield=make(plant,()=>{
  C(0,0,.55,1,.8,'786e66',32)
  for(const z of [.183,.58,.922])C(0,0,z,1.014,.031,'645a51',32)
 })
 const outlet=make(plant,()=>{
  B(0,.515,.22,.285,.217,.236,gold,.026)
  B(0,.604,.225,.208,.082,.145,black,.012)
  // The unused length stays wound at the field end, supported by the
  // two outboard arms on the platform. Connect only the paid-out line.
  for(const x of [.18,.54]){
   B(x,.54,.21,.047,.39,.125,dark,.014)
   B(x,.67,.305,.037,.119,.31,white,.015)
   rod([x-.015,.67,.411],[x+.015,.67,.411],.218,dark,24)
   rod([x-.018,.67,.411],[x+.018,.67,.411],.17,white,24)
  }
  rod([.12,.67,.411],[.6,.67,.411],.049,black)
 })
 const reel=make(outlet,()=>C(0,0,0,1,.317,gold,24),.36,.67,.411)
 reel.rotation.y=Math.PI/2
 // Straight sleeve sections follow the measured payout samples. Updating
 // the last few instances avoids rebuilding a 500 m mesh on each frame.
 const sheath=add(scene,new T.InstancedMesh(new T.CylinderGeometry(.021,.021,1,8),
  new T.MeshStandardMaterial({color:0xf6ab27,roughness:.66}),Math.ceil(CABLE.length/.2)+12))
 sheath.castShadow=sheath.receiveShadow=true;sheath.frustumCulled=false
 const segment=new T.Object3D(),axis=new T.Vector3(0,1,0)
 let rev,prior,last=0,connected=false,tip
 function route(w,f,road){
  const a=f?.line
  sheath.visible=!!a?.length
  if(!sheath.visible)return
  if(rev!==w.terrain.rev||a!==prior||a.length<last){
   rev=w.terrain.rev;prior=a;last=0
  }else if(last===a.length&&connected===f.ready)return
  const point=({x,y})=>new T.Vector3(x,y,road(x,y)+.022)
  let i=last?last+1:0
  function attach(from,to){
   const dir=to.clone().sub(from)
   segment.position.copy(from).lerp(to,.5)
   segment.scale.y=dir.length()+.015
   segment.quaternion.setFromUnitVectors(axis,dir.normalize())
   segment.updateMatrix()
   sheath.setMatrixAt(i++,segment.matrix)
  }
  if(!last){
   const plug=new T.Vector3(-1.66,-2.61,.64)
   tip=point({x:-1.91,y:-2.61})
   attach(plug,tip)
  }
  for(;last<a.length;last++){
   const b=point(a[last])
   attach(tip,b);tip=b
  }
  connected=f.ready
  if(connected){
   const toe=point({x:f.x,y:f.y+.84})
   attach(tip,toe)
   attach(toe,new T.Vector3(f.x,f.y+.64,plant.position.z+.22))
  }else{
   const r=w.rovers[0]
   attach(tip,new T.Vector3(r.x,r.y,road(r.x,r.y)+.68))
  }
  sheath.count=i;sheath.instanceMatrix.needsUpdate=true
 }
 return (w,land,road)=>{
  const f=w.fission
  plant.visible=!!(land&&f?.modules)
  if(!plant.visible){sheath.visible=false;return}
  const z=Math.max(...legs.map(l=>road(f.x+l.x,f.y+l.y)))+.21
  plant.position.set(f.x,f.y,z)
  for(const {x,y,leg,pad} of legs){
   pad.position.z=road(f.x+x,f.y+y)-z-.009
   leg.scale.z=-pad.position.z
  }
  modules.forEach((m,i)=>{m.visible=i<f.modules})
  pilot.material.color.setHex(f.running?0x54ffd6:0x352a21)
  shield.visible=f.shield>0
  shield.scale.x=shield.scale.y=REACTOR.base+thickness(f.shield)
  outlet.visible=f.ready
  reel.scale.x=reel.scale.y=reelRadius(f.length)
  for(const [i,leaves] of wings.entries()){
   // Four hinged leaves alternate angles, staying attached edge to edge.
   const s=i?1:-1,u=clamp(f.wings-i+(f.work?.phase==='wings'?f.work.progress:0))
   const phi=(1-u)*1.38
   leaves.forEach((leaf,k)=>{
    leaf.rotation.z=(k%2?-1:1)*phi*s
    leaf.position.set(s*(.38+.5*k*Math.cos(phi)),(k%2)*.5*Math.sin(phi),1.18)
   })
  }
  route(w,f,road)
 }
}
