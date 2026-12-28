// The folded radiator fences and the docking flange set the transport
// envelope. The deck and seat bearings stay in the same frame as the eyes.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,along,loft,sheet} from './mesh.mjs'
import {both,beam,cable,ring,steel,rim,alloy,dark,seal,white,edge,safety,tau} from './heavy-geometry.mjs'
import {paneF0,paneRoughness} from './future-machine-finish.mjs'
import {solarShader} from './shadows.mjs'

const paints=['d4d6d6',white,'e0dfdb'],black='242d38'
const windowX=z=>2.948-.297*Math.max(0,z-2.388)
const V=(y,z)=>[windowX(z),y,z]
const sill=2.388,lintel=3.571,half=1.393
const rear=-2.719
export function screen(){
 for(const s of both){
  const y0=s<0?-half:0,y1=s<0?0:half
  // A rolled margin at the gasket reflects the ground even when
  // the unobstructed view through the centre faces the black sky.
  const rows=[[sill,-.078],[sill+.062,-.077],[sill+.114,-.035],
   [sill+.212,0],[lintel-.104,0],[lintel-.055,-.033],[lintel,-.034]]
  sheet(rows.map(([z,d])=>[y0,y1].map(y=>[windowX(z)+d,y,z])),'112333')
 }
}
export function glazing(kit,rovers,sink){
 const pane=kit.mesh(screen,false)
 // Neutral 18% transmission through the tinted laminate. The standard
 // shader receives the surveyed soil and dark sky along the mirror ray.
 // Source-over multiplies RGB by alpha, so encode R/(1-T) in this pass.
 const opacity=.82
 const material=new T.MeshStandardMaterial({color:new T.Color().setRGB(...paneF0.map(r=>r/opacity)),
  roughness:paneRoughness,metalness:1,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
 material.onBeforeCompile=sh=>solarShader(sh)
 material.forceSinglePass=true
 const panes=new T.InstancedMesh(pane.geometry,material,rovers.length)
 panes.name='windshields'
 panes.receiveShadow=true
 rovers.forEach((m,i)=>panes.setMatrixAt(i,new T.Matrix4().makeRotationZ(m.yaw).setPosition(m.x,m.y,m.z-sink(m))))
 return panes
}
function section(w,bottom,top,slope){
 return [[-w+slope,bottom],[w-slope,bottom],[w,bottom+slope],[w,top-slope],
  [w-slope,top],[-w+slope,top],[-w,top-slope],[-w,bottom+slope]]
}
function frame(l){
 // Eight separate panels form the pressure vessel. Leave the volume
 // behind the windshield empty all the way back to the rear bulkhead.
 const outer=section(1.886,1.438,4.286,.535),inner=section(1.721,1.637,4.079,.487)
 const bulk=(x,q)=>q.map(([y,z])=>[x,y,z])
 loft([bulk(rear-.118,outer),bulk(rear,outer)],edge)
 const nose=[[-1.178,1.707],[1.178,1.707],[half,sill],[half,lintel],
  [1.163,3.932],[-1.163,3.932],[-half,lintel],[-half,sill]]
 for(let j=0;j<8;j++){
  const k=(j+1)%8
  const hull=x=>[outer[j],outer[k],inner[k],inner[j]].map(([y,z])=>[x,y,z])
  const tip=[nose[j],nose[k],nose[k],nose[j]].map(([y,z],i)=>[
   windowX(Math.max(sill,z))-(i<2?0:.157),i<2?y:y*.953,i<2?z:.958*z+.121])
  loft([hull(rear),hull(1.649)],paints[j%3])
  loft([hull(1.649),tip],paints[(j+1)%3])
  if(l)for(let t=0;t<=4;t++){
   const x=rear+.028+t*1.078
   const line=outer.map(([y,z])=>[x,y,z])
   R(line[j],line[k],t===0||t===4?.046:.027,t===0?steel:alloy,8)
  }
 }
 // The lower brow carries a removable impact shield, the upper brow a
 // sun shade. A central post supports both sheets of radiation glass.
 const cap=(i,a,b,c,d)=>{
  const row=(y,z)=>[V(-y,z),V(y,z),[windowX(z)-.15,y,z],[windowX(z)-.15,-y,z]]
  loft([row(a,b),row(c,d)],paints[i])
 }
 cap(1,1.178,1.707,half,sill)
 cap(0,half,lintel,1.163,3.932)
 for(const y of [-half,0,half]){
  beam(V(y,sill),V(y,lintel),.116,.134,black)
  if(l)R(V(y,sill),V(y,lintel),.071,edge,12)
 }
 for(const z of [sill,lintel])beam(V(-half,z),V(half,z),.128,.122,seal)
 B(2.718,0,3.655,.588,3.016,.143,white,.064,.022)
 B(2.974,0,2.193,.214,2.604,.274,edge,.066,.023)
}
export function cabin(l,m,z){
 frame(l)
 chassis(l,m)
 docking(l,m,z)
 exterior(l,m)
 interior(l,m)
}
export function chassis(l,m){
 B(0,0,1.093,5.637,2.62,.723,dark,.193)
 B(0,0,1.406,5.685,2.734,.142,alloy,.095)
 for(const s of both){
  B(0,s*1.282,1.031,5.497,.193,.551,white)
  for(const t of both)B(0,s*1.281,1.031+.255*t,5.56,.231,.072,edge)
  for(const x of m.axles){
   const y=m.track*s,z=m.D/2
   R([x,s*1.236,z],[x,y,z],.153,steel,l?16:6)
   for(const t of both){
    beam([x+t*.422,1.278*s,1.063],[x,1.713*s,z],.121,.137,alloy)
    if(l)R([x+t*.185,1.311*s,1.446],[x,1.671*s,z+.112],.072,edge,10)
   }
   B(x,y,1.671,1.769,.743,.089,white,l?.057:0,l?.021:0)
   for(const t of both){
    const u=x+t*.646
    beam([u,s*1.238,1.287],[u,s*1.832,1.681],.101,.094,steel)
    if(l){
     B(u,y,1.719,.054,.688,.037,edge)
     R([u,s*2.377,1.601],[u,s*2.377,1.748],.032,steel,6)
    }
   }
   B(x,s*2.391,1.653,1.753,.064,.158,alloy,l?.018:0)
   B(x,s*2.409,1.648,.576,.032,.071,safety)
   if(l){
    if(l===2){
     cable([[x+.337,1.236*s,1.219],[x+.291,1.433*s,1.038],[x+.061,1.691*s,.878],[x,1.819*s,.761]],.029,seal)
     for(let j=-3;j<=3;j++)B(x+.221*j,y,1.713,.136,.551,.015,'d4d6d6',.006)
    }
   }
  }
  for(const y of [-1.304,1.304])R([2.555*s,y,.944],[2.919*s,y,1.355],.084,alloy,8)
  R([2.919*s,-1.601,1.355],[2.919*s,1.601,1.355],.084,edge,12)
 }
 if(l)for(let j=-4;j<=4;j++)B(.603*j,0,.693,.579,2.512,.103,paints[(j+6)%3],.028)
}

function docking(l,m,sink){
 const x=-m.length/2,z=m.port+sink
 along([x,0,z],[rear,0,z],h=>{
  const n=l?40:16,r=m.diameter/2
  ring(0,h,r,.15,steel,n)
  ring(.022,.069,r+.001,.05,dark,n)
  C(0,0,.229,r-.132,.057,alloy,n)
  if(l){
   ring(.096,.133,r+.008,.07,rim,n)
   for(let j=0;j<24;j++)group([0,0,0],tau*j/24,()=>{
    C(r-.051,0,.012,.021,.023,edge,6)
    if(j%3===0)B(r,.01,.207,.076,.132,.156,dark,.023)
   })
  }
 })
 // Separate inner pressure hatch with a dogged opening and stowage
 // beside it. Its centreline coincides with the external tunnel.
 const a=rear+.013
 R([a-.021,0,z],[a+.033,0,z],1.062,steel,l?32:12)
 R([a+.029,0,z],[a+.057,0,z],.902,white,l?32:12)
 if(l)for(const s of both){
  R([a+.159,.691*s,z-.35],[a+.159,.691*s,z+.35],.037,safety)
  for(const h of [-.34,.34])R([a+.047,.691*s,z+h],[a+.165,.691*s,z+h],.038,alloy)
 }
}

function exterior(l,m){
 // Folded thermal radiators on the flanks leave the front corners
 // clear for close-range terrain cameras.
 for(const s of both){
  const y=s*2.108
  B(-.722,y,2.908,3.66,.513,1.577,dark,l?.072:0)
  B(1.008,y,2.81,.712,.518,1.468,edge,.059)
  for(const t of both){
   B(-.723,y,2.896+.786*t,3.777,.592,.091,alloy)
   B(-.728+1.866*t,y,2.898,.087,.585,1.608,white)
  }
  if(l)for(let i=0;i<6;i++){
   const x=-2.229+i*.60
   B(x,2.358*s,2.909,.569,.099,1.396,paints[i%3],.019)
   if(l===2)for(let j=0;j<6;j++)B(x+(j-2.5)*.092,s*2.412,2.91,.029,.022,1.307,rim)
  }
  for(let i=0;i<(l?5:1);i++){
   const h=l?.258:1.25
   B(1.436,y,2.823+h*(i-(l?2:0)),.619,.538,h-.024,paints[i%3],.035)
  }
  B(1.601,1.869*s,3.491,.413,.593,.369,edge,.037)
  R([1.746,1.943*s,3.477],[1.865,1.943*s,3.477],.139,dark,l?16:8)
  R([1.859,1.943*s,3.477],[1.893,1.943*s,3.477],.106,'112333',l?16:8)
  if(l){
   B(1.601,1.893*s,3.713,.643,.644,.086,white,.022)
   for(const u of [1.283,1.595])R([u,s*2.371,1.87],[u,s*2.371,3.288],.026,steel,8)
   for(const z of [1.862,2.206,2.561,2.918,3.282])R([1.285,s*2.371,z],[1.599,s*2.371,z],.021,alloy,8)
   for(const x of [-2.219,-1.11,-.04,.947])beam([x,s*1.573,4.058],[x,s*2.19,3.696],.071,.083,steel)
  }
  // Forward lights, tie-down rail and tread across the low sill.
  B(3.047,.941*s,2.104,.146,.569,.335,black,.041)
  for(const t of both)R([3.107,.949*s+t*.126,2.129],[3.12,.949*s+t*.126,2.129],.102,'f2f0e6',l?18:8)
  B(2.926,.699*s,1.607,.262,1.391,.096,steel,.047)
  R([2.975,1.239*s,1.39],[2.975,1.239*s,1.939],.038,alloy)
  if(l){
   R([2.975,1.239*s,1.869],[2.975,1.239*s,2.073],.041,safety)
   for(let j=0;j<8;j++)B(2.953,s*(.132+j*.161),1.659,.213,.051,.022,edge)
  }
 }
 // Insulated life-support box, heat pipes and rotating optical head.
 B(-.42,0,4.412,3.729,2.581,.288,edge,.121)
 for(const s of both)B(-.924,.62*s,4.617,2.688,1.227,.242,white,.088,.037)
 C(1.298,0,4.56,.432,.188,dark,l?26:8)
 C(1.298,0,m.height-.122,.341,.244,alloy,l?26:8)
 B(1.494,0,4.711,.519,.876,.22,black,.037)
 if(l)for(const s of both){
  B(1.142,.878*s,4.581,1.265,.382,.293,paints[s+1],.047)
  R([1.73,.241*s,4.712],[1.792,.241*s,4.712],.076,'112333',14)
  for(let j=0;j<5;j++)B(-2.128+.589*j,.618*s,4.741,.072,1.216,.024,alloy)
  cable([[.396,.272*s,4.612],[.662,.28*s,4.65],[.783,.292*s,4.614],[1.148,.288*s,4.617]],.048)
 }
}
function interior(l,m){
 if(!l)return
 for(const sign of both){
  B(-1.236,1.45*sign,2.794,2.812,.567,1.801,edge,.042)
  for(let j=0;j<5;j++)for(let k=0;k<3;k++){
   const x=-2.352+j*.556,h=2.176+k*.59
   B(x,1.146*sign,h,.528,.073,.551,paints[(j+k)%3],.024)
   if(l===2)B(x,1.096*sign,h+.187,.193,.036,.035,dark,.009)
  }
  R([-2.414,.918*sign,3.856],[1.627,.918*sign,3.856],.036,alloy)
  for(const x of [-2.401,-.15,1.58])R([x,.918*sign,3.856],[x,.918*sign,4.109],.033,edge)
 }
 for(const [x,y,z] of m.seats){
  const h=z-.75
  B(x-.11,y,1.832,.386,.522,.418,steel,.042)
  B(x-.093,y,h-.071,.608,.644,.144,black,.064,.028)
  B(x-.414,y,h+.384,.131,.642,.872,'586574',.043,.031)
  B(x-.425,y,h+.851,.164,.437,.233,black,.052,.038)
  for(const s of both){
   beam([x-.38,y+s*.302,h+.412],[x+.204,y+s*.302,h-.098],.061,.063,edge)
   B(x-.088,y+s*.328,h+.259,.469,.093,.081,black,.036)
  }
  B(x+.864,y,2.24,.658,1.221,.24,alloy,.042)
  R([x+.921,y,2.216],[x+.921,y,1.586],.094,edge)
  B(x+.52,y,2.319,.063,.714,.21,dark,.023)
  for(const s of both){
   R([x+.485,y+s*.26,2.286],[x+.326,y+s*.26,2.418],.027,seal,8)
   C(x+.326,y+s*.26,2.464,.034,.144,black,10)
  }
  if(l===2)for(let j=-4;j<=4;j++)R([x+.454,y+.046*j,2.342],[x+.501,y+.046*j,2.342],.017,j%3?edge:safety,8)
 }
}
