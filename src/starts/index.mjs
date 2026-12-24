import {restorePower} from '../sim.mjs'
import advanced,{day as advancedDay} from './advanced.mjs'
import ready,{day as readyDay} from './ready.mjs'
import arrival,{day as arrivalDay} from './arrival.mjs'
import direct,{day as directDay} from './direct.mjs'
import workshop,{day as workshopDay} from './workshop.mjs'
import moonwalk,{day as moonwalkDay} from './moonwalk.mjs'

// The embedded JSON is decompressed only after the player chooses a start.
// Always pass through the same migration as an old local save.
const payloads={advanced,ready,arrival,direct,workshop,moonwalk}
export const starts=[{id:'advanced',day:advancedDay},{id:'ready',day:readyDay}]
// A trial shows one feature. It starts without replacing the saved mission.
export const trials=[{id:'moonwalk',day:moonwalkDay},{id:'workshop',day:workshopDay}]
export const arrivals=[{id:'arrival',day:arrivalDay},{id:'direct',day:directDay}]
export async function startWorld(id='advanced'){
 if(!Object.hasOwn(payloads,id))throw Error('Unknown starting world')
 const binary=atob(payloads[id])
 const bytes=new Uint8Array(binary.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return restorePower(await new Response(stream).json())
}
