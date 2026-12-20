// An order carries only the selected hardware. Derived quantities never travel
// in a command or save. SI throughout except stored energy (kWh) and trip Wh.
import {MOON,SOLAR,wheel,BLOCK,heater} from './physics.mjs'
import {cameraRate,LAMP_WATTS} from './lighting.mjs'

export const PACK_WH_KG=200
export const CHARGE_EFF=.9,DISCHARGE_EFF=.95,CELL_EFF=.30
const sizes={
 small:{scale:.875,limit:150,kit:45,frame:39,volume:.9},
 medium:{scale:1,limit:200,kit:60,frame:50,volume:1.2},
 large:{scale:1.125,limit:300,kit:85,frame:65,volume:1.6}
}
export function roverSpec(input){
 const s=input||{}
 const choice=(k,values,base)=>values.includes(s[k])?s[k]:base
 const size=choice('size',Object.keys(sizes),'medium')
 const mount=choice('mount',['side','top','track','none'],'side')
 return {size,cap:Math.min(sizes[size].limit,choice('cap',[100,150,200,250,300],200)),
  width:choice('width',[0,.4,.6,.8],.6),pack:choice('pack',[.6,1.2,2.4,5.42],1.2),
  mount,panels:mount==='side'?choice('panels',[1,2,3],3):Number(mount!=='none'),
  area:choice('area',[.2,.4,.6],.4),pmax:choice('pmax',[300,500,800],500),
  relay:s.relay!==false,camera:s.camera!==false,lamps:s.lamps!==false,heater:s.heater!==false,arm:s.arm!==false}
}
export const roverPresets={
 near:roverSpec({width:.8,pmax:300,pack:.6}),ice:roverSpec({width:.4,pack:5.42,mount:'track',area:.6}),
 haul:roverSpec({size:'large',width:0,cap:300,pack:.6})
}
const models=new WeakMap()
export function roverModel(spec=defaultDesign){
 if(models.has(spec))return models.get(spec)
 const s=roverSpec(spec)
 const {scale,kit,frame,volume}=sizes[s.size]
 const parts=Math.round(10*(frame+s.cap/20+20*s.width+1000*s.pack/PACK_WH_KG+
  5*s.area*s.panels+(s.mount==='track'?4:0)+s.pmax/50+3*s.relay+
  2*s.camera+Number(s.lamps)+2*s.heater+18*s.arm))/10
 const model={...s,mass:kit+parts,parts,kit,scale,volume,skin:2*scale**2,wheels:6,D:.32*scale,b:.144*scale,
  vmax:1.5*scale,yaw:1.8*scale,scoop:{w:s.width,d:.15,v:.15}}
 if(spec&&typeof spec==='object')models.set(spec,model)
 return model
}
export const vehicle=r=>roverModel(r?.spec)
const defaultDesign=roverSpec()
export const capacity=r=>(r?.spec?.pack??1.2)*(r?.coldPack?.5:1)
export const vehicleMass=r=>r.machine?.mass||vehicle(r).mass
export const controlWatts=m=>60-(m.relay?0:3)-(m.camera?0:5)
export const panelHeight=m=>m.mount==='track'?1.9:m.mount==='top'?1.4:.85
// Inverse of the chassis rotations (yaw, pitch, roll). One rear face or
// two opposing side faces or all three. A backlit face collects nothing.
export function solarWatts(m,sun,a,vis=sun.vis,dust=0,pitch=0,roll=0){
 if(!m.panels||!vis)return 0
 let cosine=1
 if(m.mount!=='track'){
  const ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const f=sun.x*ca+sun.y*sa,l=sun.y*ca-sun.x*sa
  const z=f*sp+sun.z*cp
  const rear=Math.max(0,sun.z*sp-f*cp)
  const side=Math.abs(l*Math.cos(roll)+z*Math.sin(roll))
  cosine=m.mount==='top'?Math.max(0,z*Math.cos(roll)-l*Math.sin(roll)):
   (m.panels===2?0:rear)+(m.panels===1?0:side)
 }
 return SOLAR*CELL_EFF*m.area*cosine*vis*Math.exp(-dust)
}
export const dustDepth=r=>((r.dust?.rear||0)+(r.dust?.front||0))/2
export const trackerWatts=(m,solar)=>m.mount==='track'&&solar>0?Math.min(8,solar):0
export const batteryKW=watts=>watts>=0?watts*CHARGE_EFF/1000:watts/(1000*DISCHARGE_EFF)
// One insulated thermal mass, excluding freight. The survival thermostat
// stays wired to the cells even when the traction breaker is open.
export const RECEIVER=8,SETPOINT=293,PACK_LIMIT=233,BOARD_LIMIT=193
export const heatCapacity=r=>vehicleMass(r)*BLOCK.cp
export const thermalRate=(r,input,loss)=>(input-loss)/heatCapacity(r)
export const heatLeak=(m,surface,inside=SETPOINT,cover=1)=>
 cover*(heater(surface,m.skin,inside)-heater(inside,m.skin,surface))
export function sleepHeat(m,surface,inside=SETPOINT,cover=1){
 if(!m.heater||inside>SETPOINT)return 0
 // Limit the top-up to the energy needed over one weather sample.
 const extra=Math.min(heater(0,m.skin),m.mass*BLOCK.cp*(SETPOINT-inside)/60)
 return Math.max(0,heatLeak(m,surface,inside,cover)+extra)
}
export function parkedHours(m,kwh,surface,solar=0,cover=1,extra=0){
 const deficit=RECEIVER+sleepHeat(m,surface,SETPOINT,cover)+extra+trackerWatts(m,solar)-solar
 return deficit>0?kwh*1000*DISCHARGE_EFF/deficit:Infinity
}
// Steady motion at H = Rc + W tan(theta). A grade quoted here is a
// traction limit at full slip, independent of the pathfinder's grade limit.
export function roadPoint(m,mass,grade,drive=false,soil,eta=.8,rate=m.camera?1:.5){
 const W=mass*MOON.g/Math.hypot(1,grade)/m.wheels
 const contact=wheel(W,1,m.D,m.b,soil),demand=contact.Rc+W*grade
 let lo=0,hi=1
 if(demand>0)for(let i=0;i<18;i++){
  const mid=(lo+hi)/2
  if(wheel(W,mid,m.D,m.b,soil).H<demand)lo=mid
  else hi=mid
 }
 // As in drive(), the camera limits the rim before slip and power are evaluated.
 const rim=rate*Math.min(drive?.18*m.scale:m.vmax,eta*m.pmax/Math.max(60,m.wheels*demand))
 const slip=demand>0?hi:0,speed=rim-slip*Math.max(.15,rim)
 return {rim,slip,speed:Math.max(0,speed),watts:controlWatts(m)+Math.max(0,demand)*m.wheels*rim/eta,
  margin:contact.H-demand,sink:contact.z,pressure:W/(m.b*contact.L)}
}
export function roverPreview(spec,drive=false){
 const m=roverModel(spec),mass=m.mass+m.cap
 const out=roadPoint(m,m.mass,0,drive),back=roadPoint(m,mass,0,drive)
 let lo=0,hi=1
 for(let n=0;n<18;n++){
  const grade=(lo+hi)/2
  if(roadPoint(m,mass,grade,drive).margin>0)lo=grade
  else hi=grade
 }
 const wh=100*(out.watts/out.speed+back.watts/back.speed)/(3600*DISCHARGE_EFF)
 const cold=m.heater?.45*(140-80):0
 // Match linked headlamps and the motion controller on a dark road.
 const shadeRate=m.camera?cameraRate(0,Number(m.lamps)):.5
 const shade=roadPoint(m,mass,0,drive,undefined,.8,shadeRate)
 const usable=m.pack*1000*DISCHARGE_EFF
 const el=Math.PI/90,side=Math.cos(el)/Math.SQRT2
 return {...back,grade:lo,wh,solar:solarWatts(m,{x:-side,y:side,z:Math.sin(el),vis:1},0),
  hours:usable/(shade.watts+cold+(m.lamps?LAMP_WATTS.head:0)),dark:parkedHours(m,m.pack,78)}
}
