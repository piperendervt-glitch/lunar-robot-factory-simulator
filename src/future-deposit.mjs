// Projected ride only. The individual trajectories live on the GPU.
// Approximate the surface coverage of repeated impacts, not another
// source of grains. Distances are along the survey line in metres.
import {Vector3} from 'three'
import {clamp} from './physics.mjs'
import {courierLanes,lookout} from './future-growth.mjs'

// Three representative flat-ground throws, slow material first.
// Launch speed components (up, sideways, backwards) in m/s. The last
// band sets an outer bound, not a wind or a persistent airborne layer.
const g=1.62
export const landings=[[.5,.45,.21],[1,.77,.6],[1.8,1.1,1.35]].map(([up,across,back])=>{
 const time=2*up/g
 return {time,spread:time*across,lag:time*back,peak:up*up/(2*g)}
})
const triple=fn=>'vec3('+landings.map(b=>fn(b).toFixed(5)).join(',')+')'

export function passageDeposits({road,car,cars,stop}){
 const axle=Math.abs(car.wheels[0][0]),start=cars[1].s
 const extra=additionalPassages(stop,axle)
 const value=[new Vector3(),new Vector3()]
 function update(metres,p){
  const lead=p.metres!=null,front=value[lead?1:0]
  const rear=(lead?start:0)+metres-axle
  for(let i=0;i<landings.length;i++){
   const {time,lag}=landings[i]
   // Include distance driven during flight. This also advances the
   // last band as the rover coasts to rest. No history on a seek.
   front.setComponent(i,metres>0?rear-(p.v??0)*time-lag:0)
  }
  if(!lead)extra.update(p,front.x)
  return Math.max(0,lead?metres:rear-road.threshold)
 }
 return {value,update,extra}
}

// Signed coordinate of the first deposited band in each gap on the
// return loop. The first and last corners at the lookout have a 7 m
// radius. Their straight tangent runs west, the pad gate north and the
// last stretch before the works south. Use the delayed front, not the
// current axle, and remember the completed loop even after a direct seek.
function additionalPassages(stop,axle){
 const limit=1e4,value=new Vector3().setScalar(-limit)
 return {value,update(p,front){
  if(!p.lap||!p.line)return value.setScalar(-limit)
  const a=p.line[0],b=p.line.at(-1)
  if(p.lap>1)return value.setScalar(limit)
  // During the first half-second of acceleration the delayed rear
  // footprint cannot retreat behind the place where it came to rest.
  if(Math.abs(a.x-stop.x)<.01)
   return value.set(limit,limit,-a.y+Math.max(front-a.s,-axle-landings[0].lag))
  if(Math.abs(b.x-stop.x)<.01)return value.set(limit,a.y+Math.max(front-a.s,-axle-landings[0].lag),-b.y+(front-b.s))
  // The gate stop is beyond the first few metres of this wheel bed.
  return value.set((front-a.s)-a.x+7-7*Math.PI/2,b.y+(front-b.s),-limit)
 }}
}

function secondaryFines({car,lander,pads,stop}){
 const f=x=>x.toFixed(4)
 const [one,two,three]=courierLanes,pad=pads[lander.pad]
 const radius=pad.diameter/2,dx=lander.x-pad.x
 const gate=pad.y-radius
 const hold=pad.y+Math.sqrt(65**2-dx**2)
 const a=lookout.east-7,b=lookout.west+7
 const tyre=f(Math.abs(car.wheels[0][1])+car.tread/2)
 return `
    // On the old ramp the surveyed wheel beds above already receive
    // both cars. Only the gaps off that alignment need a second band.
    if(pitch<.24&&dist>4.5&&apron==0.&&vWorld.x<643.){
     vec2 q=vWorld.xy;
     float edge=8.,spread=.24,travelled=1.;
     if(q.x<250.){
      if(abs(q.x-${f(pad.x)})<2.&&q.y>${f(gate-18)}&&q.y<${f(gate+.1)}){
       edge=abs(q.x-${f(pad.x)})-${tyre};
       travelled=smoothstep(0.,.86,wheelPassages.y-q.y);
      }else if(q.y>${f(pad.y)}&&q.y<${f(hold+1.64)}){
       // The tug passes this shoulder on every cargo cycle. Keep the
       // accumulated deposit beside the tyre when it returns to rest.
       edge=abs(q.x-${f(lander.x)})-1.53;
       spread=.13;
      }
     }else if(q.x<330.){
      vec2 p=q-vec2(${f((a+b)/2)},${f(lookout.end+7)});
      if(abs(p.x)<7.5&&abs(p.y)<3.){
       float bend=max(0.,abs(p.x)-${f((a-b)/2)});
       float side=length(vec2(bend,7.+(p.x<0.?-p.y:p.y)))-7.;
       edge=abs(side)-${tyre};
       travelled=smoothstep(0.,.86,wheelPassages.x+q.x);
      }
     }else if(q.x<440.){
      // Centimetre throws from repeated courier runs. The fired edge
      // rejects the western wheels on the northbound strip.
      spread=.043;
      if((q.x>${f(one[1][0])}&&q.x<${f(one[0][0])})||
         (q.x>${f(two[1][0])}&&q.x<${f(two[0][0])}))
       edge=abs(q.y-(${f(one[0][1])}))-.529;
      else if(q.y>${f(three[0][1])}&&q.y<${f(three[1][1])})
       edge=abs(q.x-${f(three[0][0])})-.529;
     }else if(q.y>${f(stop.y+1)}&&q.y<${f(stop.y+12)}){
      edge=abs(q.x-${f(stop.x)})-${tyre};
      travelled=smoothstep(0.,.86,wheelPassages.z+q.y);
     }
     if(abs(edge)<.6&&travelled>0.){
      float r=spread+.4*pitch;
      float d=abs(edge-.62*spread+.057*(rock-.58)+.026*(fine-.58));
      float band=(1.-smoothstep(.1*spread,r,d))*spread/r;
      float cover=.14*band*travelled*(.47+.53*fine)*(1.-fade)*(1.-smoothstep(.04,.24,pitch));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.137,.134),cover);
     }
    }
 `
}

export function depositedFines(plan){
 const {car,cars}=plan
 const origin=cars[1].s-Math.abs(car.wheels[0][0])
 return `
    if(trackCentre>0.&&station<max(arrivals[0].x,arrivals[1].x)&&wear>0.){
     // Most fines stay close to the lip. Wider bands land later.
     // Reuse the actual bed and its pixel footprint at glancing angles.
     float offset=trackCentre-${car.tread/2}+.057*(rock-.58)+.026*(fine-.58);
     float loose=smoothstep(-.04-crossPixel*.5,.054+crossPixel*.5,offset);
     vec3 width=${triple(b=>b.spread)};
     vec3 coat=(vec3(1.)-smoothstep(vec3(0.),width,vec3(offset)))*vec3(.16,.072,.021);
     vec3 first=smoothstep(vec3(0.),vec3(.86),arrivals[0]-station);
     vec3 second=smoothstep(vec3(0.),vec3(.86),arrivals[1]-station)
      *smoothstep(vec3(0.),vec3(.86),vec3(station)-${triple(b=>origin-b.lag)});
     float cover=loose*dot(coat,first+second)*(.47+.53*fine);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.137,.134),cover);
    }
 ${secondaryFines(plan)}`
}

// Receive only on the exposed lower cargo rack and mudguard returns.
// The 1.8 m/s tail reaches 1 m in level flight, below the top of the
// strapped blanket. Keep all paint, polish and geometry unchanged.
export function soilReceiver(geometry,guards){
 const {position,normal,finish,dust,weather}=geometry.attributes
 const entries=[],ranges=[],ceiling=landings.at(-1).peak
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i)
  if(z>=ceiling)continue
  const x=position.getX(i),y=position.getY(i)
  if(guards?(finish.getX(i)&31)!==17:x> -1.65||Math.abs(y)>.75||z<.59)continue
  // Facing into spray from below and inboard of the lips. The cargo
  // rack is inboard of the wheels, receiving spray from its outboard side.
  const side=normal.getY(i)*Math.sign(y)*(guards?-1:1)
  const facing=clamp(.56*normal.getX(i)+.44*side-.66*normal.getZ(i))
  const reach=clamp((ceiling-z)/.17)
  const sample=guards?.24:.29*clamp((Math.abs(y)-.14)/.43)
  const base=dust.getX(i)
  const gain=sample*reach*(.18+.82*facing)*(1-base)
  if(gain<=.001)continue
  entries.push(i,base,gain)
  // Omit long runs of completely unchanged seats and hardware from
  // the transfer. Merge neighbouring patches within 4 KiB of weather.
  const region=ranges.at(-1)
  if(!region||i-region.end>512)ranges.push({first:i,end:i})
  else region.end=i
 }
 let previous=0
 return distance=>{
  // Assumed 260 m for 63% of exposed sites to collect grains.
  // Quantise below the visible coverage increment. The record never
  // grows and seeking backwards restores the original clean values.
  const level=Math.round(256*(1-Math.exp(-distance/260)))/256
  if(level===previous||!entries.length)return
  previous=level
  for(let j=0;j<entries.length;j+=3){
   const i=entries[j],load=entries[j+1]+level*entries[j+2]
   dust.setX(i,load)
   weather.setX(i,load)
   weather.array[4*i+1]=(weather.array[4*i+1]&~1023)|Math.round(1023*load)
  }
  for(const attribute of [dust,weather]){
   attribute.clearUpdateRanges()
   for(const {first,end} of ranges)
    attribute.addUpdateRange(first*attribute.itemSize,(end-first+1)*attribute.itemSize)
   attribute.needsUpdate=true
  }
 }
}
