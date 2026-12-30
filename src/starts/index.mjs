import {restorePower} from '../sim.mjs'
import {surveyTrial} from '../mapping-trial.mjs'
import advanced,{day as advancedDay} from './advanced.mjs'
import ready,{day as readyDay} from './ready.mjs'
import arrival,{day as arrivalDay} from './arrival.mjs'
import direct,{day as directDay} from './direct.mjs'
import workshop,{day as workshopDay} from './workshop.mjs'
import moonwalk,{day as moonwalkDay} from './moonwalk.mjs'
import factory from './challenge/factory.mjs'
import collector from './challenge/collector.mjs'
import tie from './challenge/tie.mjs'
import electrolysis from './challenge/electrolysis.mjs'
import guestPad from './challenge/guestPad.mjs'
import mirror from './challenge/mirror.mjs'
import night from './challenge/night.mjs'
import caught from './challenge/caught.mjs'
import rooms from './challenge/rooms.mjs'

// The embedded JSON is decompressed only after the player chooses a start.
// Always pass through the same migration as an old local save.
const payloads={advanced,ready,arrival,direct,workshop,moonwalk}
// Bases in the middle of the work, one for each problem (challenge-list.mjs).
const positions={factory,collector,tie,electrolysis,guestPad,mirror,night,caught,rooms}
export const starts=[{id:'advanced',day:advancedDay},{id:'ready',day:readyDay}]
// A trial shows one feature. It starts without replacing the saved mission.
export const trials=[{id:'moonwalk',day:moonwalkDay},{id:'workshop',day:workshopDay},{id:'survey',day:0}]
export const arrivals=[{id:'arrival',day:arrivalDay},{id:'direct',day:directDay}]
export const startWorld=async(id='advanced')=>id==='survey'?surveyTrial():unpack(payloads,id)
export const positionWorld=id=>unpack(positions,id)
async function unpack(list,id){
 if(!Object.hasOwn(list,id))throw Error('Unknown starting world')
 const binary=atob(list[id])
 const bytes=new Uint8Array(binary.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return restorePower(await new Response(stream).json())
}
