// The tour ends on the lookout. From the passenger's own seat, with the
// terrain alone as a screen, the first site, the five which followed, the
// works, the hall, the domes and the terraces are all in sight at once.
import assert from 'node:assert/strict'
import {plan as p,futureGround} from '../src/future-plan.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rideDay} from '../src/future-date.mjs'
const {atan2,cos,hypot,max,min,sin,PI}=Math,deg=180/PI
const seat=s=>{
 const car=suspension(s,false)
 return {...localFrame(car)(...seatedEye(p.car,car,2)),yaw:car.yaw}
}
const eye=seat(p.length)
// Share of the height of one building which clears the ground between.
function shown(eye,x,y,z,height){
 const d=hypot(x-eye.x,y-eye.y),u=(x-eye.x)/d,v=(y-eye.y)/d
 let rise=-Infinity
 for(let r=2;r<d-1;r+=1.5)rise=max(rise,(futureGround(eye.x+u*r,eye.y+v*r)-eye.z)/r)
 const top=(z+height-eye.z)/d,base=(z-eye.z)/d
 return max(0,min(1,(top-max(rise,base))/(top-base)))
}
const view=(q,h=q.height)=>{
 const a=(atan2(q.y-eye.y,q.x-eye.x)-eye.yaw)*deg
 return {share:shown(eye,q.x,q.y,q.z,h),bearing:((a+540)%360+360)%360-180}
}
const seen={hall:view(p.hall),works:view(p.factory)}
p.domes.forEach((q,i)=>seen['dome'+i]=view(q))
p.stages.forEach((q,i)=>seen['site'+(i+1)]=view(q,6))
assert.ok(seen.hall.share>.8&&seen.works.share>.95,JSON.stringify(seen))
for(const [name,q] of Object.entries(seen)){
 if(/dome|site/.test(name))assert.ok(q.share>.95,name+' '+q.share)
 // The visitor sits on the right and turns to the right.
 assert.ok(q.bearing<-60&&q.bearing>-150,name+' '+q.bearing)
}
const terraces=p.terraces.filter(q=>view(q).share>.75).length
const homes=p.homes.filter(q=>view(q).share>.5).length
assert.ok(terraces>=18&&homes>=8,[terraces,homes].join(' '))
// Nearest and furthest corner of the base: a wide view, not a front.
const spread=Object.values(seen).map(q=>q.bearing)
assert.ok(max(...spread)-min(...spread)>50)
// The Earth stands above the same skyline, over the works.
const sky=lunarSky(rideDay),earth=sky.earthDir
const bearing=((atan2(earth.y??earth[1],earth.x??earth[0])-eye.yaw)*deg+540)%360-180
assert.ok(sky.earth>.55&&sky.earth<.7&&sky.earthEl*deg>2)
assert.ok(bearing<-60&&bearing>-150,bearing)

// The first lander stands on its own level floor. Nothing between the
// road and its six pads hides them, at any point of the approach.
const [first]=p.stages,c=cos(first.yaw),s=sin(first.yaw)
for(const [i,q] of p.stages.entries()){
 for(let u=-q.front/2;u<=q.front/2;u+=.5)for(let v=-q.depth/2;v<=q.depth/2;v+=.5){
  const x=q.x+u*cos(q.yaw)-v*sin(q.yaw),y=q.y+u*sin(q.yaw)+v*cos(q.yaw)
  assert.ok(Math.abs(futureGround(x,y)-q.z)<.005,'floor of site '+(i+1))
 }
}
const feet=[]
for(let u=-4;u<=5;u+=1.5)for(let v=-3;v<=2.6;v+=1.4)feet.push([first.x+u*c-v*s,first.y+u*s+v*c])
let approach=0,nearest=Infinity
for(let d=0;d<p.length;d+=2){
 const e=seat(d),r=hypot(first.x-e.x,first.y-e.y)
 // Up to the point where the car has drawn past the site.
 if(r>75||e.x<first.x-8)continue
 nearest=min(nearest,r)
 approach++
 for(const [x,y] of feet)assert.ok(shown(e,x,y,first.z,.3)>.5,[d,x,y].join(' '))
}
assert.ok(approach>30&&nearest<21,[approach,nearest].join(' '))
console.log('PASS the whole base from the lookout, and the first lander from the road',{seen,terraces,homes,bearing,approach,nearest})
