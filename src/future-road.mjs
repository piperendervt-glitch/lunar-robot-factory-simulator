import * as T from 'three'
import {residual} from './track-surface.mjs'
import {clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {panelLight} from './future-lock-light.mjs'
import {poolWeight,servicePools,screenedAlbedo} from './future-sun-grid.mjs'
import {timetable} from './future-sign-state.mjs'
import {walkingPath} from './future-crew.mjs'
import {soleStrip,soleShader,passageMap} from './future-dressing.mjs'
import {spillField} from './future-spill.mjs'
import {gradedApron} from './future-relief.mjs'
import {footprint} from './future-apron-light.mjs'
import {markerPools,landingFlood,luxStep} from './future-lighting.mjs'
import {bankHorizon,horizonSize} from './future-trail-light.mjs'

// The pave head leaves staggered plates in each 4 m pass, with a
// separate, thicker core. Keep every joint on the survey triangles.
function landingSurface(plan){
 const [first,...other]=plan.pads
 const offset=p=>`vWorld.xy-vec2(${p.x.toFixed(3)},${p.y.toFixed(3)})`
 return `
  vec2 siteXY=${offset(first)};
  ${other.map(p=>`{
   vec2 q=${offset(p)};
   if(dot(q,q)<dot(siteXY,siteXY))siteXY=q;
  }`).join('\n')}
  float rSite=length(siteXY);
  vec2 apronXY=${offset(plan.pads[plan.lander.pad])};
  float apronPower=0.;
  if(dot(apronXY,apronXY)<${(first.diameter/2+11)**2}.){
   // This area never overlaps a streetlight. The same byte holds
   // higher apron irradiance with its own scale in lux per count.
   apronPower=fieldPower*${(255*luxStep*SENSOR/(136000*Math.PI)).toFixed(6)};
   fieldPower=0.;
  }
  float apron=1.-smoothstep(${first.diameter/2}.-pitch,${first.diameter/2}.+pitch,rSite+.21*(rock-.58));
  if(apron>0.){
   vec2 tile=vec2(${plan.road.swath}.,3.);
   vec2 cell=siteXY/tile+.5;
   cell.y+=.5*mod(floor(cell.x),2.);
   vec2 jointXY=(.5-abs(fract(cell)-.5))*tile;
   float coreEdge=abs(rSite-${first.core}.);
   float border=min(coreEdge,min(jointXY.x,jointXY.y));
   float jointWidth=.04+.033*(fine-.58);
   float joint=(1.-smoothstep(.009,jointWidth+.43*pitch,border))*jointWidth/(jointWidth+.34*pitch);
   vec3 key=fract(floor(cell.xyx)*vec3(.1031,.103,.0973));
   key+=dot(key,key.yzx+33.33);
   float firing=(fract((key.x+key.y)*key.z)-.5)*(1.-smoothstep(.54,2.4,pitch));
   float gritTone=.106*(rock-.58)+.079*(fine-.58);
   // Erosion fans converge on the nozzle axis. The glassy scorch is
   // deepest below the two side engines and the centre nozzle.
   vec2 ray=siteXY/max(.25,rSite);
   float width=max(.0001,pitch/max(3.,rSite));
   vec2 washUV=ray+.00047*siteXY;
   float wash=textureLod(map,washUV*.227,log2(max(1.,width*181.))).r;
   float fines=textureLod(map,ray*.73+washUV*.11,log2(max(1.,width*716.))).r;
   float fan=smoothstep(.566,.655,.62*wash+.38*fines)*smoothstep(3.,11.,rSite)
    *(1.-smoothstep(22.,56.,rSite+18.*(rock-.58)));
   float core=1.-smoothstep(6.,13.,rSite+11.*(wash-.58));
   vec2 sidePod=vec2(abs(siteXY.x),siteXY.y)-vec2(1.02,.25)*${plan.lander.scale.toFixed(4)};
   float jetMark=1.-smoothstep(.87,3.8,min(rSite,length(sidePod))+.73*(fine-.58));
   float rho=clamp(.124+.038*firing+gritTone+.052*fan-.012*core-.023*jetMark,.10,.16);
   // A three-axle tug enters from the south and turns back 18 m
   // short of the core. Its wheel centres are 2.64 m apart.
   float tread=abs(abs(siteXY.x+.076*(fine-.58))-1.32);
   float track=(1.-smoothstep(.14,.26+.31*pitch,tread))*(1.-smoothstep(-17.,-15.6,siteXY.y));
   float rib=cos(31.416*siteXY.y)*(1.-smoothstep(.04,.17,pitch));
   rho=mix(rho,.11+.01*rib,track*.91);
   // Faded clearance ring and approach marks outside the scour.
   float rim=1.-smoothstep(.28,.42+.44*pitch,abs(rSite-${first.diameter/2-2}.));
   float lead=1.-smoothstep(.13,.22+.45*pitch,min(abs(siteXY.x),abs(siteXY.y)));
   float stripe=max(rim,lead*smoothstep(17.,27.,rSite))/(1.+.62*pitch);
   vec3 fired=vec3(.999,1.,1.006)*rho;
   fired=mix(fired,vec3(.32,.293,.231),stripe*clamp(.87+2.8*(rock-.58)-.74*fan,.02,1.));
   diffuseColor.rgb=mix(diffuseColor.rgb,fired*(1.-.69*joint),apron);
   paved=apron>.5;
   fade=max(fade,apron);
  }
 `
}

// A short history of traffic predating the paver. Cross sections are
// half a metre apart. Each has six independent pairs of worn wheel beds,
// squeezed together at the cargo door. Recent grouser cuts still come
// from the moving wheels through the regular pressure and print history.
const across=24,span=6,step=.5,extent=span*across*2
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function trailSection(car,s,threshold,profile,centre){
 const {sin,cos,abs}=Math
 const wheel=Math.abs(car.wheels[0][1]),b=car.tread
 const ramp=ease((s-threshold)/20)
 const shift=ramp*(.16*sin(s*.131)+.14*cos(s*.047)+.067*sin(.399*s))
 const half=2.21+ramp*(.795+.24*cos(s*.093)+.179*sin(s*.213)+.07*cos(s*.508))
 const spread=half-wheel-.248
 const pressure=new Float32Array(extent),lip=new Float32Array(extent)
 const depth=residual(car.pressure,b)
 for(let j=0;j<6;j++){
  const u=2*j/5-1
  const drift=.41*sin(s*(.088+.012*j)+2.154*j)+.17*cos(.259*s+1.28*j)+.061*sin(s*.571+3.816*j)
  const track=shift+spread*u+drift*(1-.56*Math.abs(u))*(.25+.75*ramp)
  if(j===0)centre?.(track)
  const strength=.66+.16*sin(.18*s+4.93*j)+.12*sin(.49*s+2.2*j)
  for(const side of [-1,1]){
   const x=track+side*wheel
   const lo=Math.ceil((x-b+span)*across),hi=(x+b+span)*across
   for(let i=lo;i<hi;i++){
    const d=abs(i/across-span-x)/b
    pressure[i]+=strength*(1-ease((d-.159)/.51))
    lip[i]+=strength*(1-ease(abs(d-.595)/.322))
   }
  }
 }
 const at=i=>depth*(.27*Math.min(1,lip[i])-(1-Math.exp(-pressure[i]*1.26)))
 for(let i=1;i<extent-1;i++){
  const x=i/across-span-shift
  const edge=x<0?.84+.088*cos(s*.343):.806+.149*sin(s*.22)
  const worn=1-ease(.5+(abs(x)-half)/(2*edge))
  const slope=(at(i-1)-at(i+1))*across/2
  profile(i,worn,slope,Math.min(1,pressure[i]),Math.min(1,lip[i]))
 }
}

// Texture X points down-sun. Stratify the cumulative diameter law to keep
// the sparsely populated upper tail stable on the small periodic sample.
const cells=384,pitch=.018,period=cells*pitch
export function pitSection(q,age){
 const diameter=(.8**-2.7+q*(.05**-2.7-.8**-2.7))**(-1/2.7)
 return {diameter,depth:diameter*(.2-.15*age)}
}
export function fragmentShadows(data,w,start){
 let seed=7519
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const blocked=new Uint8Array((cells+32)**2)
 const count=Math.round(period*period*39)
 for(let t=0;t<count;t++){
  const cx=cells*rand(),cy=cells*rand(),age=rand()
  const {diameter,depth}=pitSection((t+rand())/count,age)
  const aspect=.62+.76*rand(),r=diameter*.5/pitch,width=r*aspect
  const angle=1.93*(rand()-.5),a=Math.cos(angle),b=Math.sin(angle)
  const rough=.1+.18*rand(),reach=1.48*Math.max(width,r)+1
  const fresh=clamp(1.-age*4),wall=1.51+3.1*fresh,shape=.84+3.63*fresh
  // One cross-section supplies both sides. Only recent, deep pits have
  // a narrow lip. An eroded bowl shades gradually over most of its width.
  const slope=5*depth/diameter,basin=.46*clamp((diameter-.11)*4.)
  // At one degree the ray rises less than one hundredth of a diameter
  // before it reaches the centre. Keep the visible floor separate from
  // the rim response so that bright, finer grains cannot relight it.
  const cover=clamp((depth/diameter-.068)/.032)*clamp((diameter-.06)/.12)
  for(let i=Math.floor(cx-reach);i<=cx+reach;i++)for(let j=Math.floor(cy-reach);j<=cy+reach;j++){
   const u=((i-cx)*a+(j-cy)*b)/r,v=((j-cy)*a-(i-cx)*b)/width
   const x=u+rough*Math.sin(cx+v*4)
   // Intersect the weathered rim with three fracture planes. Vary
   // both the facet angles and the number of corners that survive.
   const roughEdge=rough*Math.sin(cy+u*8-v*5)
   const edge=Math.min(1.-u*u-v*v+roughEdge,
    1.41-1.53*Math.abs(.79*u+.52*v)+roughEdge*.46,
    1.32-1.52*Math.abs(.92*v-.34*u)+roughEdge*.29,
    1.1-1.53*(.81*u-.54*v)+rough)
   if(edge<-.43)continue
   const k=4*((start+16+(j+cells)%cells)*w+16+(i+cells)%cells)
   // In resolved bowls the slope falls back to zero towards the floor.
   const amount=clamp(.36+edge*shape)*slope*255*(1.-basin*clamp(edge))
   data[k]=Math.max(data[k],Math.round(amount*clamp(.5+wall*x)))
   data[k+1]=Math.max(data[k+1],Math.round(amount*clamp(.5-wall*x)))
   if(cover>0){
    const l=(16+(j+cells)%cells)*(cells+32)+16+(i+cells)%cells
    const inside=clamp(3.4*(1.-u*u-v*v+.08*(edge-1.+u*u+v*v)))
    const shade=inside*clamp(2.4*(.48-.76*u-.24*x))
    blocked[l]=Math.max(blocked[l],Math.round(255*cover*shade))
   }
  }
 }
 // Periodic overlap for bilinear and reduced-resolution reads.
 for(let i=0;i<cells+32;i++)for(let j=0;j<cells+32;j++){
  if(i>=16&&i<cells+16&&j>=16&&j<cells+16)continue
  const k=4*((start+j)*w+i),q=4*((start+16+(j+cells-16)%cells)*w+16+(i+cells-16)%cells)
  data[k]=data[q];data[k+1]=data[q+1]
  blocked[j*(cells+32)+i]=blocked[(16+(j+cells-16)%cells)*(cells+32)+16+(i+cells-16)%cells]
 }
 return blocked
}

// Keep coordinates and cross sections in a single sampler. The first
// block is a local plan view at 1 m spacing. Each pair of bytes encodes
// a linearly filterable 16-bit chainage or signed normal distance. The
// second block is a strip sampled in those coordinates, with mipmaps
// for oblique looks along a rut. No raised strip or coplanar geometry.
function wornSurface(plan,levels){
 const {route,road,car}=plan
 const walk=walkingPath(plan),startXY=walk.starts[0].map((a,k)=>(a+walk.starts[1][k])*.5)
 const halfWalk=.5*Math.hypot(...walk.starts[0].map((a,k)=>a-walk.starts[1][k]))
 const xs=route.map(p=>p.x),ys=route.map(p=>p.y),length=route.at(-1).s
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const nx=Math.ceil(Math.max(...xs))-x+12,ny=Math.ceil(Math.max(...ys))-y+12
 const start=ny+16,n=Math.ceil((length+4)/step)+1
 const shadows=start+n+16,w=Math.max(nx,extent+32+footprint.w,cells+32),h=shadows+cells+32
 const data=new Uint8Array(4*w*h),distance=new Float32Array(w*ny).fill(81)
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y
  const l2=dx*dx+dy*dy
  if(l2<1e-9)continue
  for(let v=Math.floor(Math.min(a.y,b.y))-9;v<=Math.max(a.y,b.y)+9;v++)
   for(let u=Math.floor(Math.min(a.x,b.x))-9;u<=Math.max(a.x,b.x)+9;u++){
    const px=u-a.x,py=v-a.y,m=u-x+(v-y)*w
    const f=(dx*px+dy*py)/l2,t=clamp(f)
    const r=(px-t*dx)**2+(py-t*dy)**2
    if(r>=distance[m])continue
    distance[m]=r
    // A ring of zero chainage separates the sign bit from untouched
    // texels. Extend the coordinate beyond the two physical terminals.
    const q=i===1&&f<0||i===route.length-1&&f>1?f:t
    const s=r>49?0:Math.max(0,a.s+q*(b.s-a.s))
    const mm=Math.round(32*s)
    const side=Math.round(32768+3200*(dx*py-dy*px)/Math.sqrt(l2))
    data[m*4]=mm>>8;data[m*4+1]=mm&255
    data[m*4+2]=side>>8;data[m*4+3]=side&255
   }
 }
 for(let j=0;j<n;j++){
  const base=(j+start)*w+8
  trailSection(car,j*step,road.threshold,(i,worn,slope,press,lip)=>{
   const k=(base+i)*4
   data[k]=Math.round(255*worn)
   data[k+1]=Math.round(128+1800*slope)
   data[k+2]=Math.round(255*press)
   data[k+3]=Math.round(255*lip)
  },centre=>{
   // Oldest wheel pair, in signed millimetres. Leave the guard
   // texels beside the filtered cross-section intact.
   const k=(base+extent+25)*4,m=Math.round(32768+1000*centre)
   data[k]=m>>8;data[k+1]=m&255
  })
 }
 const blocked=fragmentShadows(data,w,shadows)
 for(let j=0;j<cells+32;j++)for(let i=0;i<cells+32;i++)
  data[4*((j+shadows)*w+i)+2]=blocked[j*(cells+32)+i]
 // The clear margin beside the wheel beds holds the reflected solar
 // irradiance at 1/2 lux per count. Read at the surveyed vertices only.
 const f=footprint,u=w-f.w,v=start+64
 const shoes=v+f.h+32
 soleStrip(data,w,shoes)
 for(let j=0;j<f.h;j++)for(let i=0;i<f.w;i++){
  const k=4*(u+i+w*(v+j)),q=Math.min(65535,Math.round(levels[i+j*f.w]*2))
  data[k]=q>>8;data[k+1]=q&255
 }
 const lighting=`
   vec2 stationGrid=clamp((vWorld.xy-vec2(${f.x}.,${f.y}.))/${f.step}.,vec2(0.),vec2(${f.w-1}.,${f.h-1}.));
   vec2 energyUV=(stationGrid+vec2(${u+.5},${v+.5}))/vec2(${w}.,${h}.);
   reflectedSolar=vec3(dot(textureLod(earlyBed,energyUV,0.).rg,vec2(65280.,255.))*${(SENSOR/(2*136000*Math.PI)).toFixed(9)});
   ${spillField(plan,data,w,h,v)}
 `
 const texture=new T.DataTexture(data,w,h,T.RGBAFormat)
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=texture.needsUpdate=true
 return {texture,lighting,soles:soleShader(plan,walk,w,shoes,h),shader:`
    const vec2 layoutSize=vec2(${w}.,${h}.);
    vec2 roadUV=clamp(vWorld.xy-vec2(${x-.5},${y-.5}),vec2(.5),vec2(${nx-.5},${ny-.5}))/layoutSize;
    vec4 datum=textureLod(earlyBed,roadUV,0.);
    const vec2 decode=vec2(65280.,255.);
    float station=dot(datum.rg,decode)/32.;
    float sideOffset=(dot(datum.ba,decode)-32768.)/3200.;
    vec2 oldPath=vec2(8.5+(sideOffset+${span}.)*${across}.,${start+.5}+station/${step});
    vec2 gradX=dFdx(oldPath)/layoutSize,gradY=dFdy(oldPath)/layoutSize;
    float pixelAcross=fwidth(sideOffset);
    vec4 history=vec4(0.);
    vec2 rutNormal=vec2(0.);
    vec2 trailAxis=vec2(0.);
    if(station>${(road.threshold-1).toFixed(3)}&&station<${(length+3.5).toFixed(4)}&&abs(sideOffset)<5.2){
     float begin=smoothstep(${road.threshold-.4},${road.threshold+.8},station);
     float end=1.-smoothstep(${(length-1).toFixed(4)},${(length+3.4).toFixed(4)},station);
     oldPath.x+=${across}.*(.141*(rock-.58)+.084*(fine-.58));
     vec4 bed=textureGrad(earlyBed,oldPath/layoutSize,gradX,gradY);
     float blur=1.-smoothstep(.065,.34,pixelAcross);
     float influence=begin*end*(1.-fade);
     history=vec4(bed.r,(bed.g*255.-128.)/1800.*blur,bed.ba)*influence;
     vec2 dx=textureLod(earlyBed,roadUV+vec2(.41,0.)/layoutSize,0.).ba;
     vec2 dy=textureLod(earlyBed,roadUV+vec2(0.,.41)/layoutSize,0.).ba;
     vec2 acrossBed=vec2(dot(dx-datum.ba,decode),dot(dy-datum.ba,decode));
     trailAxis=acrossBed*inversesqrt(1.+dot(acrossBed,acrossBed));
     rutNormal=history.y*trailAxis;
    }
    float wear=history.x;
    float compacted=wear*(.86+.14*history.z);
    ${passageMap(plan,data,w,h,shoes+800)}
    // Screening and grading remove the large blocks and fill deep pits.
    // Leave overlapping 3 m blade strokes and lightly pressed wheel
    // pairs. Their headings follow the slope, independent of the Sun.
    vec2 yard=vWorld.xy-vec2(${gradedApron.x}.,${gradedApron.y}.);
    vec2 yardEdge=abs(yard)-vec2(${gradedApron.halfWidth}.,${gradedApron.halfLength}.);
    float graded=(1.-smoothstep(-4.,1.,max(yardEdge.x,yardEdge.y)+1.3*(rock-.58)))*(1.-fade);
    // Fines settle into the grooves between the levelling strokes.
    // Average their unresolved relief over a distant pixel but keep
    // the broad blade swaths and the later wheel cuts separate.
    float smoothBed=graded*(1.-tr)*(1.-wear)*smoothstep(.056,.31,pitch);
    float scuff=0.;
    if(graded>0.){
     // The operator sweeps back alongside the preceding stroke. The
     // cutting edge overlaps the previous pass by about 30 cm. Slowly
     // varying steering errors and independent wheel loads leave patches
     // of the earlier lip between neighbouring strokes.
     float line=yard.x+.094*yard.y+1.53*sin(.046*yard.y+.81*sin(.066*yard.x))
      +.32*sin(.116*yard.y-.143*yard.x)+.14*(fine-.58);
     float base=floor(line/2.7);
     float cut=0.;
     for(int k=0;k<2;k++){
      float lane=base+float(k);
      vec3 r=fract(lane*vec3(.1337,.1931,.1097)+.239);
      r+=dot(r,r.yzx+17.19);
      r=fract((r.yzz+r.xyx)*r.zxy);
      float load=.5+.5*sin(6.283*r.y+yard.y*(.06+.085*r.x));
      float gap=abs(line-lane*2.7+.27*(r.z-.5)+.36*(load-.5));
      float tread=1.-smoothstep(.119,.27+.29*pitch,abs(gap-.84));
      float fill=1.-smoothstep(1.34,1.62+.23*pitch,gap);
      float lip=1.-smoothstep(.024,.145+.28*pitch,abs(gap-1.43));
      cut=mix(cut,.088*(r.x-.5)+.055*(load-.5)-(.042+.076*r.y)*tread,fill);
      cut+=lip*(.062+.109*load)*r.z;
     }
     float gradedSoil=graded*(1.-tr)*(1.-wear);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.58,.18*gradedSoil+.38*smoothBed);
     diffuseColor.rgb*=1.+gradedSoil*cut/(1.+1.37*pitch);
     compacted=max(compacted,graded*(.48+.35*tr));
     #ifdef BROAD_BANKS
      // The blade sorts fine grains into streaks. Drag the same
      // angular fragments as the shoulder along the stroke, with a
      // short cross-blade correlation and no regular comb spacing.
      if(pitch<.14){
       vec2 q=vec2(line+.22*rock,yard.y*.11)+.08*(fine-.58);
       vec2 uv=vec2(16.,${shadows+16}.)+${cells}.*fract(q*1.61/${period});
       vec2 brush=textureLod(earlyBed,uv/layoutSize,clamp(log2(pitch*58.),0.,4.)).rg;
       float sweep=(brush.g-brush.r)*(1.-smoothstep(.022,.14,pitch));
       rutNormal+=gradedSoil*sweep*vec2(.036,.004);
       diffuseColor.rgb*=1.+.31*gradedSoil*sweep;
      }
      if(wear>0.&&pitch<.24){
       // A previous approach displaced the same fines now cut by
       // the latest pass. Scale the bar angle and pitch exactly as
       // in the rolling contact map. Loose edges survive longest.
       vec2 stamp=textureLod(earlyBed,vec2(${extent+33.5},oldPath.y)/layoutSize,0.).rg;
       float turn=(dot(stamp,decode)-32768.)*.001;
       float edge=abs(sideOffset-turn+.042*(fine-.58))-${Math.abs(car.wheels[0][1])};
       float wall=abs(edge)-${car.tread/2};
       float replay=graded*wear*(1.-tr)*(1.-smoothstep(.08,.24,pitch));
       float press=1.-smoothstep(-.038,.025+.28*pitch,wall);
       float crest=1.-smoothstep(.007,.061+.29*pitch,abs(wall-.032));
       float phase=(station+.298*abs(edge)+.035*(fine-.58))/${Math.PI*car.radius/16};
       float cut=1.-smoothstep(.10,.265,abs(fract(phase)-.5));
       float tooth=(cut-.365)*(1.-smoothstep(.023,.083,pitch));
       float load=clamp(.74+1.65*(rock-.58)+1.18*(fine-.58),.22,1.);
       scuff+=replay*load*(crest*.19-press*(.13+.42*tooth));
       float flank=.13*crest*clamp((wall-.032)/.061,-1.,1.)-.064*(1.-smoothstep(.008,.059,abs(wall)));
       rutNormal+=replay*load*trailAxis*sign(edge)*flank;
       // Sand ground into the bed at both axle stops.
       float axle=abs(abs(station-${length.toFixed(4)})-${Math.abs(car.wheels[0][0])});
       scuff-=wear*(1.-smoothstep(.16,.72,axle))*(.26*tr+.13*press);
      }
     #endif
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.58,wear*(.69-.48*graded));
    diffuseColor.rgb*=1.+wear*(.326+.21*(rock-.58))-.278*history.z+.123*history.w-.166*tr*wear;
    // Use the normal albedo of the screened fraction from the
    // irradiation survey. The map mean times its ground tint is .12.
    diffuseColor.rgb*=(1.+scuff)*mix(1.,${screenedAlbedo}/.12,graded);
    #ifdef BROAD_BANKS
     // Repeated crossings by pairs with tool cases compact the shallow
     // relief between the two trails. Retain the freshly stamped prints.
     // The worn strip follows the walking route, independent of the
     // current positions of the lamp, observer and walkers.
     vec2 stride=vec2(${walk.u},${walk.v});
     vec2 aisle=vWorld.xy-vec2(${startXY});
     aisle-=stride*clamp(dot(aisle,stride),0.,${walk.step*walk.count});
     float footTraffic=1.-smoothstep(.72,1.83,length(aisle)-${halfWalk}+.12*(fine-.58));
     compacted=max(compacted,.91*footTraffic);
     // Traffic has two broad dark shoulders where loose fines spill
     // off the compacted crown. Follow the worn edge, including drift.
     float shoulder=4.*wear*(1.-wear);
     diffuseColor.rgb*=1.-shoulder*(.23+.105*history.z)*(1.-fade);
     // A finite pixel covers many stones on distant slopes. Preserve
     // their fraction in shadow without drawing subpixel triangles.
     vec2 grainAt=vWorld.xy+.26*sin(regions*8.)+.31*cos(regions.yx*5.);
     vec2 shadeUV=mat2(-uSunSoil.x,uSunSoil.y,-uSunSoil.y,-uSunSoil.x)*grainAt/${period};
     float areaPixel=sqrt(abs(determinant(mat2(dFdx(vWorld.xy),dFdy(vWorld.xy)))));
     vec3 boots=vec3(0.);
     if(footTraffic+graded+pathSteps>0.&&areaPixel<.082){
      boots=stepsInSoil(vWorld.xy,max(areaPixel,.001));
      if(pathSteps>0.){
       float mip=clamp(log2(250.*max(areaPixel,.001)),0.,3.);
       vec3 boot=bootTrail(vec2(alongPath,-sidePath),vec2(1.,0.),128.,1.,true,mip);
       boots+=vec3(mat2(pathAxis,vec2(-pathAxis.y,pathAxis.x))*boot.xy,boot.z)
        *pathSteps*(1.-smoothstep(.025,.082,areaPixel));
      }
      diffuseColor.rgb*=1.+boots.z;
     }
     float grainMip=log2(max(.001,areaPixel)/${pitch});
     float veil=0.,pitCover=0.,debris=0.;
     for(int i=0;i<3;i++){
      // The sunward edge of a depression faces away from the Sun.
      // The finer bands are raised crumbs, with the opposite profile.
      float band=i==0?1.:i==1?.21:.42;
      vec2 texel=vec2(16.,${shadows+16}.)+${cells}.*fract(shadeUV/band+vec2(.37,.23)*float(i));
      float mip=grainMip-log2(band);
      vec3 pair=textureLod(earlyBed,texel/layoutSize,clamp(mip,0.,4.)).rgb;
      if(i==0)pitCover=pair.b;
      if(i>0)debris+=pair.r+pair.g-.124;
      veil+=(pair.g-pair.r)*(i==0?1.:i==1?-.69:-.72)*(1.-smoothstep(3.,5.,mip));
     }
     // A blade fills most large craters but leaves the smaller chips
     // and depressions in the fines. The active cuts take precedence.
     float clods=(1.-fade)*(1.-.9*tr)*(1.-.64*history.z)*(1.-.54*footTraffic)*(1.-.32*graded);
     // Less reflective fragments occur in the same angular clusters
     // as the exposed chip flanks. Subtract their mean area (12.4%).
     diffuseColor.rgb*=1.-graded*(1.-.72*tr)*clamp(.55*debris,-.126,.46);
     pitCover*=1.-.68*graded;
     pitCover*=clods;
     vec2 swell=sin(mat2(1.58,.77,-.86,2.11)*grainAt+6.*rock);
     float drift=.089*(swell.x-.83*swell.y)+.53*(fine-.58);
     #ifdef PHOTO_TILES
      float ridge=2.31*veil;
     #else
      float ridge=1.82*veil;
     #endif
     float relief=(ridge+drift)*clods*(1.+.76*history.w);
     float shelter=relief*inversesqrt(1.+relief*relief);
     // The same grazing-angle attenuation in both sampling modes.
     float grazingEye=normalize(cameraPosition-vWorld).z;
     diffuseColor.rgb*=1.-.083*(1.-fade)*(1.-smoothstep(.15,.55,grazingEye));
    #endif
   `}
}

// A warp of the large banks alone leaves the small soil patches on a
// visible lattice from above. Blend a second view of the same samples,
// rotated 60 degrees and 1.62 times larger. Its slope is transformed
// back to the first frame. Neither set of coordinates follows the eye.
function broadRelief(source){
 return `
  #define WHEEL_TRAIL
  #define NORMAL_ALBEDO
  vec2 irregularBed(vec2 p){
   vec2 a=mat2(.779,1.607,-1.453,.569)*p;
   return p+.181*sin(a)+.082*cos(1.962*a.yx+.45*a);
  }
  const mat2 bedRotation=mat2(.5,.8660254,-.8660254,.5);
  vec2 secondBed(vec2 uv){
   return irregularBed(.618034*bedRotation*uv+vec2(.531,.217));
  }
  vec4 blendBed(vec4 primary,vec4 other,float weight){
   other.gb=(other.gb-.5)*bedRotation+.5;
   return mix(primary,other,weight);
  }
 `+source
  .replace('vec4 sampledDiffuseColor=readGround(map,vMapUv);',`
   float surveyBlend=smoothstep(40.,142.,length(cameraPosition-vWorld));
   vec2 regions=mat2(.041,.024,-.026,.071)*vWorld.xy;
   float bedMix=surveyBlend*(.5+.134*sin(regions.x)+.119*cos(regions.y));
   vec2 bedUV=irregularBed(vMapUv);
   vec4 sampledDiffuseColor=mix(readGround(map,bedUV),readGround(map,secondBed(vMapUv)),bedMix);
  `)
  .replace('readGround(map,vMapUv*9.7+.37)','readGround(map,bedUV*9.7+.37)')
  .replaceAll('readGround(normalMap,vNormalMapUv','readGround(normalMap,irregularBed(vNormalMapUv)')
  // At grazing incidence an unresolved patch cannot intercept more
  // sunlight than its projected envelope. One illuminated microfacet
  // screens its neighbours. Otherwise every lit grain inside a lamp's
  // shadow can receive an entire patch's worth of direct sunlight.
  .replace('float disk=smoothstep(-.012,.012,plain)*',`
   #ifdef BROAD_BANKS
    float projected=max(0.,plain)+.00465;
    grainNL=mix(min(grainNL,projected),grainNL,smoothstep(.025,.093,plain));
   #endif
   $&`)
  .replace('vec2 q=turn*(p+.24*loose*coarse)/25.6+.21;', 'vec2 q=irregularBed(turn*(p+.24*loose*coarse)/25.6+.21);')
  .replaceAll(/(turn|across)\*p\/(187\.|1271\.)/g,'irregularBed($1*p/$2)')
  .replace('1.87*hill.a+2.11*scarp.a+1.9*scarp.r','1.09*hill.a+1.18*scarp.a+.86*scarp.r')
  // The ordinary and photographic shaders have different relief maps.
  // Explicit mip selection is safe in the distance-dependent branches.
  .replace('vec4 reg=textureLod(uRelief,uv,lod);',`$&
   if(bedMix>0.)reg=blendBed(reg,textureLod(uRelief,secondBed(uv),max(0.,lod-.694)),bedMix);
  `)
  .replace('vec2 bedding=(hill.gb-.5)*across;',`
   if(bedMix>0.){
    hill=blendBed(hill,textureLod(uRelief,secondBed(across*p/187.),max(0.,lod-4.244)),bedMix);
    scar=blendBed(scar,textureLod(uRelief,secondBed(across*across*p/1271.),max(0.,lod-7.004)),bedMix);
   }
   $&`)
  .replace('vec4 dust=tapSoil(dustUV,5.,micro)-.5;',`$&
   if(bedMix>0.){
    reg=blendBed(reg+.5,tapSoil(secondBed(uv),0.,max(0.,lod-.694)),bedMix)-.5;
    dust=blendBed(dust+.5,tapSoil(secondBed(dustUV),5.,max(0.,micro-.694)),bedMix)-.5;
   }
  `)
  .replace('float visible=cover*mix',`
   if(bedMix>0.)cover=mix(cover,sunlit(secondBed(uv),0.,max(0.,lod+1.23*shallow-.694),rise,bedRotation*uSunSoil.xy),bedMix);
   $&`)
  .replace('float farMix=smoothstep(.007,.19,width);',`
   if(bedMix>0.){
    a=blendBed(a+.5,tapSoil(secondBed(vec2(-q.x,q.y)),0.,max(0.,lod-1.694)),bedMix)-.5;
    b=blendBed(b+.5,tapSoil(secondBed(turn*q*.5+.47),0.,max(0.,lod-2.694)),bedMix)-.5;
    c=blendBed(c+.5,tapSoil(secondBed(turn*turn*vec2(q.x,-q.y)*.25+.71),0.,max(0.,lod-3.694)),bedMix)-.5;
   }
   $&`)
  .replace('float crumb=smoothstep',`
   if(bedMix>0.)sand=blendBed(sand+.5,tapSoil(secondBed(turn*dustUV*.36+.57),5.,max(0.,micro-2.164)),bedMix)-.5;
   $&`)
  .replace('vec2 rock=(hill.gb*turn+scarp.gb*turn*turn);',`
   if(bedMix>0.){
    hill=blendBed(hill+.5,tapSoil(secondBed(turn*p/187.),0.,max(0.,lod-4.564)),bedMix)-.5;
    scarp=blendBed(scarp+.5,tapSoil(secondBed(turn*turn*p/1271.),0.,max(0.,lod-7.324)),bedMix)-.5;
   }
   $&`)
}

// Rasterise distance to the surveyed centreline, never a floating road
// ribbon. Both the track map and the sunlight see the original soil mesh.
export function firedRoad(terrain,plan,sun,sheets,levels){
 const survey=bankHorizon(sun),mask=new Uint8Array(horizonSize*horizonSize)
 const horizon=new T.DataTexture(mask,horizonSize,horizonSize,T.RedFormat)
 horizon.magFilter=horizon.minFilter=T.LinearFilter
 let lastX,lastY
 const {width,swath}=plan.road
 const early=wornSurface(plan,levels)
 const roads=plan.roads.filter(line=>line!==plan.route)
 const all=roads.flat(),xs=all.map(q=>q.x),ys=all.map(q=>q.y)
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const w=Math.ceil(Math.max(...xs,860))-x+12,h=Math.ceil(Math.max(...ys))-y+12
 const data=new Uint8Array(w*h).fill(255)
 for(const line of roads)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy
  for(let j=Math.floor(Math.min(a.y,b.y))-7;j<=Math.max(a.y,b.y)+7;j++)
   for(let k=Math.floor(Math.min(a.x,b.x))-7;k<=Math.max(a.x,b.x)+7;k++){
    const u=k-a.x,v=j-a.y,t=Math.min(1,Math.max(0,(u*dx+v*dy)/len))
    const d=Math.sqrt((u-dx*t)**2+(v-dy*t)**2),m=k-x+(j-y)*w
    data[m]=Math.min(data[m],Math.round(d*32))
   }
 }
 const layout=new Uint8Array(2*w*h)
 for(let i=0;i<data.length;i++)layout[i*2]=data[i]
 for(const lamp of plan.lamps)for(let v=-20;v<=20;v++)for(let u=-20;u<=20;u++){
  const i=2*(lamp.x+(lamp.aimX||0)+u-x+(lamp.y+(lamp.aimY||0)+v-y)*w)+1
  const level=poolWeight(Math.hypot(u,v),lamp.aimY)
  layout[i]=Math.min(255,layout[i]+Math.round(160*level))
 }
 servicePools(plan,x,y,w,h,1,(i,power)=>{
  layout[2*i+1]=Math.min(255,layout[2*i+1]+power)
 })
 const active=plan.pads[plan.lander.pad],bank=landingFlood(active)
 for(let v=-bank.reach;v<=bank.reach;v++)for(let u=-bank.reach;u<=bank.reach;u++){
  const sample=bank.sample(u,v)
  if(sample)layout[2*(active.x+u-x+(active.y+v-y)*w)+1]=sample
 }
 const map=new T.DataTexture(layout,w,h,T.RGFormat)

 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const material=terrain.material,apply=material.onBeforeCompile
 const plume=material.userData.plume={value:new T.Vector2(9,0)}
 material.customProgramCacheKey=()=>'fired-road'
 material.onBeforeCompile=shader=>{
  apply(shader)
  sheets.bind(shader)
  shader.uniforms.routeBed={value:map}
  shader.uniforms.earlyBed={value:early.texture}
  shader.uniforms.plume=plume
  shader.uniforms.bankHorizon={value:horizon}
  shader.uniforms.bankOrigin=shader.uniforms.uOrigin
  shader.vertexShader=`
   uniform sampler2D earlyBed;
   varying vec3 reflectedSolar;
   #ifdef BROAD_BANKS
    uniform sampler2D bankHorizon;
    uniform vec2 bankOrigin;
    varying float bankDisc;
   #endif
  `+shader.vertexShader.replace('#include <fog_vertex>',`$&
   ${early.lighting}
   #ifdef BROAD_BANKS
    vec2 slopeXY=vWorld.xy-bankOrigin;
    float border=max(abs(slopeXY.x),abs(slopeXY.y));
    bankDisc=1.;
    if(border<16.){
     vec2 uv=.5+vec2(2.,-2.)*slopeXY/${horizonSize}.;
     bankDisc=mix(textureLod(bankHorizon,uv,0.).r,1.,smoothstep(13.,16.,border));
    }
   #endif`)
  shader.fragmentShader=panelLight+`
   varying vec3 reflectedSolar;
   #ifdef BROAD_BANKS
    varying float bankDisc;
   #endif
   uniform vec2 plume; uniform sampler2D routeBed,earlyBed;
   ${early.soles}
  `+broadRelief(shader.fragmentShader)
   .replace('bool paved=false;',`
    bool paved=false;
    vec2 chain=(vWorld.xy-vec2(${x-.5},${y-.5}))/vec2(${w}.,${h}.);
    vec2 lanes=texture2D(routeBed,chain).rg;
    float fieldPower=lanes.g;
    float dist=lanes.r*7.96875;
    float rock=texture2D(map,vWorld.xy*.054).r;
    float pitch=max(.01,length(fwidth(vWorld.xy)));
    float margin=min(1.31,.13+.39*pitch);
    float fade=1.-smoothstep(${width/2}-margin,${width/2}+margin,dist+.46*(rock-.58));
    float joint=1.-smoothstep(.009,.045+pitch,abs(dist-${swath/2}.-.03*(fine-.58)));
    float verge=smoothstep(3.76,4.16,dist);
    float lane=mix(.58,.95,smoothstep(0.,.32,abs(dist-1.08)));
    float tone=mix(.45,.78,rock)*(.6+.52*fine)*(1.-.69*joint/(1.+pitch*8.));
    diffuseColor.rgb*=mix(1.,tone*lane+.18*verge,fade);
    ${landingSurface(plan)}
    ${early.shader}
   `).replace('#include <aomap_fragment>',`$&
    reflectedLight.indirectDiffuse+=material.diffuseColor*reflectedSolar;
    vec3 displayPoint=vWorld-vec3(${plan.stop.x+timetable.x},${plan.stop.y+timetable.y},${plan.stop.z+timetable.z});
    if(dot(displayPoint,displayPoint)<196.){
     vec3 blue=panelLight(displayPoint,vec3(0.,0.,1.),vec3(0.),vec3(${Math.cos(timetable.yaw)},${Math.sin(timetable.yaw)},0.),4.8,vec3(387.,528.,568.));
     reflectedLight.indirectDiffuse+=material.diffuseColor*blue*RECIPROCAL_PI*(1.-smoothstep(64.,196.,dot(displayPoint,displayPoint)));
    }
    ${markerPools(active)}
    if(apronPower>0.){
     // Local loss of the surrounding lights beneath either deck.
     vec2 deck=vec2(${(plan.lander.x-active.x).toFixed(2)},${(plan.lander.y-active.y).toFixed(2)});
     vec2 parked=max(abs(apronXY-deck)-vec2(6.,2.7),0.);
     vec2 arriving=max(abs(apronXY)-vec2(6.,2.7),0.);
     float gap=max(0.,(plume.x-9.)/.39);
     float access=1.-.74/(1.+dot(parked,parked)*.18);
     access*=1.-.74/(1.+(dot(arriving,arriving)+gap*gap)*.18);
     // Exhaust removes fines from the vitrified centre. At the edge
     // more of the surface retains the granular phase law of the road.
     float rough=2./(1.+abs(dot(normalize(vNormal),normalize(vViewPosition))));
     float cover=.14+.68*smoothstep(8.,35.,rSite);
     reflectedLight.directDiffuse+=vec3(.995,1.,1.008)*material.diffuseColor*
      (access*apronPower*mix(1.,rough,cover));
     float beam=1.+dot(apronXY,apronXY)/(plume.x*plume.x);
     reflectedLight.directDiffuse+=vec3(1.,.93,.82)*material.diffuseColor*
      (${(SENSOR/Math.PI).toFixed(4)}*plume.y*apron)/(beam*beam);
    }`).replaceAll('1.-.53*tr','(1.-.53*max(tr,compacted))')
    .replace('tone*(.5+.55*loose)','tone*(.5+.55*loose)*(1.-.61*wear)')
    .replace('mapN=normalize(vec3(reliefFade',`grit.xy*=1.-.63*fade;
    float patina=1.-.82*tr;
    grit.xy*=1.-.44*compacted*patina;
    grit.xy*=1.-.89*smoothBed;
    grit.xy+=rutNormal*(patina/.34);
    soilReturn=mix(soilReturn,1.,.47*wear*patina);
    soilReturn*=1.+patina*clamp(4.2*dot(rutNormal,uSunSoil.xy),-.17,.17);
    reliefFade*=(1.-.57*compacted)*(1.-.17*graded*(1.-tr))*(1.-.69*smoothBed);
    soilReturn=mix(soilReturn,1.,.23*graded*(1.-tr));
    #ifdef BROAD_BANKS
     grit.xy+=boots.xy*(.74/.34);
     soilReturn=mix(soilReturn,1.,.37*footTraffic);
     // Residual inclines between survey shots. Warp the 5-30 m crests
     // by longer swells. Opposite slopes redistribute direct light
     // without changing mean soil colour or adding any light in shade.
     vec2 banks=vWorld.xy+2.38*sin(regions.yx*1.71)+1.56*cos(regions*3.19);
     vec3 phase=mat2x3(.123,.516,-1.063,.211,-.296,.604)*banks;
     vec3 crests=cos(phase+vec3(.74,.46,.38)*sin(phase.zxy*.44));
     vec2 rolling=mat3x2(.021,.036,.031,-.018,-.016,.009)*crests;
     float looseBank=(1.-fade)*(1.-.48*compacted)*(1.-.58*tr)*(1.-.87*graded)*(1.-smoothstep(.51,1.75,pitch));
     grit.xy+=rolling*(looseBank/.34);
     soilSun=min(soilSun,bankDisc);
     soilSun*=1.-.698*max(0.,shelter)*(1.60-.60*abs(shelter));
    #endif
    mapN=normalize(vec3(reliefFade`)
    // Return the light intercepted by the exposed side to that slope.
    // This scales only the visible solar disc after terrain occlusion.
    .replace('directLight.color=min(directLight.color,directionalLight.color*soilSun);',`$&
     if(dustCount>0&&directLight.color.r>0.)directLight.color*=dustTransmission(vWorld);
     #ifdef BROAD_BANKS
      directLight.color*=(1.+1.42*max(0.,-shelter)*(1.-pitCover))*(1.-.995*pitCover);
     #endif`)
 }
 return ({origin,base})=>{
  const {x,y}=origin.value
  if(x===lastX&&y===lastY)return
  lastX=x;lastY=y
  survey(base,mask)
  horizon.needsUpdate=true
 }
}
