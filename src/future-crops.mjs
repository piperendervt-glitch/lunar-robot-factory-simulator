// Raised hydroponic trays, stepped down towards the spring of the cap.
// The central 1.1 m service lane runs from the entrance to the far rim.
import {box,cyl,rod,sheet,lathe,group} from './mesh.mjs'
import {domeSpec,rows,width,aisle,utilisation,growthLux} from './future-dome-spec.mjs'
import {BufferAttribute,Uint8BufferAttribute} from 'three'

const {sin,cos,PI,min,max,sqrt}=Math
const {radius,height:cap,lampLength,lampWidth}=domeSpec
const signs=[-1,1]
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
// Lambertian luminance of each pair of sloping diffusers, and the
// design illuminance of its tray. The paired faces together are 6 cm.
export function lampReadings(){
 const lines=lampLines()
 let k=0
 return rows.flatMap(row=>row.map(([end,z,kind],i)=>{
  const [a,b]=lines[k++],lux=growthLux(kind)
  const area=width*(end-(i?row[i-1][0]:aisle))
  return [lux*area/(utilisation*PI*(b-a)*lampWidth),lux]
 }))
}
// Footprints of the plants as seen from above the growing racks.
export function cropRows(){
 const tops={leaf:.29,vine:1.42,grain:.71,tree:2.51}
 return rows.flatMap((row,j)=>row.map(([b,z,kind],i)=>[
  i?row[i-1][0]:aisle,b,1.2+2.4*j,z+tops[kind]
 ]))
}
// Mature outer leaves, open middle leaves and the youngest whorl.
// Packed in the same 2.17 transfer curve as the rest of the trays.
const leaves=['415b3b','405a3f','3e5e3e','405d3b','44643c','44633a']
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
 const green=age=>leaves[age===undefined?Math.floor(random()*leaves.length):
  2*min(2,Math.floor(3*age))+Math.floor(2*random())]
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
   const pigment=j===0&&vigor<.862?'76683d':green(t)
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
     blade(x+t*slope,v,z+high*t,turn(),.13*random()-.17,.24+.14*random(),.135,green(t))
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

// Shape the blade normals and attach leaf coordinates for the cut-outs.
// W stores the azimuth of the cross-blade axis, fixed to the stalk.
export function shapeLeaves(g){
 const {position:p,normal:n,color:c}=g.attributes
 const blade=new Uint8BufferAttribute(new Uint8Array(4*p.count),4,true)
 // Preserve the ordered triangle stream for the optical-depth survey.
 // A blade is a pair of triangles cut from the same sheet. The two
 // diagonal corners have identical attributes after the bend below.
 // Reuse them in the eye, prepass and both solar projections.
 const index=new Uint32Array(p.count)
 for(let i=0;i<p.count;i++)index[i]=i
 const old=(118/255)**2.17,straw=(120/255)**2.17,grain=(151/255)**2.17,ear=(125/255)**2.17
 for(let i=0;i<p.count;i+=3){
  const red=c.getX(i),green=c.getY(i),blue=c.getZ(i)
  if(!(green>red*1.45&&green>blue*1.45&&red<.06)&&
    Math.abs(red-old)>.0001&&Math.abs(red-straw)>.0001&&
    (Math.abs(red-grain)>.0001||Math.abs(green-ear)>.0001))continue
  const x=(p.getX(i)+p.getX(i+2))/2
  const y=(p.getY(i)+p.getY(i+2))/2
  const z=(p.getZ(i)+p.getZ(i+2))/2
  const u=p.getX(i+1)-p.getX(i),v=p.getY(i+1)-p.getY(i)
  const across=.5+Math.atan2(v,u)/(2*PI)
  // Encode a stable variation in the unused part of each class.
  const form=(u*u+v*v<.081**2?.8:.45)+.18*((i*109%251)/251)
  // Both triangles share a central rib. Average their normal before
  // bending to keep its two duplicate corners continuous.
  const nx=(n.getX(i)+n.getX(i+3))*.5,ny=(n.getY(i)+n.getY(i+3))*.5,nz=(n.getZ(i)+n.getZ(i+3))*.5
  for(let k=0;k<6;k++){
   const j=i+k
   blade.setXYZW(j,k===1||k===2||k===4?1:0,k===2||k>=4?1:0,form,across)
   // The sheet runs across the blade before it goes up the stem,
   // so its front normal points down. An arch bending out from the
   // stalk tilts that normal farther down at the tip, not at the base.
   const dx=nx-2*(p.getX(j)-x),dy=ny-2*(p.getY(j)-y),dz=nz-1.4*(p.getZ(j)-z)
   const f=1/sqrt(dx*dx+dy*dy+dz*dz)
   n.setXYZ(j,f*dx,f*dy,f*dz)
  }
  index[i+3]=i
  index[i+4]=i+2
  i+=3
 }
 g.setIndex(new BufferAttribute(index,1))
 g.setAttribute('bladeST',blade)
}
// Use the same outline in the colour, camera-depth and solar passes.
// A lateral leaflet narrows into the petiole and at its outer margin.
// The central stem remains continuous between successive leaflets.
export function coversLeaf(s,t,form){
 const u=s*2-1,x=Math.abs(u),narrow=form>.75
 const t2=t*t,t4=t2*t2
 const variety=(form-(narrow?.89:.54))*10
 const phase=narrow?3*s+(.07+.05*variety)*t2:
  (2.56+.16*variety)*t+.27-(.42+.1*variety)*x+.12*Math.sign(u)
 const vein=2*(phase-Math.floor(phase))-1
 return narrow?Math.abs(vein)+.88*t4<=1:
  x*(16+16*t)<=1||vein*vein+4*(x+.32*t4-.465)**2<=1
}
const silhouette=`
 float t=leaflet.y,u=leaflet.x*2.-1.,x=abs(u);
 bool narrow=leaflet.z>.75;
 float variety=(leaflet.z-(narrow?.89:.54))*10.;
 float phase=(2.56+.16*variety)*t+.27-(.42+.1*variety)*x+.12*sign(u);
 float vein=2.*fract(phase)-1.;
 float taper=x+.32*t*t*t*t;
 float outline=min(vein*vein+4.*(taper-.465)*(taper-.465),x*(16.+16.*t));
 if(narrow){
  vein=2.*fract(leaflet.x*3.+(.07+.05*variety)*t*t)-1.;
  outline=abs(vein)+.88*t*t*t*t;
 }
 if(outline>1.)discard;`
export function canopyShader(sh){
 const lit=sh.fragmentShader.includes('#include <normal_fragment_maps>')
 const link='varying vec3 leaflet;\n'+(lit?'varying vec3 across;\n':'')
 sh.vertexShader='attribute vec4 bladeST;\n'+link+sh.vertexShader
  .replace('#include <begin_vertex>','$&\nleaflet=bladeST.xyz;'+(lit?`
   float a=6.2831853*(bladeST.w-.5);
   across=mat3(viewMatrix)*vec3(cos(a),sin(a),0.);`:''))
 if(!lit){
  sh.fragmentShader=link+sh.fragmentShader.replace('#include <alphatest_fragment>',`$&
   if(leaflet.z>.25){${silhouette}}`)
  return
 }
 sh.fragmentShader=link+sh.fragmentShader.replace('#include <color_fragment>',`$&
  vec2 turn=vec2(0.);
  vec3 through=vec3(0.);
  vec2 footprint=fwidth(leaflet.xy);
  if(leaflet.z>.25){
   ${silhouette}
   // Keep relief below the pixel footprint from sparkling. The rib
   // follows the centre of each lobe and secondary veins curve out of it.
   float width=max(footprint.x*2.,footprint.y*5.);
   float rib=1.-smoothstep(.018,.185,abs(vein));
   float stem=1.-smoothstep(.01,.055,x);
   float branch=2.*fract(4.6*x-abs(vein)*(.53+.21*x)) - 1.;
   float fine=1.-smoothstep(.13,.51,width);
   float secondary=(1.-smoothstep(.0,.29,abs(branch)))*fine;
   float relief=1.-smoothstep(.22,.96,width);
   // Rounded lips either side of the vascular groove. A resolved
   // side vein is steeper near its centre than at the lamina.
   float groove=(1.-smoothstep(.035,.23,abs(vein)))*fine;
   float ridge=.70*vein-.82*sign(vein)*rib-.38*clamp(vein/.064,-1.,1.)*groove;
   float lip=clamp(branch/.11,-1.,1.)*secondary;
   turn=narrow?vec2(ridge,0.):
    vec2(sign(u)*(.65-1.05*x-.56*stem-.21*ridge-.55*lip),ridge+.19*sign(vein)*lip);
   turn*=relief;
   // Sheaths at the whorl occupy three of four quadrants, below
   // the spacing of the light map. Their projected disk fraction is
   // sin²(atan(radius / separation)).
   float throat=narrow?.15:.28;
   float clear=1.-.75*throat*throat/(t*t+throat*throat);
   // At the bottom of a groove the opposing banks hide the low
   // angles. Projected open fraction cos²(atan(depth/half-width)).
   float slope=.62*max(groove,narrow?0.:secondary);
   clear/=1.+slope*slope;
   // The exported winding faces down. The waxy upper surface is
   // darker than the porous underside. The liquid-filled ribs transmit
   // less than the lamina. A small fraction of the oldest tips dries.
   bool dry=diffuseColor.r>.08;
   float young=smoothstep(.105,.131,diffuseColor.g);
   float age=dry?1.:smoothstep(.48,.89,variety)*smoothstep(.70,.98,x)*(1.-smoothstep(.105,.113,diffuseColor.g));
   float ribs=relief*max(max(rib,stem),.44*secondary);
   if(!dry){
    if(gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.117,.050),.63);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.145,.050),ribs);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.148,.103,.040),age);
   }
   // Channel-wise transmittance divided by the lamina reflectance.
   // Each ray enters exactly one of the two hemispheres.
   vec3 tau=mix(vec3(.026,.043,.022),vec3(.041,.061,.029),young);
   through=mix(tau/diffuseColor.rgb,vec3(.22,.24,.13),age);
   through*=1.-.48*ribs;
   diffuseColor.rgb*=clear;
  }`).replace('#include <normal_fragment_maps>',`$&
  // Bend about the physical cross-blade axis. Flipping a leaf must
  // reverse the perturbed normal as well as the mesh normal.
  if(leaflet.z>.25){
   vec3 along=cross(normal,across);
   normal=normalize(normal+turn.x*cross(along,normal)*faceDirection+turn.y*along);
  }`)
}
