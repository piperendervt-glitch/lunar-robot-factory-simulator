// Shallow imprints left in the graded fines. The live wheels continue
// to write their own pressure and tooth maps on top. The boot samples
// occupy the free strip beside the route history, below the lux grid.
import {soleHeight,markLimit} from './track-surface.mjs'
import {suitFit} from './suit-model.mjs'

const variants=6,ppm=250,across=80,along=128
// Many passes pack this strip of soil. The pressure impression
// alone records only the residual rubber tread. Beneath it the heel
// has also packed the loose dressing, more deeply than the toe.
export const soleRange=.020
export function packedSole(x,y,step,load){
 const rubber=soleHeight(x,y,step,load)
 if(Math.abs(x)>.176||Math.abs(y)>.104)return 0
 // The tread is inset from the inflated boot at heel and instep.
 const arch=Math.max(0,1-((x+.024)/.068)**2)
 const heel=Math.max(0,Math.min(1,-x/.085))
 const radius=.078-.012*heel-.017*arch*arch
 const r=Math.hypot(Math.max(0,Math.abs(x)-(.149-radius)),y)-radius
 // A few slumps along the perimeter. Keep the high frequency
 // rubber pattern off the rim so it cannot cut a toothed edge.
 const angle=Math.atan2(y,x*.52)
 const phase=(3+step%4)*angle+load.phase+.68*Math.sin(2*angle+step)
 const collapse=Math.max(0,Math.cos(phase))**2
 const edge=r+.007*collapse+.002*Math.sin(3*angle+load.phase)
 const t=Math.min(1,Math.max(0,.5-edge/.013))
 const depth=.0125-.018*x+.0009*load.roll+.006*load.lean*y
 // Only a small fraction of the displaced powder reaches the lip.
 const lip=Math.max(0,1-((edge-.009)/.011)**2)
 const tread=Math.min(1,Math.max(0,-edge/.011))
 return (Math.min(0,rubber)*tread-depth)*t*t*(3-2*t)+.003*lip*lip*(1-.82*collapse)
}
export function soleStrip(data,w,start,packed=false){
 const field=new Float32Array(across*along)
 const raw=packed?new Float32Array(field.length):field
 const sample=packed?packedSole:soleHeight,range=packed?soleRange:markLimit
 const gradient=ppm*.5/(packed?2:1)
 const pack=s=>Math.max(0,Math.min(255,Math.round(128+127*s)))
 for(let n=0;n<variants;n++){
  const load={roll:.61*Math.cos(2.3*n),lean:.67*Math.sin(1.75*n),phase:n*2.39}
  for(let j=0;j<along;j++)for(let i=0;i<across;i++){
   const x=(j+.5-along/2)/ppm,y=(i+.5-across/2)/ppm
   raw[i+j*across]=sample(x,y,n+1,load)
  }
  if(packed){
   // Integrate over a 4 mm texel before differentiating. The GPU
   // interpolates both the filtered height and its derivatives.
   for(let p=across;p<raw.length-across;p++)
    field[p]=.5*raw[p]+.125*(raw[p-1]+raw[p+1]+raw[p-across]+raw[p+across])
  }
  for(let j=0;j<along;j++)for(let i=0;i<across;i++){
   const p=i+j*across,k=4*(w-across+i+w*(start+j+n*along))
   // Store the two components of the surface normal before filtering.
   // Preserve the displaced lip separately from the area under load.
   data[k]=pack(((field[p-across]||0)-(field[p+across]||0))*gradient)
   data[k+1]=pack(((field[p-1]||0)-(field[p+1]||0))*gradient)
   data[k+2]=pack(field[p]/range)
   const rubber=packed?soleHeight((j+.5-along/2)/ppm,(i+.5-across/2)/ppm,n+1,load):field[p]
   data[k+3]=Math.min(255,Math.round(Math.max(0,-rubber)*(4*255/markLimit)))
  }
 }
}

// Four narrow strips occupy the remaining margin of the tread atlas.
// Share the border texels for bilinear sampling. Each graded approach
// stores edge distance, signed offset, direction and half width.
export function passageMap(plan,data,w,h,start){
 const {min,max,hypot,atan2,PI,round,ceil,floor}=Math
 const cols=110,rows=258
 const left=w-cols-1
 const zones=[
  [345,-2182,1.25,365,249,0,0],
  [87,-1495,1.5,73,164,366,0],
  [301,-1655,1,70,66,366,170]
 ]
 for(const {width,points,tower} of plan.lanes){
  const [x0,y0,step,nx,ny,ox,oy]=zones[tower?1:points[0].y> -1700?2:0]
  const r=width*.5
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],d=hypot(b.x-a.x,b.y-a.y)
   const c=(b.x-a.x)/d,s=(b.y-a.y)/d
   const lo=max(0,floor((min(a.x,b.x)-r-3-x0)/step)),hi=min(nx-1,ceil((max(a.x,b.x)+r+3-x0)/step))
   const bottom=max(0,floor((min(a.y,b.y)-r-3-y0)/step)),top=min(ny-1,ceil((max(a.y,b.y)+r+3-y0)/step))
   for(let y=bottom;y<=top;y++)for(let x=lo;x<=hi;x++){
    const ux=x0+x*step-a.x,uy=y0+y*step-a.y,t=min(d,max(0,ux*c+uy*s))
    const gap=r-hypot(ux-t*c,uy-t*s)
    if(gap<=-2)continue
    const col=(x+ox)%cols,j=floor((x+ox)/cols)
    const k=4*(left+col+w*(start+y+oy+rows*j))
    if(data[k]>=min(255,round(56+28*gap)))continue
    data[k]=min(255,round(56+28*gap))
    data[k+1]=round(max(1,min(255,128+12*(uy*c-ux*s))))
    data[k+2]=round(128+64*atan2(s,c)/PI*2)&255
    data[k+3]=min(255,round(r*24))
    if(!col&&j)data.copyWithin(k+4*(cols-w*rows),k,k+4)
   }
  }
 }
 return `
    vec2 linkPoint=vec2(-1.);
    ${zones.map(([x,y,s,nx,ny,a,b])=>`
     if(vWorld.x>${x}.&&vWorld.y>${y}.&&vWorld.x<${(x+s*(nx-1)).toFixed(2)}&&vWorld.y<${(y+s*(ny-1)).toFixed(2)})
      linkPoint=(vWorld.xy-vec2(${x}.,${y}.))/${s.toFixed(2)}+vec2(${a}.,${b}.);`).join('')}
    float pathSteps=0.;
    vec2 pathAxis=vec2(1.,0.);
    float alongPath=0.,sidePath=0.;
    if(linkPoint.x>=0.){
     float page=floor(linkPoint.x/${cols}.);
     vec2 paper=linkPoint+vec2(${left+.5},${start+.5})+page*vec2(-${cols}.,${rows}.);
     vec4 linkData=textureLod(earlyBed,paper/layoutSize,0.)*255.;
     if(linkData.r>6.){
      float gap=(linkData.r-56.)/28.+.37*(rock-.58)+.21*(fine-.58);
      float side=(linkData.g-128.)/12.;
      float angle=(linkData.b-128.)*.02454369;
      float radius=linkData.a/24.;
      pathAxis=vec2(cos(angle),sin(angle));
      float travel=dot(vWorld.xy,pathAxis);
      float width=min(.75,.12+.37*pitch);
      float apron=smoothstep(-width,width,gap)*(1.-fade);
      compacted=max(compacted,.88*apron);
      float berm=1.-smoothstep(.05,.28+.31*pitch,abs(gap+.11));
      if(radius<1.56){
       pathSteps=apron;
       alongPath=mod(travel,84.);
       sidePath=side;
       diffuseColor.rgb*=1.-.24*apron;
      }else{
       float wide=smoothstep(2.35,3.38,radius);
       float offset=mix(1.075,2.052,wide);
       float hub=mix(.185,.285,wide);
       float steering=.118*sin(.31*travel)+.073*cos(.71*travel)+.089*(fine-.58);
       float wall=abs(abs(side+steering)-offset)-hub;
       float wheel=1.-smoothstep(-.055,.067+.39*pitch,wall);
       float lip=1.-smoothstep(.018,.098+.34*pitch,abs(wall-.043));
       float pattern=(travel+.34*abs(wall)+.04*(fine-.58))/mix(.108,.199,wide);
       float tooth=(.39-smoothstep(.24,.356,abs(fract(pattern)-.5)))*(1.-smoothstep(.044,.134,pitch));
       float load=clamp(.77+1.43*(rock-.58)+.89*(fine-.58),.36,1.);
       diffuseColor.rgb*=1.-.168*apron+load*apron*(.21*lip-wheel*(.34-.38*tooth));
       diffuseColor.rgb*=1.+berm*(1.-fade)*(.21+.54*(fine-.58));
       rutNormal+=vec2(-pathAxis.y,pathAxis.x)*sign(side)*(.11*berm+.07*apron*lip);
      }
     }
    }
 `
}

// Two-way travel along the observed tool-carrying route, and an older
// single trail between the step of a parked car and that crossing.
function boardingWalk(plan,walk){
 const {car,stop}=plan
 const door=[stop.x-car.width/2-.48,stop.y+.35]
 const dx=walk.join.x-door[0],dy=walk.join.y-door[1]
 const run=Math.hypot(dx,dy)
 return {door,u:dx/run,v:dy/run,count:Math.floor(run/walk.step)}
}
// Four previous trips. These small integer products modulo 251 are
// exact in the shader too. The last two channels are toe-out and wear.
export function oldPrint(n,side,dir){
 const j=n+(side>0?61:0)+(dir<0?139:0)
 const q=k=>j*(j+k)%251/125-1
 return {along:.058*q(73),across:.081*q(113),toe:.23*q(19),age:.5+.5*q(181)}
}
// Suppress a friable fragment only where the ellipse of a pressed
// tread intersects it. Keep the gravel in between individual prints.
export function pressedByBoot(plan,walk){
 const path=boardingWalk(plan,walk)
 const centre=suitFit.hipY+.052
 function onTrail(x,y,r,start,u,v,steps){
  const px=x-start[0],py=y-start[1],across=px*v-py*u
  if(Math.abs(across)>walk.track/2+.071+.096+r)return false
  const along=px*u+py*v,n=Math.round(along/walk.step)
  if(n<0||n>steps)return false
  const cut=along-n*walk.step
  const shift=centre+.044*Math.sin(2.2*n)
  const foot=walk.track/2*(n%2?-1:1)+.071*Math.sin(.63*n)
  return ((cut-shift)/(.18+r))**2+((across-foot)/(.096+r))**2<1
 }
 const trails=[]
 for(const side of [-1,1])for(const dir of [-1,1]){
  const zero=side*.08+dir*centre
  const marks=Array.from({length:walk.count+1},(_,n)=>{
   const {along,across,toe}=oldPrint(n,side,dir)
   const c=1/Math.sqrt(1+toe*toe)
   return {x:n*walk.step+along,y:dir*side*(n%2?-1:1)*walk.track/2+across,c,s:c*toe}
  })
  trails.push({zero,marks})
 }
 return ({x,y,d})=>{
  if(d>.2||x<621||x>649||y< -2283||y> -2194)return false
  const r=d/2
  if(onTrail(x,y,r,path.door,path.u,path.v,path.count))return true
  const [a,b]=walk.project(x,y)
  if(Math.abs(b)>.39+r)return false
  for(const {zero,marks} of trails){
   const u=a-zero,p=marks[Math.round(u/walk.step)]
   if(!p)continue
   const dx=u-p.x,dy=b-p.y
   if(((dx*p.c+dy*p.s)/(.18+r))**2+((dy*p.c-dx*p.s)/(.096+r))**2<1)return true
  }
  return false
 }
}
// Use the existing bed sampler and tread texture for both directions.
// Only the narrow strip on the apron needs the curved coordinates.
function apron(walk){
 const f=x=>x.toFixed(8)
 return walk.pieces.map(({x,y,u,v,r,yaw,s,end},i)=>{
  const start='delta=p-vec2('+f(x)+','+f(y)+');'
  // Test the exit tangent first. Only a texel on the curved tread
  // strip needs an angle. The wider compressed bank needs just a radius.
  if(r){
   const next=walk.pieces[i+1]
   return start+`
   if(dot(delta,vec2(${f(next.u)},${f(next.v)}))<=0.){
    float radius=length(delta);
    float across=${f(r)}-radius;
    if(abs(across)>=.43)return vec4(${f(s)},across,1.,0.);
    a=atan(-delta.x,delta.y);
    return vec4(${f(s)}+(${f(yaw)}-a)*${f(r)},across,vec2(delta.y,-delta.x)/radius);
   }`
  }
  return start+`
   axis=vec2(${f(u)},${f(v)});
   a=dot(delta,axis);
   ${i===4?'':'if(a<='+f(end-s)+')'}return vec4(${f(s)}+a,dot(delta,vec2(axis.y,-axis.x)),axis);`
 }).join('\n')
}
export function soleShader(plan,walk,w,start,h){
 const {door,u,v,count}=boardingWalk(plan,walk)
 return `
  #ifdef BROAD_BANKS
   vec2 bootSun,bootEye;
   float bootRise,bootShade=0.,bootView=0.;
   vec4 impression(vec2 base,vec2 d,float mip){
    vec2 texel=base+${ppm}.*clamp(d.yx,vec2(-.134,-.221),vec2(.134,.221));
    return textureLod(earlyBed,texel/vec2(${w}.,${h}.),mip);
   }
   float soleZ(vec4 s){return (s.b*255.-128.)*(${soleRange}/127.);}
   vec3 soleCut(vec2 d,float index,float mip,mat2 frame){
    if(abs(d.x)>.202||abs(d.y)>.121)return vec3(0.);
    vec2 base=vec2(${w-across/2}.,${start+along/2}.+${along}.*mod(index,${variants}.));
    vec4 cut=impression(base,d,mip);
    float close=1.-smoothstep(.3,2.6,mip);
    // Intersect the viewing ray with the top of the compressed layer.
    if(close>0.&&abs(soleZ(cut))>.0001){
     vec2 eye=bootEye*frame;
     float prev=.006,hit=-.020;
     for(int i=0;i<10;i++){
      float z=.005-.0027*float(i);
      float gap=z-soleZ(impression(base,d+z*eye,mip));
      if(gap<=0.){
       hit=z+.0027*(-gap)/max(.00001,prev-gap);
       break;
      }
      prev=gap;
     }
     d+=eye*(hit*close);
     cut=impression(base,d,mip);
    }
    vec3 slope=(cut.rgb*255.-128.)/127.;
    float z=soleZ(cut);
    if(z<-.0003){
     vec2 sun=bootSun*frame;
     float horizon=0.;
     // Short rays catch individual grooves. The exit from the rounded
     // sole bounds the long rays even when the far rim is a subpixel.
     for(int j=1;j<=9;j++){
      float dist=.004*float(j*j);
      float h=soleZ(impression(base,d+dist*sun,mip));
      horizon=max(horizon,(h-z)/dist);
     }
     float sigma=.00465+.004*exp2(mip)/.15;
     float shade=smoothstep(-sigma,sigma,horizon-bootRise);
     float contact=smoothstep(0.,.004,-z);
     bootShade=max(bootShade,shade*contact*(1.-smoothstep(.75,2.75,mip)));
     bootView=max(bootView,-z/max(.02,.078-abs(d.y)));
    }
    // Loose grains settle in the nine rubber grooves. Keep their
    // local compression distinct from the depth of the entire sole.
    float groove=cut.a*smoothstep(.001,.008,-z);
    return vec3(2.*slope.xy,-.28*groove+.09*slope.z);
   }
   // Crossing tracks can touch. Retain the nearest sole, then trace
   // exactly one ray through the pressed material at that location.
   float bestFoot=1.,soleIndex=0.,stampWeight=0.,runnerUp=1.,stampAge=0.;
   mat2 soleAxes=mat2(1.);
   vec2 solePoint=vec2(0.);
   void contactAt(vec2 d,float key,mat2 axes,float weight){
    vec2 delta=d/vec2(.211,.133);
    float metric=dot(delta,delta);
    if(metric<bestFoot){
     bestFoot=metric;
     soleIndex=key;
     solePoint=d;
     soleAxes=axes;
     stampWeight=weight;
     stampAge=0.;
    }
   }
   void bootTrail(vec2 p,vec2 forward,float count,float side,bool both,mat2 basisXY,float weight){
    mat2 frame=mat2(forward,vec2(forward.y,-forward.x));
    vec2 d=p*frame;
    if(abs(d.y)>.42)return;
    float n=round(d.x/${walk.step});
    if(n<0.||n>count)return;
    d.x-=n*${walk.step};
    vec2 shift=vec2(${(suitFit.hipY+.052).toFixed(4)},${walk.track/2}*side*(1.-2.*mod(n,2.)));
    float key=n+(side>0.?3.:0.);
    if(!both){
     // A short turn out of the vehicle with an uneven step length.
     shift+=vec2(.044,.071)*sin(vec2(2.2,.63)*n);
    }
    float angle=.065*sin(3.91*n+side);
    mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    mat2 axes=basisXY*frame*turn;
    contactAt((d-shift)*turn,key,axes,weight);
    if(both)contactAt((-d-shift)*turn,key+1.,-axes,weight);
   }
   // One nearest step per pass, independent of route length. The
   // two directions share neither their wear nor their toe-out.
   void wornPrint(vec2 p,float side,float dir,mat2 axes){
    p.x-=side*.08+dir*${(suitFit.hipY+.052).toFixed(4)};
    float n=round(p.x/${walk.step});
    if(n<0.||n>${walk.count}.)return;
    p.y-=dir*side*(1.-2.*mod(n,2.))*${walk.track/2};
    if(abs(p.y)>.235)return;
    float j=n+(side>0.?61.:0.)+(dir<0.?139.:0.);
    vec4 q=mod(j*(vec4(j)+vec4(73.,113.,19.,181.)),251.)/125.-1.;
    p.x-=n*${walk.step};
    p-=q.xy*vec2(.058,.081);
    vec2 a=normalize(vec2(1.,.23*q.z))*dir;
    mat2 rot=mat2(a,vec2(-a.y,a.x));
    vec2 local=p*rot,delta=local/vec2(.211,.133);
    float age=.5+.5*q.w;
    // Prefer a deeper stamp on an overlap. Break down the rim
    // without tracing a second set of height rays.
    float metric=dot(delta,delta)+.15*age;
    runnerUp=min(runnerUp,max(metric,bestFoot));
    if(metric<bestFoot){
     bestFoot=metric;
     solePoint=local;
     soleAxes=axes*rot;
     soleIndex=j;
     stampAge=age;
     stampWeight=1.-.65*age;
    }
   }
   vec4 toolTrail(vec2 p){
    if(p.x<621.||p.x>649.||p.y< -2284.||p.y> -2193.)return vec4(-9.,0.,1.,0.);
    vec2 delta,axis;
    float a;
    ${apron(walk)}
   }
   vec3 stepsInSoil(vec2 p,float pitch,vec4 track){
    float mip=clamp(log2(${ppm}.*pitch),0.,3.);
    if(abs(track.y)<.43&&track.x>-.5){
     mat2 axes=mat2(track.zw,vec2(track.w,-track.z));
     wornPrint(track.xy,-1.,1.,axes);
     wornPrint(track.xy,-1.,-1.,axes);
     wornPrint(track.xy,1.,1.,axes);
     wornPrint(track.xy,1.,-1.,axes);
    }
    bootTrail(p-vec2(${door}),vec2(${u},${v}),${count}.,1.,false,mat2(1.),1.);
    if(bestFoot>=1.)return vec3(0.);
    float broken=(1.-smoothstep(0.,.24,runnerUp-bestFoot))*(1.-smoothstep(.65,1.,runnerUp));
    stampWeight*=1.-.65*broken;
    vec3 cut=soleCut(solePoint,soleIndex,max(mip,2.5*max(stampAge,broken)),soleAxes);
    bootShade*=stampWeight;
    return vec3(soleAxes*cut.xy,cut.z)*stampWeight*(1.-smoothstep(.025,.082,pitch));
   }
  #endif
 `
}
