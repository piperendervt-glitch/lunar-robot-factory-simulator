// Courses are measured along the developed meridian. Each cap closes
// its own rows as the parallels get shorter towards the crown.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {bindScans,scanCeramic} from './scan-finish.mjs'
import {scanLevel} from './scan-assets.mjs'
import {moduleRows,solarBox} from './future-batches.mjs'
import {ribShadow} from './future-hall-roof.mjs'

const {abs,ceil,round,sqrt,cos,sin,PI,max,min}=Math
const half=PI/2
function facets(){
 const xyz=[],colors=[],uv=[],joint=[]
 function vertex(v,tint){
  const [x,y,z]=v
  xyz.push(x,y,z)
  uv.push(v[4]??x+.41*y-.35*z,v[5]??.89*y+.73*z-.4*x)
  joint.push(v[3]||0)
  const dust=clamp(1-z/2.75)
  const a=tint*(1-.31*dust)
  colors.push(a,a*(.92+.05*dust),a*(.835+.09*dust))
 }
 function face(a,b,c,k,reverse=false){
  vertex(a,k);vertex(reverse?c:b,k);vertex(reverse?b:c,k)
 }
 function quad(a,b,c,d,k,rev=false){
  face(a,b,c,k,rev);face(a,c,d,k,rev)
 }
 function geometry(cladding=false){
  const g=new T.BufferGeometry()
  for(const [name,list,size] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])
   g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setAttribute('joint',cladding?new T.Float32BufferAttribute(joint,1):new T.Uint8BufferAttribute(joint,1,true))
  g.computeVertexNormals()
  g.computeBoundingBox()
  return g
 }
 return {quad,geometry}
}

// Recessed stiffeners in the smaller pressure shells. Straight arches
// meet six radial ribs at each end. The two nearest the dock rise from
// the lintel, leaving the door clear. On the unfinished side they stop
// at the cut face and continue when the built vault resumes.
function ribs(skin,r,l,w,opening,unfinished,edge){
 const hoop=.133,depth=r
 function segment(section){
  let last=section(0,true)
  for(let j=1;j<=12;j++){
   const next=section(j/12,false)
   for(let i=0;i<3;i++)skin.quad(last[i],last[i+1],next[i+1],next[i],i===1?.19:.056)
   last=next
  }
 }
 function strip(at){
  return [at(r-.125,-hoop),at(depth,-hoop),at(depth,hoop),at(r-.125,hoop)]
 }
 for(const sign of [-1,1]){
  for(let i=-2.5;i<=2.5;i++){
   const a=i*PI/6,u=sin(a),v=cos(a)
   const door=opening&&sign<0&&abs(u)*r<opening.width*.5+hoop
   segment((t,start)=>{
    const phi=max(0,(t*12-1)/11)*1.43,h=start?(door?opening.height:0):w
    return strip((R,x)=>[R*cos(phi)*u+x*v,sign*(l+R*cos(phi)*v-x*u),h+R*sin(phi)])
   })
  }
  const N=round(l/2.6)
  for(let j=0;j<=N;j++){
   const y=l*(j*2/N-1)
   const cut=sign<0&&unfinished
   const phi0=cut?(edge(y)-w)/r:0
   segment((t,start)=>{
    const a=cut?phi0+(half-phi0)*t:max(0,(t*12-1)/11)*half
    return strip((R,d)=>[sign*R*cos(a),y+d,(start&&!cut?0:w)+R*sin(a)])
   })
  }
 }
}
// Rectangular fired plates on each vault sit flush on their
// bedding. The thin mortar lines are filtered in developed metres.
// Each cap loses one pair of plates at a time towards its pole.
function vault(g,l,w){
 const {position:p,normal:n,color:c}=g.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)-clamp(p.getY(i),-l,l),z=max(0,p.getZ(i)-w)
  const d=Math.hypot(x,y,z)
  n.setXYZ(i,x/d,y/d,z/d)
  const shade=c.getX(i)
  c.setXYZ(i,shade,shade*.986,shade*.961)
 }
 return g
}
function baked(map,scans){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
 m.userData.room=true
 m.defines.PLANE_RECEIVER=1
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.fragmentShader=sh.fragmentShader.replace('return mix(nearLight,farLight,smoothstep(start,end,border));',ribShadow+'\n$&')
  sh.uniforms.kiln={value:map}
  sh.vertexShader='attribute float joint;varying vec3 faceUV;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nfaceUV=vec3(uv,joint);')
  sh.fragmentShader='varying vec3 faceUV;uniform sampler2D kiln;\n'+sh.fragmentShader.replace(
   '#include <color_fragment>',`$&
    float smut=texture2D(kiln,faceUV.xy*.074).r;
    float grit=texture2D(kiln,faceUV.xy*.83).r;
    diffuseColor.rgb*=clamp(.956+grit*.105,.96,1.04);
    if(faceUV.z>1.5){
     vec2 metre=faceUV.xy;
     float row=floor(metre.y/1.29904);
     bool small=faceUV.z>4.5;
     float radius=small?8.:23.,spring=small?5.:8.;
     float parallel=cos(max(0.,(row+.5)*1.29904-spring)/radius);
     float columns=max(2.,2.*floor(radius*1.0472*parallel+.5));
     float density=abs(faceUV.z-(small?6.:3.))<.25?.6666667:columns/(3.14159*radius);
     vec2 size=vec2(density,.7698);
     vec2 uvPlate=metre*size+vec2(.5*mod(row,2.),0.);
     vec2 width=max(vec2(.0001),fwidth(metre)*size);
     vec2 edge=abs(fract(uvPlate+.5)-.5);
     vec2 line=clamp((.012*size-edge)/width+.5,0.,1.)*min(vec2(1.),.024*size/width);
     float bond=textureLod(kiln,(floor(uvPlate)+.5)*.027,2.).r;
     float run=texture2D(kiln,metre*vec2(.154,.009)).r;
     float trail=smoothstep(.46,.73,run)*smoothstep(.32,.62,smut);
     diffuseColor.rgb*=1.+.16*(bond-.5)-.34*max(line.x,line.y)-.27*trail;
    }`)
  bindScans(sh,scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,scans)
 }
 return m
}
export function shellGeometry(p,fine=true){
 const {radius:r,length,wall:w,tile:b,tileDepth:t,thickness,building,opening}=p
 const l=length/2-r,H=w+r*half
 const hall=r===23
 const skin=facets(),plates=facets(),hot=facets()
 let seed=1509,cutout=opening?opening.width*opening.height:0
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const parallel=h=>r*cos(max(0,h-w)/r)
 const edge=y=>w+r*Math.acos((2.5-.1*y)/r)
 for(const cap of [false,true])for(const sign of [-1,1]){
  const front=cap&&sign<0&&opening
  const flip=cap?sign===1:sign<0
  function sample(u,h,d=0){
   h=clamp(h,0,H)
   const a=max(0,h-w)/r,R=(r-d)*cos(a),z=min(h,w)+(r-d)*sin(a)
   return cap?[R*sin(u),sign*(l+R*cos(u)),z]:[sign*R,u,z]
  }
  const extent=cap?half:l
  const hDoor=front&&opening.height>w?w+r*Math.asin((opening.height-w)/(r-thickness)):front?opening.height:0
  const angle=(h,d)=>Math.asin(min(.999,opening.width*.5/(parallel(h)*(1-d/r))))
  // Split at the spring line and at the top of the open lintel so
  // neither the outer backing nor the inner lining spans the doorway.
  const heights=[0,w,H,...(front?[hDoor]:[])].sort((a,b)=>a-b)
  for(let i=1;i<heights.length;i++){
   const a=heights[i-1],span=heights[i]-a
   const N=ceil(span/(fine?.73:hall?1.04:1.35))
   const M=ceil((cap?PI*r:l*2)/(fine?1.03:hall?1.45:1.69))
   for(let j=0;j<N;j++){
    const h=a+span*j/N,h1=a+span*(j+1)/N
    for(const d of [t,thickness])for(const side of [-1,1]){
     const cut=front&&h1<=hDoor+.0001
     const at=(v,z,depth=d)=>{
      const gap=cut?angle(z,depth):0
      const u=side*(gap+v*(extent-gap))
      const point=sample(u,z,depth===0&&!hall?.096:depth)
      if(depth===0)point.push((hall?3:6)+(cap?sign:0),cap?r*u:u,z)
      return point
     }
     for(let k=0;k<M/2;k++){
      const u=k/ceil(M/2),v=(k+1)/ceil(M/2)
      const inside=d===thickness
      if(!cap&&building&&sign<0&&h>=w&&h<edge(l*side*(u+v)*.5)){
       if(!inside)cutout+=l*(v-u)*(h1-h)
       continue
      }
      const lining=hall?.49+.018*(j%2):.13+.028*(j%2)
      skin.quad(at(u,h),at(v,h),at(v,h1),at(u,h1),inside?lining:fine?.061:.143,
       flip!==(inside!==(side<0)))
      if(!inside)plates.quad(at(u,h,0),at(v,h,0),at(v,h1,0),at(u,h1,0),.081,flip!==(side<0))
     }
     if(cut&&d===t){
      const jamb=(z,q)=>sample(side*angle(z,q),z,q)
      skin.quad(jamb(h,t),jamb(h1,t),jamb(h1,thickness),jamb(h,thickness),.12)
     }
    }
   }
  }
  if(front){
   const jamb=(v,d)=>sample(Math.asin(v*opening.width*.5/(parallel(hDoor)*(1-d/r))),hDoor,d)
   for(let i=-12;i<12;i++)skin.quad(jamb(i/12,t),jamb((i+1)/12,t),
    jamb((i+1)/12,thickness),jamb(i/12,thickness),.119)
  }
  if(!building||cap||sign===1)continue
  // At the live edge the inner 300 mm bearing skin carries a set of
  // radial ribs. The gaps between ribs expose the packed spoil lifts.
  const layers=[.15,.32,.69,1.05,1.44,1.85,2.28,2.7,3]
  for(let i=0;i<60;i++){
   const a=-l+2*l*i/60,b=-l+2*l*(i+1)/60
   for(const top of [true,false])for(let j=1;j<layers.length;j++){
    const d=layers[j-1],e=layers[j]
    const rib=i%6===0||j===1||j===layers.length-1
    function section(y,depth){
     const seam=top?edge(y):w
     const s=(top?1:-1)*(rib?-.056:.009+.04*rand())
     return sample(y,seam+s,depth)
    }
    skin.quad(section(a,d),section(b,d),section(b,e),section(a,e),rib?.21:.072+.076*rand(),top)
   }
   // The offsets rise into the courses to the north. The heated seam
   // runs under the head, never across the unsupported part of the vault.
   const point=(y,d)=>sample(y,edge(y)+d,.026)
   if(a>1)hot.quad(point(a,0),point(b,0),point(b,.21),point(a,.21),.84)
  }
  for(const y of [-l,l])for(let j=0;j<22;j++){
   const a=w+(edge(y)-w)*j/22,b=w+(edge(y)-w)*(j+1)/22
   skin.quad(sample(y,a,t),sample(y,b,t),sample(y,b,thickness),sample(y,a,thickness),j%3?.12:.195)
  }
 }
 if(!hall)ribs(skin,r,l,w,opening,building,edge)
 const tiles=p.tiles-round(cutout/(b*b*sqrt(3)/2))
 return {skin:skin.geometry(),plates:vault(plates.geometry(true),l,w),hot:building?hot.geometry():null,tiles}
}

export function shells(plan,kit){
 const root=new T.Group(),mat=baked(kit.terrain.map,kit.scans)
 const burn=new T.MeshBasicMaterial({color:new T.Color(0xff4714).multiplyScalar(SENSOR*.38),side:T.DoubleSide})
 const bank=new Map(),units=[]
 const stocks=[plan.hall,...plan.homes,...plan.greenhouses]
 function shape(p,near){
  const key=[p.length,p.radius,p.wall,p.building,near].join('/')
  if(!bank.has(key))bank.set(key,shellGeometry(p,near))
  return bank.get(key)
 }
 function wrap(g,m){
  const o=new T.Mesh(g,m)
  o.receiveShadow=o.castShadow=true
  return o
 }
 for(const p of stocks){
  const o=new T.Group(),g=shape(p,false)
  o.position.set(p.x,p.y,p.z)
  o.name=p.building?'building':p===plan.hall?'hall':p.diameter?'greenhouse':'home'
  o.userData.tiles=g.tiles
  const skin=wrap(g.skin,mat),plates=wrap(g.plates,mat)
  if(p===plan.hall){solarBox(skin);solarBox(plates)}
  o.add(skin,plates)
  if(g.hot)o.add(wrap(g.hot,burn))
  root.add(o)
  units.push({p,o,skin,plates})
 }
 const group=moduleRows(root,units.flatMap(({skin,plates})=>[skin,plates]))
 function update(eye,frame,g,lod=1){
  const active=!!kit.scans&&scanLevel(g)
  if(active!==!!mat.defines.SURFACE_SCANS){
   if(active)mat.defines.SURFACE_SCANS=1
   else delete mat.defines.SURFACE_SCANS
   mat.needsUpdate=true
  }
  for(const {p,o,skin,plates} of units){
   const d=Math.hypot(eye.x-p.x,max(0,abs(eye.y-p.y)-p.length/2+p.radius),eye.z-p.z-p.wall)-p.radius
   const model=shape(p,d*lod<(g.density>1?(p.building?36:30):12))
   skin.geometry=model.skin
   plates.geometry=model.plates
   skin.visible=true
   plates.visible=d<(g.tourVR?240:1400)
   // The backing shell alone closes the silhouette for low-angle shadows.
   plates.castShadow=false
   skin.castShadow=!g.tourVR||d<175
  }
  group()
 }
 return {root,update}
}
