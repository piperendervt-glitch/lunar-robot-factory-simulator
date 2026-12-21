// One embedded bundle serves both simulation and disposable forecast workers.
import {RYUGU_BYTES} from './ryugu-data.mjs'
import {LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES} from './lola-data.mjs'
const data={LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES,RYUGU_BYTES}
export const workerSource=__SIM_WORKER__.replace(/__LRFS_([A-Z_]+)__/g,(_,name)=>data[name])
