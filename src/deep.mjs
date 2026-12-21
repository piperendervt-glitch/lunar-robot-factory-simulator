// One 2 m bay. Depth is rock/soil OVER the crown, not the invert.
// SI except kPa, mm, MPa, kW, kWh. See MODEL.md for assumed parameters.
import {clamp,MOON,SOIL} from './physics.mjs'
import {LUNAR_IRON} from './structure.mjs'
import {ground} from './terrain.mjs'
import {composition,cutOre} from './geology.mjs'
import {draw} from './incidents.mjs'
import {membrane,heatRejection,HAB_DAY} from './habitat-physics.mjs'

export const crown=2.8,proofRatio=1.25,proofSeconds=600
export const plateKg=(area,mm)=>area*mm*LUNAR_IRON.density/1000
export const skinArea=kind=>kind==='pod'?20:15
export const attenuation=z=>Math.exp(-z/.06)
export const rockK=(skin,depth,mean)=>mean+(skin-mean)*attenuation(depth)
export const ductility=(K,si=7.5)=>.25+.75*clamp((K-(200+4*(si-7.5)))/60)
export const weldLimit=(strength,defect,K,si)=>strength*.8*(1-defect)*ductility(K,si)
export const seamRate=(shell,defect=0)=>((shell==='iron'?.0005:shell==='glass'?.001: .002)+.12*Math.max(0,defect-.18))/HAB_DAY
export function vessel(h,kpa=h.pressure,K=h.kelvin){
 const radius=h.kind==='pod'?.96:.925
 const load=membrane(kpa,radius,h.mm)
 const strength=h.shell==='glass'?2:weldLimit(h.strength??120,h.defect??.1,K,h.si)
 return {hoop:load.hoop,axial:load.axial,stress:load.stress,strength,margin:strength-load.stress}
}
export function weldLot(w,h){
 const u=draw(w.seed,'plate',h.id),v=draw(w.seed,'seam',h.id)
 h.strength=w.realism.scatter?60*4**u:120
 h.defect=w.realism.scatter?.3*v*v:.08
 h.seam=seamRate(h.shell,h.defect)
}
export function rejection(K,surface,depth,area){
 // Heat has to cross both a finite-conductance riser and a sky radiator.
 return Math.min(heatRejection(K,surface,area),Math.max(0,K-245)*20/(1+depth/5))
}
export function digging(method,depth,hard=1,shaft=false){
 const back=method==='cut'?4*depth*SOIL.rho:0
 const spoil=(4*crown+(method==='adit'?depth*(shaft?1:.09):0))*SOIL.rho
 const kg=spoil+back
 const Jkg=(method==='cut'?4000:12000)*hard+MOON.g*(depth+crown/2)/.5
 const energy=kg*Jkg/3.6e6,wear=kg*hard/50000
 return {kg,spoil,back,Jkg,energy,wear,seconds:energy*900,fillSeconds:back*.25}
}
export const roofStress=depth=>SOIL.rho*MOON.g*depth*1.5/1000
export const capacity=(fe,fractures,support)=>Math.max(.2,1.2*(fe-12)+10*(1-fractures))+(support?16:0)
const block=(x,y)=>Math.floor(x/4)+Math.imul(Math.floor(y/4),4096)
export function rock(w,p){
 const {x,y,depth,support}=p
 const {fe}=composition(w,x,y,depth+1)
 const joint=draw(w.seed,'joint',block(x,y))
 return {bearing:capacity(fe,joint,support),hard:1.5-.6*joint,fe}
}
// No seed in a forecast. A spectrum constrains chemistry only, never
// the discontinuities of neighbouring rock. A borehole samples one bay.
export function groundReport(w,p){
 const trial=w.bores?.find(a=>a.x===p.x&&a.y===p.y)
 const hit=w.impacts?.find(a=>Math.hypot(a.x-p.x,a.y-p.y)<6&&a.observation?.layers?.at(-1)?.from>=.149)
 const sample=hit?.observation.layers.at(-1).fe
 const extra=p.support?16:0
 const lo=trial?trial.bearing+extra:capacity(sample?sample.value-sample.error-3:13.5,1,p.support)
 const hi=trial?lo:capacity(sample?sample.value+sample.error+3:16.5,0,p.support)
 return {lo,hi,load:roofStress(p.depth),source:trial?'trial':sample?'impact':'unknown',hard:trial?.hard}
}
export function deepPlan(w,p,adjacent){
 const {shell,kind,x,y,method,use='home',support=false,insulated=false}=p
 if(!['iron','glass'].includes(shell)||!['home','store','refuge','shop'].includes(use)||
    ![support,insulated].every(b=>typeof b==='boolean')||kind!=='pod'&&use!=='home'||
    !method&&(shell==='glass'||use==='store')||method&&!['cut','adit'].includes(method))return {err:'invalid'}
 const mm=shell==='iron'?p.mm??1.5:60
 if(shell==='iron'&&![1,1.5,2].includes(mm))return {err:'invalid'}
 const surface=ground(x,y,w)
 const z0=surface-crown-(p.depth??2)
 const parent=adjacent.find(a=>a.method===method&&!a.broken)
 const z=method?(parent?.z??z0):p.z
 const depth=method?surface-z-crown:0
 let entryFace
 let err=''
 if(method){
  const adit=method==='adit'
  if(!Number.isFinite(p.depth??2)||!w.terrain.estimated&&(depth<.25-1e-8||depth>(adit?6:2.5)+1e-8))err='range'
  if(adit&&!parent){
   if(kind!=='lock')err='portal'
   else if(!w.terrain.estimated){
    const dx=p.rot%2?0:2,dy=dx?0:2
    const rise=ground(x+dx,y+dy,w)-ground(x-dx,y-dy,w)
    if(Math.abs(rise)<.12)err='slope'
    entryFace=p.rot%2+(rise>0?2:0)
   }
  }
  if(adit&&parent?.kind==='lock'&&!w.terrain.estimated&&surface<parent.surface)err='slope'
  if(adit&&adjacent.some(a=>a.method===method&&a.pressure>1))err='vent'
 }
 const si=w.metal.steelSi?.plate??7.5
 return {shell,mm,si,use,...(entryFace!=null?{entryFace}:{}),...(method?{method,support,depth,surface,z,entry:parent?.entry||parent?.id||0}:{}),insulated,err}
}
export function shellParts(h,parts){
 delete parts.earthPod;delete parts.earthTunnel
 parts.seal=2
 if(h.shell==='iron')parts.plate+=plateKg(skinArea(h.kind),h.mm)
 else{
  parts.darkGlass=3
  parts.feed+=Math.round(2200*skinArea(h.kind)*h.mm/1000)
 }
 if(h.insulated)parts.insulation=2
 if(h.method){
  parts.earthBorer=1
  parts.radiator=(parts.radiator||0)+1
  parts.feed+=h.method==='cut'||h.support?120:24
 }
 if(h.use==='shop'){parts.seal+=2;parts.tool=1;parts.plate+=4}
}
export const oreAt=(w,p)=>({fe:cutOre(w,p.x,p.y,p.depth,p.depth+crown,'fe'),ore:cutOre(w,p.x,p.y,p.depth,p.depth+crown)})
