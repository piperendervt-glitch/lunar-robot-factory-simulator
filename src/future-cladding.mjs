// Surface measurements in metres. The local tangent plane stays fixed to
// the stock, even when its normal bends at a lip or a bolt recess.
import {layers} from './scan-assets.mjs'
import {bindScans} from './scan-finish.mjs'
import {BufferAttribute} from 'three'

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
 float firedSurface(vec2 uv,vec2 dx,vec2 dy,vec3 u,vec3 v,vec3 N,
                    vec4 edge,vec3 rack,float height,float lot,inout vec3 paint,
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
  vec2 spacing=vec2(1.46,.86);
  vec2 offset=abs(mod(edge.xy-.168+.5*spacing,spacing)-.5*spacing);
  float stud=lip(vec2(length(offset)),vec2(max(px.x,px.y)),.055).x*rounding;
  // Mould radius 34 mm. With variable bedding, a receding plate
  // exposes a little more of the dark joint on the opposite side.
  float cover=1.-smoothstep(.15,.73,pitch);
  float crown=seed.y-.5;
  vec2 bow=(f*crown*.32+(seed.zx-.5)*.121)*cover;
  vec2 slope=bow+sign(f)*b*.62+(stone.xy-.5)*1.7*fine;
  slope+=vec2(fines.r-.5,grit.g-.295)*.284+vec2(burn.r-.5,clay.r-.5)*.47;
  norm=normalize(mat3(viewMatrix)*(N+u*slope.x+v*slope.y));
  float density=.073+.023*(lot-.5)+.041*(burn.b-.63)+.031*(grit.r-.5);
  float rho=clamp(density+.11*(clay.r-.5)+.047*(fines.r-.5),.07,.09);
  paint=vec3(1.066,.979,.973)*rho;
  paint=mix(paint,vec3(.132,.127,.119),deposit);
  paint=mix(paint,vec3(.016,.015,.014),max(seam,.53*flange));
  paint=mix(paint,vec3(.31,.30,.28),stud);
  rough=clamp(.79+.26*(fines.r-.5)+.35*(stone.b-.52)-.24*rounding,.38,.96);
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
   slope+=visible*(sign(f)*.79*bend+.13*(mill.xy-.5))*(1.-roof);
   colour=mix(colour,vec3(.12,.114,.103),roof*sand*groove);
   dust*=1.-roof*groove*(1.-sand);
   colour*=1.+visible*(.19*(mill.z-.5)-.68*max(join.x,join.y));
  }
  norm=normalize(mat3(viewMatrix)*(N+u*slope.x+v*slope.y));
  rough=clamp(.64+.14*(oxide.z-.58)-.23*edge+.24*dust+.16*scuff,.24,.88);
  metal=mix(.22,.77,chip)*(1.-dust);
  colour=mix(colour,vec3(.24,.228,.209),chip);
  // Drawn stock has axial polishing marks. Its short axis varies
  // faster than the length of the extrusion.
  vec2 grain=cut.z>cut.w?vec2(.16,13.):vec2(13.,.16);
  float drawn=readStock(${tap('Metal038')},st*grain,dx*grain,dy*grain).r;
  colour*=clamp(.875+.29*(pits.r-.5)+.13*(wax.g-.5)+.11*(drawn-.5),.7,1.09);
  colour=mix(colour,vec3(.13,.127,.119),dust);
 }
`
// The rectangular faces of packed structural stock are pairs of triangles.
// Store distances to real cut edges only. Rounded tubes have no lengthwise
// crease between facets. No depth-buffer neighbours enter the calculation.
export function profileEdges(g,rows){
 const {position:p,normal:n}=g.attributes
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
export function structuralFinish(sh,set,enabled){
 // Three can reuse the scanned program with the last low-detail
 // uniform dictionary. Keep stockMaps bound across both variants.
 bindScans(sh,set)
 if(!enabled)return
 const vars='varying vec4 rim; varying vec3 partPos; varying float baseLevel;\n'
 sh.vertexShader=vars+'attribute vec4 panelEdge;attribute float datum;\n'+sh.vertexShader
  .replace('#include <begin_vertex>','$&\nrim=panelEdge;partPos=position;baseLevel=datum;')
 sh.fragmentShader=vars+finish+sh.fragmentShader
  .replace('#include <normal_fragment_maps>',`$&
  {
   vec3 N=nonPerturbedNormal*mat3(viewMatrix);
   bool up=abs(N.z)>.707,side=!up&&abs(N.x)>.707;
   vec3 u=side?vec3(0.,1.,0.):vec3(1.,0.,0.);
   vec3 v=up?vec3(0.,1.,0.):vec3(0.,0.,1.);
   vec2 st=vec2(dot(partPos,u),dot(partPos,v));
   vec2 dx=dFdx(st),dy=dFdy(st);
   if(stockReady&&baseLevel!=0.){
    vec4 edge=rim.z>0.?rim:vec4(1.,1.,2.,2.);
    metalSurface(st,dx,dy,u,v,N,edge,partPos.z-baseLevel,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
   }
  }`)
}
export function cladding(sh,set){
 bindScans(sh,set)
 const vars='varying vec4 courseInfo,cut;varying vec3 rack,panelPoint;\n'
 sh.vertexShader=vars+'attribute vec4 course,panelEdge;attribute vec3 overhang;\n'+sh.vertexShader
  .replace('#include <begin_vertex>','$&\ncourseInfo=course;panelPoint=position;cut=panelEdge;rack=overhang;')
 sh.fragmentShader=vars+finish+sh.fragmentShader
  .replace('#include <normal_fragment_maps>',`$&
   float localAccess=1.;
   {
    vec3 N=nonPerturbedNormal*mat3(viewMatrix);
    vec3 u=vec3(-N.y,N.x,0.),v=vec3(0.,0.,1.);
    vec2 st=vec2(abs(N.x)>.65?panelPoint.y:panelPoint.x,panelPoint.z);
    vec2 dx=dFdx(st),dy=dFdy(st);
    if(stockReady&&courseInfo.w>1.5){
     diffuseColor.rgb=vec3(.047,.045,.041);
     metalSurface(st,dx,dy,u,v,N,cut,st.y-courseInfo.z,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
    }else if(stockReady&&courseInfo.w>.5){
     localAccess=firedSurface(st,dx,dy,u,v,N,cut,rack,st.y-courseInfo.z,courseInfo.x,
       diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
    }
   }`)
  .replace('#include <aomap_fragment>','$&\nreflectedLight.indirectDiffuse*=localAccess;')
}
