// Surface measurements in metres. The local tangent plane stays fixed to
// the stock, even when its normal bends at a lip or a bolt recess.
import {layers} from './scan-assets.mjs'
import {bindScans} from './scan-finish.mjs'
import {BufferAttribute} from 'three'
import {selectJackets,coating,packedStock,facadeStock} from './cinematic-metal.mjs'

const tap=(name,i=1)=>String(layers.indexOf(name)*2+i)+'.'
const finish=`
 uniform highp sampler2DArray stockMaps;
 uniform bool stockReady;
 vec3 readStock(float layer,vec2 uv,vec2 dx,vec2 dy){
  return textureGrad(stockMaps,vec3(uv,layer),dx,dy).rgb;
 }
 // Coverage of a strip beginning at a physical edge. A shrinking
 // subpixel strip retains its integrated area.
 vec2 lip(vec2 d,vec2 px,float w){
  return clamp((w-d)/px+.5,0.,1.)-clamp(.5-d/px,0.,1.);
 }
 vec3 batch(vec2 tile){
  vec3 h=fract(tile.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
 }
 float facingSurface(vec2 uv,vec2 dx,vec2 dy,vec3 u,vec3 v,vec3 N,
                    vec4 edge,vec3 rack,float height,float lot,float kind,inout vec3 paint,
                    inout float rough,inout float metal,inout vec3 norm){
  vec2 px=max(vec2(.0001),abs(dx)+abs(dy));
  float pitch=max(length(dx),length(dy));
  vec3 seed=batch(vec2(31.2,19.64)*lot);
  vec2 f=edge.xy/edge.zw-.5;
  vec2 d=min(edge.xy,edge.zw-edge.xy);
  float fine=1.-smoothstep(.005,.028,pitch);
  vec2 shift=seed.xy*1.87;
  vec2 scale=vec2(.625,1.25);
  vec3 clay=readStock(${tap('Concrete034')},uv*scale+shift,dx*scale,dy*scale);
  vec3 stone=readStock(${tap('Concrete034',0)},uv*scale+shift,dx*scale,dy*scale);
  // Two non-parallel, non-commensurate footprints. Offset the smaller
  // stamp at each cut, keep the large firing variation across courses.
  mat2 kiln=mat2(.053,.026,-.026,.053);
  vec3 burn=readStock(${tap('Concrete034')},kiln*uv,kiln*dx,kiln*dy);
  vec3 fines=readStock(${tap('SurfaceImperfections015')},uv*.029+shift,dx*.029,dy*.029);
  vec3 grit=readStock(${tap('SurfaceImperfections015')},uv*.037,dx*.037,dy*.037);
  float pocket=clamp(.41+2.4*(grit.r-.5)+1.4*(.63-clay.b)+.9*(fines.r-.5),0.,1.);
  float traffic=1.-smoothstep(.12,2.,height);
  float spill=smoothstep(.60,.88,grit.r+.4*(fines.r-.5))*smoothstep(-3.,0.,rack.x)*(1.-step(0.,rack.x));
  float deposit=(.054+.52*max(0.,N.z)+.31*traffic+.32*spill)*pocket;
  vec2 g=lip(d,px,.024)*(1.-.94*smoothstep(.38,.87,pocket)),b=lip(d-.024,px,.034);
  float seam=max(g.x,g.y),rounding=max(b.x,b.y);
  // Recessed strap below the top edge and lock washers on the
  // corners. Keep their area when a joint becomes sub-pixel.
  float flange=lip(d-.062,px,.047).y;
  // A 310 x 265 mm anchor plate with a raised nut in each corner.
  // Distances refer to the two nearest cut edges, in metres.
  vec2 anchor=clamp((vec2(.31,.265)-d)/px+.5,0.,1.);
  float clip=anchor.x*anchor.y;
  float rad=length(d-vec2(.17,.148)),span=max(px.x,px.y);
  float stud=clamp((.062-rad)/span+.5,0.,1.)*clip;
  // Mould radius 34 mm. With variable bedding, a receding plate
  // exposes a little more of the dark joint on the opposite side.
  float cover=1.-smoothstep(.15,.73,pitch);
  float crown=seed.y-.5;
  vec2 bow=f*crown*.058*cover;
  vec2 slope=bow+sign(f)*b*.62;
  vec2 pits=(stone.xy-.5)*fine+vec2(fines.r-.5,grit.g-.295)*.078+vec2(burn.r-.5,clay.r-.5)*.11;
  slope+=pits*(kind>1.5?.07:kind>.5?.31:1.);
  slope-=sign(f)*(d-vec2(.17,.148))*stud*11.;
  norm=normalize(mat3(viewMatrix)*(N+u*slope.x+v*slope.y));
  float grade=clamp(.79*lot+.21*seed.x,0.,1.);
  float rho=kind>1.5?.16+.17*seed.z:kind>.5?.064+.116*grade:.012+.046*seed.y;
  vec3 coating=kind>1.5?vec3(.97,.997,1.):kind>.5?vec3(1.,.994,.955):vec3(1.,.97,.933);
  paint=coating*rho;
  // Material changes at a maintenance joint. Fine powder descends
  // from the clips, with broad soot patches below service platforms.
  float heightBelow=edge.w-edge.y;
  float streak=1.-smoothstep(.038,.18+.23*px.x,abs(.17-d.x+.09*(fines.r-.5)));
  float drag=(1.-smoothstep(.22,1.1+2.7*seed.y,heightBelow))*streak;
  float soot=(.21+.32*spill)*smoothstep(.43,.75,fines.r+.12*(grit.r-.5));
  paint=mix(paint,vec3(.115,.111,.103),deposit);
  paint=mix(paint,vec3(.009,.008,.007),clamp(soot+.66*drag+.44*traffic*pocket,0.,1.));
  paint=mix(paint,vec3(.005,.004,.003),max(seam,.53*flange));
  paint=mix(paint,vec3(.08,.084,.086),clip);
  float abrasion=rounding*smoothstep(.37,.67,pocket)*step(.5,kind);
  paint=mix(paint,vec3(.31,.30,.28),max(abrasion,stud));
  metal=max(.91*max(abrasion,stud),.84*step(1.5,kind)*(1.-.48*traffic-.25*drag-.18*spill));
  float stock=kind>1.5?.23+.13*seed.x:kind>.5?.42+.14*seed.z:.36+.16*grade;
  rough=clamp(stock+.26*(fines.r-.5)+.35*(stone.b-.52)-.18*rounding,.26,.96);
  // Cosine integral of an infinitely long overhang.
  float reach=max(0.,rack.y-rack.z),a=max(.001,abs(rack.x)-.345);
  float blocked=.5*(1.-a*inversesqrt(a*a+reach*reach));
  // Project each pipe onto the receiving hemisphere. At tangency
  // its angular radius tends to a right angle.
  float hit=0.;
  if(rack.y>0.){
   float y=clamp(round((rack.x-1.15)/.84),0.,2.)*.84+1.15;
   float h=max(.352,1.30-rack.z);
   hit=.352*h/((rack.x-y)*(rack.x-y)+h*h);
  }
  return (1.-.74*seam)*(1.-blocked)*(1.-hit);
 }
 void metalSurface(vec2 st,vec2 dx,vec2 dy,vec3 u,vec3 v,vec3 N,vec4 cut,
                   float h,inout vec3 colour,inout float rough,inout float metal,inout vec3 norm){
  vec2 px=max(vec2(.0001),abs(dx)+abs(dy));
  vec2 d=min(cut.xy,cut.zw-cut.xy);
  vec2 roundEdge=lip(d,px,.031);
  float fine=1.-smoothstep(.007,.035,max(length(dx),length(dy)));
  vec3 oxide=readStock(${tap('Metal062C',0)},st*1.95,dx*1.95,dy*1.95);
  vec3 pits=readStock(${tap('Metal038')},st*1.63,dx*1.63,dy*1.63);
  vec3 wax=readStock(${tap('PaintedMetal001')},st*.061,dx*.061,dy*.061);
  float scuff=readStock(${tap('Scratches005')},st*2.5,dx*2.5,dy*2.5).g;
  vec3 tooth=readStock(${tap('PaintedMetal001',0)},st/.35,dx/.35,dy/.35);
  float edge=max(roundEdge.x,roundEdge.y);
  float strikes=smoothstep(.4,.72,h)*(1.-smoothstep(3.6,4.,h));
  float chip=strikes*smoothstep(.75,.99,wax.g+scuff+.29*edge);
  float dust=clamp(.4+.4*(.6-oxide.z)+.53*(wax.b-.75),0.,1.)
             *(.06+.7*max(0.,N.z)+.46*(1.-smoothstep(.18,2.,h)));
  vec2 slope=sign(cut.xy-.5*cut.zw)*roundEdge*.62+(tooth.xy-.5)*fine;
  slope+=vec2(pits.r-.5,.58-oxide.z)*vec2(.18,.049);
  // Sheaths for large posts and box sections are bent from short
  // sheets. Each sleeve ends in a 45 mm return and a 22 mm lap.
  // Integrate both sides of the groove over the pixel footprint.
  if(max(cut.z,cut.w)>2.4&&min(cut.z,cut.w)>.29){
   vec2 count=ceil(cut.zw/vec2(1.72,2.12)),size=cut.zw/count;
   vec2 f=fract(cut.xy/size)-.5,dist=size*(.5-abs(f));
   vec2 join=lip(dist-.022,px,.044);
   vec2 bend=lip(dist-.044,px,.045);
   vec3 mill=batch(floor(cut.xy/size)+floor(st-cut.xy+.5));
   float visible=1.-smoothstep(.24,.81,max(px.x,px.y));
   // Recess the horizontal sheet joint. A standing lip along every
   // roof seam would catch direct sun even at grazing incidence.
   float roof=smoothstep(.78,.96,N.z);
   float sand=smoothstep(.42,.76,oxide.z+.17*(mill.x-.5));
   float groove=max(join.x,join.y);
   // Sheet normals vary by 0.2 to 0.5 degrees. The accumulated
   // offset peaks at the rolled return instead of forming steps.
   float tilt=.00349+.00524*mill.x;
   slope+=visible*(sign(f)*.79*bend+tilt*vec2(cos(6.283*mill.y),sin(6.283*mill.y)))*(1.-roof);
   colour=mix(colour,vec3(.12,.114,.103),roof*sand*groove);
   dust*=1.-roof*groove*(1.-sand);
   colour*=1.+visible*(.19*(mill.z-.5)-.68*max(join.x,join.y));
  }
  norm=normalize(mat3(viewMatrix)*(N+u*slope.x+v*slope.y));
  rough=clamp(rough+.14*(oxide.z-.58)-.23*edge+.24*dust+.16*scuff,.24,.92);
  // Composite by coverage. Uncoated steel retains its specular
  // lobe, powder contributes only its own diffuse reflectance.
  metal=mix(metal,.91,chip);
  colour=mix(colour,vec3(.29,.283,.269),chip);
  // Drawn stock has axial polishing marks. Its short axis varies
  // faster than the length of the extrusion.
  vec2 grain=cut.z>cut.w?vec2(.16,13.):vec2(13.,.16);
  float drawn=readStock(${tap('Metal038')},st*grain,dx*grain,dy*grain).r;
  colour*=clamp(.875+.29*(pits.r-.5)+.13*(wax.g-.5)+.11*(drawn-.5),.7,1.09);
  colour=mix(colour,vec3(.13,.127,.119),dust);
  metal*=1.-dust;
 }
`
// The rectangular faces of packed structural stock are pairs of triangles.
// Store distances to real cut edges only. Rounded tubes have no lengthwise
// crease between facets. No depth-buffer neighbours enter the calculation.
export function profileEdges(g,rows,weather=true){
 const {position:p,normal:n}=g.attributes
 const {color,surf}=g.attributes
 // Brushed alloy with an oxide skin or grey shop primer, in linear
 // light. Primer spans roughly sRGB 78 to 121 over the input lots.
 // Preserve identification paint, glass, and thermal-control enamel.
 // Repack before the sunlight survey so the same stock returns light.
 if(color&&surf&&weather){
  const c=color.array,s=surf.array
  for(let i=0;i<c.length;i+=3){
   const high=Math.max(c[i],c[i+1],c[i+2]),low=Math.min(c[i],c[i+1],c[i+2])
   if(low<.023||high>.62||low<.63*high)continue
   if(s[i]>.6){
    const f=.18+.33*high
    c[i]=f*.94;c[i+1]=f*.98;c[i+2]=f
    s[i]=.72;s[i+1]=.42
   }else{
    const f=(.072+.19*high)/high
    c[i]*=f;c[i+1]*=f;c[i+2]*=f
    s[i+1]=.43
   }
  }
 }
 g.userData.structural=true
 const edges=new Float32Array(4*p.count),base=new Float32Array(p.count)
 for(let i=0;i<p.count;i+=3){
  const x=p.getX(i),y=p.getY(i)
  const q=rows.find(q=>Math.abs(x-q.x)<=q.width/2+1&&Math.abs(y-q.y)<=q.length/2+12)
  const floor=q?.z??0
  const up=Math.abs(n.getZ(i))>.9999,side=Math.abs(n.getX(i))>.9999
  const start=3*i,a=p.array
  const tri=i+5<p.count&&a[start]===a[start+9]&&a[start+1]===a[start+10]&&a[start+2]===a[start+11]&&
   a[start+6]===a[start+12]&&a[start+7]===a[start+13]&&a[start+8]===a[start+14]
  const count=tri?6:3
  base.fill(floor,i,i+count)
  if(tri&&(up||side||Math.abs(n.getY(i))>.9999)){
   const u=side?1:0,v=up?1:2
   const w=Math.abs(a[start+6+u]-a[start+u]),h=Math.abs(a[start+6+v]-a[start+v])
   if(w>.08&&h>.08){
    const left=Math.min(a[start+6+u],a[start+u]),bottom=Math.min(a[start+6+v],a[start+v])
    for(let k=i;k<i+6;k++){
     edges[4*k]=a[k*3+u]-left;edges[4*k+1]=a[k*3+v]-bottom
     edges[4*k+2]=w;edges[4*k+3]=h
    }
   }
  }
  if(tri)i+=3
 }
 g.setAttribute('panelEdge',new BufferAttribute(edges,4))
 g.setAttribute('datum',new BufferAttribute(base,1))
}
export function panelGeometry(g,rows,material,kit,weather=true){
 if(!kit.scans)return
 profileEdges(g,rows,weather)
 if(kit.cinematic){
  material.defines.CINEMATIC_STOCK=1
  selectJackets(g,rows)
 }
}
export function structuralFinish(sh,set,enabled){
 // Three can reuse the scanned program with the last low-detail
 // uniform dictionary. Keep stockMaps bound across both variants.
 bindScans(sh,set)
 if(!enabled){
  sh.vertexShader='attribute vec3 surf;varying vec2 bareStock;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nbareStock=surf.xy;')
  sh.fragmentShader='varying vec2 bareStock;\n'+sh.fragmentShader
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=bareStock.x;roughnessFactor=bareStock.y;')
  return
 }
 const studio=sh.defines?.CINEMATIC_STOCK
 const vars=studio?'varying vec4 rim,stockSurface;varying vec3 partPos;\n':'varying vec4 rim; varying vec3 partPos,stockSurface;\n'
 const attribute=studio?'attribute float jacket;':''
 const stock=studio?'vec4(surf.xy,datum,jacket)':'vec3(surf.xy,datum)'
 sh.vertexShader=vars+attribute+'attribute vec4 panelEdge;attribute float datum;attribute vec3 surf;\n'+sh.vertexShader
  .replace('#include <begin_vertex>','$&\nrim=panelEdge;partPos=position;stockSurface='+stock+';')
 sh.fragmentShader=vars+finish+(studio?coating:'')+sh.fragmentShader
  .replace('#include <normal_fragment_maps>',`$&
  {
   vec3 N=nonPerturbedNormal*mat3(viewMatrix);
   bool up=abs(N.z)>.707,side=!up&&abs(N.x)>.707;
   vec3 u=side?vec3(0.,1.,0.):vec3(1.,0.,0.);
   vec3 v=up?vec3(0.,1.,0.):vec3(0.,0.,1.);
   vec2 st=vec2(dot(partPos,u),dot(partPos,v));
   vec2 dx=dFdx(st),dy=dFdy(st);
   float baseLevel=stockSurface.z;
   metalnessFactor=stockSurface.x;
   roughnessFactor=stockSurface.y;
   ${studio?'vec3 lunarPigment=diffuseColor.rgb;':''}
   if(stockReady&&baseLevel!=0.){
    vec4 edge=rim.z>0.?rim:vec4(1.,1.,2.,2.);
    metalSurface(st,dx,dy,u,v,N,edge,partPos.z-baseLevel,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
   }
   ${studio?packedStock:''}
  }`)
}
export function cladding(sh,set){
 const studio=sh.defines?.CINEMATIC_STOCK
 bindScans(sh,set)
 const vars='varying vec4 courseInfo,cut;varying vec3 rack,panelPoint;\n'
 sh.vertexShader=vars+'attribute vec4 course,panelEdge;attribute vec3 overhang;\n'+sh.vertexShader
  .replace('#include <begin_vertex>','$&\ncourseInfo=course;panelPoint=position;cut=panelEdge;rack=overhang;')
 sh.fragmentShader=vars+finish+(studio?coating:'')+sh.fragmentShader
  .replace('#include <normal_fragment_maps>',`$&
   float localAccess=1.;
   {
    vec3 N=nonPerturbedNormal*mat3(viewMatrix);
    vec3 u=vec3(-N.y,N.x,0.),v=vec3(0.,0.,1.);
    vec2 st=vec2(abs(N.x)>.65?panelPoint.y:panelPoint.x,panelPoint.z);
    vec2 dx=dFdx(st),dy=dFdy(st);
    if(stockReady&&courseInfo.w>1.5){
     diffuseColor.rgb=vec3(.128,.131,.134);
     metalnessFactor=.96;
     roughnessFactor=.29;
     metalSurface(st,dx,dy,u,v,N,cut,st.y-courseInfo.z,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
    }else if(stockReady&&courseInfo.w>.5){
     localAccess=facingSurface(st,dx,dy,u,v,N,cut,rack,st.y-courseInfo.z,courseInfo.x,courseInfo.y,
       diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
    }
    ${studio?facadeStock:''}
   }`)
  .replace('#include <aomap_fragment>','$&\nreflectedLight.indirectDiffuse*=localAccess;')
}
