import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {restorePower} from '../src/sim.mjs'

// Exact gzip payload of the former title's advanced start, before
// migration. Each test gets its own world through the normal save reader.
export function advanced33(restore=restorePower){
 const bytes=readFileSync(new URL('./advanced33.json.gz',import.meta.url))
 return restore(JSON.parse(gunzipSync(bytes)))
}
