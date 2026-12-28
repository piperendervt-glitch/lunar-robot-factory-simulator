// Puts the chosen difficulty on a world that is already under way. A normal
// mission chooses its realism before launch and keeps it. A challenge starts
// from a base that was built earlier, so the same choice is applied here, once,
// before the first tick the player sees.
import {rates} from './power.mjs'
import {features,realism} from './realism.mjs'
import {economy,multipliers} from './economy.mjs'
import {newReliability} from './reliability.mjs'
import {initRadio} from './radio.mjs'
import {initTeleop} from './teleop.mjs'
import {touch} from './frame-links.mjs'
import {interfaces} from './sim.mjs'
import {strengthFactor} from './structure.mjs'

// Where the reactor stands is part of the position: a save with the reactor
// in the lander cannot be turned into one with a cable of 500 m, or back.
export const fixed=['remote']
// The difficulty as it will really apply to this world.
export function settingsFor(w,wish={}){
 const flags=realism(wish.preset,wish)
 for(const k of fixed)flags[k]=!!w.realism[k]
 return flags
}
// Intro frames hold by a rated joint and keep no list of keys. Where member
// stress counts, the same frames are keyed to every face they touch, in the
// order in which they were built, at the temperature of this moment.
function key(w){
 const built=[]
 for(const c of [...w.cells].sort((a,b)=>a.id-b.id)){
  const a=built.find(b=>touch(c,b))
  if(a&&!c.links){
   const dir=a.x!==c.x?0:a.y!==c.y?2:4
   Object.assign(c,interfaces({cells:built},c,a,dir),{shape:'frame',tie:false,loose:false,reference:w.temp,
    factor:w.realism.scatter?strengthFactor(w.seed,c.id):1})
  }
  built.push(c)
 }
}
// `funds` is the money of the position at the prices of Standard.
export function retune(w,wish,funds=w.credits){
 const old=w.realism,flags=settingsFor(w,wish)
 const tariff=economy(flags)
 w.realism=flags
 w.economy=tariff
 w.credits=funds*multipliers(flags.multipliers).budget
 w.accounts.adjusted=tariff.adjusted
 // Parts are taken as freshly serviced. Wear counts from here on.
 if(Object.keys(features).some(k=>old[k]!==flags[k])){
  delete w.health;delete w.exposure
  newReliability(w)
 }
 delete w.radio;delete w.downlink;delete w.uplink
 // A base this far along rents its relay already. Without one the Earth stays
 // below the horizon for half of every month and nothing could be ordered.
 if(flags.radio)w.radio={...initRadio(w),owned:true}
 if(flags.structure&&!old.structure)key(w)
 if(old.structure!==flags.structure){w.members=[];w.stress=0}
 w.span=null;w.rev++
 const bus=rates(w)
 for(const key of ['gen','draw','cap','grid','rejection'])w[key]=bus[key]
 initTeleop(w)
 return w
}
