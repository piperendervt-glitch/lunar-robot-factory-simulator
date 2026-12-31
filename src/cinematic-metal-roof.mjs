// Polished weather jackets above the existing pressure vaults.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {solarBox} from './future-batches.mjs'

function jacket(p,coarse){
 const {radius:r,wall:w,length}=p
 const hall=r===23,half=length*.5-r
 const {PI,cos,sin}=Math
 const verts=[],normals=[],colours=[]
 const crown=PI*.5
 // Offset the rolled jacket beyond the actual sintered lift envelopes,
 // including the extra 255 mm bed of the large building. Taper towards
 // the ridge. The underside of the eave returns into the masonry.
 const reach=hall?.73:.57
 const radius=t=>r-.034+reach*cos(t)**2
 const taper=t=>Math.atan2(-2*reach*cos(t)*sin(t),radius(t))
 const face=[.56,.592,.614],rim=[.82,.84,.86],fold=[.265,.278,.287]
 const point=(x,y,z,u,v,b,tint)=>({x,y,z,u,v,b,tint})
 function emit(a){
  verts.push(a.x,a.y,a.z)
  normals.push(a.u,a.v,a.b)
  colours.push(...a.tint)
 }
 // Keep real seams discontinuous, but share all interior samples of a
 // strip between adjacent triangles. At distance use half the stations.
 const indices=[]
 function cells(m,n,get,reverse){
  if(coarse){m=Math.ceil(m/2);n=Math.ceil(n/2)}
  const initial=verts.length/3
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
   emit(get(i/m,j/n))
   if(!i||!j)continue
   const a=initial+(j-1)*(m+1)+i-1,b=a+1,d=a+m+1,c=d+1
   if(reverse)indices.push(a,c,b,a,d,c)
   else indices.push(a,b,c,a,c,d)
  }
 }
 // Transverse courses on the barrel. Smooth arc normals are independent
 // of the triangle diagonal. The ridge gently bows between expansion ribs.
 const sections=hall?10:6,steps=hall?108:72
 const start=hall?.087:.052
 const turn=u=>start+(PI-2*start)*u
 for(let j=0;j<sections;j++){
  const pitch=2*half/sections,y0=-half+j*pitch
  const tone=face.map(t=>t*(1+.032*cos(1.73*j)))
  cells(steps,6,(u,v)=>{
   const t=turn(u),a=t-taper(t)
   const R=radius(t)+.034*sin(PI*v)**2
   const angle=Math.atan(.034*PI/pitch*sin(2*PI*v))
   return point(-R*cos(t),y0+pitch*v,w+R*sin(t),
    -cos(a)*cos(angle),-sin(angle),sin(a)*cos(angle),tone)
  },false)
 }
 // Roll a shallow convex standing seam across each course. A cylinder
 // alone cannot reflect oblique light along its axis. Each lip sweeps
 // from one slope to the opposite, so the highlight moves with the view.
 for(let j=0;j<=sections;j++){
  const y=half*(2*j/sections-1),breadth=(j===0||j===sections?1.32:1)*(hall?.38:.245)
  cells(steps,12,(u,v)=>{
   const t=turn(u),a=t-taper(t),b=PI*(v-.5)
   const R=radius(t)+breadth*cos(b)-.021
   return point(-R*cos(t),y+breadth*sin(b),w+R*sin(t),
    -cos(a)*cos(b),sin(b),sin(a)*cos(b),rim)
  },false)
 }
 // Rolled drip edge and a darker shadow line just below the eave.
 for(const sign of [-1,1]){
  const t=sign<0?start:PI-start
  const x=-radius(t)*cos(t),z=w+radius(t)*sin(t)
  const depth=hall?.375:.238
  cells(12,1,(u,v)=>{
   const b=(u-.5)*PI
   return point(x+sign*(cos(b)-.14)*depth,half*(2*v-1),z+sin(b)*depth,
    sign*cos(b),0,sin(b),rim)
  },sign>0)
  cells(1,1,(u,v)=>point(x-sign*.048,half*(2*v-1),z-.21-depth+u*.31,
   sign,0,0,fold),sign>0)
 }
 // The end caps are spherical rather than cylindrical. The southern
 // apron starts above the gate, with a raised collar following that cut.
 // Keep the upper maintenance platform and access fittings clear.
 const arcs=hall?72:48,rings=hall?32:20
 for(const end of [-1,1]){
  function cap(u,t,offset,lean,tone){
   const phi=PI*u,a=t-taper(t)+lean,R=radius(t)+offset
   const x=-cos(phi),y=end*sin(phi)
   return point(R*cos(t)*x,end*half+R*cos(t)*y,w+R*sin(t),
    cos(a)*x,cos(a)*y,sin(a),tone)
  }
  const cut=end<0&&hall?.377:start
  // Stop just short of the pole. The final 1 cm is the existing crown,
  // avoiding duplicate pole vertices and zero-area triangles.
  cells(arcs,rings,(u,v)=>cap(u,cut+(crown-.01/r-cut)*v,0,0,face),end>0)
  const bead=hall?.34:.21
  cells(arcs,10,(u,v)=>{
   const b=PI*(v-.5)
   return cap(u,cut+bead/r*sin(b),bead*cos(b)-.024,b,rim)
  },end>0)
 }
 const g=new T.BufferGeometry()
 for(const [name,array] of [['position',verts],['normal',normals],['color',colours]])
  g.setAttribute(name,new T.Float32BufferAttribute(array,3))
 g.setIndex(indices)
 g.computeBoundingBox()
 return g
}
export function lunarRoofGlint(p){
 const near=jacket(p,false),far=jacket(p,true)
 const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.745,roughness:.285})
 m.defines.PLANE_RECEIVER=1
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.fragmentShader=sh.fragmentShader.replace('#include <metalnessmap_fragment>',
   '$&\n float lunarRoofGlint=smoothstep(.635,.79,vColor.r);\n metalnessFactor+=.125*lunarRoofGlint;\n roughnessFactor=mix(.253,.307,lunarRoofGlint);')
 }
 const mesh=solarBox(new T.Mesh(near,m))
 // The active cut is released in the normal scene traversal.
 m.addEventListener('dispose',()=>{(mesh.geometry===near?far:near).dispose()})
 mesh.name='lunarRoofGlint'
 mesh.receiveShadow=mesh.castShadow=true
 return {mesh,near,far,update(distance){
  mesh.geometry=distance>(mesh.geometry===near?422:388)?far:near
 }}
}
