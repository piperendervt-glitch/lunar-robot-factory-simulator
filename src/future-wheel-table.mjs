// Additional wheel contacts outside the long approach. Coordinates and
// gradients are local to the tyre footprint at birth, never to an eye.
// One static texture, shared between all wheels, including film cameras.
import * as T from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'

const capacity=6
export function wheelTable(table=typeof __WHEEL_RUNS__==='undefined'?null:__WHEEL_RUNS__){
 const runs=new Float32Array(capacity*8)
 const uniforms={wheelRuns:{value:runs},wheelCount:{value:0},wheelTable:{value:null}}
 if(!table)return {uniforms,select:()=>0}
 const {bytes,width,height,origin}=table,raw=atob(bytes),zip=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)zip[i]=raw.charCodeAt(i)
 const data=unzlibSync(zip)
 const pixels=new Float32Array(data.buffer,data.byteOffset,width*height*4)
 const texture=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType)
 texture.needsUpdate=true
 uniforms.wheelTable.value=texture
 function select(frame,eye,tier){
  uniforms.wheelCount.value=0
  if(!frame||!eye)return 0
  let groups=0,total=0
  for(const r of table.runs){
   const {id,period}=r
   if(id===8&&frame.arrival||id<5&&(frame.arrival||id>=2&&frame.leg!==id-1||
      id===0&&frame.leg>0))continue
   // Stop sampling the approach on the clock of the escort. The
   // passenger has a separate clock, reset on each boarding.
   const clock=id===1?frame.elapsed:id===8?frame.elapsed-origin:
    id>=5?frame.time:frame.wheelTime??frame.run??frame.elapsed
   const t=period?clock-period*Math.floor(clock/period):clock
   if(!(t>=r.start&&t<r.end+2))continue
   const d=Math.max(r.x-eye.x,eye.x-r.u,r.y-eye.y,eye.y-r.v,0)
   // A 0.5 m/s courier sheds arcs centimetres high. Even the entire
   // fan is below one headset pixel beyond the machinery's own LOD.
   const courier=id>=5&&id<8
   if(d>(courier?110:240))continue
   const slots=(courier?256:id===8?1024:4096)*(tier>=3?4:tier===2?2:1)
   const n=slots*r.n
   runs.set([r.offset,r.hz,t-r.start,r.end-r.start,clock,id,slots,n],8*groups++)
   total+=n
  }
  uniforms.wheelCount.value=groups
  return total
 }
 return {uniforms,select}
}

// Each slot represents a two-second stream of launches. At the largest
// kick (1.16 m/s up) a level arc takes 1.44 s. Resolve ground contact
// against the surveyed tangent, with no airborne velocity noise or drag.
export const wheelGLSL=`
 uniform vec4 wheelRuns[${capacity*2}];
 uniform int wheelCount;
 uniform sampler2D wheelTable;
 vec4 wheelRow(int i){return texelFetch(wheelTable,ivec2(i&1023,i>>10),0);}
 bool secondary(int slot,out vec3 p,out vec3 v,out float radius,out float area,out uint seed){
  for(int k=0;k<${capacity};k++){
   vec4 config=wheelRuns[k*2+1];
   if(slot>=int(config.w)){slot-=int(config.w);continue;}
   vec4 windowAt=wheelRuns[k*2];
   int wheel=slot/int(config.z);
   uint id=permute(uint(slot%int(config.z))+uint(wheel)*16384u+uint(config.y)*1048576u);
   float phase=pick(id);
   float event=floor(config.x*.5-phase);
   float age=config.x-2.*(event+phase);
   float birth=windowAt.z-age;
   if(birth<0.||birth>=windowAt.w)return false;
   int count=config.y<5.?4:6;
   int i=int(windowAt.x)+3*(int(birth*windowAt.y)*count+wheel);
   vec4 hub=wheelRow(i);
   if(hub.w<=0.)return false;
   vec4 axis=wheelRow(i+1),bed=wheelRow(i+2);
   seed=permute(id^uint(int(event))^0x739a23b5u);
   float edge=pick(seed);
   if((int(bed.w)&(1<<int(3.*edge)))==0)return false;
   vec2 across=vec2(-axis.y,axis.x);
   float rim=hub.w/(1.-axis.z);
   float lift=min(1.16,rim*(.07+.28*pick(seed+1u)));
   float back=rim*(.04+.13*pick(seed+2u)+.32*axis.z);
   float side=rim*(.014+.119*pick(seed+3u));
   if(config.y==8.&&axis.y<0.)side=-side;
   vec2 kick=-back*axis.xy+((wheel&1)==0?-side:side)*across;
   // Interpolate through a time cell with the actual rolling velocity.
   float dt=(fract(birth*windowAt.y)-.5)/windowAt.y;
   vec2 offset=axis.xy*(hub.w*dt-.34*axis.w)+across*(edge-.5)*axis.w;
   vec2 xy=offset+kick*age;
   float rise=.006+age*(lift-.5*grainG*age)-dot(kick*age,bed.xy);
   if(rise<=0.)return false;
   grainLift=lift;
   grainAge=age;
   packetCount=1.;
   radius=min(.000149,.000035*exp2(5.*(pick(seed+4u)-.5)));
   p=vec3(hub.xy+xy,hub.z+dot(xy,bed.xy)+radius+rise);
   v=vec3(kick,lift-grainG*age);
   float rate=.48*(axis.w/.4)*(hub.w/cruise)*(.71+axis.z)*bed.z;
   area=3.*rate*2./(12000.*radius*config.z);
   return true;
  }
  return false;
 }
`
