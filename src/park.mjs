import {standing} from './yards.mjs'
import {portReserved} from './services.mjs'
// Azimuth is east of north. Coordinates and heights are metres in the
// surveyed tangent frame. No placement or weather decision uses the camera.
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {MOON,SOLAR,clamp,sky,terrainLight,horizon,discFraction,SUPPLY} from './physics.mjs'
import {buildingBoxes,habitatProfile} from './building-space.mjs'
import {townOccupied} from './town-space.mjs'
import {dock} from './realism.mjs'
import {parkBill,parkApproach,parkBoxCapacity} from './park-parts.mjs'
import {parkFootprint,panelSections} from './park-space.mjs'
export {parkFootprint}

export const PARK={area:240,width:12,bottom:10,top:30,height:34,arm:4,volts:2000,drive:.08,quake:.15*9.80665}
const rad=Math.PI/180,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const parkState=()=>({units:[],next:1,job:null})
export const parkRated=(cell,eta=.045)=>cell==='earth'?50:SOLAR*PARK.area*eta/1000
export const parkLoss=(kw,m)=>Math.min(kw,(kw*1000/PARK.volts)**2*2*2.82e-8*m/5e-6/1000)
export const designMass=(arm=4,moment=49000)=>1.5*moment/(MOON.g*arm)

export function seatPark(w,t){
 const feet=[]
 for(const dy of [-4,4])for(const dx of [-4,4]){
  const x=t.x+dx,y=t.y+dy
  feet.push({x,y,z:ground(x,y,w)})
 }
 // Fit a plane through the four seats. Opposing screw jacks remove at
 // most 8 tan(15°) of differential rise on a cardinal slope.
 const [a,b,c,d]=feet.map(p=>p.z)
 const gx=(b+d-a-c)/16,gy=(c+d-a-b)/16
 const residual=1-clamp(Math.tan(15*rad)/(Math.hypot(gx,gy)||1e-16))
 t.tiltX=-gx*residual;t.tiltY=-gy*residual
 t.baseZ=.12+Math.max(ground(t.x,t.y,w),...feet.map(p=>p.z+(p.x-t.x)*t.tiltX+(p.y-t.y)*t.tiltY))
 t.feet=feet
 return t
}
// First moments about the base. For a complete Moon machine, 680 kg of
// lattice at 17 m, 240 kg of spars and 652 kg of laminates at 20 m,
// 100 kg of tackle at 26 m and the balance on the turntable.
function structure(t){
 const kg=t.installedKg??t.kg??(t.cell==='earth'?769:2200)
 const dry=Math.max(0,kg-(t.metres||0)*.037)
 const full=t.ready||t.installedKg==null,earth=t.cell==='earth'
 const raised=full?1:clamp(((t.builtHeight??0)-1.4)/32.6)
 // Start with all installed mass at turntable level. Move each part to
 // its own height only after installation. The first sheet is high and
 // off-centre, even though the finished curtain is balanced.
 let first=dry*.6+(earth?200:680)*16.4*raised**2+(earth?0:100)*25.4*raised
 const spar=earth?20:120,kgPerPanel=earth?10:16.3
 if(full||t.upper)first+=spar*(30-.6)
 if(full||t.lower)first+=spar*(10-.6)
 let lateral=0
 for(const [mid,r,low,high] of panelSections({panels:full?40:t.panels||0})){
  const kg=kgPerPanel*2*r*(high-low)/6
  first+=kg*((low+high)/2-.6)
  lateral+=kg*mid
 }
 return {dry,first,offset:kgPerPanel*(full?40:t.panels||0)*1.2,lateral}
}
export function parkStatus(w,t){
 const {dry,first,offset,lateral}=structure(t),mass=dry+(t.soil??t.targetSoil??0)
 const x=t.tiltX||0,y=t.tiltY||0,tilt=Math.atan(Math.hypot(x,y))
 const az=w.sun?.az||0
 const mx=first*Math.cos(tilt)*x+offset*Math.sin(az)+lateral*Math.cos(az)
 const my=first*Math.cos(tilt)*y+offset*Math.cos(az)-lateral*Math.sin(az)
 const moment=PARK.quake*first*Math.cos(tilt)
 const restoring=MOON.g*(4*mass-Math.max(Math.abs(mx),Math.abs(my)))
 return {margin:restoring/Math.max(1,moment),tilt:tilt/rad,moment,restoring,mx,my,mass}
}
function fallLimit(w,t){
 const a=t.fallX,b=t.fallY,c=Math.sin(t.fallAz),s=Math.cos(t.fallAz)
 const h=t.ready?34:t.builtHeight||t.truss||34
 const points=[]
 for(let z=2;z<=h;z+=1)points.push([0,0,z,.85])
 if(t.panels)for(const [mid,r,low,high] of panelSections(t))
  for(const z of [low,high])for(let u=mid-r;u<=mid+r;u++)
   points.push([1.2*c+u*s,1.2*s-u*c,z,.09])
 function clear(theta){
  const C=Math.cos(theta),S=Math.sin(theta)
  for(const [x,y,z,r] of points){
   const u=a*x+b*y,L=(z-1.4)*S+u*(C-1)
   if(t.baseZ+1.4+(z-1.4)*C-u*S-r<ground(t.x+x+a*L,t.y+y+b*L,w))return false
  }
  return true
 }
 let lo=0,hi=Math.PI*.8
 for(let i=0;i<18;i++){
  const mid=(lo+hi)/2
  if(clear(mid))lo=mid
  else hi=mid
 }
 t.reach=(h-1.4)*Math.sin(lo)
 return lo
}
export function checkPark(w,t,forceX=0,forceY=0){
 if(t.fallen)return true
 const {mass,mx,my}=parkStatus(w,t)
 const X=MOON.g*mx+forceX*.75,Y=MOON.g*my+forceY*.75
 if(Math.max(Math.abs(X),Math.abs(Y))<=4*MOON.g*mass)return false
 const d=Math.hypot(X,Y)
 t.fallX=X/d;t.fallY=Y/d;t.fallAz=w.sun?.az||0
 t.fallLimit=fallLimit(w,t);t.fallAngle=0;t.fallStart=w.t
 t.ready=false;t.fallen=true;t.phase='fallen'
 w.park.falling=true;w.rev++;w.span=null
 return true
}
export function parkStep(w){
 const field=w.park
 if(!field?.units.length)return
 if(field.falling){
  field.falling=false
  for(const t of field.units)if(t.fallen&&t.fallAngle<t.fallLimit){
   t.fallAngle=Math.min(t.fallLimit,.5*MOON.g*(w.t-t.fallStart)**2/17)
   if(t.fallAngle<t.fallLimit)field.falling=true
  }
 }
 const minute=Math.floor(w.t/60)
 if(field.minute===minute&&field.terrain===w.terrain.rev)return
 const edit=field.terrain!==w.terrain.rev
 field.minute=minute;field.terrain=w.terrain.rev
 for(const t of field.units)if(t.ready){
  if(edit)seatPark(w,t)
  if(t.tiltX||t.tiltY)checkPark(w,t)
 }
}

export function parkPoints({x,y,az=0,spacing=60,count=1,rows=1,gap=60,cell='moon',soil,points}={}){
 if(points)return Array.isArray(points)&&points.length<=256&&points.every(p=>p)?points.map(p=>({x:p.x,y:p.y,cell:p.cell??cell,soil:p.soil??soil})):[]
 if(![x,y,az,spacing,gap].every(Number.isFinite)||![count,rows].every(n=>Number.isSafeInteger(n)&&n>0)||
    count*rows>256||spacing<0||gap<0)return []
 const a=Math.sin(az*rad),b=Math.cos(az*rad)
 return Array.from({length:count*rows},(_,i)=>{
  const along=(i%count)*spacing,right=Math.floor(i/count)*gap
  return {x:x+along*a+right*b,y:y+along*b-right*a,cell,soil}
 })
}
function occupied(w,t,prior){
 const near=(p,r)=>p&&dist(t,p)<r
 return near({x:-4,y:0},10)||townOccupied(w,t,5.6)||parkFootprint(w,t.x,t.y,6.2)||
  prior.some(q=>near(q,12.25))||w.winter?.towers.some(q=>near(q,7.9))||near(w.fission,7)||
  portReserved(w)&&near(w.port,8)||w.aprons?.some(p=>near(p,8))||w.rovers.some(p=>near(p,6))||
  [...w.landers,w.order].some(p=>p&&near(p,6+1.6*SUPPLY[p.tier].scale))||
  standing(w).some(c=>near(c,6.5))||w.lines?.some(l=>l.kind==='rail'&&l.points.some(p=>near(p,5.6)))
}
export function parkQuote(w,options,plan){
 const points=parkPoints(options||{}),units=[],parts={}
 const q={units,parts,err:'',kg:0,soil:0,seconds:0,trips:0,now:0,loss:0,rated:0,margin:Infinity}
 if(!points.length)return {...q,err:'invalid'}
 const prior=[...(w.park?.units||[])]
 for(const {x,y,cell,soil} of points){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!['moon','earth'].includes(cell)||
     soil!=null&&(!Number.isFinite(soil)||soil<0||soil>parkBoxCapacity))return {...q,err:'invalid'}
  if(!surveyed(x,y))return {...q,err:'range'}
  const t=seatPark(w,{x,y,cell,k:'pv',id:'p'+((w.park?.next??1)+units.length),height:34})
  t.approach=parkApproach(t)
  t.err=!surveyed(x,y)||t.feet.some(p=>!surveyed(p.x,p.y))?'range':occupied(w,t,prior)?'site':''
  // Price each additional run around the foundations of its predecessors.
  const trial=plan&&!t.err?{...w,park:{units:[...prior,{...t,foundation:true}]}}:null
  const path=trial?plan(trial,dock,t.approach):[]
  if(!path)t.err='route'
  let last=dock,length=4
  for(const p of [...(path||[]),t.approach,t]){
   length+=Math.hypot(dist(last,p),ground(last.x,last.y,w)-ground(p.x,p.y,w))
   last=p
  }
  t.required=length;t.metres=100*Math.ceil(length/100)
  t.targetSoil=soil??0
  Object.assign(t,parkBill(w,t))
  if(soil==null){
   const {dry,first,offset}=structure(t)
   t.targetSoil=Math.min(parkBoxCapacity,Math.max(0,Math.ceil(designMass(4,PARK.quake*first)+offset/4-dry)))
   Object.assign(t,parkBill(w,t))
  }
  const rated=parkRated(cell,w.winter?.assumptions.pv)
  t.margin=parkStatus(w,t).margin
  q.margin=Math.min(q.margin,t.margin);q.rated+=rated;q.loss+=parkLoss(rated,t.metres)
  q.err||=t.err;q.soil+=t.targetSoil
  for(const k of ['kg','trips','seconds'])q[k]+=t[k]
  for(const [k,n] of Object.entries(t.parts))parts[k]=(parts[k]||0)+n
  units.push(t);prior.push({...t,foundation:true})
 }
 q.now=parkSnapshot(w,units,w.sun).net
 return q
}


// Exact union in a 12 by 20 m receiver. Sweep the few x edges that
// actually overlap it. Clip vertically to a terrain sample band only when
// the three samples differ, so even a thin crescent survives.
function union(boxes,lo,hi){
 if(!boxes.length)return 0
 if(boxes.length===1){
  const [l,r,b,t]=boxes[0]
  return (r-l)*Math.max(0,Math.min(hi,t)-Math.max(lo,b))
 }
 const xs=[]
 for(const [x,y] of boxes)xs.push(x,y)
 xs.sort((a,b)=>a-b);boxes.sort((a,b)=>a[2]-b[2])
 let area=0
 for(let i=1;i<xs.length;i++){
  const x=xs[i-1],next=xs[i]
  if(x===next)continue
  let end=lo
  for(const [l,r,b,t] of boxes)if(l<=x&&r>x&&t>end){
   area+=(next-x)*Math.max(0,Math.min(hi,t)-Math.max(b,end))
   end=t
   if(end>=hi)break
  }
 }
 return area
}
function clip(boxes,x,r,lo,hi){
 if(x-r>=6||x+r<=-6||hi<=10||lo>=30)return
 boxes.push([Math.max(-6,x-r),Math.min(6,x+r),Math.max(10,lo),Math.min(30,hi)])
}
function projected(towers,a,b){
 return towers.map(t=>{
  const x=t.x+20*(t.tiltX||0),y=t.y+20*(t.tiltY||0)
  return {u:x*b-y*a,d:x*a+y*b+1.2,z:t.baseZ??t.z??0,rows:panelSections(t)}
 })
}
function mutualBoxes(p,all,slope){
 const boxes=[]
 for(const f of all){
  if(!f.rows.length)continue
  const v=f.u-p.u
  if(v<=-12||v>=12||f.d<=p.d)continue
  const dz=f.z-p.z-(f.d-p.d)*slope
  for(const [mid,r,lo,hi] of f.rows)clip(boxes,v+mid,r,dz+lo,dz+hi)
 }
 return boxes
}
export function parkFractions(units,az,el=1.5*rad){
 const row=projected(units,Math.sin(az),Math.cos(az))
 return row.map(p=>1-union(mutualBoxes(p,row,Math.tan(el)),10,30)/240)
}
function sceneBoxes(w){
 const boxes=[...(buildingBoxes(w)||[])]
 // Opaque plant, visiting landers, old tracking towers and occupied frames.
 boxes.push([-9.6,-1.5,0,-.5,1.5,3.51])
 for(const c of standing(w))boxes.push([c.x-.5,c.y-.5,c.z-c.h,c.x+.5,c.y+.5,c.z+(c.k?1:0)])
 for(const t of w.winter?.towers||[])if(t.ready){
  const z=ground(t.x,t.y,w)+t.height+1.94
  boxes.push([t.x-1.5,t.y-1.5,z-1,t.x+1.5,t.y+1.5,z+1])
 }
 for(const p of w.landers){
  const z=ground(p.x,p.y,w),r=1.6*SUPPLY[p.tier].scale
  boxes.push([p.x-r,p.y-r,z,p.x+r,p.y+r,z+2*r])
 }
 return boxes
}
function obstacles(boxes,a,b,slope){
 const list=[]
 for(const [x,y,z,X,Y,Z] of boxes){
  const u=(x+X)/2,v=(y+Y)/2,h=(Math.abs(a)*(X-x)+Math.abs(b)*(Y-y))/2
  list.push({u:b*u-a*v,d:a*u+b*v,r:(Math.abs(b)*(X-x)+Math.abs(a)*(Y-y))/2,h,
   lo:z-h*Math.abs(slope),hi:Z+h*Math.abs(slope)})
 }
 return list
}
const bands=[10+10/3,20,30-10/3]
function lightAt(t,p,row,objects,sun,read){
 const slope=Math.tan(sun.el)
 let visible=0,mutual=0,other=0
 const lights=read(t,sun)
 const terrain=1-(lights[0]+lights[1]+lights[2])/3
 if(terrain===1)return {light:0,terrain,mutual,other}
 const same=lights[0]===lights[1]&&lights[1]===lights[2]
 const masks=mutualBoxes(p,row,slope)
 let combined
 for(const f of objects){
  if(f.d+f.h<=p.d||Math.abs(f.u-p.u)>=6+f.r)continue
  const dz=-p.z-(f.d-p.d)*slope
  if(f.hi+dz<=10||f.lo+dz>=30)continue
  clip(combined??=masks.slice(),f.u-p.u,f.r,f.lo+dz,f.hi+dz)
 }
 for(let j=0,n=same?1:3;j<n;j++){
  const lo=10+20*j/n,hi=10+20*(j+1)/n
  const shade=union(masks,lo,hi),all=combined?union(combined,lo,hi):shade
  mutual+=lights[j]*shade/240;other+=lights[j]*(all-shade)/240
  visible+=lights[j]*(240/n-all)/240
 }
 const tx=t.tiltX||0,ty=t.tiltY||0
 const incidence=Math.cos(sun.el+Math.atan(tx*Math.sin(sun.az)+ty*Math.cos(sun.az)))
 return {light:visible*clamp(incidence),terrain,mutual,other}
}
const direct=w=>(t,s)=>bands.map(z=>terrainLight(s,t.x,t.y,t.baseZ+z,w))
const occluding=t=>!t.fallen&&(t.ready||t.panels)
function sample(units,all,boxes,sun,read){
 const a=Math.sin(sun.az),b=Math.cos(sun.az),row=projected(all,a,b)
 const objects=obstacles(boxes,a,b,Math.tan(sun.el))
 return units.map((t,i)=>lightAt(t,row[i],row,objects,sun,read))
}
const cache=new WeakMap()
export function parkLights(w,sun){
 const units=w.park.units
 const az=Math.round((sun.az??Math.atan2(sun.x??0,sun.y??1))*1e4),el=Math.round((sun.el??Math.asin(sun.z??0))*1e5)
 const rooms=habitatProfile(w),old=cache.get(w.park)
 if(old&&old.az===az&&old.el===el&&old.rev===w.rev&&old.terrain===w.terrain.rev&&
    old.rooms===rooms&&old.items.length===units.length&&old.beam===(sun.az==null?sun.vis:null)&&
    units.every((t,i)=>{
     const u=old.items[i]
     return u.x===t.x&&u.y===t.y&&u.ready===t.ready&&u.panels===t.panels&&u.fallen===t.fallen&&
      u.baseZ===t.baseZ&&u.tiltX===t.tiltX&&u.tiltY===t.tiltY
    }))return old.data
 const heading={az:az/1e4,el:el/1e5}
 const data=sample(units,units.map(t=>occluding(t)?t:{...t,panels:0}),sceneBoxes(w),heading,
  sun.az==null?()=>[sun.vis,sun.vis,sun.vis]:direct(w))
 cache.set(w.park,{az,el,rooms,rev:w.rev,terrain:w.terrain.rev,beam:sun.az==null?sun.vis:null,data,
  items:units.map(({x,y,ready,panels,fallen,baseZ,tiltX,tiltY})=>({x,y,ready,panels,fallen,baseZ,tiltX,tiltY}))})
 return data
}
const existing=(w,units)=>[...units,...(w.park?.units||[]).filter(t=>occluding(t)&&!units.some(p=>p.id===t.id))]
function prediction(w,units,all,boxes,sun,read){
 let net=0,terrain=0,mutual=0,other=0,rated=0
 const s=sample(units,all,boxes,sun,read)
 for(let i=0;i<s.length;i++){
  const t=units[i],p=parkRated(t.cell,w.winter.assumptions.pv),kw=Math.max(0,p*s[i].light-PARK.drive)
  rated+=p;net+=kw-parkLoss(kw,t.metres)
  terrain+=s[i].terrain*p;mutual+=s[i].mutual*p;other+=s[i].other*p
 }
 return {net,terrain:terrain/rated,mutual:mutual/rated,other:other/rated}
}
export const parkSnapshot=(w,units,sun)=>prediction(w,units,existing(w,units),sceneBoxes(w),sun,direct(w))

// Reuse angular profiles over successive lunations. The live solver always
// uses the native half-degree skyline, even for the three separate heights.
const annualCache=new WeakMap()
function annualLight(w,units){
 let table=annualCache.get(w.terrain)
 if(!table||table.rev!==w.terrain.rev){
  table={rev:w.terrain.rev,sites:new Map()}
  annualCache.set(w.terrain,table)
 }
 const count=72,step=2*Math.PI/count,profiles=new Map()
 for(const t of units){
  const key=[t.x,t.y,t.baseZ].join()
  let profile=table.sites.get(key)
  if(!profile){
   profile=Array.from({length:count},(_,i)=>bands.map(z=>horizon(t.x,t.y,t.baseZ+z,i*step,w)))
   if(table.sites.size>=512)table.sites.delete(table.sites.keys().next().value)
   table.sites.set(key,profile)
  }
  profiles.set(t,profile)
 }
 return (t,sun)=>{
  const q=(sun.az/step+count)%count,i=Math.floor(q),v=q-i,P=profiles.get(t),a=P[i],b=P[(i+1)%count]
  return [0,1,2].map(k=>discFraction(sun.el,a[k]*(1-v)+b[k]*v))
 }
}
export function parkYear(w,units){
 const all=existing(w,units),boxes=sceneBoxes(w),read=annualLight(w,units)
 const at=sun=>prediction(w,units,all,boxes,sun,read)
 const curve=Array.from({length:180},(_,i)=>at({az:i*2*rad,el:1.5*rad}).net)
 let mean=0,worst=Infinity,day=0,terrain=0,mutual=0,other=0,n=0
 for(let d=0;d<MOON.year/86400;d++){
  let daily=0,hours=0
  for(let h=0;h<24&&d*86400+h*3600<MOON.year;h+=3){
   const p=at(sky(w.t+d*86400+(h+1.5)*3600,undefined,w))
   daily+=p.net;hours++;n++
   terrain+=p.terrain;mutual+=p.mutual;other+=p.other
  }
  mean+=daily
  if(hours===8&&daily/hours<worst){worst=daily/hours;day=d+1}
 }
 return {mean:mean/n,worst,day,terrain:terrain/n,mutual:mutual/n,other:other/n,curve}
}
