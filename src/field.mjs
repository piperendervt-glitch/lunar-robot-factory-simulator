import {initEarth} from './earth.mjs'

export const waypointNote=D=>D('The rover stops at the destination with its load on board.','指定した場所に着くと、砂を積んだまま停止します。')
export function fieldLaunch(w){
 w.fieldControl=true
 w.free=true
 for(const r of w.rovers.slice(1))r.standby=true
 if(w.equipment.sieve)w.policy.sieve={rank:1,when:'off'}
 if(w.downlink)initEarth(w)
 return w
}
