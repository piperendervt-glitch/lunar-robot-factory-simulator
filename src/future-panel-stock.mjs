// Rear tool cases, the external cooler and the removable sheathing of
// the portals. The three colour planes are free in the cab ink mask.
// R: retained powder, G: exposed substrate, B: raised fittings.
// The hardware mip chain averages their projected areas in linear light.
import {BufferAttribute} from 'three'

// The two tool lids are 690 mm wide with 22 mm corner cuts. Their flat
// heights exclude the two 12 mm bevels. Leave a gutter round each stamp.
const lower=2050,upper=2052,lining=2054,exchanger=2056,skirt=2058
const cuts=[
 [0,0,128,250,.646,.397],
 [0,250,128,134,.646,.193],
 [256,0,256,384,2.14,2.57],
 [128,0,128,250,.646,.397],
 [128,250,128,134,.646,.193]
]
export function panelMasks(bytes){
 const {min,max,abs,sin}=Math
 let state=419
 const random=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
 for(const [slot,[ox,oy,w,h,W,H]] of cuts.entries()){
  const shop=slot===2,port=slot>=3,top=slot===1||slot===4
  const cx=shop?.146:.041,cy=shop?.139:top?.0285:.0445
  const r=shop?.026:.011
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=min(W,max(0,(i-3.5)*W/(w-8)))
   const y=min(H,max(0,(j-3.5)*H/(h-8)))
   const u=min(x,W-x),v=min(y,H-y),d=min(u,v)
   const edge=shop?.045:.011
   // Two catches per tool door. The upper door is fastened at the
   // top, the lower one at the bottom, as on the solid close model.
   const screw=(u-cx)**2+((shop?v:top?H-y:y)-cy)**2
   const tooth=.35*sin(57*x+31*y)+.22*sin(182*x-94*y)+.43*random()
   let dust,loss=d<edge*(.77+.61*tooth)?1:0
   let raised=screw<r*r
   if(shop){
    const trail=abs(u-cx-.47*r*tooth)
    const drop=H-cy-y
    const run=drop<0?0:max(0,1-trail/(r*(1+2*y/H)))*max(0,1-drop/(x>W*.5?.92:.64)/H)
    dust=max(.64*run,.73*max(0,1-abs(d-2*edge)/(2*edge)))
    // A folded side joint and its inspection cover. The packed width
    // is 2.14 m on the cooler. Wider covers use the same pressed blank.
    const lid=max(abs(x-.46)-.214,abs(y-.57)-.192)
    if(abs(lid)<.019||abs(u-.066)<.021||abs(v-.071)<.018)loss=1
    if(lid<0)dust=max(dust,.28)
    if(abs(x-.586)<.032&&abs(y-.578)<.105)raised=true
    dust=max(dust,.56*max(0,1-abs(u-.082)/.142))
   }else{
    // Do not repeat narrow channels on the rear lids. Only the foot
    // holds a bank of powder. Its shoulder varies between the two
    // sides; abrasion is confined to the corners most often handled.
    const bank=port?.81+.19*sin(9*x+.4)+.14*sin(23*x):.72+.23*sin(11*x-2)+.13*sin(35*x)
    const depth=(top?.062:.127)*max(.28,bank+.28*tooth)
    dust=(top?.69:.93)*max(0,1-y/depth)
    const wear=port?x<W*.5?.103:.041:x<W*.5?.056:.086
    if(u+v>wear*(y<H*.5?1:.53)+.024*tooth)loss=0
   }
   if(screw<(1.85*r)**2)loss=1
   const k=4*(ox+i+512*(383-oy-j))
   bytes[k]=raised||loss?0:Math.round(255*dust)
   bytes[k+1]=raised?0:255*loss
   bytes[k+2]=raised?255:0
  }
 }
}

// Reference coordinates are the two real cut edges of each packed
// face, independent of the camera, shadow passes or current pose.
export function panelStock(g,part){
 const {position:p,normal:n,color,surf}=g.attributes
 const rear=part==='tool',cooler=part==='cooler',kick=part==='skirt'
 let edge=g.attributes.edgeDist
 edge??=new BufferAttribute(new Float32Array(3*p.count).fill(100),3)
 g.setAttribute('edgeDist',edge)
 for(let i=0;i+5<p.count;i+=3){
  const nx=n.getX(i),ny=n.getY(i)
  // The seven outward-facing 31 mm returns of the heat exchanger
  // carry an oxidised coating, unlike the polished perimeter frame.
  if(cooler&&Math.abs(nx-Math.cos(.21))<1e-5&&surf.getX(i)>.99&&
     Math.abs(p.getY(i+2)-p.getY(i)-12.72)<.001){
   for(let j=i;j<i+6;j++){
    color.setXYZ(j,.042,.039,.036)
    surf.setXY(j,.35,.76)
   }
   i+=3
   continue
  }
  if(rear?nx>-.999:cooler||kick?nx<.999:Math.max(Math.abs(nx),Math.abs(ny))<.999)continue
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const height=p.getZ(i+2)-z
  if(height<(rear?.18:cooler?2.5:kick?.82:3.5))continue
  if(x!==p.getX(i+3)||y!==p.getY(i+3)||z!==p.getZ(i+3)||
    p.getX(i+2)!==p.getX(i+4)||p.getY(i+2)!==p.getY(i+4)||p.getZ(i+2)!==p.getZ(i+4))continue
  const dx=p.getX(i+2)-x,dy=p.getY(i+2)-y,w=Math.hypot(dx,dy)
  let kind=lining,tiles=1,rows=1
  if(rear){
   if(Math.abs(w-.646)>.001||Math.abs(x+2.112)>.001)continue
   kind=height>.3?lower:upper
  }else if(cooler){
   if(Math.abs(w-12.84)>.001)continue
   kind=exchanger
   tiles=6
  }else if(kick){
   if(Math.abs(w-1.834)>.001||Math.abs(height-.83)>.001)continue
   kind=skirt
  }else{
   // The outer cassettes and end fascias retain the individual
   // pitches of the actual panels. Leave the room lining untouched.
   const post=height>20&&w>1&&w<1.34
   const screen=nx>.99&&w>2.80&&w<2.82&&height>5.46&&height<5.48
   const fascia=Math.abs(ny)>.99&&w>2.01&&w<2.03&&Math.abs(height-3.61)<.01
   if(!post&&!screen&&!fascia)continue
   rows=post?8:screen?2:1
  }
  // A single firing or weathering lot spans both triangles. Reflective
  // metal varies in roughness, the primer and enamel in diffuse albedo.
  const lot=Math.sin(18*x+9*y+13*z)
  for(let j=i;j<i+6;j++){
   const u=tiles*((p.getX(j)-x)*dx+(p.getY(j)-y)*dy)/(w*w)
   const offset=kick?Math.round((y-2.883)/1.86):rear&&y>0?2:0
   edge.setXYZ(j,2+offset+u,2+rows*(p.getZ(j)-z)/height,kind)
   if(rear||cooler||kick)continue
   if(surf.getX(j)>.6)surf.setY(j,surf.getY(j)+.072*lot)
   else{
    const f=1+.15*lot
    color.setXYZ(j,color.getX(j)*f,color.getY(j)*f,color.getZ(j)*f)
   }
  }
  i+=3
 }
}

const region=([x,y,w,h])=>'vec4('+[x+4,y+4,w-8,h-8].map(v=>v+'.').join(',')+')'
export const panelFinish=`
 float fittingShadow=0.;
 #ifndef USE_INSTANCING
 if(vEdge.z>${lower-1}.&&vEdge.z<${skirt+1}.){
  bool large=vEdge.z>${upper+1}.;
  vec4 bounds=(large?${region(cuts[2])}:
              vEdge.z<${lower+1}.?${region(cuts[0])}:${region(cuts[1])})/vec4(512.,384.,512.,384.);
  bool port=!large&&vEdge.x>3.5;
  if(port)bounds.x+=.25;
  vec2 uv=vEdge.xy-vec2(port?4.:2.,2.),dx=dFdx(uv),dy=dFdy(uv);
  vec2 st=large?fract(uv):clamp(uv,0.,1.);
  vec2 gx=dx*bounds.zw,gy=dy*bounds.zw;
  vec3 leaf=textureGrad(cabPrint,bounds.xy+st*bounds.zw,gx,gy).rgb;
  bool fins=vEdge.z>${exchanger-1}.&&vEdge.z<${exchanger+1}.;
  if(fins){
   // Six separate plates on one backing. Pair the lots about the
   // centre for zero mean, and restore that mean within a pixel.
   float lot=sin(2.41*(floor(uv.x)-2.5));
   float visible=1.-smoothstep(.18,.75,abs(dx.x)+abs(dy.x));
   material.diffuseColor*=1.+.15*lot*visible;
  }
  // Oxidised edges and the dark steel retaining heads expose only
  // a small diffuse lobe. Average all three lobes by projected area.
  float soil=leaf.r*uEnable.y,bare=leaf.b;
  float keep=max(0.,1.-soil-leaf.g-bare);
  material.diffuseColor=keep*material.diffuseColor+soil*vec3(.1375,.1345,.1295)
    +leaf.g*vec3(.012,.011,.010)+bare*vec3(.009,.010,.011);
  material.specularColor=keep*material.specularColor+leaf.g*vec3(.145,.138,.129)+bare*vec3(.084,.089,.094);
  material.roughness=keep*material.roughness+.94*soil+.39*leaf.g+.55*bare;
  #ifdef WEATHERED
   lunarCover=lunarCover*keep+soil;
  #endif
  if(vEdge.z>${exchanger-1}.){
   // The six kick plates and the six taller cooling bays stand on
   // the same grade. Use the compacted soil from the printed footing.
   float z=fins?.275+2.57*uv.y:-.015+.83*uv.y;
   float throwHeight=(fins?1.58:.84)+.107*sin(3.73*uv.x)+.06*sin(11.1*uv.x+uv.y);
   float bank=(1.-smoothstep(.04,throwHeight,z))*uEnable.y;
   float deposit=(fins?.79:.92)*bank;
   material.diffuseColor=mix(material.diffuseColor,mix(vec3(.077,.071,.061),vec3(.022,.019,.016),bank),deposit);
   material.specularColor*=1.-deposit;
   material.roughness=mix(material.roughness,.94,deposit);
   #ifdef WEATHERED
    lunarCover=mix(lunarCover,1.,deposit);
   #endif
  }
  // Project the silhouette of a raised fitting back along the solar
  // ray. The dual screen basis maps a view-space metre to the cut.
  #if NUM_DIR_LIGHTS > 0
   vec3 L=directionalLights[0].direction,N=nonPerturbedNormal;
   vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);
   vec3 dual=cross(b,N);
   float angle=dot(L,N);
   if(angle>0.){
    vec2 stepUV=gx*dot(dual,L)+gy*dot(cross(N,a),L);
    float height=large?.032:(vEdge.z<${lower+1}.?.0115:.0105);
    stepUV*=height/max(1.e-16,angle*dot(a,dual));
    vec2 q=bounds.xy+st*bounds.zw;
    float reach=textureGrad(cabPrint,clamp(q+stepUV,bounds.xy,bounds.xy+bounds.zw),gx,gy).b;
    float mid=textureGrad(cabPrint,clamp(q+.5*stepUV,bounds.xy,bounds.xy+bounds.zw),gx,gy).b;
    fittingShadow=max(0.,max(reach,mid)-leaf.b);
    if(fins){
     // Project the actual folded 80 x 29 mm section and its steel
     // return onto the backing. Integrate over the pixel height.
     vec3 ray=L*mat3(viewMatrix);
     float slope=ray.z/max(.001,ray.x);
     float z=2.57*(uv.y-.5);
     float d=z-.314*clamp(round(z/.314),-3.,3.);
     float span=max(.0001,2.57*(abs(dx.y)+abs(dy.y)));
     float lo=${-.0525*Math.sin(.21)-.0155*Math.cos(.21)}-${.0425+.0525*Math.cos(.21)-.0155*Math.sin(.21)}*slope;
     float hi=${.04*Math.sin(.21)+.0145*Math.cos(.21)}-${.0425-.04*Math.cos(.21)+.0145*Math.sin(.21)}*slope;
     float cut=clamp((hi-d)/span+.5,0.,1.)-clamp((lo-d)/span+.5,0.,1.);
     float across=max(.0001,2.14*(abs(dx.x)+abs(dy.x)));
     float strip=clamp((6.36-abs(2.14*(uv.x-3.)))/across+.5,0.,1.);
     fittingShadow=max(fittingShadow,cut*strip);
    }
   }
  #endif
 }
 #endif
`
