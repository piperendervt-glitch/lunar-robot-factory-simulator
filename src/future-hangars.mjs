// Two unpressurised handling floors. Socket height, rails and the
// offset of the lift depend on the width of the main truss.
import * as T from 'three'
import {box as B,cyl as C,rod as R,along,group,lathe,tilt} from './mesh.mjs'
import {beam,ring} from './heavy-geometry.mjs'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {fitThermalShells} from './cinematic-metal-shields.mjs'
import {panelGeometry,structuralFinish} from './future-cladding.mjs'
import {serviceCourt} from './future-terraces.mjs'
import {solarBox} from './future-batches.mjs'
const plate='999895',iron='47494b',steel='989491',sill='a3acb8',orange='875035'
const both=[-1,1]
import {shedWatts,efficiency} from './future-task-lights.mjs'
import {ladderBay} from './future-service-detail.mjs'
// Five broad cos² diffusers on the projecting beam. Aim their optical
// axes into the shed, between the working face and the end panels.
export const hangarLamp={step:4.43,y:-6.2,z:13.42,slope:.8,width:3.24,length:1.15,flux:shedWatts*efficiency/1000,areaTerm:.75}
const lamp=hangarLamp
const radiance=lamp.flux/(Math.PI*lamp.width*lamp.length)
export const loadingBay=q=>!!q.hangar

// The near end of the rotary kiln is still open. Only the ribs and the
// bolting flange have been fitted to the last section of its lining.
function kiln(){
 group([-2.45,.44,0],-.22,()=>{
  for(const s of both)B(0,s*2.8,.42,19.3,.8,.84,iron)
  for(const x of [-6.9,1.9,8]){
   B(x,0,1.15,1.34,7.44,.75,steel)
   for(const s of both){
    B(x,s*3.1,1.89,1.19,1.36,.81,orange)
    R([x-.74,s*3.1,2.26],[x+.74,s*3.1,2.26],.76,iron,10)
   }
  }
  along([-9,0,6.18],[9,0,6.18],()=>{
   lathe([[0,0],[0,3.2],[1.3,4],[12.6,4],[12.6,3.48],[.9,3.48],[.9,0]],'b0aea9',16)
   for(const u of [2.1,10.9,17])ring(u-.38,u+.38,4.31,.67,iron,16)
   for(const u of [6.5,12.52])ring(u-.12,u+.12,4.12,.61,sill,16)
   // The bore is clear. Axial ribs pick up the load behind the flange.
   ring(17.31,17.65,4.19,.84,'615e55',16)
   for(let i=0;i<16;i++)group([0,0,0],i*Math.PI/8,()=>{
    if(i%2===0)B(3.8,0,14.84,.41,.4,4.92,i%6?steel:orange)
    C(3.79,0,17.78,.205,.28,iron,6)
   })
  })
 })
}

// A vertical filter press between its guide columns. The upper platen
// hangs from the ram with the lower stacks still exposed.
function press(){
 group([-1.82,-.28,0],0,()=>{
  B(0,0,.72,13.25,7.75,1.44,iron,.59)
  for(const s of both){
   for(const t of both){
    B(s*5.34,t*2.89,6.25,1.11,1.04,10.48,steel)
    B(s*5.34,t*2.89,2.44,1.43,1.36,2,orange)
    C(s*4.18,t*2.89,6.3,.29,9.96,sill,8)
   }
   beam([s*5.34,2.89,2.5],[s*5.34,-2.89,10.81],.52,.56,iron)
   B(0,s*2.89,11.54,12.86,1.37,1.38,orange)
  }
  B(0,0,11.76,8.4,5.74,1.08,steel)
  C(0,0,10.12,1.64,2.64,iron,12)
  C(0,0,8.75,3.33,.73,sill,12)
  C(0,0,3.35,3.52,3.88,'6d6353',12)
  for(let i=0;i<4;i++)C(0,0,2.37+i*.96,3.75,.31,iron,12)
  // Hydraulic pump and return line mounted on the outboard skid.
  B(7.57,0,.76,2.73,5.41,1.52,steel)
  C(7.57,0,3.36,1.12,3.72,iron,10)
  R([7.57,0,5],[7.57,0,10.57],.34,orange,8)
  R([7.57,0,10.57],[0,0,10.57],.34,orange,8)
 })
}
function section(q,lit){
 const {x,y,z,width:w,height:h,length:d}=q
 const width=Math.min(29,w-2.5),k=width*.5,top=h-22.5
 group([x,y-d/2,z+top],0,()=>{
  if(lit){
   for(let i=-2;i<=2;i++){
    tilt([i*lamp.step,lamp.y,lamp.z],Math.atan(lamp.slope),()=>B(0,0,.14,lamp.width,lamp.length,.28,'fff8ef'))
    for(const j of both)B(i*4.43+j*1.02,-5.92,18.95,1.77,.12,.98,(j+i)%2?'85b5ad':'edbd82')
   }
   for(const s of both){
    B(s*(k+.76),-6.2,6,.24,.14,8.72,'b5d2de')
    B(s*(k-1.04),-5.58,1.17,1.39,.28,.17,'ba6d40')
   }
   return
  }
  B(0,d/2+5,11.25-top*.5,w,d-10,h,plate)
  const court=serviceCourt(q)
  if(!court)B(0,5.6,-top/2,w,12.26,top,plate)
  else{
   // Remove a complete middle storey from the facade, preserving
   // the lower supports of the handling floor at each jamb.
   const {low,high,width:span,depth}=court
   B(0,5.6,low/2-top,w,12.26,low,plate)
   B(0,5.6,(high-top)/2,w,12.26,top-high,plate)
   for(const s of both){
    B(s*(w+span)/4,5.6,(low+high)/2-top,(w-span)/2,12.26,high-low,plate)
    for(const v of [1,2.7,4.4]){
     C(s*10.2,v,(low+high)/2-top,.581,high-low,steel,10)
     for(let j=1;j<13;j+=3.8)C(s*10.2,v,low+j-top,.68,.21,iron,10)
    }
   }
   B(0,depth+1.3,(low+high)/2-top,span,3.66,high-low,plate)
   B(0,2.1,low-top+4.5,span,2.3,.53,steel)
   for(let i=-5;i<=5;i++)B(i*2.1,1,low-top+5.2,.14,.14,1.23,iron)
   B(0,1,low-top+5.81,span,.12,.12,sill)
   for(let i=0;i<4;i++)R([-11,6,low-top+7+i],[11,6,low-top+7+i],.35,i?steel:orange,9)
  }
  B(0,2.4,18.91,w,15.5,7.18,plate)
  // Heat shields wrap the return of the rolling door. The hydraulic
  // lines and access ladder continue past the projecting machinery.
  const face=Math.max(k+2.11,w/2)+.12
  for(const s of both){
   const side=face*s
   for(let j=0;j<3;j++){
    const v=-4.46+j*1.34
    C(side,v,9.62,.216,23.8,j===1?steel:iron,8)
    for(let t=-1+j*.32;t<21;t+=4.25)C(side,v,t,.279,.17,sill,8)
   }
   for(const v of [-5.64,-.82]){
    B(side,v,9.6,.72,.61,24.3,iron)
    B(side+.38*s,v,9.6,.23,.687,24.3,steel)
   }
   for(let j=0;j<6;j++){
    const v=-1.28+3.98*j
    B(side,-3.03,v,1.12,5.71,.21,steel)
    if(j%3===0)continue
    B(side+s*.38,-3.14,v+1.93,.41,3.23,2.94,iron)
    for(let i=0;i<5;i++)B(side+s*.65,-3.14,v+.77+i*.578,.39,3.12,.14,sill)
   }
   for(let i=-15;i<=-1;i++){
    const v=i*2.61
    if(v< -top+1||v>-.9)continue
    B(s*(w/2+.28),1.25,v,.84,4.2,.23,iron)
   }
  }
  for(let i=0;i<8;i++){
   const v=-top+2.13+i*4.59
   if(v>=-1)break
   for(const side of both){
    const u=side*(w*.5-2.48)
    B(u,-.92,v,3.76,.64,.23,steel)
    B(u,-1.06,v+1.84,2.67,.71,3.01,iron)
    for(let k=0;k<3;k++)B(u,-1.48,v+1+k*.74,2.52,.25,.31,sill)
   }
  }
  B(0,-4.8,18.46,width+4.24,2.14,3.5,iron)
  B(0,-4.75,20.62,width+4.37,3.04,.48,steel)
  B(0,-4.38,15.56,width+4.2,4.55,.76,sill)
  B(0,-3.48,-.55,width+3.6,5.9,1.1,steel)
  B(0,-6.3,-1.35,width+3.61,.56,.65,iron)
  for(const s of both){
   B(s*(k+1),.4,10.04,2,11.5,24.83,plate)
   B(s*(k+1.23),-5.65,10.04,1.69,1.03,22.15,steel)
   group([s*(k+1.23),-6.21,.09],0,()=>ladderBay(1.88,14.7,true,s<0))
   B(s*(k-.27),-1.25,7.61,.48,8.3,15.15,iron)
   B(s*(w/2-1.31),5.98,7.6,2.61,9,15.3,iron)
   for(const j of [2.43,5.32,8.64])B(s*(k+1.78),-6.2,j,.6,.27,.89,orange)
  }
  for(let j=-2;j<=2;j++){
   const u=j*lamp.step
   B(u,lamp.y-.33,14.62,.43,.47,1.75,iron)
   tilt([u,lamp.y,lamp.z],Math.atan(lamp.slope),()=>B(0,0,.52,3.63,1.58,.48,iron))
   B(j*4.4,-6.21,18.95,.13,.23,3.18,steel)
   B(u,9.7,7.54,4.29,.76,15.04,'d3d2cf')
  }
  for(let i=-2.5;i<=2.5;i++){
   B(i*lamp.step,.911,14.69,.49,16.11,1.14,iron)
   B(i*lamp.step,8.74,7.46,.58,.96,14.91,'777776')
  }
  for(const v of [3.6,10.55,11.29])B(0,8.11,v,width,.7,.56,'434645')
  if(w>30){
   kiln()
   B(1,-4.52,3.35,12,1.72,.31,steel)
   for(let i=-2;i<=2;i++){
    B(1+i*2.8,-5.28,2.31,.12,.12,4.46,iron)
    B(1+i*2.8,-3.88,1.74,.14,.14,3.48,iron)
   }
   B(1,-5.26,4.49,12,.1,.11,sill)
   for(const x of [2.6,6.2])R([x,-3.42,14],[4.4,-3.42,9.75],.069,sill,6)
   B(4.4,-3.42,9.56,.63,.56,.66,orange)
   B(-1,-4.53,3.9,1.25,.81,.74,iron)
   C(-1,-4.53,4.67,.098,.95,sill,8)
   B(-1,-4.53,5.16,.38,.6,.32,orange)
  }
  else press()
  for(let i=-5;i<=5;i++)B(i*2.22,-5.49,.65,.078,.067,1.3,steel)
  B(0,-5.49,1.3,22.4,.099,.1,sill)
 })
}
export function hangars(rows,kit){
 const root=new T.Group()
 const sheds=rows.filter(loadingBay)
 for(const lit of [false,true]){
  const bay=solarBox(kit.mesh(()=>{for(const q of sheds)section(q,lit)},false))
  if(lit){
   bay.material=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color().setScalar(radiance*SENSOR/136000)})
   bay.castShadow=bay.receiveShadow=false
   bay.name='hangar-luminaires'
  }else{
   const m=bay.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
   const p=bay.geometry.attributes.position,local=new Float32Array(p.count*3)
   for(let i=0;i<p.count;i++){
    const a=sheds.find(q=>Math.abs(q.x-p.getX(i))<22)
    local.set([p.getX(i)-a.x,p.getY(i)-a.y+a.length/2,p.getZ(i)-a.z-a.height+22.5],3*i)
   }
   bay.geometry.setAttribute('spanPoint',new T.BufferAttribute(local,3))
   m.defines.PLANE_RECEIVER=1
   m.defines.SERVICE_COURTS=1
   panelGeometry(bay.geometry,sheds,m,kit)
   if(kit.cinematic)fitThermalShells(bay.geometry,sheds)
   kit.slabs?.push(m)
   m.onBeforeCompile=sh=>{
    solarShader(sh)
    structuralFinish(sh,kit.scans,m.defines.SURFACE_SCANS)
    sh.vertexShader='attribute vec3 spanPoint;varying vec3 cradle;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\ncradle=spanPoint;')
    sh.fragmentShader='varying vec3 cradle;\n'+sh.fragmentShader.replace('#include <lights_fragment_maps>',`$&
     if(cradle.z>-.2&&cradle.z<${lamp.z}){
      for(int j=-2;j<=2;j++){
       vec3 ray=vec3(float(j)*${lamp.step},${lamp.y},${lamp.z})-cradle;
       float r2=dot(ray,ray)+${lamp.areaTerm};
       float projected=max(0.,dot(ray,normalize(vec3(0.,-${lamp.slope},1.))));
       // A cos² lobe integrates to 2 pi / 3. Keep the flux in
       // the rating and add the material's specular response.
       float inv=inversesqrt(max(.0001,dot(ray,ray)));
       IncidentLight beam;
       beam.direction=mat3(viewMatrix)*(ray*inv);
       beam.color=vec3(1.042,1.,.875)*${(SENSOR*lamp.flux*3/(136000*2*Math.PI)).toFixed(4)}*projected*projected*inv*inv/r2;
       beam.visible=true;
       RE_Direct(beam,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      }
     }`)
   }
   bay.name='handling-decks'
  }
  root.add(bay)
 }
 return root
}
