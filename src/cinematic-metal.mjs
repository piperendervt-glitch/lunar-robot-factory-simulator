// Additional finishes for the desktop base. Use the same measured stock,
// scene lighting and profile data as the ordinary cladding shaders.
import {BufferAttribute} from 'three'
import {layers} from './scan-assets.mjs'

// Runs once on the unindexed batches. Identify whole components by their
// shop dimensions and native pigment, never by the camera or a random tile.
// The extra byte per vertex is a material selector only.
export function selectJackets(g,rows){
 const {position:p,panelEdge:e,color:c,spanPoint:local,surf}=g.attributes
 const tags=new Uint8Array(p.count)
 g.setAttribute('jacket',new BufferAttribute(tags,1))
 if(!c||!surf||(!local&&!rows.some(r=>r.hangar))||g.attributes.bayPoint)return
 const close=(x,v)=>Math.abs(x-v)<.004
 const WHITE=1,GRAPHITE=2,CANVAS=3,SILVER=4,COPPER=5,ALLOY=6,STEEL=7
 for(let i=0;i<p.count;i+=3){
  const r=c.getX(i),b=c.getZ(i),m=c.getY(i)
  const high=Math.max(r,m,b),low=Math.min(r,m,b)
  if(high>.69||low<.023||low<.72*high)continue
  const w=e.getZ(i),h=e.getW(i),metal=surf.getX(i)>.6
  const span=Math.max(w,h),short=Math.min(w,h)
  let tag=0
  if(local){
   // Handling decks. The circular kiln liner is the only palette entry
   // with this neutral ceramic pigment. Keep its bands and aperture dark.
   if(close(r,.157)&&close(b,.144))tag=SILVER
   else if(close(r,.095)&&close(b,.072))tag=COPPER
   else if(close(h,15.3)&&close(w,9))tag=COPPER       // heat screen on each jamb
   else if(close(h,22.15)&&metal)tag=COPPER           // lift jackets
   else if(close(h,7.18)&&close(w,15.5))tag=SILVER    // canopy end caps
   else if(close(h,24.3)&&metal)tag=SILVER            // outside guard channels
   else if(close(h,13.5)&&close(w,12.26)){
    const mid=local.getZ(i)-e.getY(i)+.5*h
    tag=close(mid,-20.25)?CANVAS:WHITE
   }else if(close(h,2.94)&&close(w,3.23))tag=GRAPHITE
   else if(close(h,15.04)&&close(r,.663))tag=CANVAS
   else if(close(h,3.50)&&w>25)tag=GRAPHITE
   else if(close(h,24.83)||close(h,7.18))tag=WHITE
   else if(close(h,.76)&&w>25)tag=SILVER
   else if(span>1&&high<.097)tag=STEEL
   else if(metal&&span>.56)tag=ALLOY
   else if(!w&&metal&&Math.abs(local.getX(i))>16.8)tag=COPPER
  }else{
   // The thermal baffles stand in front of the service fronts. Only
   // insulate the weather face. Leave brackets and stiffeners exposed.
   if(h>6.8&&(close(w,5.73)||close(w,7.64)))tag=CANVAS
   else if(h>6.8&&close(w,.72)&&high<.10)tag=GRAPHITE
   else if(close(h,1.54)&&w>9&&high<.10)tag=COPPER   // upper heat loop
   else if(close(h,2.97)&&w>8&&high<.10)tag=GRAPHITE
   else if(close(h,3.34)&&close(w,3.56))tag=SILVER   // service head
   else if(h>12&&close(w,2.15)&&high<.10)tag=GRAPHITE
   else if(metal&&short>.11&&span>1.2)tag=ALLOY
   else if(high<.094&&span>1.3&&short>.18)tag=STEEL
   // Long thermally isolated risers and horizontal feed tubes. Detect
   // the cylindrical runs, leaving individual short couplers unwrapped.
   else if(!w&&metal){
    const a=p.array,j=i*3
    const range=k=>Math.max(a[k],a[k+3],a[k+6])-Math.min(a[k],a[k+3],a[k+6])
    if(range(j)>10||range(j+2)>7)tag=COPPER
   }
  }
  if(tag)tags.fill(tag,i,i+3)
 }
}

const index=name=>String(layers.indexOf(name)*2)+'.'
const foil=`
 // Use measured normals for the direct GGX highlight. The survey and
 // task lights share the same finish. Make the creases large
 // enough to resolve on the distant bay, then broaden the lobe as their
 // footprint approaches one pixel. The atlas gradients include this scale.
 void lunarLaminate(float id,vec2 st,vec2 dx,vec2 dy,vec3 U,vec3 V,vec3 N,
                    vec4 cutInfo,inout vec3 pigment,inout float rough,inout float metal,inout vec3 norm){
  vec2 px=max(vec2(.0002),abs(dx)+abs(dy));
  float pitch=max(length(dx),length(dy));
  float span=max(px.x,px.y);
  float value=dot(pigment,vec3(.213,.715,.072));
  if(id<1.5){
   pigment=vec3(1.,.985,.954)*clamp(value*1.12,.009,.66);
   rough=clamp(.49+.26*(rough-.48),.45,.71);
   metal*=.15;
   return;
  }
  if(id>5.5){
   // Rolled aluminium and blackened support steel take less of the
   // roughness shift than the much thinner blankets.
   bool black=id>6.5;
   vec3 base=black?vec3(.028,.032,.038):vec3(.53,.56,.58);
   pigment=base*clamp(value/(black?.055:.29),.26,1.18);
   rough=clamp((black?.45:.176)+.28*(rough-.45)+.075*smoothstep(.04,.19,pitch),.135,.65);
   metal=black?.36:.89;
   return;
  }
  bool woven=id<3.5,bronze=id>4.5;
  float farAA=smoothstep(.023,.18,pitch);
  float medium=1.-smoothstep(.105,.34,pitch);
  float coarse=1.-smoothstep(.33,.81,pitch);
  float fine=1.-smoothstep(.021,.093,pitch);
  // Anchor the local fold field in metres. Turning one stamp by 34
  // degrees against the first removes exact repetitions of foil ridges.
  vec2 q=st+vec2(3.17,7.15)*id;
  mat2 spin=mat2(.829,.559,-.559,.829);
  vec2 wrinkles=vec2(0.);
  if(stockReady){
   float layer=woven?${index('Fabric048')}:${index('Foil002')};
   vec2 k=woven?vec2(.139,.106):vec2(.105,.149);
   vec2 a=readStock(layer,q*k,dx*k,dy*k).rg-.5;
   vec2 b=readStock(layer,spin*q*.247,spin*dx*.247,spin*dy*.247).rg-.5;
   wrinkles=(a*2.45+1.55*(b*spin))*medium;
  }
  // A few long alternating ridges with a wandering centre line.
  // Ease each transition over its footprint to suppress specular crawl.
  vec3 warp=lunarMottle(q*.44)-.5;
  vec3 small=lunarMottle(q*1.38)-.5;
  vec2 phase=vec2(1.49*q.x+.89*q.y,1.38*q.y-.84*q.x)+warp.xy*5.36+small.zy*2.43;
  phase+=1.64*sin(q.yx*vec2(1.37,1.14)+q*.57);
  vec2 valley=sin(phase);
  vec2 ridge=valley*inversesqrt(valley*valley+vec2(.045+1.67*span*span));
  vec2 crimp=(vec2(.37,.32)*ridge+warp.yz*.52+small.zy*.31*medium)*coarse;
  vec2 slope=crimp+wrinkles+vec2(.07,.09)*fine*sin(q.yx*19.+phase);
  // Edge binding holds the blanket close to the underlying frame.
  float hem=0.,stress=1.;
  if(min(cutInfo.z,cutInfo.w)>.08){
   vec2 d=min(cutInfo.xy,cutInfo.zw-cutInfo.xy);
   vec2 binding=lip(d,px,.078);
   hem=max(binding.x,binding.y);
   stress=.32+.68*smoothstep(.02,.56,min(d.x,d.y));
  }
  vec2 band=sin(phase+1.5708);
  float crease=.5+.5*band.x*band.y;
  float trough=max(0.,-band.y)*smoothstep(.66,.97,abs(band.y))*coarse;
  float shade=(1.-.26*hem)*(1.-.07*trough)*(.985+.03*crease*coarse);
  slope*=stress*(woven?.12:.19);
  // Retain a portion of the measured stock at the edges. Project onto
  // the tangent plane for rounded drums and exposed riser tubes.
  vec3 bend=U*slope.x+V*slope.y;
  bend-=N*dot(N,bend);
  vec3 baseN=mat3(viewMatrix)*N;
  norm=normalize(mix(baseN,norm,.18+.43*hem)+mat3(viewMatrix)*bend);
  if(woven){
   vec3 fibre=id<2.5?vec3(.021,.018,.016):vec3(.086,.075,.064);
   pigment=fibre*shade*clamp(.75+1.38*value,.7,1.31);
   metal=.014;
   rough=.722+.058*crease;
  }else{
   vec3 film=bronze?vec3(.70,.342,.178):vec3(.775,.76,.733);
   float seams=.49+.51*smoothstep(-.57,.24,dot(slope,vec2(-.45,1.))+.43*warp.z);
   pigment=film*shade*mix(1.,seams,.08*coarse);
   metal=.931-.076*hem;
   rough=(bronze?.102:.109)+.039*crease+.065*farAA+.04*(1.-medium)+.061*hem;
  }
 }
`

const shell=`
   if(stockSurface.w>.5){
    lunarLaminate(stockSurface.w,st,dx,dy,u,v,N,rim,diffuseColor.rgb,
                  roughnessFactor,metalnessFactor,normal);
   }`
const panels=`
     // Use only the existing purpose flag. No independently coloured
     // squares. The roller shutter and sign atlas never enter this block.
     if(ceramic>.5){
      diffuseColor.rgb*=vec3(.66,.607,.56);
      roughnessFactor=.754;
     }else if(alloy>.5){
      lunarLaminate(6.,leaf,dx,dy,u,v,N,cut,diffuseColor.rgb,
                    roughnessFactor,metalnessFactor,normal);
     }else{
      diffuseColor.rgb*=vec3(1.11,1.10,1.08);
      roughnessFactor=.55+.17*(roughnessFactor-.5);
     }`

// Both the hangar and the moving hardware use the same metric edge
// coverage and the same deterministic stock variation per sheet.
export const stockBasis=` // Coverage of a strip beginning at a physical edge. A shrinking
 // subpixel strip retains its integrated area.
 vec2 lip(vec2 d,vec2 px,float w){
  return clamp((w-d)/px+.5,0.,1.)-clamp(.5-d/px,0.,1.);
 }
 vec3 batch(vec2 tile){
  vec3 h=fract(tile.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
 }
`
export const rolledGrain=`
 vec3 lunarMottle(vec2 st){
  vec2 q=floor(st),w=fract(st);
  w=w*w*(3.-2.*w);
  return mix(mix(batch(q),batch(q+vec2(1.,0.)),w.x),
             mix(batch(q+vec2(0.,1.)),batch(q+vec2(1.)),w.x),w.y);
 }
`
export const treatment=rolledGrain+` void lunarStockFinish(vec2 st,vec2 dx,vec2 dy,vec3 u,vec3 v,vec3 N,vec4 panel,
                       bool structural,float enamel,float alloy,float ceramic,
                       inout vec3 paint,inout float rough,inout float metal,inout vec3 norm){
  vec2 px=max(vec2(.0002),abs(dx)+abs(dy));
  float pitch=max(px.x,px.y);
  float resolved=1.-smoothstep(.17,.65,pitch);
  vec2 size=panel.zw;
  // Match the stock shader's sleeves, including its unsplit narrow rails.
  if(structural&&max(size.x,size.y)>2.4&&min(size.x,size.y)>.29)
   size/=ceil(size/vec2(1.72,2.12));
  vec2 tile=clamp(floor(panel.xy/size),vec2(0.),round(panel.zw/size)-1.);
  vec2 pos=clamp(panel.xy-size*tile,vec2(0.),size);
  vec2 dist=min(pos,size-pos),side=sign(pos-.5*size);
  // Floor only the constant origin, never a varying point on a sheet.
  vec3 lot=batch(tile+floor((st-panel.xy)*3.+.43817)+vec2(9.,31.));
  vec3 cloud=lunarMottle(st*vec2(.57,.94)+vec2(8.3,4.7))-.5;
  vec3 wear=lunarMottle(st*vec2(3.2,2.7)+lot.xy*2.)-.5;
  wear*=1.-smoothstep(.08,.25,pitch);
  float roof=max(0.,N.z);
  float wide=smoothstep(.26,.74,min(size.x,size.y));
  float frame=max(0.,1.-alloy-enamel-ceramic);
  float shade=clamp(.54+.61*cloud.x+.49*wear.z,.07,1.);
  vec2 rimMask=lip(dist,px,.037);
  vec2 foldMask=lip(dist-.043,px,.054);
  float rimLine=max(rimMask.x,rimMask.y)*resolved;
  float fold=max(foldMask.x,foldMask.y)*resolved;
  float pocket=(1.-smoothstep(.036,.27,min(dist.x,dist.y)))*resolved;
  // Thin, interrupted streaks in the coating along the rolling direction.
  // Fade out under their own pixel footprint before reaching Nyquist.
  vec2 axis=size.x>size.y?vec2(.08,1.):vec2(1.,-.08);
  float footprint=dot(abs(axis),px);
  float scratch=0.;
  if(footprint<.045){
   float path=dot(pos,axis)*11.+lot.z*81.;
   float line=abs(fract(path)-.5);
   float aa=5.5*footprint;
   scratch=(1.-smoothstep(.025-aa,.025+aa,line))*(1.-smoothstep(.009,.045,footprint))
           *smoothstep(.14,.4,wear.y+.24*cloud.z);
  }
  // Neutral chalked paint, carbon-grey primer and brushed alloy age at
  // different rates. Broad drift stays legible across the handling yard.
  float chalk=enamel*(1.-.38*roof);
  float exposed=max(.0,metal-alloy);
  float coat=1.-smoothstep(.12,.78,exposed);
  vec3 tint=vec3(1.)+coat*(chalk*vec3(.53,.55,.58)-frame*vec3(.30,.28,.25));
  tint+=alloy*vec3(.095,.104,.12);
  float mottling=.34*cloud.x+.23*wear.x+.17*cloud.y;
  float variation=mottling+.24*wide*resolved*(lot.z-.5);
  paint*=tint*(1.+variation*(.73+.27*enamel));
  // Powder lodges against the return and on upward faces. Recesses stay
  // dark, but the adjacent rolled lip exposes a colder specular surface.
  float grit=clamp((.44*pocket+.34*roof+.11*frame)*shade,0.,.72);
  float nick=fold*smoothstep(.42,.86,shade+.28*wear.x);
  float bare=(1.-ceramic)*clamp(.76*nick+.66*scratch,0.,1.);
  paint=mix(paint,vec3(.108,.104,.098),.67*grit);
  paint*=1.-.34*rimLine-.33*shade*pocket;
  paint=mix(paint,vec3(.34,.35,.36),bare);
  float target=.63-.12*frame-.285*alloy+.10*ceramic;
  rough=mix(rough,target,.56*coat)+.16*grit+.16*cloud.z+.14*wear.y-.21*bare;
  rough=clamp(rough,.235,.96);
  metal=mix(metal*(1.-.85*grit),.89,bare);
  // Shallow oil-canning of the sheet and its folded margin. Bias only
  // the shading normal. Keep both the original scan and geometric normal.
  vec2 bow=(pos/size-.5)*(.12*(lot.y-.5))*wide;
  vec2 slope=bow+.029*cloud.yz+.068*wear.xy+.095*axis*scratch;
  slope+=side*foldMask*(.34*shade+.08)*(1.-.7*roof);
  norm=normalize(norm+mat3(viewMatrix)*(u*slope.x+v*slope.y)*resolved);
 }
`

const packed=`
   // Use the original neutral pigment for classification. Keep ID paint,
   // coloured fittings, glazing, emitters and round sections untouched.
   float hi=max(lunarPigment.r,max(lunarPigment.g,lunarPigment.b));
   float lo=min(lunarPigment.r,min(lunarPigment.g,lunarPigment.b));
   if(rim.z>.08&&rim.w>.08&&lo>.023&&lo>.72*hi&&hi<.72){
    float alloy=smoothstep(.58,.72,stockSurface.x);
    float enamel=(1.-alloy)*smoothstep(.094,.134,hi);
    lunarStockFinish(st,dx,dy,u,v,N,rim,true,enamel,alloy,0.,
                     diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
   }`
export const facadeStock=`
    // The stencil atlas and shutters have w=0. The thin metal returns
    // have w=2 and already receive metalSurface in the original shader.
    if(courseInfo.w>.5&&courseInfo.w<1.5&&min(cut.z,cut.w)>.08){
     float alloy=step(1.5,courseInfo.y),ceramic=1.-step(.5,courseInfo.y);
     // These plates may be inclined to the facade. Measure along the
     // leaf so its origin cannot cross a seed boundary halfway across it.
     vec2 leaf=vec2(dot(panelPoint,u),panelPoint.z);
     lunarStockFinish(leaf,dx,dy,u,v,N,cut,false,1.-alloy-ceramic,alloy,ceramic,
                      diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
${panels}
    }`

export const coating=treatment+foil
export const packedStock=packed+shell
