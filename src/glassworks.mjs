// Temperature programme for a weighed, closed glass charge. The furnace is
// separate from the iron bath but shares the transfer arm and cooling panel.
import {SIGMA} from './physics.mjs'

export const GLASS={room:300,hot:1673,draw:1473,anneal:873,cp:1300,grade:.84,
 nozzle:8,crucible:12,heater:4,quench:2.5}
const {room,hot,draw,anneal,cp,heater,quench}=GLASS
export const transmission=(fe,ti,mm=1)=>.92*Math.exp(-(.15*fe+.09*ti)*mm)
export const glassLoss=T=>Math.max(0,SIGMA*.002*(T**4-room**4)/1000)
export const annealing=mm=>({seconds:600+30*mm**2,kw:.1+glassLoss(anneal)})
// Segregate Fe/Ti-rich crystals during the clear-sheet batch. The removed
// oxides, including their oxygen, must fit into the weighed discard.
export function clarify(kg,Fe,Ti){
 const fe=kg?Fe*20/kg:0,ti=kg?Ti*20/kg:0
 const rejects=.95*(fe*72/56+ti*80/48)
 const light=transmission(.05*fe*100/15,.05*ti*100/15)
 return {light,rejects,clear:rejects<=5&&light>=GLASS.grade}
}

// Each ramp has an explicit enthalpy at both ends. Negative retention is
// heat carried by the charge to the panel, in addition to circulation work.
export function glassPlan(kg,mm){
 const capacity=kg*cp
 const ramp=(stage,from,to,kw,J,heat=0)=>({stage,from,to,capacity,kw,J,heat,chemical:0,
  retained:capacity*(to-from)/J})
 const cool=(stage,from,to)=>ramp(stage,from,to,.3,capacity*(from-to)*.3/quench)
 const T=mm?anneal:draw
 return [
  ramp('vitrify',room,hot,heater,capacity*(hot-room)/.8,.8),
  cool('form',hot,T),
  mm?ramp('anneal',T,T,.1,100*annealing(mm).seconds):
   ramp('draw',T,T,1,kg*1e6),
  cool('cool',T,room)
 ]
}
export const glassSetpoint=(step,p)=>step.from+(step.to-step.from)*p

// An interrupted batch loses heat even with its circuit open. On resumption
// the heaters must restore the prescribed enthalpy before motion continues.
export function glassDemand(m,work){
 const step=m.job?.steps[m.job.index]
 if(!step?.capacity)return null
 const loss=glassLoss(m.glassT)
 const deficit=Math.max(0,(glassSetpoint(step,m.job.p)-m.glassT)*step.capacity)
 const reheat=deficit>1e-5
 const kw=work?loss+(reheat?Math.min(heater,deficit*30/1000):0):0
 return {kw,loss,deficit,reheat}
}
