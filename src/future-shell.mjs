// Courses are measured along the developed meridian. Each cap closes
// its own rows as the parallels get shorter towards the crown.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {bindScans,scanCeramic} from './scan-finish.mjs'
import {scanLevel} from './scan-assets.mjs'
import {moduleRows,solarBox} from './future-batches.mjs'

const {abs,ceil,round,sqrt,cos,sin,PI,max,min}=Math
const half=PI/2
function facets(){
 const xyz=[],colors=[],uv=[],joint=[]
 function vertex(v,tint){
  const [x,y,z]=v
  xyz.push(x,y,z)
  uv.push(x+.41*y-.35*z,.89*y+.73*z-.4*x)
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
 function geometry(){
  const g=new T.BufferGeometry()
  for(const [name,list,size] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])
   g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setAttribute('joint',new T.Uint8BufferAttribute(joint,1,true))
  g.computeVertexNormals()
  g.computeBoundingBox()
  return g
 }
 return {face,quad,geometry}
}

// The die rounds the crown and the toe of each fold, but leaves the
// broad triangular flats. Blend towards the vault normal within the
// tile, never across an expansion joint or into a neighbouring plate.
function roundFolds(g,l,w,fine){
 const {position:p,normal:n,joint}=g.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)-clamp(p.getY(i),-l,l),z=max(0,p.getZ(i)-w)
  const k=fine?joint.getX(i):i%3?.86:0
  const f=k===0?.57:k>.96?.19:fine?.26:.29
  const a=f/sqrt(max(1e-6,x*x+y*y+z*z))
  const u=x*a+(1-f)*n.getX(i),v=y*a+(1-f)*n.getY(i),t=z*a+(1-f)*n.getZ(i)
  const q=1/sqrt(max(1e-8,u*u+v*v+t*t))
  n.setXYZ(i,u*q,v*q,t*q)
 }
 return g
}
function baked(map,scans){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
 m.userData.room=true
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.uniforms.kiln={value:map}
  sh.vertexShader='attribute float joint;varying vec3 faceUV;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nfaceUV=vec3(uv,joint);')
  sh.fragmentShader='varying vec3 faceUV;uniform sampler2D kiln;\n'+sh.fragmentShader.replace(
   '#include <color_fragment>',`$&
    float smut=texture2D(kiln,faceUV.xy*.074).r;
    float grit=texture2D(kiln,faceUV.xy*.83).r;
    diffuseColor.rgb*=clamp(.956+grit*.105,.96,1.04);
    if(faceUV.z>.56){
     float margin=smoothstep(.76,.977,faceUV.z+.21*(grit-.44)+.14*(smut-.47));
     vec3 fines=vec3(.115,.107,.098)*(.22+.73*grit+.42*smut);
     diffuseColor.rgb=mix(diffuseColor.rgb,fines,.83*margin);
    }`)
  bindScans(sh,scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,scans)
 }
 return m
}
export function shellGeometry(p,fine=true){
 const {radius:r,length,wall:w,tile:b,tileDepth:t,thickness,building,opening}=p
 const l=length/2-r,H=w+r*half
 const skin=facets(),plates=facets(),hot=facets()
 let seed=1509,tiles=0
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
   const N=ceil(span/(fine?.73:1.38))
   const M=ceil((cap?PI*r:l*2)/(fine?1.03:2.06))
   for(let j=0;j<N;j++){
    const h=a+span*j/N,h1=a+span*(j+1)/N
    for(const d of [t,thickness])for(const side of [-1,1]){
     const cut=front&&h1<=hDoor+.0001
     const at=(v,z)=>{
      const gap=cut?angle(z,d):0
      return sample(side*(gap+v*(extent-gap)),z,d)
     }
     for(let k=0;k<M/2;k++){
      const u=k/ceil(M/2),v=(k+1)/ceil(M/2)
      if(!cap&&building&&sign<0&&h>=w&&h<edge(l*side*(u+v)*.5))continue
      const inside=d===thickness
      const lining=p.radius===23?.49+.018*(j%2):.13+.028*(j%2)
      skin.quad(at(u,h),at(v,h),at(v,h1),at(u,h1),inside?lining:fine?.061:.143,
       flip!==(inside!==(side<0)))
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
  const rows=Math.floor(H/(b*sqrt(3)/2)),rise=H/rows
  const course=j=>{
   const h=(j+.5)*rise,n=max(1,round((cap?PI*parallel(h):2*l)/b))
   return {h,n,pitch:2*extent/n,zero:-extent+(j%2?0:extent/n)}
  }
  for(let row=0;row<rows;row++){
   const {h,n,pitch,zero}=course(row)
   for(let i=0;i<n+(row%2);i++){
    const u=zero+pitch*i
    if(front&&h<hDoor+rise*.48&&abs(u)<angle(h,t)+.42*pitch)continue
    if(!cap&&building&&sign<0&&h>w&&h<edge(u)+.35)continue
    const tone=.147*(.969+.058*rand()+.002*cos(h))
    const offset=.038*(rand()-.5)
    const tip=sample(clamp(u+pitch*(rand()-.5)*.31,-extent,extent),h+rise*(rand()-.5)*.25,.041+offset*.6)
    // Bisect neighbouring centres on the common mid-parallel. Both
    // courses use the same breakpoints even when a polar row loses a tile.
    function seam(j){
     const lo=max(-extent,u-pitch/2),hi=min(extent,u+pitch/2)
     if(j<0||j>=rows)return [[lo,j<0?0:H],[hi,j<0?0:H]]
     const next=course(j),mid=(h+next.h)/2
     const scale=cap?parallel(mid):1
     const cuts=[lo]
     const k=Math.floor((lo-next.zero)/next.pitch-.5)
     for(let a=k;a<=k+5;a++){
      const x=next.zero+(a+.5)*next.pitch
      if(x>lo+.0001&&x<hi-.0001)cuts.push(x)
     }
     cuts.push(hi)
     return cuts.map(x=>{
      const v=next.zero+round((x-next.zero)/next.pitch)*next.pitch
      return [x,mid+clamp(((v-x)**2-(u-x)**2)*scale*scale/(2*(next.h-h)),-rise*.26,rise*.26)]
     })
    }
    const polygon=[...seam(row-1),...seam(row+1).reverse()]
    const face=[],foot=[]
    for(const [x,y] of polygon){
     const chip=rand()<.12?rand()*.155:0
     const point=(f,d)=>sample(u+(x-u)*f,y===0||y===H?y:h+(y-h)*f,d)
     face.push(point((fine?.966:.992)-chip,.067+offset+rand()*.012))
     if(fine){
      foot.push([...point(.991-chip*.45,.116),255])
     }
    }
    // Clip each upper corner at 4 cm and fan that small triangle
    // down to the buried toe. This spends the same five triangles per
    // sector as two concentric, sharp-edged bevels. One on the far LOD.
    const clip=(p,q)=>{
     const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2]
     const s=min(.19,.04/sqrt(max(1e-6,x*x+y*y+z*z)))
     return [p[0]+s*x,p[1]+s*y,p[2]+s*z,211]
    }
    const pairs=fine?face.map((a,j)=>[clip(a,face[(j+face.length-1)%face.length]),clip(a,face[(j+1)%face.length])]):null
    for(let j=0;j<face.length;j++){
     const k=(j+1)%face.length
     const tint=tone*(.992+.016*rand())
     if(fine){
      const [a,b]=pairs[j],c=pairs[k][0]
      plates.face(tip,a,b,tone,flip)
      plates.face(tip,b,c,tint,flip)
      plates.face(a,foot[j],b,tone*.72,flip)
      plates.quad(b,foot[j],foot[k],c,tone*.63,flip)
     }else plates.face(tip,face[j],face[k],tint,flip)
    }
    tiles++
   }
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
 return {skin:skin.geometry(),plates:roundFolds(plates.geometry(),l,w,fine),hot:building?hot.geometry():null,tiles}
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
   plates.castShadow=!g.tourVR
   skin.castShadow=!g.tourVR||d<175
  }
  group()
 }
 return {root,update}
}
