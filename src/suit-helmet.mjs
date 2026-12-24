// Fixed to the HUT. Metres from the midpoint between the eyes, +Y forward.
import * as T from 'three'

const {sin,cos,PI}=Math,rad=PI/180,range=(n,r)=>Array.from({length:n+1},(_,i)=>i*r/n)
const white='e8e7e1',seal='252931',alu='c3cad0',iron='79828c',liner='12171e'

export function helmetParts(far,visor){
 const pieces=new Map()
 // Sweep a profile around an arc. Smooth across meridians but split the
 // normals between profile steps on turned metal. Collapse the polar fans.
 function sweep(kind,colour,n,profile,point,{a=0,b=2*PI,smooth=false,normal,cap}={}){
  if(!pieces.has(kind))pieces.set(kind,{position:[],normal:[],color:[]})
  const g=pieces.get(kind),rgb=new T.Color('#'+colour).toArray()
  const closed=b-a===2*PI,angles=range(n,b-a).map(x=>x+a)
  const grid=profile.map(p=>angles.map(u=>new T.Vector3(...point(u,p))))
  const diff=(p,q)=>new T.Vector3().subVectors(p,q)
  function vertex(i,j,k){
   const row=grid[i],p=row[j]
   let v
   if(normal)v=new T.Vector3(...normal(angles[j],profile[i]))
   else{
    const l=grid[smooth?Math.max(0,i-1):k],r=grid[smooth?Math.min(grid.length-1,i+1):k+1]
    const tangent=diff(row[j<n?j+1:closed?1:j],row[j>0?j-1:closed?n-1:j])
    v=diff(r[j],l[j]).cross(tangent)
   }
   return {p,v:v.normalize()}
  }
  function tri(p,q,r){
   const face=diff(q.p,p.p).cross(diff(r.p,p.p))
   if(face.lengthSq()<1e-22)return
   for(const h of [p,q,r]){
    g.position.push(h.p.x,h.p.y,h.p.z)
    const v=h.v.dot(face)>0?h.v:face.normalize()
    g.normal.push(v.x,v.y,v.z)
    g.color.push(...rgb)
   }
  }
  for(let i=0;i<grid.length-1;i++){
   let l=vertex(i,0,i),r=vertex(i+1,0,i)
   for(let j=1;j<=n;j++){
    const s=vertex(i+1,j,i),t=vertex(i,j,i)
    tri(l,r,s);tri(l,s,t)
    l=t;r=s
   }
  }
  // Close the exposed ends of a rail with the exact boundary vertices.
  // The return face has its own normals, independent of the outer bevel.
  if(cap)for(const j of [0,n]){
   const centre=new T.Vector3(...point(angles[j],cap))
   const points=grid.map(row=>row[j])
   if(!j)points.reverse()
   for(let i=0;i<points.length;i++){
    const p=points[i],q=points[(i+1)%points.length]
    const v=diff(q,p).cross(diff(centre,p)).normalize()
    tri({p,v},{p:q,v},{p:centre,v})
   }
  }
 }
 // Tilt the face opening back at the forehead, as on a rear-entry
 // garment. The pressure bubble is 254 by 330 mm in frontal projection.
 const slope=.22,eye=.009,n=far?20:64
 function bubble(a,t,dr){
  const z=(.165+dr)*sin(t)*cos(a)
  return [(.127+dr)*sin(t)*sin(a),(.146+dr)*cos(t)-slope*z,eye+z]
 }
 function dome(kind,colour,dr,profile,count=n,arc){
  const w=.127+dr,d=.146+dr,h=.165+dr
  sweep(kind,colour,count,profile,(a,t)=>bubble(a,t,dr),{...arc,normal:(a,t)=>{
   return [sin(t)*sin(a)/w,cos(t)/d,sin(t)*cos(a)/h+slope*cos(t)/d]
  }})
 }
 // Omit hidden layers behind the reflective film. In the raised position
 // the leading edge stays visible inside the brow fairing.
 dome(visor?'gold':'glass','ffffff',visor?.006:0,range(far?6:20,PI/2))
 if(!visor){
  dome('gold','ffffff',.006,[57*rad,66*rad,78*rad,PI/2],far?6:36,{a:-61*rad,b:61*rad})
  face()
 }
 // Rear insulation runs up to the inclined pressure seal. The return
 // behind the neck is dark to keep the face recessed in the clear dome.
 const hood=(a,[y,w,h,k])=>[w*sin(a),y-k*h*cos(a),eye+h*cos(a)]
 const shroud=far?
  [[-.008,.151,.183,slope],[-.085,.17,.19,.15],[-.176,.12,.113,.06],[-.202,0,0,0]]:
  [[-.008,.147,.178,slope],[-.018,.155,.185,slope],[-.043,.165,.19,.19],
   [-.08,.171,.19,.15],[-.117,.167,.177,.12],[-.153,.151,.146,.09],
   [-.18,.12,.113,.06],[-.196,.077,.073,.03],[-.202,0,0,0]]
 sweep('cloth',white,far?16:48,shroud,hood,{smooth:true})
 if(!far){
  const welt=shroud.slice(1).map(([y,w,h,k])=>[y*1.006,w*1.006,h*1.006,k])
  for(const a of [0,1.42,-1.42])sweep('cloth','c7c6c2',2,welt,hood,{a:a-.014,b:a+.014,smooth:true})
 }
 if(!visor)sweep('rubber',liner,far?12:32,
  [[-.19,0,0,0],[-.162,.124,.12,.05],[-.082,.145,.165,.15],[-.006,.13,.168,slope]],hood,{smooth:true})
 // A fixed socket rises around the sides of the hood, dipping under the
 // chin to leave the downward view clear. Its lower lip seats on the HUT.
 const neck=(a,[z,r,lift=0])=>{
  const side=Math.min(1,Math.max(0,(.82-cos(a))/.52))
  return [r*sin(a),-.048+.92*r*cos(a),z+lift*side*side*(3-2*side)]
 }
 const ring=far?12:40
 sweep('metal',alu,ring,far?[[-.177,.152],[-.154,.152]]:
  [[-.177,.147],[-.17,.153],[-.157,.153],[-.154,.150],[-.154,.142]],neck)
 if(!far)sweep('rubber',seal,ring,[[-.154,.148],[-.150,.148]],neck)
 sweep('shell',white,ring,far?[[-.154,.152],[-.148,.133,.048],[-.148,.095,.048]]:
  [[-.150,.148],[-.148,.151,.005],[-.147,.139,.038],[-.147,.133,.049],[-.148,.127,.05]],neck,{smooth:true})
 if(!far)sweep('rubber','555c62',ring,[[-.148,.127,.05],[-.148,.119,.054],[-.15,.086,.056]],neck)
 const bezel=(a,[y,r])=>{
  const z=(r+.036)*cos(a)
  return [-r*sin(a),y-slope*z,eye+z]
 }
 sweep('metal',alu,n,far?[[-.014,.151],[.012,.149],[.012,.127]]:
  [[-.021,.147],[-.017,.152],[-.003,.152],[.001,.149],[.009,.149],[.013,.145],[.013,.137],[.009,.133]],bezel)
 sweep('rubber',seal,n,[[.01,.137],[.011,.125],[-.01,.125]],bezel)
 if(!far){
  sweep('rubber',iron,n,[[-.006,.1525],[-.002,.1525]],bezel)
  sweep('metal',iron,n,[[.0135,.141],[.0135,.139]],bezel)
  // Two ferrules tie the inclined bezel into the low front of the socket.
  for(const side of [-1,1]){
   const a=PI+side*32*rad
   sweep('metal',iron,6,[[-.02,.158],[.012,.158],[.018,.152],[.018,.138],[.014,.135],[.008,.135]],
    bezel,{a:a-6*rad,b:a+6*rad,cap:[.007,.148]})
  }
  // Locking tab on the lower right, with its captive slider and the
  // forward row of fasteners clamping the transparent shell to the seal.
  const tab={a:232*rad,b:249*rad}
  sweep('metal',iron,8,[[-.016,.155],[.011,.155],[.017,.15],[.017,.14],[.011,.138]],bezel,tab)
  sweep('shell','9c1b24',6,[[.015,.153],[.02,.151],[.02,.142],[.017,.141]],bezel,{a:235*rad,b:246*rad})
  for(let j=0;j<32;j++){
   const t=j*PI/16
   if(Math.abs(cos(t))>.77||Math.abs(cos(t))<.12)continue
   const [x,y,z]=bezel(t,[.013,.14])
   sweep('metal','4f5860',6,[[0,.002],[.0014,.0019],[.0014,0]],
    (a,[h,r])=>[x-r*sin(a),y+h-slope*r*cos(a),z+r*cos(a)])
  }
 }
 // A continuous equipment rail above the seal carries two work-light
 // pods and the central inspection camera. Its ends tuck into the rim.
 const cap=(a,[y,r])=>{
  const swell=sin(a*2.2)**2,fade=1-.42*(a/(73*rad))**8
  return bezel(a,[y-.022*(1-fade),.145+(r-.145+.023*swell)*fade])
 }
 const arc={a:-73*rad,b:73*rad}
 sweep('shell',white,far?14:40,far?[[-.091,.124],[-.073,.166],[.039,.166],[.039,.135]]:
  [[-.096,.124],[-.092,.142],[-.076,.163],[-.023,.169],[.029,.169],[.044,.162],[.044,.133],[.033,.127],[-.033,.127]],cap,{...arc,cap:[-.019,.145]})
 if(!far){
  sweep('metal',iron,40,[[.017,.17],[.021,.17]],cap,arc)
  sweep('cloth','ae192f',6,[[-.078,.1645],[-.023,.171],[.029,.171],[.041,.166]],cap,{a:-.135,b:.135})
 }
 for(const s of [-1,1]){
  // The side blinders extend only 21 degrees forward of the rim. Their
  // outboard hinge pins also carry the sliding sun filter.
  const shade={a:(s*82-26)*rad,b:(s*82+26)*rad,cap:[79,.012]}
  const blind=(a,[t,dr])=>bubble(a,(t+(90-t)*.34*((a-s*82*rad)/(26*rad))**8)*rad,dr)
  // Turn the leading edge back under the shield before closing the ends.
  sweep('shell','d9dbe0',far?3:16,far?[[90,.009],[69,.009],[69,.015],[90,.015]]:
   [[90,.009],[81,.009],[70,.009],[69,.012],[71,.015],[81,.015],[90,.015]],blind,shade)
  const hinge=(a,[x,r])=>[s*x,.008+s*r*sin(a),eye+r*cos(a)]
  sweep('metal',alu,far?8:20,far?[[.13,.017],[.166,.017],[.166,0]]:
   [[.127,.013],[.146,.013],[.15,.018],[.16,.018],[.164,.014],[.164,0]],hinge)
  if(!far){
   sweep('rubber',seal,20,[[.153,.0184],[.155,.0184]],hinge)
   sweep('metal',iron,6,[[.163,.01],[.167,.01],[.169,.008],[.169,0]],hinge)
  }
  for(const t of [35,53])optic(s*.168*sin(t*rad),eye+.204*cos(t*rad),false)
 }
 optic(0,.195,true)
 function optic(x,z,camera){
  const y=.047-slope*(z-eye),n=far?10:24
  const lens=(a,[d,r,k=0])=>[x-r*sin(a),y+d-k*r*cos(a),z+r*cos(a)]
  // The base follows the sloping brow. The machined barrel projects
  // straight forward, ending in a recessed, convex optical element.
  const aperture=camera?.012:.010,base=camera?.020:.022
  sweep('shell','c7c9c8',n,far?[[-.021,.019],[.018,.016]]:
   [[-.024,base,slope],[-.0007,base,slope],[.005,.018],[.005,.016]],lens)
  if(!far){
   sweep('metal',camera?iron:alu,n,[[.005,.016],[.018,.016],[.020,.0145],[.020,aperture+.001]],lens)
   sweep('rubber',seal,n,[[.020,aperture+.001],[.018,aperture],[.014,aperture]],lens)
  }
  sweep('lamp',camera?'112842':'c7e0f1',n,
   far?[[.018,.016],[.018,0]]:[[.014,aperture],[.0166,.6*aperture],[.018,0]],lens,
   {normal:(a,[d,r])=>[-sin(a)*r,.014,cos(a)*r]})
 }
 function face(){
  // Communications hood, jaw, cheeks and brow. The eye line is at local
  // z = 0. No facial animation or change in expression between poses.
  const cap=(a,[z,w,d,y])=>[w*sin(a),y+d*cos(a),z]
  sweep('rubber',seal,far?10:36,[[-.161,.063,.069,-.067],[-.088,.075,.055,-.076],
   [.022,.092,.054,-.084],[.046,.088,.061,-.081],[.066,.083,.086,-.076],
   [.083,.075,.08,-.071],[.096,.065,.067,-.069],[.105,.053,.055,-.067],
   [.113,.04,.041,-.067],[.118,.025,.026,-.067],[.121,0,0,-.067]],cap,{smooth:true})
  const skin=(a,p)=>{
   const [x,y,z]=cap(a,p)
   return [x,y+(p[4]||0)*Math.max(0,cos(a))**42,z]
  }
  const jaw=[[-.104,.03,.042,-.046],[-.089,.046,.062,-.055],[-.054,.066,.079,-.072],
   [-.031,.073,.084,-.078,.021],[0,.077,.082,-.076,.008],[.017,.078,.089,-.078,.003],[.068,.074,.083,-.079]]
  const profile=far?jaw:[[-.108,.023,.024,-.049],jaw[0],[-.099,.036,.058,-.056],jaw[1],
   [-.078,.054,.068,-.065],[-.065,.061,.075,-.069],jaw[2],[-.047,.068,.08,-.074,.002],
   [-.041,.07,.082,-.076,.004],[-.037,.072,.083,-.077,.014],jaw[3],
   [-.025,.075,.085,-.079,.018],[-.017,.077,.086,-.08,.013],[-.007,.077,.084,-.078,.01],
   jaw[4],[.008,.077,.087,-.078,.006],jaw[5],[.039,.077,.089,-.079],jaw[6]]
  sweep('rubber','ad7960',far?10:56,profile,skin,{smooth:true})
  if(far)return
  // Drape the features over the same cross sections as the head.
  function at(x,z,h){
   const i=profile.findIndex(p=>p[0]>=z),p=profile[i-1],q=profile[i]
   const k=(z-p[0])/(q[0]-p[0])
   const section=[0,1,2,3,4].map(j=>(p[j]||0)*(1-k)+(q[j]||0)*k)
   const [,y]=skin(Math.asin(x/section[1]),section)
   return [x,y+h,z]
  }
  for(const s of [-1,1]){
   const ear=(a,[x,r])=>[s*x,-.081+s*r*sin(a),-.016+.13*s*r*sin(a)+r*1.32*cos(a)]
   sweep('rubber','48515b',18,[[.063,.034],[.086,.038],[.101,.033],[.103,0]],ear)
   const eye=(u,v)=>at(s*.031+u*.013,v*.004*(1-.97*u*u)+s*.001*u,.001+.001*(1-u*u)*(1-v*v))
   sweep('rubber','b9a396',14,[-1,0,1],eye,{a:-1,b:1,smooth:true})
   sweep('rubber','322924',16,[.0039,.002,0],(a,r)=>at(s*.031-r*sin(a),r*cos(a),.003-.2*r),{smooth:true})
   sweep('rubber','5a382c',12,[1,1.37],eye,{a:-1,b:1})
   sweep('rubber','50352c',14,[-1,1],(u,v)=>{
    const w=1-u*u
    return at(s*.032+.021*u,.013+.003*w-.001*u*s+.0024*v*(.1+.9*w),.001)
   },{a:-1,b:1})
  }
  sweep('rubber','714139',14,[-.0013,0,.0013],(u,h)=>
   at(.022*u,-.055+h*(1-.95*u*u)+.0007*cos(PI*u),.001),{a:-1,b:1})
  // Microphone boom, from the earpiece to just beside the mouth.
  sweep('rubber','4d565e',8,range(9,1.4),(a,t)=>{
   const r=.086+.003*sin(a)
   return [-.014-r*cos(t),-.063+r*sin(t),-.027-.025*t+.003*cos(a)]
  },{smooth:true})
  sweep('rubber',seal,12,[[-.041,.008],[-.038,.01],[-.021,.01],[-.017,.006],[-.017,0]],
   (a,[x,r])=>[x,.021+r*sin(a),-.062+r*cos(a)])
 }
 return Array.from(pieces,([kind,attributes])=>{
  const g=new T.BufferGeometry()
  for(const [name,arr] of Object.entries(attributes))g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  return [kind,g]
 })
}
