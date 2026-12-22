// Writes a saved world in the compact form the game itself uses when the browser's storage is nearly full.
// usage: node tools/promo/slot.mjs <save.json> <out.txt>
import {readFileSync,writeFileSync} from 'node:fs'
import {writeMission} from '../../src/save.mjs'
const data=JSON.parse(readFileSync(process.argv[2],'utf8')),world=data.w??data
let first=true,out
writeMission(value=>{if(first){first=false;const e=Error('full');e.name='QuotaExceededError';throw e}out=value},world)
writeFileSync(process.argv[3],JSON.stringify({v:world.v,data:out}))
