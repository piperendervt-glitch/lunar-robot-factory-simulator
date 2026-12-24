import {box as B,group} from './mesh.mjs'
import {patch,section,rigid,bearing,sleeve,round,chalk,piping,ivory,alloy,seal,slate} from './suit-cut.mjs'

const {PI,cos,sin}=Math
export const thighLength=.385,shinLength=.346,ankleHeight=.15,upperLength=.278
const ice='a5c6db'

// The spats leave the rocker toe and the heel block exposed. Each tread
// lug spans half the width and leads toward the centre of the outsole.
export function boot(far,side){
 const bottom=-ankleHeight,n=far?10:32
 const pieces=[
  section('rubber',ice,n,[[bottom+.01,.041,.094,.049],[bottom+(far?0:.008),.076,.149,.049],[bottom+.013,.081,.151,.049],
   [bottom+.048,.082,.152,.049],[bottom+.054,.079,.15,.049]],.67),
  section('cloth',chalk,n,far?[[-.1,.078,.149,.049],[-.051,.078,.134,.037],[.012,.072,.084]]:[
   [-.106,.079,.149,.049],[-.098,.08,.15,.049],[-.078,.079,.147,.048],
   [-.056,.075,.136,.04],[-.043,.074,.119,.027],[-.018,.073,.099,.012],
   [.005,.073,.082],[.033,.071,.071]],.73),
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
 // The retaining webbing passes over the instep to a buckle on the outside.
 for(const edge of [0,-1,1])pieces.push(patch('cloth',edge?'8b9092':'c7c7be',24,4,(u,v)=>{
  const a=PI*(1-u),h=edge?.002:.001*sin(PI*v)
  return [(.082+h)*cos(a),.092+(v-.5)*(edge?.002:.044)+edge*.019,-.065+(.071+h)*sin(a),edge?.7:.82+.18*sin(v*PI)]
 }))
 pieces.push(rigid('metal',()=>{
  B(.077*side,.087,-.059,.012,.058,.036,alloy,.005,.003)
  B(.084*side,.087,-.059,.005,.042,.017,seal,.002)
  B(.087*side,.087,-.059,.005,.006,.021,alloy,.001)
 }))
 return pieces
}

export function shin(far,side){
 const base=-shinLength
 const pieces=sleeve(far,side,base+.023,-.037,.095,.089,-1,.005,true)
 pieces.push(section('cloth',piping,far?9:24,far?[[base+.015,.09],[base+.037,.098]]:
  [[base+.013,.082],[base+.016,.096],[base+.02,.098],[base+.023,.097],[base+.033,.098],[base+.036,.096]]))
 return pieces
}

export function thigh(far,side,tape){
 const z=-thighLength
 const pieces=sleeve(far,side,z+.036,-.05,.097,.111,-1)
 // The oblique upper bearing fits into the pelvic opening. The lower
 // race isolates thigh twist from the soft hip joint.
 const n=far?10:28
 const rise=([x,y,z,l])=>[x,y,z+side*x*.53,l]
 pieces.push(section('pad',seal,n,far?[[-.098,.12],[-.042,.122]]:[
  [-.105,.106],[-.101,.119],[-.097,.122],[-.072,.124],[-.062,.122],[-.046,.112]],1,rise),
  section('cloth',chalk,n,[[-.087,.11],[-.042,.112],[.013,.115],[.074,.093],[.113,.033]]),
  ...bearing(far,-.154,.115,.026))
 if(!far){
  pieces.push(section('metal',alloy,n,[[-.072,.123],[-.068,.125],[-.063,.122]],1,rise))
  pieces.push(section('cloth',piping,n,[[-.226,.103],[-.224,.119],[-.184,.119],[-.18,.105]]))
 }
 pieces.push(section('cloth',tape,n,[[-.216,.12],[-.194,.12]]))
 return pieces
}

// The abrasion pad follows the bisector of the joint. Six overlapping
// leaves open over the outside of the bend, gathering at the side darts.
export function jointPad(far,knee,flexion){
 const dir=knee?1:-1,r=knee?.101:.082,h=knee?.119:.093,n=far?10:24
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
 const parts=[patch('cloth',chalk,n,far?4:18,(u,v)=>{
  const a=2*PI*u,t=v*2-1
  const slack=(1-dir*sin(a))*.5
  const fold=.005*slack*sin(10*PI*v+1.6*cos(a))*(1-t*t)
  const d=r*(1-.16*t**6)+fold
  return [d*cos(a),d*sin(a),t*h,.9+fold*42]
 },true)]
 const leaves=far?1:6
 for(let j=0;j<leaves;j++){
  parts.push(patch('pad',slate,far?6:22,far?3:6,(u,v)=>{
   const t=(j+v)/leaves
   const a=PI*(dir*.5+(u-.5)*(knee?.86:.98)-(.13*(u-.5))*(2*t-1)**4)
   // Turn under the last few millimetres. Small tension wrinkles run
   // lengthwise between each pair of stitched courses.
   const pleat=.0021*sin(28*u+5*t)*cos(11*u-5*t)*sin(PI*v)
   const edge=far?0:.0025*(1-(2*v-1)**6)+pleat
   const d=r+.005+edge+.002*sin(PI*t)-.012*(2*u-1)**8-.01*(2*t-1)**10
   const z=h*(2*t-1)*(1-.17*(2*u-1)**6)+.008*cos(a)+.003*sin(7*u+6*t)
   return [d*cos(a),d*sin(a),z,far?1:.96-.48*(2*v-1)**6+pleat*70]
  }))
 }
 return parts
}

export function upperArm(far,side){
 const z=-upperLength
 const parts=sleeve(far,side,z+.022,-.084,.077,.082,1,.005)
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
