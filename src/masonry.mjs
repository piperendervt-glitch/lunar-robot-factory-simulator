// Material issued to the furnace includes the feet, running surface, lugs
// and a pair of ceramic keys for each usable face. No onboard actuator.
import {MOON,clamp} from './physics.mjs'
import {ARM_SPEED} from './realism.mjs'
import {PLANT} from './power.mjs'

export const shapes={
 frame:{base:14,perM:16,ja:'中空フレーム',en:'Open frame'},
 block:{base:40,perM:132,ja:'厚肉ブロック',en:'Thick block'},
 column:{base:20,perM:44,ja:'柱',en:'Column'},
 lintel:{base:32,perM:20,ja:'短まぐさ',en:'Lintel'},
 arch:{base:40,perM:48,ja:'迫石アーチ',en:'Voussoir arch'},
 corbel:{base:24,perM:54,ja:'持ち送り',en:'Corbel'},
 slab:{base:48,perM:16,ja:'舗装板',en:'Paving slab'},
 buttress:{base:28,perM:88,ja:'控え壁',en:'Buttress'}
}
export const TIE={mass:3,preload:3000,area:2*Math.PI*.005**2,yield:210e6}
export const JOINT={clamp:1500,limit:800,stroke:.06,key:.045,taper:.1,friction:.3}
export function ceramicMass(shape,h){
 const {base,perM}=shapes[shape]
 return base+perM*h
}
export const memberMass=c=>(c.metal?10:ceramicMass(c.shape||'frame',c.h))+(c.tie?TIE.mass:0)

// Two independent tolerance errors per production batch. Only reserving
// a print advances the batch, so looking at the preview never rerolls it.
export function clearance(seed,batch){
 let x=(seed+Math.imul(batch,0x9e3779b9))>>>0
 const sample=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)+.5)/4294967296
 return .002+.003*(sample()-sample())
}

// The rail clamp takes the reaction. Each key is driven separately.
// Torque is converted to tangential hand force by a 50 mm socket lever.
export function fitting(mass,count,tie,gap=.002,unitSeconds=20){
 const {limit,stroke,key,taper,friction}=JOINT
 const insert=mass*MOON.g+2e6*Math.max(0,-gap)
 const loose=gap>key*taper
 const drive=loose?0:JOINT.clamp/2*(taper+friction)/(1-taper*friction)
 const lever=.05,circumference=2*Math.PI*lever
 const tighten=tie?TIE.preload/2*.002/(circumference*.25):0
 const jam=Math.max(insert,drive,tighten)>limit
 const seat=stroke/ARM_SPEED
 const hammer=2*count*(.24/ARM_SPEED+key/(ARM_SPEED/2))
 const torque=tie?2*2*circumference/ARM_SPEED:0
 const seconds=seat+hammer+torque
 return {clearance:gap,insert,drive,tighten,limit,loose,jam,count,seconds,
  seat:seat/unitSeconds,hammer:hammer/unitSeconds,units:seconds/unitSeconds}
}

// q is measured in the builder's animation units. Clamp all three
// strokes so the renderer can sample before pickup and after release.
export function fitProgress(j){
 const f=j.fit
 if(!f)return {insert:0,drive:0,tighten:0}
 const elapsed=j.fixed?f.units:j.phase==='lock'?j.q-PLANT.place:0
 return {insert:clamp(elapsed/f.seat),drive:clamp((elapsed-f.seat)/f.hammer),
  tighten:f.tighten?clamp((elapsed-f.seat-f.hammer)/(f.units-f.seat-f.hammer)):0}
}
