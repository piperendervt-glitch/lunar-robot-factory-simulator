// Launcher coordinates in metres. +Z runs from the first-stage exit plane
// towards the payload. Each rigid piece has one mesh and its own joint.
import * as T from 'three'
import {apronFinish} from './cinematic-apron.mjs'
import {launchStock} from './launcher-stock.mjs'
import {SENSOR} from './exposure.mjs'
import {box as B,cyl as C,rod as R,group,along,lathe,withDetail} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {finishMap} from './finish.mjs'
import {clamp} from './physics.mjs'

const pi=Math.PI,both=[-1,1]
const white='eaecec',light='b8c5cb',steel='52606d',dark='182634',black='0b121a'
const orange='ed541b',gold='e6ac49',copper='bd693e',blue='1a425a'
const seat=55.5,exit=29.2
// Dimensions shared with the installed payload and the clearance tests.
export const mount={seat,shoulder:-7.6,throat:1.44,deck:53}
export const shellRadius=z=>2.6*(1-(Math.max(0,z-63)/7.5)**2)
const ring=(profile,color,n=64)=>lathe(profile,color,n)
const repeat=(n,fn,phase=0)=>{for(let i=0;i<n;i++)group([0,0,0],phase+2*pi*i/n,()=>fn(i))}
const stock=launchStock({white,light,steel,dark,black,orange,gold,copper,blue,repeat,shellRadius})
// On the close shot the perimeter is continuous under the stencil.
// Turn the existing collar margins inward by 18 mm. This is a rendering
// profile only. It cannot enlarge the envelope or touch the payload.
function bands(radius,z,sections,cinematic){
 const bottom=z,top=sections.at(-1)[0]
 for(const [end,color] of sections){
  if(!cinematic)ring([[z,radius],[end,radius]],color)
  else{
   const collar=color===light||color===steel||color===gold
   const span=Math.min(.046,.29*(end-z)),rim=radius-.018
   const start=[z,z===bottom?radius:rim],last=[end,end===top?radius:rim]
   lathe(collar?[start,[z+span,radius],[end-span,radius],last]:
    [start,[z+.012,radius-.006],[end-.012,radius-.006],last],color,160)
  }
  z=end
 }
}
function bell(z,r,h,n=32){
 const profile=[[0,1],[.24,.923],[.53,.789],[.78,.586],[.93,.374],[1,.242]]
 const wall=profile.map(([t,d])=>[z+h*t,r*d])
 lathe(wall,steel,n)
 lathe(wall.map(([s,d])=>[s,d-.028*r]).reverse(),black,n)
 for(const [t,d] of profile.slice(0,5)){
  const s=z+h*t
  lathe([[s,(d-.028)*r],[s,(d+.018)*r],[s+.025*h,(d+.018)*r],[s+.025*h,(d-.05)*r]],t===0?light:copper,n)
 }
 C(0,0,z+h+.125,.29*r,.25,dark)
}

// Four canted solid motors pull each spent body aft. The exhaust clears
// the next piece and the lateral impulses cancel in opposite pairs.
function separationMotors(z){
 repeat(4,()=>{
  B(2.511,0,z,.26,.43,1.24,steel,.04)
  C(2.657,0,z,.197,1.43,light,12,.11)
  for(const dz of [-.46,.46])C(2.657,0,z+dz,.21,.138,orange,12)
  along([2.87,0,z+.97],[2.657,0,z+.62],()=>bell(0,.149,.318,8))
 },-pi/8)
}

const engines=[[0,0],...Array.from({length:6},(_,i)=>[1.55*Math.cos(pi*i/3),1.55*Math.sin(pi*i/3)])]
function booster(cinematic=false){
 for(const [x,y] of engines)group([x,y,0],0,()=>{
  bell(0,.69,1.44)
  C(0,0,1.57,.36,.135,copper)
  for(const s of both)R([0,s*.31,1.4],[0,s*.56,1.77],.075,steel,8)
 })
 ring([[1.74,0],[1.74,2.41],[1.97,2.5]],dark,cinematic?160:64)
 bands(2.5,1.97,[
  [2.22,steel],[3.67,dark],[3.76,light],[4.3,orange],[4.42,white],[4.59,gold],
  [8.8,white],[8.85,light],[12.8,white],[12.84,light],[20.8,white],[20.84,light],
  [25.64,white],[25.8,steel],[26.55,blue],[28.18,dark],[28.28,orange],[28.4,light],
  [31.77,white],[31.9,steel],[32,dark]
 ],cinematic)
 // The empty interstage stays with the booster and clears the second bell.
 ring([[32,2.5],[32,2.36],[28.31,2.36],[28.31,2],[28.65,1.37],[28.8,0]],steel,cinematic?160:64)
 repeat(8,i=>{
  if(i%2){
   B(2.63,0,2.4,.74,.73,.8,steel,.12,.055)
   B(2.72,0,2.05,.6,.83,.1,dark)
   R([2.84,0,2.71],[2.41,0,3.47],.16,light)
   lathe([[28.4,2.507],[31.77,2.507]],dark,6,-.294,.588)
  }
  for(const z of [3.23,27.3,30.06]){
   B(2.493,0,z,.063,.56,.83,z>29?light:steel,.03)
   for(let j=-1;j<=1;j++)B(2.53,0,z+.18*j,.03,.42,.082,black)
  }
  R([2.17,0,28.35],[2.407,0,31.87],.06,gold,8)
 })
 // Flush service tunnels, with saddles attached to barrel frames.
 repeat(2,()=>{
  B(2.493,0,15.23,.196,.51,25.16,light,.056,.03)
  C(2.57,.13,15.21,.095,25.1,white,10)
  for(let i=0;i<12;i++)B(2.564,0,3.82+2.12*i,.215,.536,.107,steel)
  for(let i=0;i<18;i++)B(2.462,.42,5.24+i*1.12,.028,.125,.143,steel)
 },pi/4)
 separationMotors(30.06)
 if(cinematic)stock.lower()
}

function second(cinematic=false){
 bell(exit,1.5,2.34)
 C(0,0,31.83,.63,.34,copper)
 ring([[32,0],[32,2.5]],dark,cinematic?160:64)
 repeat(8,i=>{
  R([.43,0,31.56],[1.62,0,32.04],.111,steel,10)
  if(i%2){
   C(1.49,0,31.7,.28,.49,gold,12,.15)
   R([.62,0,31.66],[1.34,0,31.66],.057,light)
  }
 })
 bands(2.5,32,[
  [32.21,steel],[33.16,dark],[33.3,light],[34.14,white],[34.27,orange],
  [34.5,white],[39.6,copper],[39.73,gold],[39.88,dark],[40.58,steel],
  [44.85,white],[44.89,light],[49.39,white],[49.44,light],[50.24,white],
  [50.53,orange],[51.54,blue],[52.57,dark]
 ],cinematic)
 for(const z of [35.5,36.5,37.5,38.5,39.5]){
  if(cinematic)lathe([[z-.02,2.487],[z-.012,2.504],[z+.012,2.504],[z+.02,2.487]],'9e5639',160)
  else ring([[z-.02,2.504],[z+.02,2.504]],'9e5639')
 }
 if(cinematic)stock.upper()
 separationMotors(51.49)
 repeat(16,i=>{
  B(2.49,0,40.23,.11,.11,.7,light)
  B(2.49,0,51.56,.086,.108,1.77,steel)
  if(i%4===2){
   B(2.514,0,42.8,.23,.44,19.1,white,.07,.04)
   for(let k=0;k<7;k++)B(2.569,0,33.7+2.98*k,.18,.49,.12,steel)
  }
 })
}
// A flared deck connects the selected stage to the common lander clamp.
// Measure all joints from z=53 so the lander-to-shell clearances stay fixed.
function adapter(scale){
 ring([[53-.43*scale,2.5*scale],[52.83,2.6],[53,2.6],[53,0]],light)
 repeat(16,i=>{
  B(2.026,0,53.08,.36,.24,.16,steel)
  R([2.04,0,53.14],[1.56,0,55.32],.076,i%2?light:gold,8)
 })
 // The split clamp bears against ship()'s 40-sided thrust cone at x=-7.6.
 // The lander's axial bell projects 2 m into this hollow adapter.
 // Clear the eight strut pairs (1.405 m radius), then seat the final
 // 26 mm of the 0.20 / 0.13 taper directly on the load ring.
 lathe([[mount.deck,1.89],[55.23,1.605],[55.23,mount.throat],[mount.deck,1.69]],dark,40)
 lathe([[55.23,1.61],[seat,1.61],[seat,1.48],[seat-.026,mount.throat],[55.23,mount.throat]],gold,40)
}

// The underlying exporter averages normals on full rings only. Use
// the derivative of shellRadius on each half of the outer fairing
// without welding it across the split rail or its inner lining.
function noseNormals(g){
 const {position:p,normal:n}=g.attributes
 for(const {start,n:segments,profile,sweep} of g.userData.turns){
  if(sweep!==pi||segments!==80||profile.length>3)continue
  let i=start
  for(const [z,r] of profile.slice(1)){
   const stop=i+segments*(r?6:3)
   for(;i<stop;i++){
    const x=p.getX(i),y=p.getY(i),length=Math.hypot(x,y)
    if(length<.0001)continue
    const slope=2*2.6*Math.max(p.getZ(i)-63,0)/7.5**2
    const scale=1/Math.hypot(1,slope)
    n.setXYZ(i,scale*x/length,scale*y/length,slope*scale)
   }
  }
 }
}
function fairing(sign,cinematic=false){
 if(cinematic)stock.shell(sign)
 const start=-sign*pi/2
 const half=(p,c)=>lathe(p,c,cinematic?80:32,start,pi)
 const profile=[[53,2.6],[53.29,2.6],[54.12,2.6],[54.28,2.6],[58.73,2.6],[58.78,2.6],[63,2.6]]
 for(let i=1;i<=15;i++)profile.push([63+.5*i,shellRadius(63+.5*i)])
 const colors=[dark,orange,gold,white,light]
 for(let i=1;i<profile.length;i++){
  const a=profile[i-1],b=profile[i]
  const pigment=colors[i-1]||(i>20?orange:white)
  if(cinematic&&a[0]>=63){
   const z=.5*(a[0]+b[0])
   half([a,[z,shellRadius(z)],b],pigment)
  }else half([a,b],pigment)
  // Boxed split rail closes the cut edge, clear of the opposite half.
  for(const s of both){
   const edge=([z,r])=>[sign*.035,s*(r-.033),z]
   R(edge(a),edge(b),.035,steel,8)
  }
 }
 half([[70.4,0],...profile.slice(0,-1).reverse().map(([z,r])=>[z,r-.065]),[53,2.6]],'95836b')
 for(const i of [1,3,4,6,8,10,12,14,16]){
  const [z,r]=profile[i]
  half([[z,r-.06],[z,r-.16],[z+.076,r-.16],[z+.076,r-.06]],light)
 }
 for(let i=1;i<8;i++)group([0,0,0],start+i*pi/8,()=>{
  for(let k=6;k<=18;k++){
   const at=([z,r])=>[r-.09,0,z]
   R(at(profile[k-1]),at(profile[k]),.033,light,6)
  }
  B(2.515,0,55.95,.061,.07,5.89,light)
  if(i%2){
   B(2.589,0,54.98,.06,.432,.63,light)
   B(2.62,0,54.98,.02,.345,.51,white)
  }
 })
}

// The water tank supplies the deluge ring. The support posts straddle
// the exhaust duct and the four launch shoes sit on them at z = 2.
function stand(scale){
 lathe([[-2.24,3.8],[-2.24,10.2],[-1.5,10.2],[-1.5,3.8],[-2.24,3.8]],steel,16,pi/16)
 lathe([[-1.69,10.21],[-1.52,10.21],[-1.52,10.14]],gold,16,pi/16)
 lathe([[-2.4,3.65],[-2.4,4.1],[-2.22,4.1],[-2.22,3.65],[-2.4,3.65]],orange,32)
 repeat(4,()=>{
  B(4.72,0,-5,1.27,1.27,5.62,steel)
  B(4.72,0,-.93,1.27,1.31,1.14,steel)
  R([4.72,0,-.55],[2.85*scale,0,1.75*scale],.4,steel,8)
  B(2.81*scale,0,1.86*scale,.59*scale,1.03*scale,.28*scale,gold)
  B(4.72,0,-.35,1.35,1.35,.31,orange)
  for(const s of both)R([4.72,s*.46,-.24],[2.79*scale,s*.38*scale,1.79*scale],.112,light,8)
 },pi/4)
 repeat(8,()=>{
  B(8,0,-5,.84,.84,5.62,steel)
  B(8,0,-7.4,1.62,1.62,.71,light)
  R([8,0,-6.94],[5.66,5.66,-2.2],.11,dark,8)
  B(8,0,-1.3,1.18,1.18,.4,dark,.1)
 },pi/8)
 repeat(16,()=>{
  C(9.35,-1.86,-1,.045,1,gold,6)
  R([9.35,-1.86,-.52],[9.35,1.86,-.52],.05,gold,6)
 })
 // Raised dual-sided flame deflector under the deck.
 for(const s of both)for(let i=0;i<8;i++)
  B(s*(.32+i*.64),0,-6.68-i*.15,.65,5.9,2.41-.3*i,dark)
}

function truss(side,h,n,beam,tint){
 repeat(4,()=>{
  const r=side/2
  B(r,-r,h*n/2,beam,beam,h*n,tint)
  for(let i=0;i<n;i++){
   const z=i*h
   B(r,0,z+h-.5*beam,beam,side,beam,tint)
   R([r,-r,z],[r,r,z+h],.34*beam,tint,6)
   R([r,r,z],[r,-r,z+h],.34*beam,tint,6)
  }
 })
}
function tower(){
 group([9.4,9.4,-8],pi/4,()=>{
  truss(5.4,5.6,12,.38,steel)
  B(1,0,33.6,2.91,3.31,67.2,'344250')
  for(let i=0;i<12;i++){
   const z=5.6*(i+1)
   B(0,0,z,6.35,6.35,.3,i%3?steel:orange)
   repeat(4,()=>{
    B(3,0,z+1,.08,6,.08,gold)
    for(let j=-3;j<3;j+=2)B(3,j,z+.5,.08,.08,1,gold)
   })
   if(i%4===0){
    B(.35,0,z-1.31,4.81,6.2,2.49,light)
    B(.35,0,z-.91,4.88,6.25,.87,blue)
   }
  }
  for(let i=0;i<5;i++)C(-1.23,i-.5*4,33.6,.28,67.2,i===2?orange:light,8)
  // Access arms in the released position, clear of the vehicle envelope.
  for(const z of [11.2,33.6,56,67.2]){
   B(-5.65,0,z,6.08,2.89,.43,orange)
   for(const s of both){
    R([-2.7,1.35*s,z-4],[-8.35,1.35*s,z],.17,steel,8)
    B(-5.65,1.35*s,z+1.29,6.04,.13,.13,gold)
    for(let j=0;j<=6;j++)B(-2.65-j,1.35*s,z+.64,.11,.11,1.28,gold)
   }
   B(-7.49,0,z+.9,2.22,2.34,1.61,light)
   B(-7.49,0,z+1.29,2.24,2.36,.42,blue)
  }
  B(0,0,68.91,4.01,4.01,3.42,light)
  B(0,0,70.59,4.36,4.36,.34,orange)
  C(0,0,75.7,.12,10.2,steel,8)
  C(0,0,80.84,.23,.27,orange,8)
 })
 group([-52,24,-8],0,()=>{
  truss(6,5,7,.29,light)
  C(0,0,18,.71,36,steel)
  lathe([[34,.71],[35,4.93],[38,7.25],[44,7.25],[45,5.82],[46,1.21],[46,0]],white,32)
  lathe([[41,7.27],[43,7.27]],orange,32)
 })
 R([-52,24,-6],[-52,0,-6],.72,steel)
 R([-52,0,-6],[-6.2,0,-6],.72,steel)
 R([-6.2,0,-6],[-3.81,0,-2.33],.52,steel)
 for(let i=0;i<10;i++)B(-52+5*i,0,-6.83,1.01,2.04,2.33,light)
 for(let i=1;i<=4;i++)B(-52,5*i,-6.83,2.04,1.01,2.33,light)
}

// The range grid feeds two mast-mounted floodlights. Reuse the geometry
// coordinates for the light sources, their targets and the camera glare.
const floods=[[-31,-29,11,0xc5ddff,3200],[37,-20,6,0xffc899,2100]]
function range(cinematic=false){
 // A reclaimed coastal range, with a rock revetment and delivery quay.
 C(0,0,-9,180,2,'536357',64)
 ring([[-10.5,186],[-8,180],[-7.44,180],[-7.44,177],[-8,177]],'85847e')
 ring([[-7.7,180.03],[-7.51,180.03]],white)
 B(0,174,-9,54,29,2.26,'898c8b')
 B(0,171,-7.83,14.94,18,.084,'464d51')
 B(0,188,-8,54,1,1,light)
 for(let j=-3;j<=3;j++)B(8*j,189,-9,1.66,1.23,2.31,dark)
 for(const x of [9,22]){
  B(x,169,1,.81,.81,17.95,orange)
  B(x,181,1,.81,.81,17.95,orange)
  B(x,174,10.1,1.29,21,1.22,orange)
  R([x,169,6],[x,174,10],.32,orange)
  R([x,181,6],[x,176,10],.32,orange)
 }
 for(const y of [169,181])B(15.5,y,9.4,13,.6,1,orange)
 for(const s of both)for(let i=0;i<5;i++)
  B(17*s,164+4*i,-6.36,10,3.09,3.03,i%2?blue:copper)
 C(0,0,-7.975,56,.05,'8a8b82',48)
 C(0,0,-7.9,21,.22,'6a6e6b',32)
 for(const r of [23,48])ring([[-7.943,r+.54],[-7.943,r]],white)
 for(const [x,y,z] of floods){
  B(x,y,-7.69,1.83,1.83,.62,light)
  C(x,y,(z-7.5)/2,.21,z+7.5,steel,10)
  C(x,y,-6.44,.36,1.96,dark,12)
  B(x,y,z-.17,2.61,.55,.31,steel)
  for(const dx of [-.86,0,.86])B(x+dx,y,z+.23,.76,.61,.68,dark,.095)
 }
 B(0,0,-7.955,15,339,.09,'464d51')
 B(0,92,-7.94,260,12,.12,'464d51')
 for(let i=0;i<20;i++)B(-.05,-161+i*16,-7.89,.25,6,.041,white)
 for(const s of both){
  B(s*7.24,0,-7.89,.26,337,.041,white)
  B(0,92+s*5.72,-7.84,257,.29,.081,white)
  group([s*92,92,-8],0,()=>{
   B(0,0,.05,66,65,.1,'909594')
   for(let j=0;j<3;j++)group([j*16-16,-17,0],0,()=>{
    const h=j===2?11:16
    C(0,0,.5,6.8,1,steel,20)
    C(0,0,h/2+.8,6,h,white,20,.73)
    C(0,0,h-1.6,6.04,.67,orange,20)
    C(0,0,h+.8,.72,.67,steel)
    R([0,0,h+.8],[0,7,h+.8],.23,light)
    C(0,7,(h+.8)/2,.23,h+.8,light)
   })
   B(2,19,5,42,17,10,light)
   B(2,19,8,42.1,17.1,1.28,dark)
   B(2,19,10,43,18,.61,white)
   B(0,19,11,11,7,2,steel)
  })
 }
 tower()
 if(cinematic)stock.pad()
}

// Keep the light count stable as parts leave the shot. Three.js
// recompiles every lit material if a parent hides even one light.
export function launchLights(pad,first){
 const lights=new T.Group(),rig=new T.Group(),spots=[]
 const glow=new T.PointLight(0xff8134,0,21)
 lights.add(rig,glow)
 const points=[],colours=[],size=[]
 function lens(x,y,z,r,c){
  points.push(x,y,z);size.push(r)
  colours.push(...new T.Color(c).toArray())
 }
 for(const [x,y,z,c,power] of floods){
  const lamp=new T.SpotLight(c,power*SENSOR/6,115,.81,.67)
  lamp.position.set(x,y,z+.23)
  lamp.target.position.set(0,0,24)
  rig.add(lamp,lamp.target)
  spots.push([lamp,lamp.intensity])
  for(const dx of [-.86,0,.86])lens(x+dx,y-.32,z+.23,.34,c)
 }
 // Obstruction beacons on the tank and lightning mast, service lamps
 // on the tower platforms, inset markers along the quay and deck.
 lens(9.4,9.4,73.02,.32,0xff4b20)
 lens(-52,24,38.08,.24,0xff511e)
 for(let i=1;i<=12;i++)lens(9.4,4.86,5.6*i-7.92,.17,i%4?0xffbf66:0xdef0ff)
 for(const s of both){
  for(let i=0;i<11;i++)lens(s*7.24,-140+10*i,-7.84,.092,0xffd282)
  for(let i=0;i<8;i++)lens(s*(14+16*i),86.3,-7.71,.115,0xa2d9ff)
 }
 const standard=points.length/3
 // The side lamps sit just outside the guard rails. Their pools of
 // light are evaluated in fixed range coordinates by apronFinish.
 for(const s of both){
  for(let j=0;j<3;j++){
   const x=s*92+j*16-16
   lens(x-3.2,68.91,j===2?3.96:8.96,.22,j===1?0xffac54:0xd3f0ff)
  }
  for(let i=0;i<6;i++)lens(s*92-15.5+i*7,101.35,-1.61,.166,0xffc978)
  lens(-52+5.8*s,18.24,30.23,.216,0xffc97c)
  for(const z of [3.2,25.6,48,59.2])lens(4.1+s,4.1-s,z+.31,.20,0xffda9e)
  for(let j=0;j<4;j++)lens(9.4+s*3.1,7.87,3.4+16.8*j,.23,0xf9d5a9)
 }
 for(let i=0;i<10;i++){
  const a=pi*(i+.5)/5
  lens(10.23*Math.cos(a),10.23*Math.sin(a),-1.42,.144,0xffc675)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('colour',new T.Float32BufferAttribute(colours,3))
 geometry.setAttribute('radius',new T.Float32BufferAttribute(size,1))
 const lamps=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:{film:{value:false}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute float radius;attribute vec3 colour;varying vec3 tint;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(19000.*radius/max(1.,-p.z),3.,78.);
    tint=colour;
   }`,
  fragmentShader:`varying vec3 tint;uniform bool film;
   void main(){
    float r=length(gl_PointCoord*2.-1.);
    float glow=3.2*exp(-190.*r*r)+.095*exp(-6.*r)*(1.-smoothstep(.58,1.,r));
    if(film){
     vec2 q=abs(gl_PointCoord*2.-1.);
     glow=10.*exp(-165.*r*r)+.47*exp(-6.*r)+.48*exp(-5.*q.x-42.*q.y);
     glow*=1.-smoothstep(.65,1.,r);
    }
    gl_FragColor=vec4(${SENSOR/6}.*tint*glow,1.);
   }`
 }))
 pad.add(lamps)
 // Reuse a single casting spotlight for the entire shot. Its shadow
 // texture stops updating as soon as the range leaves the frame.
 const key=spots[0][0]
 key.shadow.mapSize.set(1024,1024)
 key.shadow.camera.near=2
 key.shadow.normalBias=.046
 key.shadow.bias=-.00014
 key.shadow.autoUpdate=false
 function finish(film){
  key.castShadow=film
  lamps.material.uniforms.film.value=film
  geometry.setDrawRange(0,film?points.length/3:standard)
  for(const [spot] of spots){
   const cool=spot===key
   spot.color.setHex(film?(cool?0xe1eeff:0xffaa64):cool?floods[0][3]:floods[1][3])
   spot.angle=film?(cool?.445:.365):.81
   spot.penumbra=film?.43:.67
   spot.target.position.set(0,0,film?(cool?33:9):24)
  }
 }
 function update(stage,time){
  if(pad.visible){
   rig.position.copy(pad.position)
   rig.quaternion.copy(pad.quaternion)
  }
  key.shadow.needsUpdate=key.castShadow&&pad.visible
  for(const [spot,power] of spots)spot.intensity=pad.visible?power*(key.castShadow?(spot===key?1.24:.52):1):0
  if(stage===1)first.localToWorld(glow.position.set(0,0,-1.3))
  glow.distance=key.castShadow?42:21
  glow.intensity=stage===1?SENSOR/6*first.scale.x**2*(125+12*Math.sin(53*time))*(key.castShadow?4:1):0
 }
 finish(false)
 return {lights,update,finish}
}

// Wrap the mission mark and flight serial around the painted barrels.
function stencil(parent,angle,z,r,w,h,serial){
 const sheet=document.createElement('canvas')
 sheet.width=256;sheet.height=Math.round(256*h/w)
 const ctx=sheet.getContext('2d')
 ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillStyle='#132b3c'
 if(serial){
  ctx.font='bold 188px Arial'
  ctx.fillText('01',128,130)
  ctx.fillRect(17,211,222,8)
  ctx.font='bold 28px Arial'
  ctx.fillText('L U N A R',128,250)
  ctx.fillStyle='#e3511f'
  for(let i=0;i<5;i++)ctx.fillRect(18+45*i,284,40,21)
 }else{
  ctx.translate(128,140)
  ctx.scale(10,10);ctx.translate(-12,-12)
  ctx.lineWidth=1.65;ctx.strokeStyle='#ee5420';ctx.lineJoin='round'
  ctx.stroke(new Path2D('M2 17L12 2l10 15-4 4H6l-4-4Zm5 0 5-8 5 8H7Z M2 17h5m10 0h5'))
  ctx.resetTransform()
  ctx.translate(128,(sheet.height+272)/2)
  ctx.rotate(-pi/2)
  ctx.font='900 166px Arial'
  for(let i=0;i<5;i++)ctx.fillText('LUNAR'[i],(i-2)*(sheet.height-300)/5,5)
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 const ink=new T.MeshStandardMaterial({map,alphaTest:.35,roughness:.65})
 const strip=new T.CylinderGeometry(r+.005,r+.005,h,24,1,true,-w/(2*r),w/r)
 for(const a of [angle,angle+pi]){
  const decal=new T.Mesh(strip,ink)
  decal.rotation.set(pi/2,0,a,'ZXY');decal.position.z=z
  decal.receiveShadow=true;parent.add(decal)
 }
}

// Expand the envelope as ambient pressure falls. Every nozzle has its
// own hot core. Shock bands fade as the exhaust becomes underexpanded.
export const plumeSpread=air=>9.7+(1.13-9.7)*Math.sqrt(clamp(air))
export function jets(parent,nozzles,z,r,length,cool,cutoff=z+5.48,upperStage=false){
 const uniforms={film:{value:false},upperStage:{value:upperStage},radius:{value:r},span:{value:length},air:{value:0},spread:{value:0},clock:{value:0},floorZ:{value:0},
  core:{value:new T.Vector3(...(cool?[2,4,8]:[6,4.6,2.8]))},
  edge:{value:new T.Vector3(...(cool?[.13,.32,1.25]:[2.8,.33,.021]))}}
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`uniform float radius,span,air,spread,clock;
  varying float d,depth,front;
  varying vec2 radial;
  void main(){
   d=1.-uv.y; radial=position.xz;
   float wave=sin(48.*d-clock*.73);
   float r=radius*(.96+d*spread+air*.16*wave+.32*d*sin(clock+14.*d+radial.x*7.));
   depth=d*span;
   vec4 eye=modelViewMatrix*instanceMatrix*vec4(r*radial,-depth,1.);
   vec3 rim=normalize(normalMatrix*vec3(radial,spread*radius/span));
   front=dot(rim,normalize(eye.xyz));
   gl_Position=projectionMatrix*eye;
  }`,
  fragmentShader:`uniform float air,clock,floorZ;
  uniform bool film,upperStage;
  uniform float span;
  uniform vec3 core,edge;
  varying float d,depth,front;
  varying vec2 radial;
  float plumeHash(vec2 q){
   vec3 p=fract(q.xyx*vec3(.1071,.103,.0997));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
  }
  float plumeNoise(vec2 uv){
   vec2 p=floor(uv),s=smoothstep(vec2(0.),vec2(1.),fract(uv));
   return mix(mix(plumeHash(p),plumeHash(p+vec2(1.,0.)),s.x),
     mix(plumeHash(p+vec2(0.,1.)),plumeHash(p+1.),s.x),s.y);
  }
  void main(){
   if(depth>floorZ)discard;
   float wake=sin(89.*d-clock*.8+radial.y*14.+sin(radial.x*21.+d*32.));
   float shear=.85+(.09+.18*air)*wake+.13*sin(radial.x*19.+.18*clock+1.22*wake);
   float center=abs(front);
   float hot=exp(-d*mix(12.,6.,air))*(.38+.62*center);
   float shock=air*.36*pow(abs(cos(26.*d+.08*clock)),6.);
   vec3 c=mix(edge,core,min(1.,hot+shock));
   float a=pow(center,2.2)*pow(max(0.,1.-d),mix(4.95,2.18,air))*mix(.29,1.,air)*shear;
   // Soften the silhouette of the expanding gas, retaining the
   // original nozzle plane, spread, cutoff and firing instants.
   if(film){
    float rim=smoothstep(.04,.88,center);
    float streak=sin(39.*radial.x+24.*radial.y+17.*d+1.45*wake);
    float sheet=sin(75.*radial.y-13.*d-.5*clock+2.*streak);
    float luminous=exp(-d*mix(6.,3.,air))*rim;
    c=mix(edge,core,clamp(hot*.65+luminous*.26+shock,0.,1.));
    a*=rim*(.75+.16*streak+.075*sheet)*mix(1.-.78*smoothstep(.025,.67,d),.64,air);
    // In vacuum most of the plume is optically thin. Keep the
    // emission inside the first few nozzle radii. The edge is
    // transparent even when the camera is almost on the thrust axis.
    if(upperStage){
     float dilution=1./(1.+.76*depth);
     a*=.65*dilution*dilution*exp(-.086*depth*depth);
     c=mix(vec3(.19,.26,.43),vec3(1.74,2.4,3.1),hot);
    }else if(span>40.){
     // The seven hot cores break into narrow streaks at the shear
     // layer. Advect the eddies with the flow rather than the camera.
     vec2 q=vec2(dot(radial,vec2(5.3,7.2)),d*10.-clock*.29);
     float n=plumeNoise(q+1.8*streak*vec2(.14,.31));
     float spray=plumeNoise(2.9*q+vec2(2.1*n,.14*clock));
     float density=smoothstep(.1,.81,n*.64+.36*spray+.3*center-.37*d);
     float jet=exp(-6.*d)*smoothstep(.13,.995,center);
     float cell=.33*air*pow(abs(cos(24.*d-2.*jet+.47*wake)),5.);
     float ion=clamp(1.51*jet+cell+.16*spray-.14,0.,1.);
     c=mix(vec3(3.1,.34,.037),vec3(6.,4.71,3.04),ion);
     a*=mix(.19,1.63,density)*(.48+.52*center);
    }
   }
   gl_FragColor=vec4(${SENSOR/6}.*c,a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
 const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,20,40,true),material,nozzles.length)
 nozzles.forEach(([x,y,axis],i)=>{
  const transform=new T.Matrix4()
  if(axis)transform.makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis))
  mesh.setMatrixAt(i,transform.setPosition(x,y,z))
 })
 mesh.frustumCulled=false
 parent.add(mesh)
 return (lit,air,time,height,film=false)=>{
  uniforms.film.value=film
  mesh.visible=lit
  uniforms.clock.value=19*time%(200*pi)
  uniforms.air.value=Math.sqrt(clamp(air))
  uniforms.spread.value=plumeSpread(air)
  uniforms.floorZ.value=height+cutoff
 }
}

// Use the same four exit planes and cant as separationMotors(). Start
// each short puff as the spent stage first moves clear of its clamp.
export const splitPulse=(gap,speed)=>gap>0&&gap<speed*.8
function separationFire(parent,z){
 const ports=Array.from({length:4},(_,i)=>{
  const a=i*pi/2-pi/8,c=Math.cos(a),s=Math.sin(a)
  return [2.87*c,2.87*s,new T.Vector3(-.213*c,-.213*s,-.35).normalize()]
 })
 return jets(parent,ports,z+.97,.149,3,false)
}

// Steam from the water deluge rolls down both sides of the deflector.
// Billboard centres are evaluated from release time, even on a QA seek.
function deluge(pad){
 const time={value:0}
 const material=new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,
  vertexShader:`uniform float time;
  varying vec2 p;
  varying float fade,heat,angle;
  float random(float i){return fract(sin(i)*4727.3);}
  void main(){
   float i=float(gl_InstanceID);
   float age=max(0.,time-i*.055),side=2.*mod(i,2.)-1.;
   float a=random(i+1.),b=random(i+17.);
   vec3 at=vec3(side*(1.+age*(6.+10.*a)),(b-.5)*11.*age,-5.8+age*(2.+4.*random(i+45.)));
   vec4 eye=modelViewMatrix*vec4(at,1.);
   p=uv*2.-1.;
   fade=smoothstep(.0,.22,age)*(1.-smoothstep(2.,6.,age))*(1.-smoothstep(2.,5.,i*.055));
   angle=6.28*a+age*.4;
   heat=exp(-age*1.65)*(1.-smoothstep(1.,4.,time));
   eye.xy+=position.xy*(4.+age*(7.+b*4.));
   gl_Position=projectionMatrix*eye;
  }`,
  fragmentShader:`varying vec2 p;
  varying float fade,heat,angle;
  float hash(vec2 q){vec3 r=fract(q.xyx*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
  float noise(vec2 v){
   vec2 q=floor(v),d=fract(v);d=d*d*(3.-2.*d);
   return mix(mix(hash(q),hash(q+vec2(1,0)),d.x),mix(hash(q+vec2(0,1)),hash(q+1.),d.x),d.y);
  }
  void main(){
   vec2 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
   float n=.53*noise(q*3.)+.31*noise(q*8.)+.16*noise(q*19.);
   float a=1.-smoothstep(.09,.95,length(p)+.41*(n-.5));
   vec3 c=vec3(.56,.57,.59)*(.57+.68*n+.39*p.y)+heat*vec3(2.4,.58,.09);
   gl_FragColor=vec4(${SENSOR/6}.*c,a*fade*.83);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
 const steam=new T.InstancedMesh(new T.PlaneGeometry(),material,90)
 steam.frustumCulled=false
 pad.add(steam)
 return t=>{time.value=t;steam.visible=t>0&&t<11}
}

function launcherSkin(stack){
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.12})
 const standard=finishMap(128),foil={value:standard},detail={value:true}
 let close
 function stockMap(film){
  if(film&&!close){
   close=finishMap(512)
   close.anisotropy=8
  }
  foil.value=film?close:standard
 }
 paint.addEventListener('dispose',()=>{standard.dispose();close?.dispose()})
 paint.onBeforeCompile=shader=>{
  shader.uniforms.uFinish=foil
  shader.uniforms.uDetail=detail
  shader.vertexShader='varying vec3 vTank;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','$&\nvTank=position;')
  shader.fragmentShader='varying vec3 vTank;uniform mat3 normalMatrix;uniform highp sampler2DArray uFinish;uniform bool uDetail;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`
    // The copper-coloured jacket is a folded insulator. Blue-grey
    // bands use brushed metal. White enamel keeps its diffuse finish.
    float blanket=float(vColor.r>.45 && vColor.g>.12 && vColor.b<.26);
    float alloy=float(vColor.b>vColor.r+.049 && vColor.r>.056);
    metalnessFactor=mix(.04,.87,alloy)+.4*blanket;
    roughnessFactor=.57-.24*alloy-.13*blanket;
    if(uDetail){
     vec2 uv=vec2(vTank.x+.79*vTank.y,vTank.z);
     vec4 grain=texture(uFinish,vec3(uv/2.14,blanket))-.502;
     float clear=1.-smoothstep(.04,.28,length(fwidth(uv)));
     float seams=smoothstep(.94,.99,cos(6.28*uv.y))*clear;
     diffuseColor.rgb*=1.+.26*grain.b*blanket-.083*seams;
     roughnessFactor+=.19*grain.b*clear;
     normal=normalize(normal+normalMatrix*vec3(grain.r,grain.r*.79,grain.g)*clear*(.08+.57*blanket));
    }
   `)
  if(foil.value===close)apronFinish(shader,stack,floods)
 }
 return {paint,detail,stockMap}
}

export function launcher(){
 const root=new T.Group()
 const stack={value:new T.Vector2(0,1)}
 const {paint,detail,stockMap}=launcherSkin(stack)
 const piece=fn=>{
  const body=new T.Mesh(withDetail(()=>pack(fn)),paint)
  body.castShadow=body.receiveShadow=true
  return body
 }
 const pad=piece(range),first=piece(booster),upper=new T.Group(),barrel=piece(second)
 const shoes=piece(()=>stand(1)),deck=piece(()=>adapter(1))
 const {lights,update,finish:rangeLights}=launchLights(pad,first)
 pad.add(shoes)
 upper.add(barrel,deck)
 let size=1
 function resize(scale,lite){
  detail.value=!lite
  if(size===scale)return
  first.scale.setScalar(scale)
  barrel.scale.setScalar(scale)
  deck.position.z=(scale-1)*mount.deck
  for(const [mesh,build] of [[shoes,stand],[deck,adapter]]){
   mesh.geometry.dispose()
   mesh.geometry=withDetail(()=>pack(()=>build(scale)))
  }
  size=scale
 }
 const halves=both.map(s=>piece(()=>fairing(s)))
 // Swap geometry only. Retain the lights, decals, separators, joint
 // transforms and user-selected first-stage scale on both versions.
 const cuts=[first,barrel,...halves,pad],standard=cuts.map(o=>o.geometry)
 let film
 function finish(cinematic){
  rangeLights(cinematic)
  stockMap(cinematic)
  if(cinematic&&!film){
   film=[booster,second,...both.map(s=>on=>fairing(s,on)),range]
    .map(draw=>withDetail(()=>pack(()=>draw(true))))
   for(const g of film.slice(2,4))noseNormals(g)
  }
  const geometry=cinematic?film:standard
  if(first.geometry!==geometry[0])for(let i=0;i<cuts.length;i++)cuts[i].geometry=geometry[i]
 }
 paint.addEventListener('dispose',()=>{
  if(film)for(const g of first.geometry===standard[0]?film:standard)g.dispose()
 })
 root.add(first,upper,...halves)
 stencil(first,0,17.03,2.5,2.48,10.72,false)
 stencil(barrel,0,47.16,2.5,2.73,4.18,true)
 const lowerFire=jets(first,engines,0,.69,43,false)
 const upperFire=jets(barrel,[[0,0]],exit,1.5,30,true,undefined,true)
 const splitLower=separationFire(first,30.06),splitUpper=separationFire(barrel,51.49)
 const steam=deluge(pad)
 function fire(stage,air,time,height,firstGap=0,upperGap=0,cinematic=false){
  stack.value.set(height,size)
  lowerFire(stage===1,air,time,(height+5.48)/size-5.48,cinematic)
  upperFire(stage===2,air,time,height,cinematic)
  splitLower(splitPulse(firstGap,2),air,time,height,cinematic)
  splitUpper(splitPulse(upperGap,1.2),air,time,height,cinematic)
  update(stage,time)
  steam(time)
 }
 // Leave jets and steam in the precompile set. pose() calls fire()
 // before every draw, including the initial frame on the pad.
 return {root,pad,first,upper,halves,fire,resize,lights,finish}
}
