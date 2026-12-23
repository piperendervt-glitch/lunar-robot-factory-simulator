import * as T from 'three'
import {lead} from './site-lead.mjs'
import {box as B,cyl as C,rod,lathe,group,detailed,along} from './mesh.mjs'
import {wrap,pipe,strip} from './plant-detail.mjs'
import {CABLE,REACTOR,thickness,reelRadius} from './reactor.mjs'
import {clamp} from './physics.mjs'
import {tag} from './selection.mjs'
import {barePair} from './bare-wire-view.mjs'

const al='bdc4c8',ti='989491',inox='c3c5c1',goldFoil='e8aa42',silver='d9d7cf'
const whitePaint='f2f0e6',graphite='242d38',wire='292622',both=[-1,1]

function reactorSkid(){
 // Channels meet the four jack bosses. The centre plate carries the stack.
 B(0,0,.127,1.12,1.12,.036,ti,.075,.008)
 B(0,0,.064,.87,.87,.094,graphite,.13)
 C(0,0,.14,.345,.032,al,24,.008)
 for(let i=0;i<4;i++)group([0,0,0],Math.PI*i/2,()=>{
  B(0,.46,.015,.916,.152,.03,al)
  B(0,.46,.07,.914,.026,.089,ti)
  for(let j=0;j<5;j++){
   const x=-.373+.149*j
   B(x,.49,.068,.015,.1,.088,al)
  }
  C(.46,.46,.062,.081,.124,ti,16,.012)
  C(.46,.46,.144,.07,.016,graphite,16)
  C(.46,.46,.147,.038,.016,inox,6)
 })
}
function shieldSection(i){
 // Three independent thermal jackets. The tie rods and hexagonal nuts
 // sit in the relief inside the skirt, never outside its inner radius.
 const r=REACTOR.base
 lathe([[0,0],[0,r-.023],[.012,r],[.03,r],[.033,r-.05]],ti,32)
 wrap([[.03,.257],[.061,.26],[.097,.26],[.123,.26],[.152,.26],
  [.198,.26],[.224,.257]],24,.009,i===2?goldFoil:silver,3,6*i)
 lathe([[.222,r-.05],[.226,r],[.241,r],[.249,r-.008],[.253,r-.05],
  [.264,r-.05],[.264,0]],al,32)
 for(let j=0;j<12;j++)group([0,0,0],j*Math.PI/6,()=>{
  C(.276,0,.131,.009,.242,inox,8)
  for(const z of [.037,.217])C(.276,0,z,.016,.023,graphite,6)
 })
}
function converter(){
 // A tapered deck, with the switchgear in the octagonal enclosure.
 lathe([[.94,0],[.94,.29],[.974,.388],[.989,.393],[1.025,.393],[1.04,.368],[1.04,0]],al,32)
 lathe([[.984,.386],[.991,.4],[1.006,.4],[1.01,.384]],ti,32)
 B(0,0,1.155,.644,.644,.26,graphite,.11,.013)
 for(const s of both){
  B(0,.327*s,1.15,.52,.024,.184,ti,.008)
  B(0,.339*s,1.15,.483,.012,.159,whitePaint,.007)
  for(const h of both)for(const z of [1.093,1.207])
   rod([.218*h,.341*s,z],[.218*h,.3465*s,z],.009,inox,6)
  B(.32*s,0,1.125,.036,.41,.157,al,.016,.006)
  // The flared connector seats carry the pair of hot and cold risers.
  for(const y of [-.093,.093]){
   C(.314*s,y,1.274,.032,.02,inox,12)
   pipe([[.314*s,y,1.269],[.346*s,y,1.247],[.346*s,y,1.18],[.33*s,y,1.163]],.014)
  }
 }
}
function manifold(){
 // Central heat exchanger and two insulated pairs of risers. Feed and
 // return are clamped to their common carrier, never to a moving leaf.
 lathe([[1.28,0],[1.28,.22],[1.303,.25],[1.332,.25],[1.337,.182]],al,24)
 wrap([[1.334,.191],[1.39,.198],[1.434,.198],[1.508,.198],[1.558,.198],
  [1.592,.191]],24,.009,goldFoil)
 lathe([[1.589,.181],[1.596,.24],[1.641,.24],[1.658,.203],[1.66,.176],[1.724,.176],
  [1.767,.143],[1.79,.094],[1.79,0]],ti,24)
 for(const z of [1.674,1.719])C(0,0,z,.192,.011,al,24)
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5
  C(.218*Math.cos(a),.218*Math.sin(a),1.654,.012,.025,inox,6)
 }
 // The bezel ties the existing pilot light to the instrument body.
 rod([0,.176,1.54],[0,.21,1.54],.056,graphite,16)
 rod([0,.205,1.54],[0,.217,1.54],.059,al,16)
 for(const s of both){
  const x=.25*s
  for(const sign of both){
   const y=.023*sign
   rod([x,y,1.242],[x,y,2.86],.018,inox,10)
   pipe([[.174*s,y,1.416],[.22*s,y,1.416],[x,y,1.45]],.014)
  }
  for(const z of [1.45,2.85]){
   rod([x,0,z],[x*1.63,0,z],.035,ti,12)
   for(const k of [1,1.43])rod([x*k,0,z],[x*(k+.13),0,z],.051,al,10)
  }
  group([x,0,0],0,()=>{
   for(const z of [1.32,1.45,1.612,1.787,2.652,2.834])C(0,0,z,.043,.022,graphite,10)
   for(const z of [1.906,2.2,2.494])C(0,0,z,.07,.042,ti,10)
   wrap([[1.915,.063],[1.981,.065],[2.023,.065],[2.082,.065],[2.143,.065],[2.2,.063],
    [2.249,.065],[2.294,.065],[2.373,.065],[2.44,.065],[2.485,.063]],10,.008,silver)
  })
 }
}
function radiatorLeaf(s){
 // Four linked leaves per side. White, double-sided fixed louvres sit
 // inside the header thickness. Brass ferrules coincide with the pivots.
 const x=.25*s
 // The stiffeners thin toward each hinge. Even at 1.38 rad the fins
 // clear the neighbour by occupying less than d*cot(1.38) per side.
 B(x,0,1,.446,.008,1.99,graphite)
 for(const z of [.032,1.968]){
  B(x,0,z,.433,.012,.078,ti)
  B(x,0,z,.352,.027,.076,al,.009,.004)
 }
 for(const x0 of [.059,.441])C(x0*s,0,1,.01,1.918,al,8)
 C(.5*s,0,1,.01,2,inox,10)
 for(const z of [.27,1.68]){
  C(.5*s,0,z,.022,.063,ti,12)
  B(.475*s,0,z,.05,.008,.054,al)
  // Interleave the eyes on the next leaf with this knuckle.
  for(const end of both){
   const h=z+.05*end
   B(.029*s,0,h,.05,.008,.025,ti)
   C(.5*s,0,h,.016,.023,'b77943',10)
  }
 }
 for(const face of both)group([x,0,0],face===1?0:Math.PI,()=>{
  for(let k=0;k<8;k++){
   const z=.067+.234*k
   B(0,.005,z,.374,.008,.012,ti)
   for(let j=0;j<3;j++){
    const base=z+j*.076
    strip(-.187,.187,[[.003,base],[.005,base],[.011,base+.075],[.009,base+.075]],whitePaint)
   }
  }
  for(const x of [-.209,.209])B(x,.0025,1,.024,.005,1.866,whitePaint)
 })
}
function drum(){
 // Local radius 1 and width .317 are scaled by the paid-out length.
 C(0,0,0,.945,.317,wire,24)
 for(let k=0;k<24;k++){
  const z=-.1585+.317*k/24
  lathe([[z,.94],[z+.003,.988],[z+.006,1],[z+.01,.99],[z+.013,.94]],'b77943',24)
 }
}

// The six central modules and the two folding wings arrive separately.
// Levelling jacks reference their individual terrain contacts.
export function reactorView({scene,add,make,group3,label,metal}){
 const plant=group3(scene),modules=Array.from({length:8},()=>group3(plant))
 tag(plant,'fission')
 const dark='344450',white='d9dfdf',gold='dc992c',black='172630'
 const legs=[]
 for(const x of [-.46,.46])for(const y of [-.46,.46]){
  const leg=make(modules[0],()=>{
   if(detailed){
    C(0,0,-.5,.048,1,inox,12)
    lathe([[-.52,.048],[-.52,.078],[-.43,.078],[-.41,.064],[-.13,.064],
     [-.12,.078],[0,.078]],ti,12)
    return
   }
   C(0,0,-.5,.048,1,white,12)
   C(0,0,-.26,.078,.52,dark,12)
  },x,y)
  const pad=make(modules[0],()=>{
   if(detailed){
    lathe([[0,0],[0,.122],[.021,.123],[.035,.104],[.035,.082],[.047,.072],[.073,.072],[.073,0]],al,12)
    return
   }
   C(0,0,.025,.123,.05,dark,12)
   C(0,0,.06,.1,.026,gold,12)
  },x,y)
  legs.push({x,y,leg,pad})
 }
 make(modules[0],()=>{
  if(detailed)return reactorSkid()
  B(0,0,.07,1.09,1.09,.14,white,.07,.03)
  B(0,0,.13,1.12,1.12,.05,dark,.075)
  for(const s of [-1,1])B(0,s*.56,.1,.68,.03,.065,gold)
 })
 for(let i=1;i<=3;i++)make(modules[i],()=>{
  if(detailed)return shieldSection(i)
  C(0,0,.128,REACTOR.base,.256,i===2?gold:white,32,.018)
  C(0,0,.25,.313,.034,dark,32)
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6
   C(.3*Math.cos(a),.3*Math.sin(a),.125,.016,.23,dark,8)
  }
 },0,0,.156+(i-1)*.264)
 make(modules[4],()=>{
  if(detailed)return converter()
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
  if(detailed)return manifold()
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
 // The inactive lens reflects the actual horizon. Leave the powered
 // signal and the low-quality silhouette on their original circuit.
 const lens=make(modules[5],()=>{
  if(!detailed)return
  along([0,.217,1.54],[0,.298,1.54],()=>{
   lathe([[0,.050],[.006,.053],[.026,.053],[.034,.050],[.034,.045],[.024,.044]],ti,32)
   lathe([[.027,.046],[.035,.046],[.037,.042],[.037,.039],[.031,.039]],graphite,32)
   lathe([[.036,.039],[.048,.038],[.059,.032],[.067,.025],[.072,.017],[.075,.009],[.076,0]],'112333',32)
  })
 })
 const wings=[-1,1].map((s,i)=>Array.from({length:4},()=>make(modules[6+i],()=>{
  if(detailed)return radiatorLeaf(s)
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
  B(0,.515,.22,.285,.217,.236,detailed?ti:gold,.026,detailed?.01:0)
  B(0,.604,.225,.208,detailed?.051:.082,.145,black,.012)
  if(detailed){
   rod([0,.614,.22],[0,.636,.22],.071,al,12)
   rod([0,.627,.22],[0,.645,.22],.041,inox,6)
   pipe([[.11,.578,.226],[.18,.579,.219],[.18,.652,.404]],.013,wire)
  }
  // The unused length stays wound at the field end, supported by the
  // two outboard arms on the platform. Connect only the paid-out line.
  for(const x of [.18,.54]){
   B(x,.54,.21,.047,.39,.125,dark,.014)
   B(x,.67,.305,.037,.119,.31,white,.015)
   if(detailed){
    group([x,.67,.411],0,()=>{
     for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      rod([0,0,0],[0,.205*Math.cos(a),.205*Math.sin(a)],.014,ti,6)
     }
     rod([-.018,0,0],[.018,0,0],.073,al,16)
    })
    for(let j=0;j<24;j++){
     const point=i=>[x,.67+.204*Math.cos(i*Math.PI/12),.411+.204*Math.sin(i*Math.PI/12)]
     rod(point(j),point(j+1),.014,al,6)
    }
   }else{
    rod([x-.015,.67,.411],[x+.015,.67,.411],.218,dark,24)
    rod([x-.018,.67,.411],[x+.018,.67,.411],.17,white,24)
   }
  }
  rod([.12,.67,.411],[.6,.67,.411],.049,black)
 })
 const reel=make(outlet,()=>detailed?drum():C(0,0,0,1,.317,gold,24),.36,.67,.411)
 reel.rotation.y=Math.PI/2
 // Straight sleeve sections follow the measured payout samples. Updating
 // the last few instances avoids rebuilding a 500 m mesh on each frame.
 const sheath=add(scene,new T.InstancedMesh(new T.CylinderGeometry(.021,.021,1,8),
  new T.MeshStandardMaterial({color:0xf6ab27,roughness:.66}),Math.ceil(CABLE.length/.2)+12))
 sheath.castShadow=sheath.receiveShadow=true;sheath.frustumCulled=false
 tag(sheath,'cable','fission')
 tag(outlet,'cable','fission')
 const segment=new T.Object3D(),axis=new T.Vector3(0,1,0)
 let rev,prior,count,last=0,connected=false,tip,bare
 function route(w,f,road){
  const a=f?.line
  sheath.visible=!!a?.length
  const extension=!!(sheath.visible&&f.extension&&f.length>CABLE.length)
  if(bare)bare.visible=extension
  if(!sheath.visible)return
  if(rev!==w.terrain.rev||a!==prior||a.length<last){
   rev=w.terrain.rev;prior=a;last=0
  }else if(count===a.length&&connected===f.ready)return
  count=a.length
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
  for(;last<a.length&&a[last].length<=CABLE.length;last++){
   const b=point(a[last])
   attach(tip,b);tip=b
  }
  connected=f.ready
  if(extension){
   bare??=barePair(scene,'fission',metal)
   bare.visible=true
   const r=lead(w),a0=a[last-1],a1=a[last]
   const join=tip.clone().lerp(point(a1),(CABLE.length-a0.length)/(a1.length-a0.length))
   attach(tip,join)
   const end=connected?new T.Vector3(f.x,f.y+.64,plant.position.z+.22):new T.Vector3(r.x,r.y,road(r.x,r.y)+.68)
   bare.route(a,last,join,end,road)
  }else if(connected){
   const toe=point({x:f.x,y:f.y+.84})
   attach(tip,toe)
   attach(toe,new T.Vector3(f.x,f.y+.64,plant.position.z+.22))
  }else{
   const r=lead(w)
   attach(tip,new T.Vector3(r.x,r.y,road(r.x,r.y)+.68))
  }
  sheath.count=i;sheath.instanceMatrix.needsUpdate=true
  sheath.boundingSphere=null // payout changes the extent used by raycasting
 }
 return (w,land,road)=>{
  const f=w.fission
  plant.visible=!!(land&&f?.modules)
  if(!plant.visible){sheath.visible=false;if(bare)bare.visible=false;return}
  const z=Math.max(...legs.map(l=>road(f.x+l.x,f.y+l.y)))+.21
  plant.position.set(f.x,f.y,z)
  for(const {x,y,leg,pad} of legs){
   pad.position.z=road(f.x+x,f.y+y)-z-.009
   leg.scale.z=-pad.position.z
  }
  modules.forEach((m,i)=>{m.visible=i<f.modules})
  lens.visible=!f.running&&!!lens.geometry.userData.detailed
  pilot.visible=!lens.visible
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
