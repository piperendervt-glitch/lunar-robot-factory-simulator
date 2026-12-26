// Fixed to the HUT. Metres from the midpoint between the eyes, +Y forward.
import * as T from 'three'

const {sin,cos,PI,exp,abs,asin}=Math,range=(n,r=1)=>Array.from({length:n+1},(_,i)=>i*r/n)
const white='e6e9ec',seal='252931',iron='79828c',liner='12171e'

export function helmetParts(far,visor){
 const pieces=new Map()
 // Sweep a profile around an arc. Smooth across meridians but split the
 // normals between profile steps on turned metal. Collapse the polar fans.
 function sweep(kind,colour,n,profile,point,{a=0,b=2*PI,smooth=false,normal,light}={}){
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
   return {p,v:v.normalize(),l:light?light(angles[j],profile[i]):1}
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
 // The two filters have distinct curvatures and walls. The clear
 // pressure vessel stays put. The outer visor and short sun peak slide
 // together under the crown. Model just the exposed edge when stowed.
 // Eyes sit 94 mm in front of the pivot line. This preserves sight
 // over the chest console and under the peak even with the shade down.
 const n=far?32:96, y0=-.094, z0=.007
 const rim=new Map()
 const opening=a=>{
  if(rim.has(a))return rim.get(a)
  const c=cos(a),s=sin(a)
  // Leave a continuous painted chin lip above the neck dam, including
  // at eye level where the camera looks down along the tilted shell.
  const top=visor?.556:.92,p=c>0&&visor?2.18:2
  const t=asin((abs(c/(c>0?top:.768))**p+abs(s/.97)**p)**(-1/p))
  rim.set(a,t)
  return t
 }
 const spheroid=(a,t,w,d,h)=>[w*sin(t)*sin(a),y0+d*cos(t),z0+h*sin(t)*cos(a)]
 const gradient=(a,t,w,d,h)=>[sin(t)*sin(a)/w,cos(t)/d,sin(t)*cos(a)/h]
 const enamel=(a,t,r=0)=>spheroid(a,t,.181+r,.206+r,.201+r)
 const wall=(a,u)=>{
  const t=opening(a)+.059
  return t+(PI-t)*u
 }
 sweep('shell',white,n,range(far?16:44),(a,u)=>enamel(a,wall(a,u)),{
  normal:(a,u)=>gradient(a,wall(a,u),.181,.206,.201),
  light:(a,u)=>{
   // Contact shade below the pivot fairings, rear port, sliding
   // channel and neck seal, in the coordinates of the outer wall.
   const t=wall(a,u), x=sin(t)*sin(a),z=sin(t)*cos(a)
   const port=cos(t)<0?exp(-45*(x*x+(z+.32)**2)):0
   return 1-.59*Math.max(0,-z)**5-.21*exp(-16*(1-abs(x)))-.36*port-.12*exp(-58*u)
  }
 })
 // The roll on the opening carries a thin metal retainer and a rounded,
 // recessed elastomer seal. All three use the exact same trim curve.
 const edge=(a,[angle,mm])=>enamel(a,opening(a)+angle,.001*mm)
 sweep('shell',white,n,far?[[.031,-1],[.059,0]]:
  [[.023,-4],[.025,-1.7],[.031,.05],[.04,.65],[.05,.35],[.059,0]],edge,{smooth:true,
   light:(a,[t])=>{
    const wear=Math.max(0,-cos(a))*(.7+.3*sin(9*a-.8)*cos(15*a))
    return .89-.43*wear*exp(-(((t-.03)/.01)**2))
   }})
 sweep('rubber',seal,n,far?[[-.006,-9],[.031,-1]]:
  [[-.006,-9],[-.002,-6],[.004,-4.4],[.014,-3.7],[.02,-4],[.023,-4]],edge,{smooth:true})
 if(!far)sweep('metal',iron,n,[[.014,-3.68],[.017,-3.4],[.021,-3.4],[.023,-3.8]],edge)
 if(visor){
  sweep('gold','ffffff',n,range(far?6:24),(a,u)=>enamel(a,opening(a)*u,-.008),{
   normal:(a,u)=>gradient(a,opening(a)*u,.173,.198,.193)
  })
 }else{
  sweep('glass','ffffff',n,range(far?6:24,PI/2),(a,t)=>spheroid(a,t,.127,.175,.165),{
   normal:(a,t)=>gradient(a,t,.127,.175,.165)
  })
  // A return from the visor track to the transparent vessel. Winding
  // goes from the smaller inside radius to the outer opening.
  const returnWall=(a,u)=>{
   const t=opening(a)-.006
   const inside=spheroid(a,t+.051,.126,.174,.164)
   const outside=enamel(a,t,-.009)
   return inside.map((x,i)=>x+(outside[i]-x)*u)
  }
  sweep('rubber',liner,n,[0,1],returnWall)
  if(!far)sweep('gold','ffffff',32,[[-.023,-9],[-.006,-8]],edge,{a:-1.235,b:1.235})
  // Run the lining all the way to the moulding. Its boundary must have
  // the same meridians as the return to avoid light leaks in profile.
  const lining=(a,u)=>spheroid(a,PI*(1-u)+(opening(a)+.045)*u,.126,.174,.164)
  sweep('pad','12161a',n,range(far?3:8),lining,{smooth:true})
  face()
 }
 // The painted halves overlap at a fine curved joint running around
 // the occiput. The edges roll into a graphite-coloured expansion gap.
 if(!far){
  const seam=(a,[t,r])=>{
   const b=.15*sin(a)**2+t
   const q=r*.001
   return [(.181+q)*cos(a)*cos(b),y0-(.206+q)*sin(a)*cos(b),z0+(.201+q)*sin(b)]
  }
  const arc={a:0,b:PI}
  sweep('shell',white,56,[[-.019,-.6],[-.012,.6],[-.008,.65],[-.005,.23]],seam,arc)
  sweep('rubber','575b5b',56,[[-.005,.23],[.005,.34]],seam,arc)
  sweep('shell',white,56,[[.005,.34],[.008,1],[.013,1.2],[.022,-.6]],seam,arc)
 }
 // Recessed service port with a captive dust plug on the lower rear.
 const socket=(a,[h,r])=>[r*sin(a),y0-.194-.95*h-.319*r*cos(a),-.057-.319*h+.95*r*cos(a)]
 if(far){
  sweep('rubber',seal,12,[[-.004,.027],[.004,.022],[.004,0]],socket)
 }else{
  sweep('shell','cccfcf',32,[[-.008,.032],[.001,.031],[.004,.027],[.004,.025]],socket,{smooth:true})
  sweep('metal',iron,32,[[.004,.025],[.005,.023],[.005,.021],[.002,.019]],socket)
  sweep('rubber',liner,32,[[.002,.019],[.001,.015],[.004,.013],[.005,.009]],socket)
  sweep('metal','535655',24,[[.005,.009],[.0057,.008],[.0057,.006]],socket)
  sweep('rubber',liner,24,[[.0057,.006],[.004,.005],[.004,0]],socket)
 }
 for(const s of [-1,1]){
  // The pivot fairings carry flush work light and recording lenses.
  const axis=(a,[x,r])=>[s*x,y0+s*r*sin(a),z0+r*cos(a)]
  const m=far?10:40
  sweep('shell','dbdbd6',m,far?[[.167,.042],[.194,.038]]:
   [[.167,.038],[.177,.044],[.181,.043],[.184,.040],[.185,.037]],axis,{smooth:true})
  sweep('metal',iron,m,far?[[.194,.038],[.194,0]]:
   [[.185,.037],[.187,.037],[.188,.035],[.188,.031]],axis)
  if(far)continue
  sweep('rubber',seal,m,[[.188,.031],[.187,.03],[.187,.028]],axis)
  sweep('shell','dcdcd6',m,[[.187,.028],[.191,.027],[.193,.025],[.194,.021],[.194,.015],[.194,0]],axis,{smooth:true})
  // Four captive pin screws hold the pivot cap to the axle.
  for(const t of [.18,1.75,3.32,4.89]){
   const pin=(a,[x,r])=>[s*x,y0-.0215*cos(t)+s*r*sin(a),z0+.0215*sin(t)+r*cos(a)]
   sweep('metal',iron,14,[[.1938,.0033],[.19435,.0029],[.1946,.0024],[.1946,.00153]],pin)
   sweep('rubber',seal,6,[[.19454,.0019],[.19415,.0014],[.1941,0]],pin)
  }
  const lens=(a,[d,r])=>[s*.181-r*sin(a),y0+d,z0+.016+r*cos(a)]
  sweep('shell','dadddb',24,[[.008,0],[.008,.011],[.018,.013],[.038,.0125],[.043,.012],[.045,.011]],lens,{smooth:true})
  sweep('rubber',seal,24,[[.045,.011],[.046,.01],[.046,.009],[.045,.0085]],lens)
  sweep('lamp',s>0?'cadae4':'142636',24,[[.045,.0085],[.0458,.006],[.0464,0]],lens,{smooth:true})
 }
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
    z-.021*c-.025*f*f-sag*v+fold*(warp+1.4*wrinkle+crease)]
  }
  const m=far?32:80
  const low=[-.152,.173,.166,.048,.8],mid=[-.133,.175,.165,.015,.35],top=[-.107,.153,.135,0]
  // The soft lower gaiter has two diagonal tucks pulled from opposing
  // corners of the opening. A shorter tuck dies out at the right seam.
  // The hard neck seal above retains the original bearing profile.
  const shroud=[-1,...range(far?4:14)]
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
   sweep('collar',coated,far?6:20,flap,(u,t)=>{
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
   return [w*sin(a),y+d*cos(a),z+brim*(.008*cos(2*a)+.002*sin(a+.4))]
  }
  const hood=[[-.166,.081,.074,-.067],[-.088,.073,.069,-.068],
   [-.038,.087,.053,-.077],[.017,.086,.051,-.077],
   [.024,.087,.083,-.071],[.027,.088,.09,-.071],[.032,.088,.093,-.071],
   [.039,.088,.093,-.071],[.043,.085,.091,-.071],[.045,.084,.09,-.071],
   [.049,.085,.091,-.071],[.055,.083,.089,-.071],
   [.073,.076,.078,-.071],[.088,.063,.066,-.071],[.098,.049,.052,-.071],
   [.104,.035,.037,-.071],[.109,.017,.018,-.071],[.11,0,0,-.071]]
  sweep('cloth','151516',far?10:40,hood,cap,{smooth:true,
   light:(a,[z])=>z===.043?.53:.85+.12*cos(10*a+sin(3*a)+14*z)})
  if(!far)for(const side of [-1,1]){
   // The hat is cut in gores. The bands are turned under at the rolled
   // brim and run up the temples, flattening as they reach the crown.
   const offset=side*.77
   sweep('pad','19191a',3,hood.slice(5,-1),(a,[z,w,d,y])=>
    cap(a,[z,w+.001,d+.001,y]),{a:offset-.023,b:offset+.023,smooth:true})
  }
  const head=[[-.104,.032,.051,-.055],[-.096,.041,.067,-.059],
   [-.072,.059,.075,-.065],[-.043,.067,.08,-.071],[-.02,.073,.081,-.073],
   [.002,.073,.082,-.073],[.021,.075,.087,-.073],[.049,.076,.085,-.071],[.065,.07,.078,-.071]]
  const gaussian=(x,w)=>exp(-((x/w)**2))
  const skin=(a,[z,w,d,y])=>{
   const x=w*sin(a),front=Math.max(0,cos(a)),u=abs(x)
   const cheek=gaussian(u-.037,.019),lip=gaussian(u,.022)
   const nose=gaussian(u,.011)*(.014*gaussian(z+.015,.023)+.013*gaussian(z+.031,.007))
    +.008*gaussian(u-.012,.007)*gaussian(z+.034,.005)
   const eye=gaussian(u-.03,.02)*(.004*gaussian(z-.013,.009)-.008*gaussian(z,.009))
   const mouth=lip*(.0046*gaussian(z+.052,.0055)+.0044*gaussian(z+.061,.005))
   const jaw=.004*gaussian(u,.026)*gaussian(z+.086,.013)
   return [x,y+d*cos(a)+front*(nose+eye+mouth+jaw+.005*cheek*gaussian(z+.021,.016)),z]
  }
  // The chin and temples are deeply recessed between the ear cups
  // and the lined return of the pressure shell. Leave the forehead,
  // cheekbones and nose exposed through the opening in the hood.
  const openingLight=(a,[z,w])=>{
   const u=abs(w*sin(a)),front=Math.max(0,cos(a))
   const brow=gaussian(z-.018,.011)*gaussian(u,.062)
   const cheek=gaussian(z+.019,.013)*gaussian(u-.037,.021)
   const nose=gaussian(z+.014,.024)*gaussian(u,.011)
   const aperture=.055+front*(.028+.19*brow+.27*cheek+.26*nose)
   return aperture*(1-.78*gaussian(u-.03,.022)*gaussian(z-.001,.009))
  }
  const complexion='51372c'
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
  const profile=range(54).map(t=>row(-.104+t*.168))
  sweep('skin',complexion,68,profile,skin,{smooth:true,a:-2,b:2,light:openingLight})
  const at=(x,z,r)=>{
   const p=row(z),a=asin(x/p[1])
   return [x,skin(a,p)[1]+r,z]
  }
  for(const s of [-1,1]){
   const ear=(a,[x,r,fold=0])=>{
    const q=r+.0013*fold*sin(13*a+104*x)*cos(3*a+s)
    return [s*x,-.066+s*q*sin(a),-.017+.18*s*q*sin(a)+q*1.37*cos(a)]
   }
   sweep('pad','141415',36,[[.061,.031],[.064,.037,.5],[.069,.042,1],[.076,.043,1],
    [.081,.041,.6],[.085,.037]],ear,{smooth:true})
   sweep('rubber','141719',32,[[.084,.039],[.087,.039],[.088,.037]],ear)
   sweep('pad','171819',32,[[.087,.037],[.09,.038],[.098,.036],[.103,.033],
    [.104,.028],[.102,0]],ear,{smooth:true})
   const eye=(u,v)=>{
    const h=1-.96*u*u
    return at(s*.031+.013*u,.001*u*s+v*.0031*h,.0008+.0022*h*(1-v*v))
   }
   sweep('skin','0e0908',20,[-1,-.5,0,.5,1],eye,{a:-1,b:1,smooth:true})
   sweep('skin','080504',20,[.0044,.003,.0016,0],(a,r)=>at(s*.0305-r*sin(a),.59*r*cos(a)-.00015,.00335-.128*r),{smooth:true})
   sweep('skin','080505',20,[.63,.87,1,1.17],eye,{a:-1,b:1,smooth:true})
   sweep('skin','120d0c',20,[-1,1],(u,v)=>{
    const h=1-u*u
    return at(s*.032+.021*u,.012+.004*h-.001*u*s+.0021*v*(.1+.9*h)+.0006*s,.0011)
   },{a:-1,b:1})
   sweep('skin','0b0706',12,[-1,0,1],(u,v)=>
    at(.008*s+.0038*u,-.036+.0015*v*(1-.96*u*u)+.0014*s*u,.0008),{a:-1,b:1})
  }
  const lips=(u,h)=>{
   const z=-.056+.00045*cos(2*PI*u)+.0013*u*u+.0009*u
   return at(.023*u,z+h*(1-.93*u*u),.0009)
  }
  sweep('skin','140b09',24,[-.005,-.003,-.00065],lips,{a:-1,b:1,smooth:true})
  sweep('skin','0a0505',24,[-.00065,.0007],lips,{a:-1,b:1})
  sweep('skin','120a08',24,[.0007,.003,.004],lips,{a:-1,b:1,smooth:true})
  // A swept flexible boom projects forward from the ear pad.
  sweep('rubber','4d565e',10,range(14,1.47),(a,t)=>{
   const r=.089+.003*sin(a)
   return [-.011-r*cos(t),-.063+r*sin(t),-.027-.021*t+.003*cos(a)]
  },{smooth:true})
  sweep('pad',seal,16,[[-.04,.008],[-.036,.012],[-.018,.012],[-.013,.006],[-.013,0]],
   (a,[x,r])=>[x,.024+r*sin(a),-.057+r*cos(a)],{smooth:true})
 }
 return Array.from(pieces,([kind,attributes])=>{
  const g=new T.BufferGeometry()
  for(const [name,arr] of Object.entries(attributes))g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  return [kind,g]
 })
}
