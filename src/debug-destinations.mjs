import {targets} from './debug-target.mjs'
import {nearWarp,warpPlaces} from './debug-warp.mjs'

// Both lists use the same object IDs and numbering as the placards.
export function destinations(w,ja){
 return warpPlaces(w).map(p=>{
  const {kind,id}=p
  const suffix=id==='onboard'?(ja?'（船内）':' (onboard)'):
   kind===id?'':' '+(Number.isInteger(id)&&['rover','builder','lander'].includes(kind)?id+1:id)
  return {...p,name:targets[kind][ja?0:1]+suffix}
 })
}

export function warpDestination(w,point,ja){
 const site=nearWarp(w,point)
 if(!site)return {error:ja?'近くに立てる場所がありません':'No safe footing nearby.'}
 return {site,angle:Math.atan2(site.x-point.x,point.y-site.y)}
}
