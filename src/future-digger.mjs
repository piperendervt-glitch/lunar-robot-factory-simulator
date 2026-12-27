// Fixed assembly stations. The complete machines leaving the building
// use heavy-view with these same stocks and animated joint transforms.
import {box as B,cyl as C,rod as R,group,tilt,along,stock} from './mesh.mjs'
import {EXCAVATOR} from './heavy.mjs'
import {both,chassis,upper,wheel,arm,drum,screw,trunnion,lug,eye,pivot,
 reach,drop,steel,alloy,dark,edge,safety} from './heavy-geometry.mjs'

// Keep the excavators leaving the assembly benches in the same livery
// as those in the hall. The moving lift arms are the warning colour.
// Only this excursion's copies of the shop geometry pass through here.
export function excavationFinish(g,part){
 const {color,position,finish,surf}=g.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const id=finish.getX(i)&31
  const tyre=part==='wheel'||part==='built'&&Math.abs(Math.abs(y)-1.85)<.4&&
   Math.hypot(Math.abs(x)-1.65,z-1.1)<1.105
  if(tyre){
   const r=part==='wheel'?Math.hypot(x,y):Math.hypot(Math.abs(x)-1.65,z-1.1)
   if(r<.47)continue
   color.setXYZ(i,.025,.024,.022)
   surf.setXY(i,.6,.78)
   finish.setX(i,(finish.getX(i)&~31)|16)
   continue
  }
  if(id!==6)continue
  const lifting=part==='arm'||part==='built'&&Math.abs(y)>1.68&&Math.abs(x)>2.45
  if(lifting){
   color.setXYZ(i,.68,.222,.027)
   finish.setX(i,(finish.getX(i)&~31)|11)
  }else color.setXYZ(i,.739,.655,.486)
 }
 // A spoke spans the hub and the tyre. Interpolate its colour and wear,
 // never its discrete stock number (steel to tread crossed white enamel).
 if(part==='wheel')for(let i=0;i<position.count;i+=3){
  const a=finish.getX(i),b=finish.getX(i+1),c=finish.getX(i+2)
  if(a===b&&b===c)continue
  if((a&31)===16||(b&31)===16||(c&31)===16)
   for(let j=i;j<i+3;j++)finish.setX(j,(finish.getX(j)&~31)|16)
 }
}

function cradle(detail){
 // The underside of each 645 mm sill has a 43 mm flange. Rest the
 // flange on an adjustable saddle; keep both half shafts accessible.
 const top=1.135-(detail?.323+.043/2:.645/2)
 for(const side of both)for(const dir of both){
  group([dir*EXCAVATOR.axle,side*1.192,0],0,()=>{
   B(0,0,.034,.746,.597,.068,steel,.061)
   B(0,0,.286,.291,.282,.437,dark)
   C(0,0,.59,.098,.30,alloy,10)
   B(0,0,top-.042,.479,.402,.084,safety,.029)
   if(!detail)return
   C(0,0,.498,.169,.102,safety,8)
   for(const s of both){
    B(0,0,.527+.069*(s+1),.209,.211,.024,steel,.046)
    for(const t of both)C(.273*s,.205*t,.086,.032,.036,dark,6)
   }
  })
 }
}

// Keep the ballast tray's seats and transverse stiffeners visible until
// the tray is fitted. The upper side of the bottom box is at 1.365 m.
function crossmembers(level){
 for(let i=-3;i<=3;i++){
  const x=i*.562
  B(x,0,1.395,.097,2.027,.062,edge)
  B(x,0,1.427,.121,1.975,.024,alloy)
  if(!level)continue
  for(const s of both){
   B(x,s*.96,1.416,.251,.134,.092,steel,.021)
   C(x,s*.937,1.472,.037,.02,dark,6)
   if(level===2)for(const y of [.213,.724])C(x,s*y,1.448,.021,.019,dark,6)
  }
 }
 for(const s of both){
  B(0,.322*s,1.452,4.163,.152,.028,steel)
  for(const d of both){
   B(1.948*d,.68*s,1.395,.341,.53,.062,steel,.03)
   B(1.948*d,.68*s,1.436,.228,.427,.02,edge)
   if(level)for(const i of both)R([2.207*d,.59*s+.136*i,1.159],[2.267*d,.59*s+.136*i,1.159],.064,steel,8)
  }
 }
}

// +X at the front, Z up. A single arm is the matched pair of side
// plates on one transverse pin. Stage 3 exposes the reduction gears
// before the drum is lowered between them.
export function digger(step,level=1){
 const {D,axle,track}=EXCAVATOR
 chassis(level)
 if(step<=2)crossmembers(level)
 if(step===1){cradle(level);return}
 // The fine tread adds 1.5 mm per side to the raw stock. Fit the
 // outer faces to the rolling diameter at the clocked rest position.
 const radius=level===2?1.066+.031+.009/2:D/2
 for(const x of both)for(const y of both)
  tilt([x*axle,y*track,D/2],-y*Math.PI/2,()=>stock(D/(2*radius),1,()=>wheel(level)))
 if(step===2)return
 upper(level)
 for(const end of step===3?[1]:both)group([0,0,0],end<0?Math.PI:0,()=>{
  trunnion(level)
  group(pivot,0,()=>arm(level))
  for(const side of both){
   const a=[eye[0],eye[1]*side,eye[2]+pivot[2]]
   const b=[lug[0]+pivot[0],lug[1]*side,lug[2]+pivot[2]]
   along(a,b,()=>screw(level,false))
   along(b,a,()=>screw(level,true))
  }
  if(step===4)tilt([pivot[0]+reach,0,pivot[2]-drop],-Math.PI/2,
   ()=>group([0,0,0],level===2?.224:0,()=>drum(level)))
 })
}
