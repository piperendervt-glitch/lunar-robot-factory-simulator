// One embedded bundle serves both simulation and disposable forecast workers.
import {RYUGU_BYTES} from './ryugu-data.mjs'
import {LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES} from './lola-data.mjs'
const data={LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES,RYUGU_BYTES}
export const withTerrain=source=>source.replace(/__LRFS_([A-Z_]+)__/g,(_,name)=>data[name])
export const workerSource=typeof __SIM_WORKER__==='undefined'?null:withTerrain(__SIM_WORKER__)
