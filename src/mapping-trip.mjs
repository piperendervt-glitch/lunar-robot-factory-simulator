import {plan,tripEstimate} from './sim.mjs'
import {routeKnown} from './atlas-route.mjs'

// Trace the route once. Both the worker and its fallback must price and
// count the same detours, including the last leg to the chosen point.
export function mapTrip(w,r,p){
 if(!r||!p||w.terrain.estimated||!w.terrain.rough)return tripEstimate(w,r,p)
 const path=plan(w,r,p),estimate=tripEstimate(w,r,p,path)
 if(!path||!estimate)return estimate
 return {...estimate,unknown:routeKnown(w,[r,...path,p]).unknown}
}
