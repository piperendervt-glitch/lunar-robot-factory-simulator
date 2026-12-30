// Pack only time intervals in which some part of a rolling tyre meets
// soil. A seek or a second eye never needs a simulation history or upload.
import {deflateSync} from 'node:zlib'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideCar,rideDuration,traffic} from '../src/future-ride.mjs'
import {drives} from '../src/trial-path.mjs'
import {errandPeriods} from '../src/future-stages.mjs'
import {portCycle,arrivalLead} from '../src/future-flight.mjs'
import {soilFactor,serviceWheels} from '../src/future-wheel-bed.mjs'

const {abs,min,max,ceil}=Math
export function wheelSurvey(){
 const data=[],runs=[]
 function scan(id,period,sample,from,to,hz){
  const rows=[],n=id<5?4:6
  // Include both sides of the join in a periodic clock. Extend each
  // moving interval by the longest flight, even if all wheels stop.
  for(let i=Math.floor(from*hz);i<=ceil(to*hz);i++){
   const row=new Float32Array(n*12)
   let active=false
   function wheel(j,x,y,z,c,s,v,slip,width){
    if(v<.001)return
    // Three independent strips across the tread. The task clocks
    // include reversing and turns in place as well as straight travel.
    let mask=0,soil=0
    for(let k=-1;k<=1;k++){
     const side=k*width/3
     const f=soilFactor(x-s*side,y+c*side)
     if(f>0){mask|=1<<(k+1);soil=max(soil,f)}
    }
    if(!mask)return
    active=true
    const dx=(futureGround(x+.1,y)-futureGround(x-.1,y))*5
    const dy=(futureGround(x,y+.1)-futureGround(x,y-.1))*5
    row.set([x,y,z,v,c,s,slip,width,dx,dy,soil,mask],12*j)
   }
   sample(i/hz,wheel)
   rows.push({i,row,active})
  }
  for(let k=0;k<rows.length;){
   if(!rows[k].active){k++;continue}
   const first=k
   let end=k
   for(;k<rows.length&&k-end<=2*hz;k++)if(rows[k].active)end=k
   let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity
   const offset=data.length/4
   for(let j=first;j<=end;j++){
    const a=rows[j].row
    data.push(...a)
    for(let p=0;p<a.length;p+=12)if(a[p+3]){
     x=min(x,a[p]);y=min(y,a[p+1]);u=max(u,a[p]);v=max(v,a[p+1])
    }
   }
   runs.push({id,period,hz,n,offset,start:(rows[first].i-.5)/hz,end:(rows[end].i+.5)/hz,x,y,u,v})
  }
 }
 function car(p,wheel){
  for(const [j,q] of p.wheels.entries()){
   const slip=min(.29,.06+.34*abs(p.steer)+.44*abs(p.pitch))
   wheel(j,q.x,q.y,futureGround(q.x,q.y),q.c,q.s,p.v,slip,plan.car.tread)
  }
 }
 // The approach is already surveyed at 12.5 cm in grain-lane.bin.
 // Continue with the actual, independently braked clocks past it.
 const a=rideDuration()
 scan(0,0,(t,w)=>car(rideCar(t),w),100,a,40)
 scan(1,0,(t,w)=>car(traffic(t).lead,w),100,a,40)
 for(const [i,d] of drives.entries())scan(i+2,0,(t,w)=>car(d.car(t),w),0,d.duration,40)
 for(let i=0;i<4;i++){
  const tug=i===3,period=tug?portCycle:errandPeriods[i]
  scan(i+5,period,(t,w)=>{
   serviceWheels({time:t,elapsed:a-arrivalLead+t,arrival:!tug},0,(j,...q)=>{
    if(Math.floor(j/6)===i)w(j%6,...q)
   })
  },tug?83:-2,tug?157:period,tug?40:12)
 }
 const width=1024,height=ceil(data.length/(4*width))
 const pixels=new Float32Array(width*height*4)
 pixels.set(data)
 return {width,height,runs,origin:a-arrivalLead,bytes:deflateSync(Buffer.from(pixels.buffer)).toString('base64')}
}
