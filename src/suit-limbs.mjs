import {box as B,group} from './mesh.mjs'
import {patch,section,rigid,bearing,sleeve,tuck,round,chalk,piping,ivory,alloy,seal,slate,rad} from './suit-cut.mjs'

const {PI,cos,sin}=Math
export const thighLength=.385,shinLength=.346,ankleHeight=.15,upperLength=.278
const ice='a5c6db'

// The spats leave the rocker toe and the heel block exposed. Each tread
// lug spans half the width and leads toward the centre of the outsole.
export function boot(far,side){
 const bottom=-ankleHeight,n=far?10:32
 // Pull the vamp in under the ankle bearing. The top of the spat
 // must fit inside the race even on the diagonal of the rounded cut.
 const vamp=far?[[-.1,.078,.149,.049],[-.051,.078,.134,.037],[.012,.068,.07,0]]:[
  [-.106,.079,.149,.049],[-.098,.08,.15,.049],[-.078,.079,.147,.048],
  [-.056,.075,.136,.04],[-.043,.074,.119,.027],[-.022,.073,.087,.003],
  [-.011,.068,.07,0],[.033,.068,.068,0]]
 const pieces=[
  section('rubber',ice,n,[[bottom+.01,.041,.094,.049],[bottom+(far?0:.008),.076,.149,.049],[bottom+.013,.081,.151,.049],
   [bottom+.048,.082,.152,.049],[bottom+.054,.079,.15,.049]],.67),
  section('cloth',chalk,n,vamp,.73),
  ...bearing(far,.009,.084,.038),
  rigid('rubber',()=>B(0,.186,-.144,.051,.022,.012,ice))]
 if(far){
  pieces.push(rigid('rubber',()=>B(0,.049,-.139,.136,.261,.022,ice)))
  return pieces
 }
 pieces.push(rigid('rubber',()=>{
  B(0,.049,-.136,.144,.277,.016,'7894a6',.041)
  for(let j=0;j<9;j++){
   const y=-.079+j*.0315,w=.078-.016*(Math.abs(j-4)/4)**4
   for(const i of [-1,1])group([i*w*.51,y,0],.15*i,()=>B(0,0,-.144,w*.964,.022,.012,ice,.004,.001))
  }
 }),section('rubber','6b8394',n,[[-.102,.082,.152,.049],[-.098,.081,.152,.049]],.67))
 // Toe bumper and counter wrap up the vamp with a rolled welt.
 for(const toe of [true,false]){
  pieces.push(patch('rubber',toe?'dbdcd9':ice,18,5,(u,v)=>{
   const a=(toe?.5:1.5)*PI+(u-.5)*2.24
   const rise=sin(PI*u)**2*(toe?.053:.075)+.008
   const taper=v*v*rise
   return [(.082-.13*taper)*round(cos(a),.67),
    .049-(toe?.22:0)*taper+(.152-.21*taper)*round(sin(a),.67),-.099+v*rise]
  }))
 }
 // Section the same vamp at each edge of the strap. The two hems
 // roll back into the fabric, clear of the front of the ankle race.
 const band=[[-22,-1,.46],[-22,1.5,.43],[-21,2,.34],[-19,2.25,.34],[-17,2.45,.93],
  [0,3.2,1],[17,2.45,.93],[19,2.25,.34],[21,2,.34],[22,1.5,.43],[22,-1,.46]]
 const front=([z,r,s,c])=>c+s
 pieces.push(patch('cloth','c7c7be',24,band.length-1,(u,v,j)=>{
  const [edge,h,l]=band[j],y=.11+.001*edge,q=2*u-1
  const top=vamp.findIndex(row=>front(row)<y)
  const a=vamp[top-1],b=vamp[top]
  const crest=a[0]+(b[0]-a[0])*(front(a)-y)/(front(a)-front(b))
  const z=crest-(crest+.068)*Math.abs(q)**(2/.73)
  const k=vamp.findIndex(row=>row[0]>=z)
  const lo=vamp[k-1],hi=vamp[k],t=(z-lo[0])/(hi[0]-lo[0])
  const [,r,s,c]=lo.map((p,i)=>p+(hi[i]-p)*t)
  const x=r*Math.max(0,1-((y-c)/s)**(2/.73))**(.73/2)
  const rise=cos(q*PI/2),offset=.001*h-.006*Math.abs(q)**26
  return [Math.sign(q)*x+offset*sin(q*PI/2),y,z+offset*rise,l]
 }))
 // Seat the clasp on the tangent plane of the boot at the strap end.
 const clasp=rigid('metal',()=>{
  B(0,0,0,.012,.058,.036,alloy,.005,.003)
  B(.007*side,0,0,.005,.042,.017,seal,.002)
  B(.01*side,0,0,.005,.006,.021,alloy,.001)
 })
 clasp[1].rotateY(-.28*side).rotateZ(.18*side).translate(.0767*side,.11,-.065)
 pieces.push(clasp)
 return pieces
}

export function shin(far,side){
 const base=-shinLength
 const pieces=sleeve(far,side,base+.023,-.037,.094,.089,'shin')
 pieces.push(section('cloth',piping,far?10:32,far?[[base+.013,.074],[base+.018,.098],[base+.037,.098]]:
  [[base+.013,.079],[base+.016,.098],[base+.02,.1],[base+.026,.099],[base+.033,.1],[base+.036,.098],[base+.036,.09]]))
 return pieces
}

export function thigh(far,side,tape){
 const z=-thighLength
 const pieces=sleeve(far,side,z+.036,-.072,.097,.111,'thigh')
 // The oblique upper bearing fits into the pelvic opening. The lower
 // race isolates thigh twist from the soft hip joint.
 const n=far?10:28
 const rise=([x,y,z,l])=>[x,y,z+side*x*.53,l]
 pieces.push(section('pad',seal,n,far?[[-.098,.12],[-.042,.122]]:[
  [-.105,.106],[-.101,.119],[-.097,.122],[-.072,.124],[-.062,.122],[-.046,.112]],1,rise),
  section('cloth',chalk,n,[[-.088,.106],[-.042,.112],[.013,.115],[.074,.093],[.113,.033]],1,
   ([x,y,z],a)=>[x,y,z+side*x*.53*Math.min(1,(.074-z)/.116),.935+.064*cos(8*a+z*26)]),
  ...bearing(far,-.154,.115,.026,32))
 if(!far){
  pieces.push(section('metal',alloy,n,[[-.072,.123],[-.068,.125],[-.063,.122]],1,rise))
  pieces.push(section('cloth',piping,n,[[-.226,.103],[-.224,.119],[-.184,.119],[-.18,.105]]))
 }
 pieces.push(section('cloth',tape,n,[[-.216,.12],[-.194,.12]]))
 return pieces
}

// The abrasion pad follows the bisector of the joint. Six overlapping
// leaves open over the outside of the bend, gathering at the side darts.
export function jointPad(far,knee,flexion,side,inward=0){
 const dir=knee?1:-1,r=knee?.101:.082,h=knee?.119:.093,n=far?10:28
 if(flexion>90){
  // When kneeling the leaves fan out around the loaded patella.
  // The equator of the lower leaf touches the floor.
  const parts=[patch('cloth',chalk,n,far?7:17,(u,v)=>{
   const a=2*PI*u,b=(v-.5)*3.11
   return [.105*cos(a)*cos(b),.105*sin(a)*cos(b),.105*sin(b)]
  },true)]
  const leaves=far?2:6
  for(let j=0;j<leaves;j++){
   parts.push(patch('pad',slate,far?6:16,far?4:6,(u,v)=>{
    const a=(u-.5)*2.61,b=((j+v)/leaves-.5)*2.74
    const d=.112-.003*(2*v-1)**6
    return [-d*sin(a),d*cos(a)*cos(b),d*cos(a)*sin(b),.72+.28*sin(v*PI)]
   }))
  }
  return parts
 }
 // Curve the gusset and its facing together towards the two sleeve
 // axes. On the concave side, two darts run into the side seams.
 function bend(a,z,d,l){
  const shift=Math.sqrt(z*z+.00023)-.01
  return [d*cos(a)-side*shift*sin(inward*rad/2),
   d*sin(a)-dir*shift*sin(flexion*rad/2),z,l]
 }
 const parts=[patch('cloth',chalk,n,far?4:22,(u,v)=>{
  const a=2*PI*u,t=v*2-1,x=side*cos(a),y=-dir*sin(a)
  const slack=Math.max(0,y*.77+.23-(knee?0:.33*x))
  const fold=.007*slack*(1-t*t)*(tuck((t+.34+.24*x)/.14)+
   .86*tuck((.06+.16*x-t)/.132)+.72*tuck((t-.39+.19*x)/.16))
  const d=r*(1-.13*t**6)+fold
  return bend(a,t*h,d,.94+fold*67)
 },true)]
 const leaves=far?1:6
 const seams=far?[0,1]:[0,.147,.309,.508,.69,.859,1]
 for(let j=0;j<leaves;j++){
  function facing(u,v,returnDepth=0){
   const t=seams[j]+v*(seams[j+1]-seams[j]),w=2*u-1
   const a=PI*(dir*.5+w*((knee?.425:.46)-.057*(2*t-1)**4))
   const pleat=.0022*sin(28*u+5*t)*cos(11*u-5*t)*sin(PI*v)
   const turn=(2*v-1)**6
   const edge=far?0:.0024*(1-turn)+pleat
   const z=h*(2*t-1)*(1-.102*w**6)+.006*cos(a)*side+.004*sin(7*u+6*t)
   const d=r+.005+edge+.002*sin(PI*t)-.007*w**12-.004*(2*t-1)**12
   return bend(a,z,d-returnDepth,far?1:.95-.49*turn+pleat*68)
  }
  parts.push(patch('pad',slate,far?6:20,far?3:5,(u,v)=>facing(u,v)))
  // Turn both free ends into the sleeve. Keep the normals on each
  // return separate so they do not round off the stitched face.
  if(!far&&(j===0||j===leaves-1))
   parts.push(patch('pad',slate,20,1,(u,v)=>facing(u,j?1:0,.018*(j?v:1-v))))
 }
 return parts
}

export function upperArm(far,side){
 const z=-upperLength
 const parts=sleeve(far,side,z+.022,-.084,.077,.082,'arm')
 // The shoulder's outer bearing follows the arm. Offset the opening
 // upward on the deltoid side so the folds roll clear of the HUT.
 const n=far?10:24
 parts.push(section('cloth',chalk,n,[[ -.127,.088],[-.071,.096],[0,.104],[.064,.086],[.093,.049],[.101,.005]]))
 parts.push(...bearing(far,-.139,.091,.03))
 if(!far){
  const rows=[]
  for(let j=0;j<5;j++){
   const p=-.114+.026*j
   rows.push([p,.094,.094,0,0,.53],[p+.004,.101,.101,0,0,.78],[p+.012,.106],[p+.023,.102])
  }
  rows.push([.014,.096])
  parts.push(section('cloth',ivory,n,rows,1,([x,y,z,l])=>[x,y,z+(.295+z*2.03)*side*x,l]))
  parts.push(section('cloth',piping,n,[[-.174,.083],[-.171,.086],[-.161,.087],[-.157,.081]]))
 }
 return parts
}
