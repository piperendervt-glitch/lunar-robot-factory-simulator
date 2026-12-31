// Refuelling installation and microwave relay. Model space is east,
// north, up. Folded shade faces the low sun, leaving the north side
// of the cryocooler open for the heat rejection panels.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,along,lathe} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {lunarSky} from './future-sky.mjs'
import {seenUtc} from './future-date.mjs'
import {inventory} from './future-flight.mjs'
import {shield} from './future-machine-finish.mjs'

const {PI,cos,sin,hypot}=Math,both=[-1,1]
const alloy='bdc4c8',paint='f2f0e6',zinc='989491',charcoal='384351',hand='bc8260'
export function fixture(parent,name,mesh,x=0,y=0,z=0){
 parent.add(mesh)
 mesh.name=name
 mesh.position.set(x,y,z)
 return mesh
}
// The lens has a fixed size and a small diffraction spot even when
// projected to less than one pixel in the headset. Extend the raster
// square to twice the original radius with no change of optical scale.
// For the outer Gaussian, retain the integral of the old square by
// multiplying by [erf(sqrt(6))/erf(sqrt(24))]^2. At r=2 the remaining
// intensity is below 4e-11 of the peak, even on the axes.
export const beaconWing=.03496276952098331
// exp(-a*r²), with r in units of the original point radius, has
// variance diameter²/(8*a) in HDR pixels. Keep at least 0.6 pixels
// sigma per axis in XR. The peak falls by the inverse area ratio.
export const pointSigma=.6
export const pointVertex=`
 uniform bool eyePoint;
 varying vec4 lobes;
 void pointImage(float diameter,vec2 a){
  vec2 ratio=eyePoint?min(vec2(1.),vec2(diameter*diameter)/(${8*pointSigma**2}*a)):vec2(1.);
  gl_PointSize=eyePoint?max(6.,diameter):diameter;
  float span=gl_PointSize/diameter;
  lobes=vec4(ratio,a*ratio*span*span);
 }`
export function pointOptics(material){
 const eyePoint=material.uniforms.eyePoint={value:false}
 material.onBeforeRender=renderer=>{eyePoint.value=renderer.xr.isPresenting}
}
export function beacons(parent,points,tint,diameter=6){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 const color={value:new T.Color(tint)}
 const mat=new T.ShaderMaterial({uniforms:{color},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`${pointVertex}
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    p.xyz-=normalize(p.xyz)*${(diameter>6?.51:.28).toFixed(2)};
    gl_Position=projectionMatrix*p;
    pointImage(2.*clamp(${diameter.toFixed(1)}+440./max(1.,-p.z),6.,24.),vec2(212.,24.));
   }`,
  fragmentShader:`uniform vec3 color;varying vec4 lobes;void main(){
    vec2 d=2.*gl_PointCoord-1.;
    float r=dot(d,d);
    gl_FragColor=vec4(color*${SENSOR.toFixed(1)},dot(vec2(.65,${beaconWing})*lobes.xy,exp(-lobes.zw*r)));
   }`})
 pointOptics(mat)
 fixture(parent,'beacons',new T.Points(geometry,mat))
 return color.value
}
export const dishSites=utc=>[
 [35,3.6,lunarSky(utc).earthDir],
 [30,2.75,[-.67,-.742,.042]],
 [26,2.4,[.982,-.17,.025]],
 [22,2.8,[-.316,-.947,.046]],
 [16,2.15,[-.81,.59,.024]]
]
function relay(utc,fine){
 const q=i=>2.55-.16*i
 for(let i=0;i<10;i++)for(let k=0;k<4;k++)group([0,0,4*i],k*PI/2,()=>{
  const w=q(i),a=q(i+1),chord=[w,-w,0],other=[-a,-a,4]
  if(!i){
   B(w,-w,.17,1.6,1.6,.52,'878682',.17,.09)
   C(w,-w,.58,.46,.36,zinc,8)
  }
  R(chord,[a,-a,4],fine?.14:.18,paint,6)
  R(chord,other,.094,alloy,4)
  if(fine)R([-w,-w,0],[a,-a,4],.084,zinc,4)
  B(0,-w,.14,w*2,.19,.23,i%3?alloy:hand)
 })
 for(let i=0;i<5;i++){
  const z=8*i+7.85,w=q(i*2+2)*2+.52
  B(0,0,z,w,w,.2,zinc)
  if(fine)for(let k=0;k<4;k++)group([0,0,z+.08],k*PI/2,()=>{
   for(const x of [-.48*w,0])C(x,-w*.48,.51,.034,1.03,alloy,5)
   for(const h of [.45,1.02])B(0,-w*.48,h,w,.057,.057,hand)
  })
 }
 B(0,0,1.6,2.63,2.8,3.24,'dcdcd8',.16)
 if(fine){
  for(const x of both)B(.35*x,-.8,20,.074,.08,40,alloy)
  for(let i=0;i<115;i++)B(0,-.803,.42+i*.342,.72,.074,.056,zinc)
 }
 for(let i=0;i<3;i++){
  const x=i-1,h=i===1?4.6:2.48
  C(x,0,40+h/2,.066,h,alloy,6)
  C(x,0,40+h,.12,.22,hand,6)
 }
 // Rotate each paraboloid with its own cradle and three feed struts.
 for(const [z,r,dir] of dishSites(utc)){
  const az=Math.atan2(dir[1],dir[0]),pitch=Math.atan2(dir[2],hypot(dir[0],dir[1]))
  group([0,0,z],az-PI/2,()=>{
   const d=q(z/4)+1.16
   for(const side of both)R([0,0,side*.84],[0,d,0],.153,charcoal,6)
   tilt([0,d,0],pitch-PI/2,()=>{
    const bowl=[[.06,0],[.085,.25*r],[.16,.5*r],[.28,.75*r],[.46,r]]
    const outside=fine?bowl:[bowl[0],bowl[2],bowl[4]]
    const n=fine?48:12
    lathe(outside.map(([a,b])=>[a-.1,b]),zinc,n)
    lathe([[.36,r],[.48,r],[.48,.996*r]],alloy,n)
    lathe(outside.slice().reverse(),paint,n)
    C(0,0,.905,.119,1.81,charcoal,8)
    C(0,0,1.85,.29,.4,alloy,8)
    for(let i=0;i<3;i++)group([0,0,0],i*2*PI/3,()=>R([0,0,1.83],[0,.864*r,.346],.044,zinc,4))
    if(fine)for(let i=0;i<12;i++)group([0,0,0],i*PI/6,()=>R([0,0,-.21],[.96*r,0,.326],.061,alloy,5))
   })
  })
 }
}
const tanks=[inventory.water,inventory.oxidiser,inventory.fuel]
const tankX=i=>3+(i-2)*6.25
export const platform=5
export function vessel(h,r,fine){
 const body=[[0,0],[.055,.49*r],[.18,.78*r],[.37,.953*r],[.6,r]]
 if(fine&&r>1)for(let z=.77;z<h+.58;z+=.18+.039*sin(19.27*z))body.push([z,r])
 body.push([h+.6,r],[h+.83,.953*r],[h+1.02,.78*r],[h+1.145,.49*r],[h+1.2,0])
 lathe(body,paint,fine?64:12)
 for(const z of [.61,h+.59])C(0,0,z,r+.046,.083,zinc,fine?48:12)
 C(0,0,h+1.24,r*.23,.16,alloy,12)
 if(fine){
  // Overlap the aluminium facing sheets. Alternate the position of
  // their longitudinal lap so no seam runs the full vessel height.
  const courses=Math.ceil(h/1.61),foil='d9d7cf'
  for(let j=0;j<courses;j++){
   const z=.6+j*h/courses
   if(j)lathe([[z-.034,r-.004],[z-.028,r+.021],[z+.014,r+.021],[z+.018,r-.006]],foil,64)
   const leaves=r>1?8:4
   for(let k=0;k<leaves;k++)group([0,0,z],(k+.5*(j%2))*2*PI/leaves,()=>{
    B(r+.006,0,h/(2*courses),.021,.028,h/courses,foil)
   })
  }
 }
}
// Stencil each chemical formula along the curvature of the insulated
// jacket. Numerals sit on the baseline below the full-height letters.
export function formula(text,z,tint){
 const letters={H:'bcefg',O:'abcdef',C:'adef',2:'abdeg',4:'bcfg'}
 const bars=[['a',0,1],['b',1,.5],['c',1,-.5],['d',0,-1],['e',-1,-.5],['f',-1,.5],['g',0,0]]
 for(const [i,ch] of [...text].entries()){
  const scale=ch<'A'?.66:1
  for(const [key,x,y] of bars)if(letters[ch].includes(key)){
   const a=-.6+((i-(text.length-1)/2)*.425+.148*x*scale)/1.84
   const top=z-.28+scale*.28*(1+y),w=(x?.071:.35)*scale,l=(x?.334:.068)*scale
   lathe([[top-l/2,1.861],[top+l/2,1.861]],tint,x?1:4,a-w/3.68,w/1.84)
  }
 }
}
function ageJackets(geometry,detail){
 const {position:p,normal:n,color:c,finish,dust}=geometry.attributes
 for(let j=0;j<p.count;j++){
  if((finish.getX(j)&31)===6){
   // A weathered white topcoat over the foil. Keep the sunlit sheets
   // below the print shoulder, with no change to pipes or lettering.
   c.setXYZ(j,.237,.234,.223)
   dust.setX(j,.055+.14*Math.max(0,n.getZ(j)))
  }
  if(!detail)continue
  const i=Math.round((p.getX(j)-3)/6.25)+2
  if(!tanks[i])continue
  const x=p.getX(j)-tankX(i),y=p.getY(j)-3,z=p.getZ(j)-platform-1.43
  const r=hypot(x,y)
  if(Math.abs(r-1.84)>.001||Math.abs(n.getZ(j))>.05)continue
  const a=Math.atan2(y,x),az=8*a+.52*z+2.71*i
  const u=1.84*sin(a+1.07-i*.09)+.14*(z-3)
  const v=z-(2.16+.98*i)
  const dent=Math.exp(-12*u*u-21*v*v)
  const wrinkle=2.9*z+.64*sin(3*a+1.31*z)+3.24*i
  const dr=.002*cos(az)*sin(wrinkle)-.032*dent
  p.setXY(j,x*(1+dr/r)+tankX(i),y*(1+dr/r)+3)
  const slope=.009*sin(az)*sin(wrinkle)-.768*dent*u
  const dz=-.006*cos(az)*cos(wrinkle)-dent*(1.344*v+.107*u)
  const len=r*hypot(1,slope,dz)
  n.setXYZ(j,(x-slope*y)/len,(y+slope*x)/len,dz*r/len)
  // Solar darkening varies by sheet, strongest on the sunward face.
  const sheet=Math.floor(8*a/(2*PI))+.87*Math.floor(z/1.5)
  const wear=Math.max(0,(x-y)/(r*1.414))*(.37+.11*sin(67*sheet+2*i)+.12*sin(az))
  const pitch=tanks[i].barrel/Math.ceil(tanks[i].barrel/1.61)
  const ledge=Math.exp(-Math.abs(z-pitch*Math.round(z/pitch))*10)
  const trail=(.7+.22*sin(17*a+z*.34)+.08*sin(6*a+i)) * Math.max(0,1-z/2)
  dust.setX(j,.048+.4*trail+.24*ledge+.22*dent)
  c.setXYZ(j,c.getX(j)*(1-.18*wear),c.getY(j)*(1-.26*wear),c.getZ(j)*(1-.37*wear))
 }
}
function rack(fine){
 // Raise the vessels, keeping the pump, shutoff valve and delivery
 // manifolds at the working level of the inspection robot.
 for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>{
  B(-1.14,-1.14,.41,.47,.47,.64,zinc)
  C(-1.14,-1.14,platform*.5+.56,.08,platform,alloy,8)
  for(let j=0;j<2;j++){
   const z=.58+platform*j*.5
   B(0,-1.14,z,2.43,.139,.21,charcoal)
   R([-1.14,-1.14,z],[1.14,-1.14,z+platform*.5],.04,alloy,6)
   R([1.14,-1.14,z],[-1.14,-1.14,z+platform*.5],.04,alloy,6)
  }
  if(fine)for(const z of [.73,3.08,5.47])C(-1.14,-1.14,z,.15,.087,charcoal,8)
 })
 C(0,0,platform+.55,1.93,.28,charcoal,16)
}
function radiators(fine){
 // Three independent banks behind the supply stands. Coolant returns
 // on the back face, leaving open slots between the radiator leaves.
 for(let i=0;i<3;i++)group([tankX(i)-2.74,7.88,0],0,()=>{
  const h=platform+2.64+tanks[i].barrel
  for(const s of both){
   const x=s*2.41
   B(x,0,.15,.85,1.58,.4,'878682')
   C(x,0,h/2,.106,h,zinc,8)
   R([x-(i===2?.91:0),2.9,.19],[x,.12,6.75],.077,zinc,6)
   for(const z of [4.21,h-.21])R([x,.245,z],[x,.245,z+.3],.19,alloy,8)
  }
  for(let j=0;j<5;j++){
   const x=(j-2)*1.22
   B(x,0,(h+4.1)/2,1.162,.13,h-4.1,j%2?'1a242e':'24313c')
   if(fine){
    C(x,.11,(h+4.1)/2,.055,h-4.1,zinc,8)
    for(let z=4.5;z<h;z+=.42)B(x,-.073,z,1.16,.025,.02,'516072')
   }
  }
  for(const z of [4.05,h])B(0,0,z,6.13,.21,.156,zinc)
 })
}
function yard(fine){
 radiators(fine)
 for(const [i,t] of tanks.entries())group([tankX(i),3,0],0,()=>{
  const h=t.barrel,z=h+1.34+platform
  C(0,0,.105,2.5,.34,'878682',16)
  rack(fine)
  C(0,0,platform+.84,1.67,.61,charcoal,12)
  group([0,0,platform+.83],0,()=>vessel(h,1.84,fine))
  const code=['125378','34424c','bd480c'][i]
  lathe([[z-.532,1.861],[z-.448,1.861]],code,fine?64:12)
  if(fine)formula(['H2O','O2','CH4'][i],z-.971,code)
  C(0,0,z+.92,.235,.34,alloy,8)
  C(0,0,z+1.21,.17,.18,'b82f16',8)
  B(0,-2.31,z,3,1.24,.16,zinc)
  for(const s of both){
   R([s*1.11,-2.84,z],[s*.816,-1.64,z-1.34],.092,alloy,6)
   C(1+.37*s,-2.95,(z+.92)*.5,.057,z+.92,hand,6)
   C(s*1.37,-2.84,z+.53,.044,1.02,hand,6)
  }
  B(-.445,-2.84,z+1.01,1.92,.071,.071,hand)
  C(-1,-2.14,z/2,.164,z-.45,alloy,10)
  R([-1,-2.14,z-.43],[-1,-1.14,z-.43],.2,alloy,8)
  R([-1,-2.14,.51],[-1,-5.06,.51],.17,alloy,8)
  if(fine){
   for(let a=.38;a<z;a+=.32)B(1,-2.95,a,.76,.085,.06,alloy)
   for(let a=.57;a<z-.6;a+=1.05)C(-1,-2.14,a,.207,.074,charcoal,10)
   for(let a=.85;a<z-.6;a+=1.92){
    for(const s of both)B(.98+.36*s,-2.21,a,.11,1.5,.11,zinc)
   }
   for(let p=0;p<12;p++)group([0,0,0],p*PI/6,()=>{
    B(1.7,0,platform+.805,.27,.164,1.08,zinc)
    C(1.97,0,platform+.323,.063,.16,alloy,6)
   })
  }
  // Pump block on a bolted skid. Handwheel on the south wall.
  B(0,-5,.112,3.35,1.84,.306,'878682')
  B(0,-5,.89,1.64,1.19,1.23,charcoal,.096)
  C(.35,-5,1.53,.383,.51,alloy,10)
  tilt([0,-5.55,1.23],PI/2,()=>{
   C(0,0,.21,.154,.5,zinc,8)
   if(fine){
    C(0,0,.093,.264,.126,alloy,12)
    // Patches of frozen process vapour on exposed cold fittings.
    for(let k=0;k<12;k++)group([0,0,0],k*PI/6,()=>{
     C(.211,0,.159,.031,.057,zinc,6)
     if(i&&cos(3.83*k+i)>.08)lathe([[.04,.26],[.084,.291],[.133,.27],[.156,.21]],
      'dcdcd8',5,-.12,.38+.182*cos(4*k))
    })
   }
   lathe([[.34,.316],[.41,.316],[.41,.271],[.34,.271],[.34,.316]],hand,12)
   for(let j=0;j<3;j++)group([0,0,.37],j*PI/3,()=>B(0,0,0,.608,.05,.052,hand))
  })
 })
 for(let i=0;i<4;i++){
  const y=-1.9+i*3.02,h=inventory.breathing.barrel
  for(const s of both)B(10+s*1.06,y,.477,.48,1.56,.97,zinc)
  along([10-h/2-.6,y,1.47],[11,y,1.47],()=>vessel(h,.76,fine))
  R([12.24,y,1.47],[13.42,y,1.47],.117,alloy,8)
  if(fine)for(const s of both)C(10+s*1.06,y-.7,.19,.113,.37,alloy,8)
 }
 R([13.42,-1.9,1.47],[13.42,8.79,1.47],.136,alloy,8)
 for(const y of [-1.9,6.84,8.79])C(13.42,y,.765,.093,1.54,zinc,6)
 // Separate double-walled supply and return pipes, fixed to the saddles.
 for(let i=0;i<3;i++){
  const y=-2.28+.295*i,z=.57+i*.21,x=tankX(i)
  R([x,y,z],[6.76+i*.376,y,z],.122,i===2?zinc:alloy,8)
  R([6.76+i*.376,y,z],[6.76+i*.376,8.79,z],.122,alloy,8)
  if(fine)for(let u=x+.34;u<6.4;u+=1.35)R([u,y,z],[u+.055,y,z],.157,hand,8)
 }
 for(const x of [-8,-2,1,5.7])B(x,-1.96,.216,.21,1.15,.48,zinc)
 B(8.64,9.24,1.72,10.81,1.84,3.51,'dcdcd8',.08)
 for(let i=0;i<6;i++){
  const x=4.28+i*1.765
  tilt([x,9.64,5.28],-.31,()=>{
   B(0,0,0,1.72,.164,4.28,'384351')
   if(fine)for(let j=-7;j<=7;j++)B(0,-.094,j*.264,1.686,.03,.036,zinc)
  })
  B(x,8.31,1.74,1.67,.16,2.65,i%2?zinc:alloy)
 }
 for(let i=0;i<5;i++){
  const y=-3.26+2.83*i
  C(14.89,y,4.42,.12,8.91,zinc,8)
  for(let j=0;j<3;j++)B(14.78,y,2.1+2.68*j,.143,2.77,2.59,i%2?'dcdcd8':'c2c4c2')
 }
}
function site(parent,name,p,kit,make,limit){
 const root=fixture(parent,name,new T.Group(),p.x,p.y,p.z)
 const low=fixture(root,'silhouette',kit.mesh(()=>make(false),false))
 if(make===yard)ageJackets(low.geometry,false)
 low.castShadow=false
 let high
 function assembly(){
  if(high)return
  high=fixture(root,'assembly',kit.mesh(()=>make(true)))
  if(make===yard)ageJackets(high.geometry,true)
  high.visible=false
 }
 root.userData.visitGeometry=assembly
 function update(eye,g,dz){
  const d=hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
  const detail=g.density>0&&d<(high?.visible?limit*1.14:limit)
  root.position.z=p.z-dz
  if(detail&&!high)assembly()
  if(high)high.visible=detail
  low.visible=!detail
  return d
 }
 return {root,update}
}

// Both vehicles use the same small six-wheel battery platform. Its long
// axis is +Y. Axle speed is the derivative of the commanded path length.
export function tug(parent,kit,inspection=false){
 const cart=fixture(parent,inspection?'valve-check':'apron-tug',new T.Group())
 const radius=.56
 const chassis=fixture(cart,'bed',kit.mesh(()=>{
  B(0,0,.83,2.18,4.74,.56,charcoal,.21,.05)
  B(0,0,1.18,3.12,4.68,.22,alloy,.18,.041)
  for(const s of both){
   B(s*1.41,0,1.22,.285,4.5,.257,hand,.044)
   B(s*.96,-2.31,1.24,.332,.213,.263,'74faff')
   R([s,1.97,1.53],[s,1.97,2.48],.056,zinc,6)
   C(s,1.97,2.51,.118,.16,'74faff',8)
  }
  if(inspection){
   B(0,-.73,1.59,2.58,2.74,.69,paint,.14,.06)
   C(0,1.75,1.46,.514,.45,zinc,10)
   C(0,1.75,1.78,.338,.28,hand,10)
  }else{
   B(0,1.69,1.72,2.35,1.18,.89,paint,.16,.08)
   B(0,2.29,1.89,1.97,.117,.275,'112333')
   for(const x of both)B(x*.82,-.95,1.61,.095,2.42,.64,zinc)
   for(let i=0;i<6;i++)R([-.91,-1.92+i*.4,1.93],[.91,-1.92+i*.4,1.93],.1,alloy,8)
  }
 },false))
 const {color,surf,finish}=chassis.geometry.attributes
 for(let i=0;i<finish.count;i++)if((finish.getX(i)&31)===9)shield(color,surf,i)
 const axle=kit.mesh(()=>{
  R([-1.32,0,0],[1.32,0,0],.141,zinc,6)
  for(const s of both)along([1.11*s,0,0],[1.53*s,0,0],()=>{
   C(0,0,.21,radius,.42,'292622',16,.057)
   C(0,0,.435,.361,.081,alloy,12)
   C(0,0,.496,.188,.11,hand,8)
   for(let j=0;j<8;j++)group([0,0,0],j*PI/4,()=>B(0,.268,.481,.055,.12,.023,charcoal))
  })
 },false)
 const axles=[-1.64,0,1.64].map(y=>fixture(cart,'axle',axle.clone(),0,y,radius))
 return {cart,move(y,d){
  cart.position.y=y
  for(const a of axles)a.rotation.x=-y/radius
  for(const q of [...axles,chassis])q.castShadow=d<175
 }}
}

// The tool rides to the third tank, stops, and folds down against its
// valve. Two equal links put the elbow on the higher of the two circles.
export function inspectAt(t){
 const phase=2*PI*t/48
 const parked=Math.min(1,Math.max(0,1.4-2.4*cos(phase)))
 const y=-9.5+2.15*parked*parked*(3-2*parked)
 const reach=Math.max(0,-cos(phase)),extension=1.38+1.26*reach
 const dz=-.67*reach,l=hypot(extension,dz)
 const elbow=Math.acos(l/(2*1.45)),aim=Math.atan2(dz,extension)
 return {y,first:aim+elbow,last:aim-elbow}
}
function inspection(parent,kit){
 const {cart,move}=tug(parent,kit,true)
 cart.position.x=3
 function link(tool){
  return kit.mesh(()=>{
   B(0,.725,0,.24,1.46,.215,tool?alloy:paint,.046)
   R([-.18,.13,0],[-.18,1.31,0],.045,charcoal,6)
   R([-.23,0,0],[.23,0,0],.15,hand,8)
   if(tool){
    C(0,1.3,0,.165,.236,charcoal,8)
    B(0,1.376,0,.14,.151,.166,'74faff')
   }
  },false)
 }
 const lower=fixture(cart,'shoulder',link(false),0,1.75,1.9)
 const upper=fixture(lower,'elbow',link(true),0,1.45,0)
 return (t,d)=>{
  const {y,first,last}=inspectAt(t)
  move(y,d)
  lower.rotation.x=first
  upper.rotation.x=last-first
 }
}

export function depot(parent,plan,kit,drop){
 const tank=site(parent,'depot',plan.tanks,kit,yard,180)
 const mast=site(parent,'relay',plan.comms,kit,f=>relay(kit.utc??seenUtc(),f),230)
 const inspect=inspection(tank.root,kit)
 const red=beacons(mast.root,[[0,0,44.78],[1.14,-1.14,40.17],[-1.14,-1.14,40.17]],0xff3012)
 beacons(tank.root,tanks.map((t,i)=>[tankX(i),3,t.barrel+2.56+platform]),0xff290a).multiplyScalar(2.2)
 return (eye,g,origin,time)=>{
  mast.update(eye,g,drop(plan.comms,origin))
  inspect(time,tank.update(eye,g,drop(plan.tanks,origin)))
  red.setHex(0xff3012).multiplyScalar(.5+.5*cos(PI*time)**8)
 }
}
