// What stands at pad 3 for the passengers only: the shuttle, the movable
// bridge, the hall over the rim and the tube down to the homes. Made on
// first use and drawn only while somebody arrives, so that the ride, the
// other visit and the film keep the base they were made with.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,lathe,loft} from './mesh.mjs'
import {both,steel,rim,dark,seal,white,safety,edge,alloy} from './heavy-geometry.mjs'
import {SENSOR} from './exposure.mjs'
import {MOON} from './physics.mjs'
import {barrel,legs} from './future-concourse.mjs'
import {berth} from './arrival-path.mjs'
import {shuttleSpec} from './shuttle-spec.mjs'
import {shuttle} from './shuttle.mjs'
import {settleLegs} from './shuttle-finish.mjs'
import {bridgeDoor} from './trial-arrival.mjs'
import {sleeves as gripSleeves,sleeve as gripLight,board} from './trial-doors.mjs'
import {origin,turn,craftYaw,cab,toWorld,sleeves,bridgeWindows,pane,hall,tube,lift,tubeRoute} from './arrival-spec.mjs'

const {cos,sin,PI,max,min,abs,hypot}=Math
const paint=white,shade='c3c5c1',orange='bc5928',ground=-shuttleSpec.floor
// How far the bridge draws back from the hatch while no ship is there.
export const drawBack=9
const put=(root,name,o,x=0,y=0,z=0)=>{o.name=name;o.position.set(x,y,z);root.add(o);return o}

// Slats down behind the panes that face the Sun.
function blind(x,a,b,z0,z1,fine){
 const n=fine?Math.round((z1-z0)/.09):1
 for(let k=0;k<n;k++)B(x,(a+b)/2,z0+(k+.5)*(z1-z0)/n,.03,b-a,(z1-z0)/n*(fine?.8:1),alloy)
 if(fine)B(x-.05,(a+b)/2,(z0+z1)/2,.02,b-a,z1-z0,dark)
}
// One sleeve of the bridge: ribbed sheet, sills and heads of the windows.
function sleeve(i,fine){
 const {y0,y1,w,h}=sleeves[i],W=w+.17,lo=-.34,hi=h+.24,mid=(y0+y1)/2,l=y1-y0
 const panes=bridgeWindows.filter(y=>y>y0+(i?2.9:0)&&y<y1)
 B(0,mid,lo+.05,2*W,l,.1,dark);B(0,mid,hi-.05,2*W,l,.1,shade)
 for(const s of both){
  let at=y0
  for(const y of [...panes,null]){
   const e=y===null?y1:y-pane.w/2
   if(e>at)B(s*(W-.05),(at+e)/2,(lo+hi)/2,.1,e-at,hi-lo,paint)
   if(y!==null){
    B(s*(W-.05),y,(lo+pane.z0)/2,.1,pane.w,pane.z0-lo,paint);B(s*(W-.05),y,(pane.z1+hi)/2,.1,pane.w,hi-pane.z1,paint)
    // Frame, and the slats folded up under its head.
    for(const [z,d] of [[pane.z0-.05,.12],[pane.z1+.05,.16]])B(s*(W+.02),y,z,d,pane.w+.24,.1,dark,.02,.01)
    for(const q of both)B(s*(W+.02),y+q*(pane.w/2+.06),(pane.z0+pane.z1)/2,.1,.1,pane.z1-pane.z0+.1,dark,.02,.01)
    if(s>0)blind(W-.08,y-pane.w/2,y+pane.w/2,pane.z0,pane.z1,fine)
    at=y+pane.w/2
   }
  }
  // Ribs, 34 cm apart where there is no pane.
  for(let y=y0+.2;y<y1-.1;y+=.34){
   const open=panes.some(p=>abs(y-p)<pane.w/2+.16)
   for(const [a,b] of open?[[lo+.12,pane.z0-.12],[pane.z1+.12,hi-.1]]:[[lo+.12,hi-.1]])
    if(b>a){
     const ring=z=>[[s*W,y-.085*s,z],[s*(W+.085),y-.05*s,z],[s*(W+.085),y+.05*s,z],[s*W,y+.085*s,z]]
     loft([ring(a),ring(b)],shade)
    }
  }
  B(s*(W+.05),mid,lo+.02,.18,l,.2,steel,.03,.01);B(s*(W+.05),mid,hi-.02,.18,l,.14,steel,.03,.01)
  if(fine){for(const z of [-.12,-.2])C2(s*(W+.18),y0+.3,y1-.3,z,.028,z<-.15?orange:rim);for(let y=y0+.6;y<y1;y+=1.7)B(s*(W+.17),y,-.16,.1,.09,.2,dark,.01)}
 }
 // Mouth frame at each end.
 for(const y of [y0+.12,y1-.12]){
  for(const s of both)B(s*(W+.1),y,(lo+hi)/2,.24,.24,hi-lo+.2,edge,.03,.015)
  B(0,y,hi+.06,2*W+.44,.24,.2,edge,.03,.015);B(0,y,lo-.06,2*W+.44,.24,.2,edge,.03,.015)
 }
 for(let y=y0+1;y<y1;y+=2.2)B(0,y,hi+.02,2*W-.3,.12,.08,steel)
 if(fine){for(let y=y0+.7;y<y1;y+=1.1)B(0,y,lo-.05,2*W-.1,.12,.12,steel);for(const s of both)C2(s*.7,y0+.3,y1-.3,lo-.12,.05,s>0?rim:'b4aea1')}
}
function C2(x,a,b,z,r,k){R([x,a,z],[x,b,z],r,k,10)}
// The turning cab with the driver's window and the concertina.
function head(fine){
 const lo=-.42,hi=2.86,{r,w,out}=cab
 // Ribbed drum.
 const n=fine?64:20
 C(0,0,(lo+hi)/2,r+.02,hi-lo,paint,n,.03);C(0,0,hi+.05,r-.15,.14,shade,n,.03);C(0,0,lo-.09,r-.25,.2,dark,n,.03)
 for(let i=0;i<(fine?40:20);i++)group([0,0,0],i*2*PI/(fine?40:20),()=>B(r+.05,0,(lo+hi)/2,.1,fine?.13:.24,hi-lo-.2,shade,.03,0))
 for(const z of [lo+.08,hi-.08])C(0,0,z,r+.11,.14,steel,n,.02)
 lathe([[lo-.2,.5],[lo-.24,.9],[lo-.2,1.0],[lo-.14,1.0]],edge,n)
 group([0,0,0],cab.yaw,()=>{
  // Towards the hatch is +y in here.
  const a=1.3,b=out-1.25,W=w+.5
  for(const s of both)B(s*(W-.09),(a+b)/2,(lo+hi)/2,.18,b-a,hi-lo,paint,.04,.02)
  B(0,(a+b)/2,hi-.02,2*W,b-a,.16,paint,.04,.02);B(0,(a+b)/2,lo+.03,2*W,b-a,.18,dark,.04,.02)
  B(0,b-.12,hi+.18,2*W+.1,.5,.42,shade,.06,.03)
  for(const s of both){
   B(s*(W+.01),b-.10,(lo+hi)/2,.14,.34,hi-lo+.1,shade,.03,.015)
   // Door of the driver's place, with its dark window and labels.
   const m=(a+b)/2+.25
   B(s*(W+.02),m,1.2,.05,.95,2.2,shade,.03,.01);B(s*(W+.05),m,1.66,.05,.68,.72,dark,.05,.02);B(s*(W+.08),m,1.66,.02,.56,.6,'172440')
   if(fine){B(s*(W+.055),m,.98,.03,.6,.12,steel,.01);B(s*(W+.06),m-.15,.98,.03,.14,.07,orange,.01);B(s*(W+.05),m,.42,.03,.42,.42,paint,.02);for(let k=0;k<3;k++)B(s*(W+.03),m-.35+.3*k,2.52,.03,.12,.09,[dark,'8a949d',orange][k]);R([s*(W+.1),m+.4,1.0],[s*(W+.1),m+.4,1.45],.02,safety,8)}
  }
  // Concertina: a dozen pleats that lean out at the head like a hood.
  const k=fine?13:5
  for(let i=0;i<k;i++){
   const t=i/(k-1),y=b+.1+1.05*t,top=hi-.18-.12*t,X=W-.08+.10*t,len=fine?.052:.12
   for(const s of both)B(s*X,y+.02,(lo+top)/2+.05,.16,len,top-lo-.05,i%2?seal:dark,.03,.01)
   B(0,y+.04,top,2*X+.16,len,.2,i%2?seal:dark,.03,.01);B(0,y,lo+.12,2*X+.16,len,.16,i%2?seal:dark,.03,.01)
  }
  const e=b+1.24
  for(const s of both)B(s*(W+.04),e,(lo+hi)/2-.05,.24,.14,hi-lo-.2,safety,.05,.03)
  B(0,e,hi-.24,2*W+.3,.14,.24,safety,.05,.03);B(0,e,lo+.12,2*W+.3,.14,.24,safety,.05,.03)
 })
 // Lamp over the cab.
 C(0,0,hi+.3,.13,.36,dark,12);C(0,0,hi+.5,.16,.1,steel,12)
}
// Two screw columns on a driven bogie, 5.35 m over the pad.
function carriage(fine){
 for(const s of both){
  C(s*1.95,0,(ground+1.2)/2,.2,-ground-1.25,shade,fine?28:10);C(s*1.95,0,ground+1.9,.27,1.6,edge,fine?28:10,.03)
  for(const z of [ground+1.1,ground+2.7])C(s*1.95,0,z,.33,.12,dark,fine?28:10,.02)
  B(s*1.95,0,.1,.62,.9,.5,steel,.06,.03)
  B(s*1.95,0,ground+.72,.55,2.3,.5,paint,.08,.04)
  for(const q of both){
   group([s*1.95,q*.78,ground+.46],PI/2,()=>tilt([0,0,0],PI/2,()=>{for(const p of both){C(0,0,p*.27,.46,.3,seal,fine?36:12,.05);C(0,0,p*.43,.24,.04,alloy,fine?24:8)}}))
   if(fine)B(s*1.95,q*.78,ground+.98,.72,1.02,.05,shade,.02)
  }
  if(fine){R([s*2.16,.1,ground+1.2],[s*2.16,.1,-.2],.035,orange,8);R([s*2.16,-.1,ground+1.2],[s*2.16,-.1,-.2],.025,rim,8)}
 }
 B(0,0,-.55,4.2,.5,.36,steel,.05,.02);B(0,0,ground+1.35,3.7,.34,.3,steel,.05,.02)
 for(const s of both)R([s*1.75,0,ground+1.5],[-s*1.75,0,-.75],.055,edge,10)
}
function building(fine){
 const {y0,y1,w,h,front,rear,side,z0,z1}=hall,m=(y0+y1)/2,l=y1-y0,lo=-.6,hi=h+.35
 B(0,m,lo+.15,2*w+.3,l+.3,.3,dark,.05,.02);B(0,m,lo-.1,2*w-.6,l-.6,.24,steel)
 // Roof with a deep brim over the windows to the pad.
 B(0,m-.2,hi,2*w+1.0,l+1.3,.34,paint,.08,.04);B(0,m,hi+.24,2*w-1,l-1.4,.2,shade,.06,.03)
 const wall=(x,y,z,a,b,c,k=paint)=>B(x,y,z,a,b,c,k,.02,.01)
 const t=.3,zl=(lo+.3+z0)/2,zh=(z1+hi)/2,dl=z0-lo-.3,dh=hi-z1
 // Front: solid round the mouth of the bridge, low sill and lintel.
 const mouth=sleeves[2].w+.4
 for(const s of both){
  wall(s*(mouth+.35),y0+t/2,(lo+hi)/2,.7,t,hi-lo);wall(s*(w-.2),y0+t/2,(lo+hi)/2,.4,t,hi-lo)
  wall(s*(w+2.3)/2+s*.3,y0+t/2,zl,w-2.2,t,dl);wall(s*(w+2.3)/2+s*.3,y0+t/2,zh,w-2.2,t,dh)
 }
 wall(0,y0+t/2,(sleeves[2].h+.35+hi)/2,2*mouth,t,hi-sleeves[2].h-.35)
 wall(0,y1-t/2,(lo+hi)/2,2*rear[1][0],t,hi-lo)
 for(const s of both){wall(s*(w+rear[1][1])/2,y1-t/2,(lo+hi)/2,w-rear[1][1],t,hi-lo);wall(s*(rear[1][0]+rear[1][1])/2,y1-t/2,zl,rear[1][1]-rear[1][0],t,dl);wall(s*(rear[1][0]+rear[1][1])/2,y1-t/2,zh,rear[1][1]-rear[1][0],t,dh)}
 for(const s of both){
  const holes=side
  wall(s*(w-t/2),m,zl,t,l,dl);wall(s*(w-t/2),m,zh,t,l,dh)
  let at=y0
  for(const [a,b] of [...holes,[y1,y1]]){if(a>at)wall(s*(w-t/2),(at+a)/2,(z0+z1)/2,t,a-at,z1-z0);at=b}
 }
 // Panels, joints and the ribs that carry the roof.
 for(const s of both)for(let y=y0;y<=y1+.01;y+=l/6){
  if(side.some(([a,b])=>y>a+.1&&y<b-.1))continue
  B(s*(w+.1),y,(lo+hi)/2,.28,.24,hi-lo,shade,.04,.02)
 }
 for(const [a,b,y,q] of [...front.map(f=>[...f,y0,-1]),...rear.map(f=>[...f,y1,1])]){
  for(const z of [z0-.06,z1+.06])B((a+b)/2,y+q*.03,z,b-a+.3,.2,.14,dark,.03,.01)
  // Upright fins keep the low Sun, which comes in along the wall, out.
  for(let k=0;k<=3;k++)B(a+(b-a)*k/3,y+q*(q<0?.27:.03),(z0+z1)/2,.12,q<0?.66:.2,z1-z0+(q<0?.3:0),q<0?shade:dark,.02,.01)
 }
 for(const s of both)for(const [a,b] of side){
  for(const z of [z0-.06,z1+.06])B(s*(w+.03),(a+b)/2,z,.2,b-a+.3,.14,dark,.03,.01)
  for(let k=0;k<=3;k++)B(s*(w+.03),a+(b-a)*k/3,(z0+z1)/2,.2,.12,z1-z0,dark,.02,.01)
  if(s>0)blind(w-.05,a,b,z0,z1,fine)
 }
 // Columns down to the rim, radiators, tanks and a mast on the roof.
 for(const s of both)for(const y of [y0+3.4,y1-2.2]){
  const g=kitGround(s*(w-1.2),y)
  C(s*(w-1.2),y,(g+lo)/2,.42,lo-g,shade,fine?32:10,.02);C(s*(w-1.2),y,g+.2,.95,.6,dark,fine?32:10,.05);C(s*(w-1.2),y,lo-.25,.75,.3,steel,fine?32:10,.04)
  if(fine)for(let k=0;k<8;k++)group([s*(w-1.2),y,g+.53],k*PI/4,()=>C(.72,0,0,.05,.09,alloy,6))
 }
 for(let i=0;i<5;i++)tilt([-5+2.5*i,m+3.2,hi+1.05],.18,()=>{B(0,0,0,2.2,.08,1.3,white,.03,.01);if(fine)for(let k=-3;k<=3;k++)B(k*.3,-.06,0,.04,.05,1.24,rim)})
 for(let i=0;i<3;i++){C(-5.6+1.3*i,y0+3,hi+.85,.52,1.1,[paint,alloy,paint][i],fine?32:10,.12);C(-5.6+1.3*i,y0+3,hi+1.5,.14,.3,dark,12)}
 R([5.8,y0+3,hi],[5.8,y0+3,hi+5.2],.07,edge,12);R([5.8,y0+3,hi+3.6],[6.7,y0+3,hi+3.6],.03,edge,8);C(5.8,y0+3,hi+5.3,.12,.22,orange,12)
 tilt([5.8,y0+2.6,hi+2.2],-1.1,()=>lathe([[0,.05],[.06,.4],[.2,.72],[.22,.74],[.16,.7],[.02,.38]],paint,fine?40:14))
 // Entrance for people from outside: lock, landing, lift cage and stairs.
 const S=hall.lock.side,y=lift.y,x=lift.x,g=kitGround(x,y)
 B(S*(w+.45),y,1.3,.9,2.5,3.1,paint,.08,.04);B(S*(w+.92),y,1.2,.12,1.5,2.4,edge,.06,.03);B(S*(w+.99),y,1.72,.05,.5,.5,dark,.05,.02);B(S*(w+1.01),y,1.72,.03,.38,.38,'172440')
 B(S*(x),y,-.12,2.3,2.6,.16,steel,.03,.01)
 for(const a of both)for(const b of both){B(x*S+a*1.1,y+b*1.25,(g+3)/2-.0,.12,.12,3-g,edge,.02);C(x*S+a*1.1,y+b*1.25,g+.1,.24,.3,dark,8)}
 B(S*x,y,3.05,2.5,2.8,.12,paint,.04,.02)
 for(let z=g+1.6;z<2.6;z+=1.6)for(const b of both){B(S*x,y+b*1.25,z,2.2,.06,.08,steel);if(fine)R([S*x-1.05,y+b*1.25,z-1.55],[S*x+1.05,y+b*1.25,z],.028,rim,6)}
 for(const b of both)for(const z of [.55,1.05])R([S*x-1.1,y+b*1.2,z],[S*x+1.1,y+b*1.2,z],.026,safety,8)
 // Gate of the cage towards the open side, with a post to call from.
 for(const b of both){B(S*x+1.1,y+b*.62,g+1.35,.07,1.14,.07,safety,.02);B(S*x+1.1,y+b*.62,g+.62,.05,1.14,.05,safety,.02);if(fine)for(let k=0;k<5;k++)R([S*x+1.1,y+b*(.16+.23*k),g+.4],[S*x+1.1,y+b*(.16+.23*k),g+1.35],.018,rim,8)}
 B(S*x+1.12,y,g+1.0,.12,.30,.34,paint,.03,.01);B(S*x+1.19,y,g+1.04,.02,.2,.16,'172440')
 for(const b of both)B(S*x+1.28,y+b*1.02,g+.55,.08,.16,1.1,shade,.03,.01)
 B(S*x+.9,y,g+2.86,.7,2.6,.12,paint,.03,.01)
 // The platform waits below.
 B(S*x,y,g+.22,1.95,2.2,.12,'736c64',.03,.01);for(const b of both)R([S*x-.9,y+b*1.05,g+1.35],[S*x+.9,y+b*1.05,g+1.35],.026,safety,8)
}
let kitGround=()=>ground
// What shows through the panes of the hall from outside: a lit room, plainly
// made. Each colour is the light that comes off it, not a paint.
const warm=(r,k)=>'#'+[r,r*.93,r*.80].map(v=>Math.round(255*Math.min(1,v*k)**(1/2.2)).toString(16).padStart(2,'0')).join('')
function within(){
 const {y0,y1,w,h}=hall,root=new T.Group(),m=(y0+y1)/2,l=y1-y0-.7
 const face=(a,b,at,turn,k)=>{const o=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshBasicMaterial({color:new T.Color(warm(1,k)).multiplyScalar(.030*SENSOR)}));o.position.set(...at);o.rotation.set(...turn);root.add(o)}
 face(2*w-.7,l,[0,m,.02],[0,0,0],.10);face(2*w-.7,l,[0,m,h-.02],[PI,0,0],.34)
 for(const s of both)face(l,1.5,[s*(w-.36),m,h-.75],[PI/2,-s*PI/2,0],.36)
 for(const s of both)for(let i=0;i<4;i++)face(3.6,.22,[s*3.6,y0+2.6+3.4*i,h-.06],[PI,0,0],1)
 // Rows of seats and the desk as dark shapes against the wall.
 for(const [x,y,a,b,z] of [[-4.6,51,.8,4.4,.9],[4.6,51,.8,4.4,.9],[-4.4,58,3.2,.9,1.1]]){const o=new T.Mesh(new T.BoxGeometry(a,b,z),new T.MeshBasicMaterial({color:new T.Color(warm(1,.05)).multiplyScalar(.030*SENSOR)}));o.position.set(x,y,z/2);root.add(o)}
 return root
}
function lamps(){for(const s of both){B(s*5,hall.y0-.62,hall.h+.14,3.6,.2,.04,white);B(lift.x,lift.y+s*.6,2.97,1.2,.12,.03,white);const g=kitGround(lift.x,lift.y);B(lift.x+1.0,lift.y+s*.62,g+2.79,.16,1.0,.03,white);B(lift.x+1.17,lift.y+s*1.25,g+1.5,.02,.05,1.9,white)}}
// The glowing throat and the jet of the one large engine.
function flame(){
 const root=new T.Group(),jet=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{power:{value:1},cut:{value:40}},
  vertexShader:'varying vec3 nozzle,sight;void main(){vec4 p=modelViewMatrix*vec4(position,1.);nozzle=position;sight=-p.xyz*mat3(modelViewMatrix);gl_Position=projectionMatrix*p;}',
  fragmentShader:`uniform float power,cut;varying vec3 nozzle,sight;void main(){
   vec3 v=normalize(sight),q=nozzle-v*dot(nozzle.xy,v.xy)/max(.0001,dot(v.xy,v.xy));
   float h=max(0.,-q.z),d2=dot(q.xy,q.xy),r=.60+.10*h,s=1.5+.42*h;
   float core=.19*exp(-d2/(r*r)-.16*h)/(r*r),skirt=.018*exp(-d2/(s*s)-.2*h)/(s*s);
   float tail=(1.-smoothstep(16.,25.,h))*(1.-smoothstep(0.,.37,q.z))*(1.-smoothstep(cut-.8,cut+.2,h));
   gl_FragColor=vec4(vec3(1.,.90,.74)*${SENSOR.toFixed(1)}*power,(core+skirt)*tail);}`})
 const throat=new T.Mesh(new T.CircleGeometry(1.15,40).rotateX(PI),new T.MeshBasicMaterial({color:new T.Color(1,.90,.72).multiplyScalar(.62*SENSOR)}))
 const cone=new T.Mesh(new T.CylinderGeometry(1.5,19,25,32).rotateX(PI/2).translate(0,0,-12.5),jet)
 cone.frustumCulled=false
 root.add(throat,cone)
 return {root,set(push,height){root.visible=push>0;jet.uniforms.power.value=push;jet.uniforms.cut.value=max(.3,height+.92)}}
}
// Fines blown off the paving: a flat sheet that runs out from the jet.
export function touchdownDust(grains){
 const n=5000,ray=new Float32Array(4*n)
 for(let i=0;i<n;i++){const a=i*2.3999632297,u=i*.31237%1,v=i*.76189%1;ray.set([cos(a),sin(a),26+40*u,(.8+4.2*v*v)*PI/180],4*i)}
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
 g.setAttribute('ray',new T.InstancedBufferAttribute(ray,4));g.instanceCount=n;g.boundingSphere=new T.Sphere(new T.Vector3(),200)
 const uniforms={time:{value:0},pulse:{value:0},coast:{value:0},...grains?.uniforms}
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`${grains?.vertex??''}
   uniform float time,pulse,coast;attribute vec4 ray;varying vec2 q,seen;void main(){
    float life=3.2,seed=fract(61.789*ray.z+ray.x*17.),age=fract(time/life+seed)*life,r=3.+age*ray.z*.55,l=.5+age*2.4;
    // Reject the entire quad before adding any corner offsets.
    float centreZ=.05+age*(ray.z*sin(ray.w)-${(MOON.g/2).toFixed(3)}*age);
    if(age<coast||centreZ<=0.){q=vec2(0.);seen=vec2(0.);gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 xy=ray.xy*(r+position.x*l)+vec2(-ray.y,ray.x)*position.y*(.1+.05*r);
    vec4 p=vec4(xy,centreZ+position.y*.03*r*.3,1.);
    gl_Position=projectionMatrix*modelViewMatrix*p;q=position.xy;
    float k=pulse*.10*sin(3.14159*age/life)*(.6+.4*sin(23.*ray.x+11.*ray.y));
    seen=vec2(k,${grains?'grainLight((modelMatrix*p).xyz)':'.02'});
   }`,
  fragmentShader:`varying vec2 q,seen;void main(){float k=max(0.,1.-dot(q,q));gl_FragColor=vec4(vec3(.05,.048,.045)*${(SENSOR/PI).toFixed(2)}*seen.y,k*k*seen.x);}`})
 const o=new T.Mesh(g,m);o.renderOrder=2;if(grains)o.onBeforeRender=grains.refresh
 return {o,set(time,pulse,coast){o.visible=pulse>.01&&coast<3.2;uniforms.coast.value=coast;uniforms.time.value=time;uniforms.pulse.value=pulse}}
}

// Leaves out every face that lies square to the run of a tube.
function hollow(mesh,{a,b}){
 const g=mesh.geometry,p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,keep=[]
 const v=[0,1,2].map(()=>new T.Vector3()),k=new T.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).normalize()
 for(let i=0;i<n;i+=3){
  const q=[0,1,2].map(j=>ix?ix.getX(i+j):i+j)
  q.forEach((j,m)=>v[m].fromBufferAttribute(p,j))
  v[1].sub(v[0]);v[2].sub(v[0]);v[1].cross(v[2]).normalize()
  if(abs(v[1].dot(k))<.97)keep.push(...q)
 }
 g.setIndex(keep)
 return mesh
}
export function arrivalSite(kit){
 const root=new T.Group();root.name='arrival'
 const local=new T.Group();local.position.set(origin.x,origin.y,origin.z);local.rotation.z=turn;root.add(local)
 kitGround=(x,y)=>kit.ground(origin.x+cos(turn)*x-sin(turn)*y,origin.y+sin(turn)*x+cos(turn)*y)-origin.z
 // Moving part, by how much of the way it goes.
 const parts=[[0,()=>sleeve(2,true),()=>sleeve(2,false)],[.5,()=>sleeve(1,true),()=>sleeve(1,false)],[1,()=>{sleeve(0,true);head(true)},()=>{sleeve(0,false);head(false)}],[1,()=>group([0,9.4,0],0,()=>carriage(true)),()=>group([0,9.4,0],0,()=>carriage(false))],[0,()=>building(true),()=>building(false)]]
 const made=parts.map(([k,near,far],i)=>{const g=put(local,['sleeve-c','sleeve-b','cab','carriage','hall'][i],new T.Group());return {k,near,far,g,i}})
 const glow=(draw,flux)=>{const m=kit.mesh(draw,false);m.material=new T.MeshBasicMaterial({color:new T.Color(0xffd9a8).multiplyScalar(flux*SENSOR)});m.castShadow=m.receiveShadow=false;return m}
 put(made[4].g,'lit',within());put(made[4].g,'lamps',glow(lamps,.05))
 const route=tubeRoute()
 // The second stretch starts inside the elbow, clear of the hatch before it.
 const second=(({a,b,length:l})=>{const k=1.6/l;return {a:{x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:a.z+(b.z-a.z)*k},b,length:l-1.6}})(route.links[1])
 const pipes=put(root,'tube',kit.mesh(()=>{[second,...route.links.slice(2)].forEach(q=>barrel(q,false,false));legs({feed:[],hubs:[],supports:route.supports,elevation:kit.ground});for(const e of route.elbows.slice(1))C(e.x,e.y,e.z,1.75,3.5,dark,20,.2)},false))
 // The first stretch has its room inside, so nothing may close its bore.
 const first=put(root,'tube-first',hollow(kit.mesh(()=>barrel(route.links[0],true,false),false),route.links[0]))
 const bend=put(root,'tube-bend',kit.mesh(()=>{const e=route.elbows[0];C(e.x,e.y,e.z,1.75,3.5,dark,32,.2)},false))
 const ports=put(root,'tube-ports',glow(()=>route.links.forEach(q=>barrel(q,false,true)),.143))
 const craft=put(root,'craft',new T.Group()),models=[]
 craft.rotation.z=craftYaw
 // The hull is one skin, whose faces towards the Sun are left out of shadow
 // maps. For the passenger behind it, a drum that is never seen casts it.
 const drum=put(craft,'drum',new T.Mesh(new T.CylinderGeometry(3.7,3.7,2.8,32).rotateX(PI/2),new T.MeshStandardMaterial({side:T.DoubleSide,shadowSide:T.DoubleSide})),0,0,shuttleSpec.floor+1.45)
 drum.castShadow=true;drum.receiveShadow=false;drum.geometry.setDrawRange(0,0)
 drum.onBeforeShadow=()=>drum.geometry.setDrawRange(0,Infinity)
 drum.onAfterShadow=()=>drum.geometry.setDrawRange(0,0)
 const fire=flame();put(craft,'fire',fire.root,0,0,.95)
 const dust=touchdownDust(kit.grains);put(root,'blow',dust.o,berth.x,berth.y,berth.z)
 const lampGlow=new T.MeshBasicMaterial({color:new T.Color(1,.96,.88).multiplyScalar(.5*SENSOR)})
 function model(fine){
  if(models[+fine])return models[+fine]
  const s=shuttle(kit,fine)
  for(const {p,d,r} of s.userData.lamps){const o=new T.Mesh(new T.CircleGeometry(r,28),lampGlow);o.position.set(...p);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...d).normalize());o.name='lamp';s.add(o)}
  craft.add(s);kit.finish?.(s)
  return models[+fine]=s
 }
 model(false)
 const sign=board(origin.x,origin.y,origin.z,'TERMINAL   PAD 3',2.5,.42)
 {const [x,y,z]=toWorld(lift.x+1.27,lift.y,kitGround(lift.x,lift.y)+3.16);sign.position.set(x,y,z);sign.rotation.set(PI/2,0,turn+PI/2,'ZXY')}
 root.add(sign)
 // The grips of the door at the foot of the lift.
 const grips=gripSleeves(bridgeDoor.rails.map(([x,y,z,k])=>[x-origin.x,y-origin.y,z-origin.z,k]));grips.position.set(origin.x,origin.y,origin.z);root.add(grips)
 for(const p of made){p.low=p.far&&put(p.g,'low',kit.mesh(p.far,false))}
 root.traverse(o=>{o.userData.arrival=true})
 return {root,craft,update(eye,frame,g){
  const a=frame.arrival
  root.visible=!!a
  root.userData.skipVisit=!a
  if(!a)return
  const {p}=a,near=q=>hypot(eye.x-q[0],eye.y-q[1],eye.z-q[2])
  craft.position.set(p.x,p.y,p.z)
  const d=near([p.x,p.y,p.z+6]),fine=g.density>0&&d<(models[1]?.visible?110:90)
  model(fine)
  // Everything is made before the way down begins, not on it.
  if(a.prepare&&g.density>0)model(true)
  // During the waiting card, submit even the hidden cut and the lamp
  // faces to the live colour pass. A zero draw range binds their buffers
  // and program without drawing a second hull over the passenger room.
  const aboard=a.inside==='cabin',warming=!!a.prepare
  drum.visible=aboard
  models.forEach((s,i)=>{
   const active=i===+fine
   s.visible=active||warming
   if(!s.visible)return
   for(const o of s.children){
    const lamp=o.name==='lamp',hidden=!active||(aboard&&o.name!=='lower')
    o.visible=!lamp||warming||!aboard
    o.frustumCulled=!warming
    o.castShadow=active&&!lamp
    o.userData.unseen=hidden
    o.geometry.setDrawRange(0,hidden?0:Infinity)
   }
  })
  // The steel shoes stay on the pad while the cabin comes to rest.
  settleLegs(models[+fine].children[0],p.extension??0)
  fire.set(.86*p.push/MOON.g,p.z-berth.z)
  dust.o.position.set(p.x,p.y,berth.z)
  dust.set(a.t,max(0,1-p.height/38)**1.5*(p.push||MOON.g)/MOON.g,p.push?0:a.landed==null?Infinity:a.t-a.landed)
  const back=drawBack*(1-(a.bridge??1)),close=g.density>0&&near([origin.x+20,origin.y-6,origin.z])<130
  for(const q of made){
   q.g.position.y=back*q.k
   if((close||a.prepare&&g.density>0)&&!q.high){q.high=put(q.g,'high',kit.mesh(q.near));kit.finish?.(q.high)}
   if(q.high)q.high.visible=close
   q.low.visible=!close
   // Inside the bridge and the hall their baked rooms take over.
   q.g.visible=a.inside!=='bridge'||q.i===3
  }
  // The exterior elbow is a solid drum. Its near wall cuts through
  // the last 1.75 m, hiding the door from the hall. The baked lining
  // and hatch replace it and the first barrel for the entire walk.
  pipes.visible=ports.visible=true
  first.visible=bend.visible=a.inside!=='bridge'
  grips.visible=!a.inside;grips.material.color.copy(gripLight(a.t,6000))
  root.updateMatrixWorld(true)
 }}
}
