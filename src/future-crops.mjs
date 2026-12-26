// Raised hydroponic trays, stepped down towards the spring of the cap.
// The central 1.1 m service lane runs from the entrance to the far rim.
import {box,cyl,rod,sheet,lathe,group} from './mesh.mjs'
import {domeSpec} from './future-dome-spec.mjs'
import {Uint8BufferAttribute} from 'three'

const {sin,cos,PI,min,max,sqrt}=Math
const {bedArea,radius,height:cap,lampLength,lampWidth}=domeSpec
const signs=[-1,1],width=2.1,aisle=.55
const rows=[
 // End of each riser, height of medium, crop. One quadrant in metres.
 [[4.35,1.43,'tree'],[7.8,1.03,'vine'],[10.25,.64,'grain'],[12.45,.31,'leaf']],
 [[4.35,1.22,'vine'],[7.15,.95,'grain'],[9.35,.64,'leaf'],[11.65,.31,'leaf']],
 [[5.1,.9,'leaf'],[7.85,.63,'grain'],[10.5,.31,'leaf']],
 [[5.1,.65,'grain'],[8.55,.31,'leaf']]
]
const covered=rows.reduce((sum,row)=>sum+row.at(-1)[0]-aisle,0)
rows.push([[aisle+bedArea/(4*width)-covered,.31,'leaf']])
const lift={tree:3.85,vine:2.61,grain:1.99,leaf:1.48}
function stripHeight(z,kind,y,right){
 return min(z+lift[kind],sqrt((radius-.38)**2-y*y-right*right)+cap-radius)
}
// Positive quadrant of the physical strip diffusers. The other three
// quadrants are mirror images in the two service aisles.
export function lampLines(){
 const lines=[]
 for(let j=0;j<rows.length;j++){
  const y=1.2+2.4*j
  let a=.7
  for(const [end,z,kind] of rows[j]){
   const b=min(.7+lampLength[j],end)
   lines.push([a,b,y,stripHeight(z,kind,y,b)-lampWidth/8])
   a=end
  }
 }
 return lines
}
// Footprints of the plants as seen from above the growing racks.
export function cropRows(){
 const tops={leaf:.29,vine:1.42,grain:.71,tree:2.51}
 return rows.flatMap((row,j)=>row.map(([b,z,kind],i)=>[
  i?row[i-1][0]:aisle,b,1.2+2.4*j,z+tops[kind]
 ]))
}
// The six leaf pigments convert to 4–6% red and blue and 10–15% green.
const leaves=['3a683b','416a3d','425e3a','3d5b41','405f44','44663e']
const steel='717673',oxide='353a3a',pipe='456563',ivory='adb0a2',hood='525753'

// Bent sprays support five to six alternating leaflets. Narrower
// shoots carry three long blades, unfurling either side of the stem.
function blade(x,y,z,angle,rise,reach,breadth,color){
 const c=cos(angle),s=sin(angle)
 const p=(t,d,h)=>[x+c*reach*t-s*d,y+s*reach*t+c*d,z+h]
 const k=breadth>.08?.76:.43
 sheet([[p(0,-k*breadth,0),p(0,k*breadth,0)],
        [p(.97,-breadth,rise+.24*breadth),p(1,.88*breadth,rise-.35*breadth)]],color)
}
function harvest(x,y,z,a,b){
 const top=z+1.05
 for(const sign of signs){
  const side=y+1.1*sign
  box((a+b)/2,side,z+.04,b-a,.075,.09,steel)
  box(x,side,z+.16,.52,.18,.16,oxide)
  box(x,side,z+.62,.115,.12,.96,ivory)
  box(x,side,top,.23,.22,.24,'af5825')
  for(const d of [-.16,.16])rod([x+d,side-.11,z+.16],[x+d,side+.11,z+.16],.076,steel,7)
 }
 box(x,y,top,.14,2.22,.14,ivory)
 box(x,y,top+.08,.038,2.11,.04,oxide)
 box(x,y-.26,top,.31,.41,.26,'bb662a')
 cyl(x,y-.26,top-.29,.053,.41,steel,7)
 box(x,y-.26,top-.49,.24,.19,.085,oxide)
}

export function crops(index,lit,distant=false){
 let seed=17851+index*421
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const green=()=>leaves[Math.floor(random()*leaves.length)]
 const turn=()=>random()*PI*2
 // Beyond 40 m, keep the width, height and gaps of a planting row.
 // A fan of bent sprays stands for a cluster of overlapping plants.
 function clusters(a,b,y,z,kind){
  if(kind==='tree'){
   const x=(a+b)/2
   rod([x,y,z],[x,y,z+1.86],.082,'544233',5)
   for(let j=0;j<15;j++){
    const t=2.4*j,r=.58+.23*random(),h=z+1.12+.091*j
    const u=x+r*cos(t),v=y+r*sin(t)
    rod([x,y,z+.8+.043*j],[u,v,h],.028,'624d38',3)
    for(let k=0;k<5;k++)
     blade(u,v,h,t+2.4*k,.24+random()*.34,.37,.255,green())
   }
   return
  }
  if(kind==='vine'){
   for(const s of signs){
    const v=y+s*.49
    for(const x of [a+.08,b-.08])cyl(x,v,z+.84,.027,1.68,steel,4)
    rod([a,v,z+1.56],[b,v,z+1.56],.012,oxide,3)
    for(let x=a+.2;x<b;x+=.43)for(let k=0;k<4;k++)
     blade(x,v,z+.29*k,turn(),.52+random()*.19,.34,.24,green())
   }
   return
  }
  const grain=kind==='grain'
  for(let k=0;k<4;k++)for(let x=a+.21;x<b;x+=.45){
   const v=y-.81+.51*k+.09*random(),t=turn()
   for(let i=0;i<2;i++){
    if(grain)blade(x,v,z,t+2.4*i,.55+.34*random(),.17,.141,random()<.36?'786d41':green())
    else blade(x,v,z,t+2.4*i,.19+.18*random(),.33,.21,green())
   }
  }
 }
 function salad(x,y,z,size){
  const base=turn(),vigor=.81+random()*.29
  for(let j=0;j<6;j++){
   const t=(j+random())/6
   const pigment=j===0&&vigor<.862?'76683d':green()
   blade(x,y,z,base+2.4*j,(.52+.7*t)*size*vigor,(1.18-.56*t)*size,
    (.34+.18*random())*size,pigment)
  }
 }
 function orchard(x,y,z){
  const top=[x,y,z+.86]
  rod([x,y,z],top,.083,'544233',7)
  const start=turn()
  for(let i=0;i<7;i++){
   const a=start+2.4*i,d=.38+random()*.25
   const fork=[x+d*cos(a),y+d*sin(a),z+1.24+.145*i]
   rod(top,fork,.032,'624d38',5)
   for(const sign of signs){
    const b=a+sign*.83,dx=cos(b)*.32,dy=sin(b)*.32
    const tip=[fork[0]+dx,fork[1]+dy,fork[2]+.29+random()*.16]
    rod(fork,tip,.017,'645337',4)
    for(let j=0;j<5;j++)salad(tip[0]+.19*cos(j*2.4),tip[1]+.19*sin(j*2.4),
     tip[2]-.26+random()*.36,.2)
    if(random()<.55)group(tip,0,()=>lathe([[-.345,0],[-.318,.05],[-.265,.05],[-.24,0]],'97602d',5))
   }
  }
 }
 function trellis(a,b,y,z){
  for(const sign of signs){
   const v=y+sign*.49
   for(const x of [a+.08,b-.08])cyl(x,v,z+.84,.027,1.68,steel,5)
   for(const h of [.76,1.56])rod([a,v,z+h],[b,v,z+h],.012,oxide,4)
   for(let x=a+.22;x<b-.1;x+=.37){
    const high=1.29+.32*random(),slope=.15*random()-.075
    sheet([[[x-.012,v,z],[x+.012,v,z]],[[x+slope-.009,v,z+high],[x+slope+.009,v,z+high]]],'496039')
    for(let j=0;j<9;j++){
     const t=(j+1)/9
     blade(x+t*slope,v,z+high*t,turn(),.13*random()-.17,.24+.14*random(),.135,green())
    }
   }
  }
 }
 function wheat(x,y,z){
  const a=turn(),lean=.04+.17*random(),s=lean*cos(a),t=lean*sin(a),h=.49+.44*random()
  const tip=[x+s,y+t,z+h]
  sheet([[[x-.006,y,z],[x+.006,y+.008,z]],[tip,[x+s+.007,y+t+.004,z+h]]],'56633c')
  blade(x,y,z,a+.6,h*.79,.15+random()*.14,.048+.026*random(),green())
  blade(x+s*.35,y+t*.35,z+h*.35,a-2.2,h*.47,.13+random()*.16,.038,random()<.34?'786d41':green())
  blade(...tip,a,.09+.11*random(),.03+random()*.09,.018,random()<.58?'977d53':'787443')
 }
 for(const east of signs)for(const north of signs)for(let j=0;j<rows.length;j++){
  const y=north*(1.2+2.4*j)
  let begin=aisle,previous
  for(const [end,z,kind] of rows[j]){
   const left=max(.7,begin),right=min(.7+lampLength[j],end)
   const x0=east*left,x1=east*right,m=(x0+x1)*.5
   const height=stripHeight(z,kind,y,right)
   const a=east>0?begin:-end,b=east>0?end:-begin
   begin=end
   if(lit){
    // Two narrow diffusers diverging 30 degrees either side of down.
    const d=east*lampWidth*sqrt(3)/4,h=height-lampWidth/4
    sheet([[[x0,y+d,height],[x1,y+d,height]],[[x0,y,h],[x1,y,h]],
           [[x0,y-d,height],[x1,y-d,height]]],'ffffff')
    continue
   }
   const x=(a+b)/2,length=b-a
   // One folded reflector follows the stepped rail. The two returns
   // extend 6 mm past the diffuser to intercept grazing lamp rays.
   box(m,y,height+.038,right-left,.122,.064,hood)
   for(const sign of signs)box(m,y+sign*.055,height-.007,right-left,.012,.028,hood)
   if(previous)box(x0,y,(height+previous)/2+.038,.054,.092,Math.abs(previous-height)+.06,hood)
   previous=height
   box(x,y,z-.103,length,width,.195,'494642')
   if(!distant)for(const edge of [a+.08,b-.08]){
    for(const side of signs)box(edge,y+side*.93,(z-.15)/2,.094,.1,z-.15,oxide)
    box(edge,y,z-.062,.07,width,.145,steel)
   }
   for(const sign of signs){
    const side=y+sign*width/2
    box(x,side,z-.078,length,.052,.183,steel)
    if(!distant)rod([a,side,z-.174],[b,side,z-.174],.044,pipe,6)
    const post=m+sign*(right-left)*.43
    cyl(post,y,(z+height)*.5,.021,height-z,oxide,5)
   }
   if(distant)clusters(a,b,y,z,kind)
   else if(kind==='tree')orchard(x,y,z)
   else if(kind==='vine')trellis(a,b,y,z)
   else if(kind==='grain'){
    for(let k=0;k<7;k++)for(let u=a+.1;u<b-.06;u+=.24)
     wheat(u+.09*random(),y-.9+.28*k+.15*random(),z)
   }else{
    for(let k=0;k<4;k++)for(let u=a+.21;u<b-.09;u+=.445)
     salad(u+.07*random(),y-.81+.51*k+.09*random(),z,.25+.11*random())
   }
   if(kind==='leaf'&&j===2&&z>.8&&north<0&&east===(index%2?1:-1))harvest(x,y,z,a,b)
  }
 }
 if(lit)return
 for(const sign of signs){
  const x=sign*.502
  rod([x,-11.99,.088],[x,11.99,.088],.071,pipe,7)
  for(let i=-4.5;i<=4.5;i++){
   const y=2.4*i
   rod([x,y,.088],[x,y,rows[Math.floor(Math.abs(i))][0][1]-.12],.04,pipe,6)
  }
 }
}

// The tray lamps illuminate the foliage from opposite sides. Store the
// first leaf seen from each direction at 85 mm pitch. This is a static
// vertex estimate shared by both eyes, independent of the solar map.
export function shapeLeaves(g){
 const {position:p,normal:n,color:c}=g.attributes
 if(!g.boundingBox)g.computeBoundingBox()
 const {min:lo,max:hi}=g.boundingBox,pitch=.085
 const w=Math.ceil((hi.x-lo.x)/pitch)+4,h=Math.ceil((hi.y-lo.y+.6*(hi.z-lo.z))/pitch)+4
 const projected=sign=>(i=>1+Math.floor((p.getX(i)-lo.x)/pitch)+w*
  (1+Math.floor((p.getY(i)-lo.y+.6*(sign>0?hi.z-p.getZ(i):p.getZ(i)-lo.z))/pitch)))
 const lit=new Uint8BufferAttribute(new Uint8Array(2*p.count),2,true)
 const blade=new Uint8BufferAttribute(new Uint8Array(3*p.count),3,true)
 const leaf=[]
 const old=(118/255)**2.17,straw=(120/255)**2.17
 for(let i=0;i<p.count;i+=3){
  const red=c.getX(i),green=c.getY(i),blue=c.getZ(i)
  if(!(green>red*1.45&&green>blue*1.45&&red<.06)&&
    Math.abs(red-old)>.0001&&Math.abs(red-straw)>.0001)continue
  leaf.push(i,i+1,i+2,i+3,i+4,i+5)
  const x=(p.getX(i)+p.getX(i+2))/2
  const y=(p.getY(i)+p.getY(i+2))/2
  const z=(p.getZ(i)+p.getZ(i+2))/2
  const width=Math.hypot(p.getX(i+1)-p.getX(i),p.getY(i+1)-p.getY(i))
  for(let k=0;k<6;k++){
   const j=i+k
   blade.setXYZ(j,k===1||k===2||k===4?1:0,k===2||k>=4?1:0,width<.081?1:.5)
   const dx=n.getX(j)+2*(p.getX(j)-x),dy=n.getY(j)+2*(p.getY(j)-y),dz=n.getZ(j)+1.4*(p.getZ(j)-z)
   const f=1/sqrt(dx*dx+dy*dy+dz*dz)
   n.setXYZ(j,f*dx,f*dy,f*dz)
  }
  i+=3
 }
 const depth=new Float32Array(w*h)
 const shell=(parseInt(hood.slice(0,2),16)/255)**2.17
 for(const sign of signs){
  const cell=projected(sign)
  depth.fill(-Infinity)
  for(const i of leaf){
   const k=cell(i)
   depth[k]=max(depth[k],p.getZ(i))
  }
  for(let i=0;i<p.count;i++){
   // Only the canopy and racks are underneath the diffusers. Keep
   // sunlight and bounced light on the back of each reflector.
   if(Math.abs(c.getX(i)-shell)<.000001)continue
   const k=cell(i),z=p.getZ(i)+.11
   const hits=(depth[k]>z)*2+(depth[k-1]>z)+(depth[k+1]>z)+(depth[k-w]>z)+(depth[k+w]>z)
   lit.array[2*i+(sign>0?0:1)]=Math.round(255*(1-hits/6))
  }
 }
 g.setAttribute('canopy',lit)
 g.setAttribute('bladeST',blade)
}
export function canopyShader(sh){
 const link='varying vec2 cropAccess;varying vec3 leaflet;\n'
 sh.vertexShader='attribute vec2 canopy;attribute vec3 bladeST;\n'+link+sh.vertexShader
  .replace('#include <begin_vertex>','$&\ncropAccess=canopy;leaflet=bladeST;')
 sh.fragmentShader=link+sh.fragmentShader.replace('#include <color_fragment>',`$&
  float fold=0.;
  if(leaflet.z>.25){
   float t=leaflet.y,u=leaflet.x*2.-1.;
   float x=abs(u),phase=2.56*t+.28-.42*x+.12*sign(u);
   float vein=2.*fract(phase)-1.;
   float lobes=length(vec2(vein,(x-.47)*2.));
   float outline=min(lobes,(x+t*.025)*21.);
   if(leaflet.z>.75){
    vein=2.*fract(leaflet.x*3.+.07*t*t)-1.;
    outline=abs(vein)+.88*pow(t,4.);
   }
   if(outline>1.)discard;
   fold=vein;
   diffuseColor.rgb*=.9+.18*t-.1*outline+.16*(1.-smoothstep(.02,.18,abs(vein)));
  }`).replace('#include <normal_fragment_maps>',`$&
  normal=normalize(normal+.53*fold*viewMatrix[2].xyz);`)
}
