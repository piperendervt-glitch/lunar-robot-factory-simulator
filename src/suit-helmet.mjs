// Fixed to the HUT. Metres from the midpoint between the eyes, +Y forward.
import * as T from 'three'
import {casework} from './suit-helmet-parts.mjs'
import {pivots} from './suit-helmet-pivots.mjs'

const {sin,cos,PI,exp,abs,asin}=Math,range=(n,r=1)=>Array.from({length:n+1},(_,i)=>i*r/n)
const seal='252931'

export function helmetParts(far,visor,hardwareOnly=false){
 const pieces=new Map()
 // Sweep a profile around an arc. Smooth across meridians but split the
 // normals between profile steps on turned metal. Collapse the polar fans.
 function sweep(kind,colour,n,profile,point,{a=0,b=2*PI,smooth=false,normal,light,coat}={}){
  if(!pieces.has(kind))pieces.set(kind,{position:[],normal:[],color:[]})
  const g=pieces.get(kind),rgb=new T.Color('#'+colour).toArray()
  // Reuse the unused cloth coordinates on the paint. Leave both
  // components zero on the liner, fittings and the unpainted edges.
  if(coat&&!g.clothUV)g.clothUV=new Array(g.position.length/3*2).fill(0)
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
   return {p,v:v.normalize(),l:light?light(angles[j],profile[i]):1,uv:coat?.(angles[j],profile[i])}
  }
  const face=new T.Vector3(),edge=new T.Vector3()
  function tri(p,q,r){
   face.subVectors(q.p,p.p).cross(edge.subVectors(r.p,p.p))
   if(face.lengthSq()<1e-22)return
   for(const h of [p,q,r]){
    g.position.push(h.p.x,h.p.y,h.p.z)
    const v=h.v.dot(face)>1e-15?h.v:face.normalize()
    g.normal.push(v.x,v.y,v.z)
    g.color.push(rgb[0]*h.l,rgb[1]*h.l,rgb[2]*h.l)
    if(g.clothUV)g.clothUV.push(h.uv?.[0]??0,h.uv?.[1]??0)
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
 }
 const y0=-.094
 casework(sweep,far,visor)
 pivots(sweep,far)
 if(!hardwareOnly&&(!visor||!far))face()
 collar()
 function collar(){
  // Bias the contact ring under the chin. Below it the padded shroud
  // follows the V of the upper chest, spreading and creasing at its foot.
  const neck=(a,[z,r,d,sag,fold=0])=>{
   const c=cos(a),s=sin(a),f=Math.max(0,c)
   const v=f**3*(1-.88*(Math.hypot(s,.073)-.073))
   const warp=.002*sin(7*a+2*sag)+.0017*sin(12*a+30*z)+.0026*cos(3*a+2*sag)
   const ease=sin(PI*Math.min(1,sag/.046))
   const dart=s-.025+.09*sin(43*sag)
   const crease=.0022*sin(11*a+3*ease+.9)*f+.0018*sin(4*a-.6)
   const pinch=.0037*exp(-160*dart*dart)*f
   const wrinkle=.0024*sin(17*a-26*sag+cos(4*a))*cos(6*a-59*sag)
   return [(r+fold*(warp+wrinkle))*s,y0-.019+(d+fold*(warp+wrinkle-pinch))*c+(.009*ease+.013*fold)*f**3,
    z-.018*Math.max(0,1-sag/.019)-.021*c-.025*f*f-sag*v+fold*(warp+1.4*wrinkle+crease)]
  }
  const m=far?32:66
  const low=[-.152,.173,.166,.048,.8],mid=[-.133,.175,.165,.015,.35],top=[-.107,.153,.135,0]
  // The soft lower gaiter has two diagonal tucks pulled from opposing
  // corners of the opening. A shorter tuck dies out at the right seam.
  // The hard neck seal above retains the original bearing profile.
  const shroud=[-1,...range(far?4:12)]
  const bell=x=>exp(-x*x)
  const tuckAt=(a,t)=>t-.69+.14*sin(a)+.043*cos(4*a)
  // The tucked side sees less of the ground and breastplate. Use
  // the same black compound on the nape and the chest overlap.
  function contact(a,t){
   if(t<0)return .58
   const rim=1-.24*bell((t-.035)/.065)-.31*bell((t-1)/.20)
   return rim*(1-.35*Math.max(0,-cos(a))*bell(tuckAt(a,t)/.123))
  }
  function gaiter(a,t,flap=false){
   if(t<0)return neck(a,flap?[-.167,.158,.151,.04,.6]:[-.207,.146,.14,.032])
   const p=neck(a,low),q=neck(a,mid)
   const [x,y,z]=p.map((v,i)=>v+(q[i]-v)*t)
   const s=sin(a),c=cos(a),ease=sin(PI*t)
   const dart=(d,w)=>bell(d/w)-.72*bell((d/w+.96)*1.7)
   const turn=Math.max(0,c)*(
    dart(t-.81-.79*s,.142)*bell((s+.31)/.33)+
    dart(t-.84+.81*s,.158)*bell((s-.36)/.37)+
    .67*dart(t+.02-.63*s,.111)*bell((s-.38)/.24))
   // The rear overlap is pulled lower on the side with the longer
   // shoulder strap. Let the lower lip turn under the upper rubber.
   const rear=Math.max(0,-c)
   const tuck=tuckAt(a,t)
   const lift=ease*(.003+.0054*turn+.0014*cos(7*a+2*t)
    +rear*(.0091*bell((tuck+.31)/.35)-.0037*bell(tuck/.135)))
   return [x+s*lift,y+c*lift,z+.0018*turn*ease-rear*(.032*(1-t)+.014*s*ease)]
  }
  const coated='313131'
  sweep('collar',coated,m,shroud,gaiter,{smooth:true,light:contact})
  // Hook-and-loop facing under the neck dam. Taper into the bottom of
  // the V, following the bias fold instead of bridging it with a buckle.
  {
   const flap=[...shroud,2]
   sweep('collar',coated,far?6:16,flap,(u,t)=>{
    const f=Math.max(0,Math.min(1,t))
    const a=u*(.104+.079*f)-.009+.046*(f-.5)
    const [x,y,z]=t>1?neck(a,[-.132,.172,.149,.013]):gaiter(a,t,true)
    const roll=.002-.005*u**14-.0006*bell((abs(u)-.78)/.092)+.0012*sin(4.4*f-1.5*u)
    return [x,y+roll,z-.0017*u*u]
   },{a:-1,b:1,smooth:true,light:(u,t)=>contact(0,Math.min(1,t))*(1-.13*bell((abs(u)-.79)/.09))})
  }
  sweep('collar',coated,m,far?[mid,[-.12,.175,.163,.006],top]:
   [mid,[-.132,.172,.162,.013],[-.129,.172,.164,.008],[-.128,.176,.165,.004],
    [-.124,.178,.165,.003],[-.117,.178,.161,.001],[-.112,.173,.154,0],[-.108,.165,.144,0],top],neck,
    {smooth:true,light:(a,[z])=>1-.33*bell((z+.13)/.003)-.3*bell((z+.107)/.005)})
  // Narrow polished bead on the otherwise matte coated fabric.
  if(!far)sweep('welting',coated,m,[[-.1178,.1781,.1617,.001],[-.117,.1785,.1617,.001],
    [-.1158,.1775,.1603,.0007],[-.1146,.175,.156,0]],neck,{smooth:true})
 }
 function face(){
  // Keep the cranium, ear cushions and microphone in the shade of
  // a dark knitted communications hood. Coordinates relative to eyes.
  const cap=(a,[z,w,d,y])=>{
   const brim=w?exp(-(((z-.041)/.036)**2)):0
   return [w*sin(a),y+d*cos(a),z+brim*(.008*cos(2*a)+.002*sin(a+.4)+(far?0:.018*Math.max(0,cos(a))))]
  }
  const hood=[[-.166,.081,.074,-.067],[-.088,.073,.069,-.068],
   [-.038,.087,.053,-.077],[.017,.086,.051,-.077],
   [.024,.087,.083,-.071],[.027,.088,.09,-.071],[.032,.088,.093,-.071],
   [.039,.088,.093,-.071],[.043,.085,.091,-.071],[.045,.084,.09,-.071],
   [.049,.085,.091,-.071],[.055,.083,.089,-.071],
   [.073,.076,.078,-.071],[.088,.063,.066,-.071],[.098,.049,.052,-.071],
   [.104,.035,.037,-.071],[.109,.017,.018,-.071],[.11,0,0,-.071]]
  sweep('cloth','151516',far?10:20,hood,cap,{smooth:true,
   light:(a,[z])=>z===.043?.53:.85+.12*cos(10*a+sin(3*a)+14*z)})
  if(!far)for(const side of [-1,1]){
   // The hat is cut in gores. The bands are turned under at the rolled
   // brim and run up the temples, flattening as they reach the crown.
   const offset=side*.77
   sweep('pad','19191a',3,hood.slice(5,-1),(a,[z,w,d,y])=>
    cap(a,[z,w+.001,d+.001,y]),{a:offset-.023,b:offset+.023,smooth:true})
  }
  const head=[[-.104,.032,.051,-.055],[-.096,.041,.067,-.059],
   [-.072,.062,.075,-.063],[-.043,.071,.08,-.068],[-.02,.076,.081,-.072],
   [.002,.076,.082,-.073],[.021,.078,.087,-.073],[.049,.078,.085,-.071],[.065,.07,.078,-.071]]
  const gaussian=(x,w)=>exp(-((x/w)**2))
  const skin=(a,[z,w,d,y])=>{
   const x=w*sin(a),front=Math.max(0,cos(a)),u=abs(x)
   const cheek=gaussian(u-.036,.022),lip=gaussian(u,.023)
   // Narrow bridge, rounded tip and a pair of lower, wider alae.
   const nose=.012*gaussian(x-.00035,.010)*gaussian(z+.013,.025)
    +.014*gaussian(x-.00055,.009)*gaussian(z+.029,.009)
    +.009*gaussian(u-.0124,.0059)*gaussian(z+.032+.052*x,.0056)
   // A relaxed brow runs into the bridge. Roll the lower socket
   // gently into the cheek, with a slightly higher cheek on one side.
   const arc=.0165+.018*x-.002*gaussian(u-.051,.011)
   const eye=gaussian(u-.03,.022)*(.004*gaussian(z-arc,.012)-.007*gaussian(z,.011))
    +.0022*gaussian(u-.03,.016)*gaussian(z+.008,.0047)
   const fold=.017-.42*(z+.031)
   const mouth=lip*(.005*gaussian(z+.05,.012)+.005*gaussian(z+.061,.008))
    -.00135*gaussian(u-fold,.005)*gaussian(z+.043,.014)
    -.0017*gaussian(u-.025,.0048)*gaussian(z+.056-.025*x,.004)
   const jaw=.005*gaussian(u,.026)*gaussian(z+.086,.013)
   const malar=.0075*cheek*gaussian(z+.022-.04*x,.017)
    +.0022*gaussian(u-.035,.018)*gaussian(z+.043,.019)
    -.002*gaussian(u-.048,.017)*gaussian(z+.061,.02)
   const plane=.005*(1-gaussian(u,.034))*gaussian(z+.003,.055)
   return [x,y+d*cos(a)+front*(nose+eye+mouth+jaw+malar+plane),z]
  }
  // The chin and temples are deeply recessed between the ear cups
  // and the lined return of the pressure shell. Leave the forehead,
  // cheekbones and nose exposed through the opening in the hood.
  const openingLight=(a,[z,w])=>{
   const u=abs(w*sin(a)),front=Math.max(0,cos(a))
   const brow=gaussian(z-.018,.011)*gaussian(u,.062)
   const cheek=gaussian(z+.019,.013)*gaussian(u-.037,.021)
   const nose=gaussian(z+.014,.024)*gaussian(u,.011)
   const aperture=.22+front*(.43+.16*brow+.24*cheek+.18*nose)
   const shadow=.54*gaussian(u-.03,.018)*gaussian(z-.001,.009)
    +.49*gaussian(z+.037,.004)*gaussian(u,.018)
    +.31*gaussian(z+.067,.005)*gaussian(u,.021)
   return aperture*(1-shadow)*(1-.68*gaussian(z-.046,.012))
  }
  const complexion=far?'51372c':'9f8066'
  if(far){
   sweep('skin',complexion,10,head,skin,{smooth:true,light:openingLight})
   return
  }
  const row=z=>{
   const i=Math.max(1,head.findIndex(p=>p[0]>=z)),p=head[i-1],q=head[i]
   return p.map((v,j)=>v+(q[j]-v)*(z-p[0])/(q[0]-p[0]))
  }
  // Sculpt by interpolating the facial cross sections. Bake the contact
  // shade under the hat, along the jaw and inside the eye sockets.
  const profile=[-104,-96,-87,-77,-70,-66,-62,-59,-56,-52,-48,-43,-39,-36,-33,-30,-27,
   -22,-17,-13,-9,-5,0,5,10,15,20,26,34,43,53,64].map(z=>row(z*.001))
  // Concentrate the meridians around the nose and mouth.
  const angle=u=>.62*u+.42*u**3+.74*u**9
  sweep('skin',complexion,44,profile,(u,p)=>skin(angle(u),p),{
   smooth:true,a:-1,b:1,light:(u,p)=>openingLight(angle(u),p)})
  const at=(x,z,r)=>{
   const p=row(z),a=asin(x/p[1])
   return [x,skin(a,p)[1]+r,z]
  }
  for(const s of [-1,1]){
   const ear=(a,[x,r,fold=0])=>{
    const q=r+.0013*fold*sin(13*a+104*x)*cos(3*a+s)
    return [s*x,-.066+s*q*sin(a),-.017+.18*s*q*sin(a)+q*1.37*cos(a)]
   }
   sweep('pad','141415',14,[[.061,.031],[.064,.037,.5],[.069,.042,1],[.076,.043,1],
    [.081,.041,.6],[.085,.037]],ear,{smooth:true})
   // The fabric lip is tucked into the cushion in short sections.
   sweep('pad','141719',14,[[.084,.039],[.087,.039],[.088,.037]],ear,{smooth:true,
    light:a=>.14+.54*Math.max(0,cos(3*a+s)+.28*cos(5*a))})
   sweep('pad','171819',14,[[.087,.037],[.09,.038],[.098,.036],[.103,.033],
    [.104,.028],[.102,0]],ear,{smooth:true})
   // The highest point of the upper lid is nasal to the pupil.
   // The low point of the lower lid is temporal to it.
   const eye=(u,v,roll=3.3-1.1*v*v)=>{
    const h=1-.97*u*u,t=u*s
    const z=.00022*s+.00062*t+h*((.00365+.00016*s)*v+.00032-.00074*t)
    return at(s*.031+.014*u,z,Math.min(.00046,.0004*roll)+h*(.001*roll+.00135*t))
   }
   const strip={a:-1,b:1,smooth:true}
   sweep('skin','8e8578',12,[-1,0,1],eye,{...strip,light:(u,v)=>.42-.18*v-.12*u*u})
   sweep('skin','382f28',14,[.0054,.003,.0024,0],(a,r)=>{
    const u=-r*sin(a)/.014,v=.61*r*cos(a)/.00365
    const p=eye(u,v)
    p[1]+=.00042+.00066*(1-v*v-u*u)
    return p
   },{smooth:true,light:(a,r)=>r<.0025?.15:.94+.27*cos(7*a)})
   sweep('skin','30221a',12,[.78,1],(u,v)=>eye(u,v,3.7-1.1*v*v),strip)
   // Turn the skin over the lid margin and taper back into the
   // socket. Blend both ends at the canthi, under the outer lashes.
   for(const k of [-1,1]){
    const lid=k<0?[[2.4,0,.55],[1.56,1.35,.50],[1.17,2.45,.59],[1,2.2,.41]]:
     [[1,2.6,.29],[1.16,3.1,.39],[1.67,1.75,.45],[2.35,0,.48]]
    sweep('skin',complexion,12,lid,(u,[v,roll])=>eye(u,k*v,roll),
     {...strip,light:(u,[,,l])=>l*(1-.25*u*u)})
   }
   sweep('skin','38271d',10,[-1,0,1],(u,v)=>{
    const z=-.036-.00055*s+.00175*v*(1-.95*u*u)+.0011*s*u+.00075*(1-u*u)
    return at(.0094*s+.004*u,z,.00086)
   },{...strip,light:(u,v)=>.25+.4*u*u+.19*v*v})
  }
  const lips=(u,h)=>{
   const z=-.056-.00043*cos(2*PI*u)+.00042*u
   const height=h>0?h*(1+.28*gaussian(abs(u)-.29,.2)):h
   return at(.025*u,z+height*(1-.94*u*u),.00048+.0017*sin(PI*abs(h)/.0056)*(1-u*u))
  }
  const lipStrip={a:-1,b:1,smooth:true,light:(u,h)=>.61+.30*abs(h)/.005-.10*u*u}
  sweep('skin','896851',16,[-.0056,-.0032,-.0015,-.00052],lips,lipStrip)
  sweep('skin','38261b',16,[-.00052,.00052],lips,lipStrip)
  sweep('skin','815f47',16,[.00052,.002,.0032,.0044],lips,lipStrip)
  // A swept flexible boom projects forward from the ear pad.
  sweep('rubber','4d565e',10,range(14,1.47),(a,t)=>{
   const r=.089+.003*sin(a)
   return [-.011-r*cos(t),-.063+r*sin(t),-.027-.021*t+.003*cos(a)]
  },{smooth:true})
  sweep('pad',seal,16,[[-.045,.008],[-.041,.012],[-.023,.012],[-.018,.006],[-.018,0]],
   (a,[x,r])=>[x,.024+r*sin(a),-.059+r*cos(a)],{smooth:true})
 }
 // Let the head occlude the back of the hood and pressure vessel
 // before running the cloth and lining shaders on either surface.
 if(!far&&!hardwareOnly)for(const kind of ['cloth','lining']){
  const layer=pieces.get(kind)
  pieces.delete(kind)
  pieces.set(kind,layer)
 }
 return Array.from(pieces,([kind,attributes])=>{
  const g=new T.BufferGeometry()
  for(const [name,arr] of Object.entries(attributes)){
   if(name==='clothUV')g.setAttribute(name,new T.Uint16BufferAttribute(arr.map(x=>Math.round(65535*x)),2,true))
   else g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  }
  // Only the deployed near foil travels in the transparent batch.
  if(kind==='gold'&&visor&&!far)g.userData.film=true
  return [kind,g]
 })
}
