// The date at which a visitor looks at the projected base. It moves the
// Sun, the Earth, the stars, the power towers and one dish. The site was
// graded and built for plan.utc and stays as it is. Nothing here reaches
// the simulation or a saved mission.
import {Matrix3} from 'three'
import {plan,futureGround} from './future-plan.mjs'
import {lunarSky} from './future-sky.mjs'
import {regionalElevation} from './lola.mjs'
import {MOON,SUN_RADIUS} from './physics.mjs'

const {PI,cos,sin,sqrt,asin,atan2,max,min,hypot}=Math
export const range=[Date.UTC(2020,0,1),Date.UTC(2099,11,31,23)]
const seen={utc:null}
export const seenUtc=()=>seen.utc||plan.utc
// The day of the ride: the Earth 60 % lit in the east-south-east, the Sun
// low in the south-south-west and clear of every ridge along the course.
export const rideDay='2038-05-11T06:00:00Z'
export const setSeen=utc=>{seen.utc=utc&&utc!==plan.utc?utc:null}
// Skyline of the surveyed terrain from the middle of the base, 3 m above
// the soil and past what the shadow maps cover: the highest elevation angle along one azimuth, out to 40 km.
// az counts from north towards east, as in lunarSky.
const middle={x:620,y:-2080}
export function skyline(az,{x,y}=middle){
 const dx=sin(az),dy=cos(az),z=futureGround(x,y)+3
 let best=-PI/2
 for(let d=400;d<40000;d*=1.025){
  const a=x+dx*d,b=y+dy*d,h=d<600?futureGround(a,b):regionalElevation(a,b)
  best=max(best,atan2(h-z-d*d/(2*MOON.radius),d))
 }
 return best
}
// Share of the solar disc above a level edge.
export function discAbove(el,edge){
 const s=(el-edge)/SUN_RADIUS
 return s<=-1?0:s>=1?1:.5+(asin(s)+s*sqrt(1-s*s))/PI
}
export function daylightAt(utc){
 const sky=lunarSky(utc)
 if(utc===plan.utc)return {sky,lit:1,edge:0,direction:[sky.x,sky.y,sky.z]}
 // sky.az is the bearing of (x, y) itself.
 const edge=skyline(atan2(sky.x,sky.y)),lit=discAbove(sky.el,edge)
 // The light geometry needs a ray that comes down. With the Sun set it
 // carries no light, so its height may be anything small.
 const z=max(sky.z,.006),k=sqrt(1-z*z)/hypot(sky.x,sky.y)
 return {sky,lit,edge,direction:[sky.x*k,sky.y*k,z]}
}
// From local axes to the turning Earth: +x at 0° longitude, +z north.
export function earthSpin(rotation,utc){
 const days=(Date.parse(utc)-Date.UTC(2000,0,1,12))/86400000
 const a=(280.46061837+360.98564736629*days)%360*PI/180
 return new Matrix3().set(cos(a),sin(a),0,-sin(a),cos(a),0,0,0,1).multiply(rotation.clone().invert())
}
// For the card of the photo mode, before anything is rebuilt.
export function forecast(utc){
 const {sky,lit,edge}=daylightAt(utc),deg=180/PI
 return {sun:{el:sky.el*deg,az:(atan2(sky.x,sky.y)*deg+360)%360,lit,edge:edge*deg},
  earth:{el:sky.earthEl*deg,az:(atan2(sky.earthDir[0],sky.earthDir[1])*deg+360)%360,phase:sky.earth,
   up:sky.earthEl>skyline(atan2(sky.earthDir[0],sky.earthDir[1]))-sky.earthSine}}
}
