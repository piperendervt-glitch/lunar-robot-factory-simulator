// Shallow imprints left in the graded fines. The live wheels continue
// to write their own pressure and tooth maps on top. The boot samples
// occupy the free strip beside the route history, below the lux grid.
import {soleHeight,markLimit} from './track-surface.mjs'
import {suitFit} from './suit-model.mjs'

const variants=6,ppm=250,across=80,along=128
export function soleStrip(data,w,start){
 const field=new Float32Array(across*along)
 const pack=s=>Math.max(0,Math.min(255,Math.round(128+127*s)))
 for(let n=0;n<variants;n++){
  const load={roll:.61*Math.cos(2.3*n),lean:.67*Math.sin(1.75*n),phase:n*2.39}
  for(let j=0;j<along;j++)for(let i=0;i<across;i++){
   const x=(j+.5-along/2)/ppm,y=(i+.5-across/2)/ppm
   field[i+j*across]=soleHeight(x,y,n+1,load)
  }
  for(let j=0;j<along;j++)for(let i=0;i<across;i++){
   const p=i+j*across,k=4*(w-across+i+w*(start+j+n*along))
   // Store the two components of the surface normal before filtering.
   // Preserve the displaced lip separately from the area under load.
   data[k]=pack(((field[p-across]||0)-(field[p+across]||0))*ppm*.5)
   data[k+1]=pack(((field[p-1]||0)-(field[p+1]||0))*ppm*.5)
   data[k+2]=pack(field[p]/markLimit)
   data[k+3]=Math.min(255,Math.round(Math.max(0,-field[p])*(4*255/markLimit)))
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
 const [a,b]=walk.starts
 const door=[stop.x-car.width/2-.48,stop.y+.35]
 const dx=.5*(a[0]+b[0])+walk.step*walk.count*walk.u-door[0]
 const dy=.5*(a[1]+b[1])+walk.step*walk.count*walk.v-door[1]
 const run=Math.hypot(dx,dy)
 return {door,u:dx/run,v:dy/run,count:Math.floor(run/walk.step)}
}
// Suppress a friable fragment only where the ellipse of a pressed
// tread intersects it. Keep the gravel in between individual prints.
export function pressedByBoot(plan,walk){
 const path=boardingWalk(plan,walk)
 const centre=suitFit.hipY+.052
 function onTrail(x,y,r,start,u,v,steps,side,both){
  const px=x-start[0],py=y-start[1],across=px*v-py*u
  if(Math.abs(across)>walk.track/2+.071+.096+r)return false
  const along=px*u+py*v,n=Math.round(along/walk.step)
  if(n<0||n>steps)return false
  const cut=along-n*walk.step
  const shift=centre+(both?0:.044*Math.sin(2.2*n))
  const foot=walk.track/2*side*(n%2?-1:1)+(both?0:.071*Math.sin(.63*n))
  return ((cut-shift)/(.18+r))**2+((across-foot)/(.096+r))**2<1||
   both&&((cut+shift)/(.18+r))**2+((across+foot)/(.096+r))**2<1
 }
 return ({x,y,d})=>d<=.2&&(
  onTrail(x,y,d/2,walk.starts[0],walk.u,walk.v,walk.count,-1,true)||
  onTrail(x,y,d/2,walk.starts[1],walk.u,walk.v,walk.count,1,true)||
  onTrail(x,y,d/2,path.door,path.u,path.v,path.count,1,false))
}
export function soleShader(plan,walk,w,start,h){
 const [a,b]=walk.starts
 const {door,u,v,count}=boardingWalk(plan,walk)
 return `
  #ifdef BROAD_BANKS
   vec3 soleCut(vec2 d,float index,float mip){
    if(abs(d.x)>.211||abs(d.y)>.122)return vec3(0.);
    vec2 uv=vec2(${w-across/2}.,${start+along/2}.+${along}.*mod(index,${variants}.))+${ppm}.*d.yx;
    vec4 cut=textureLod(earlyBed,uv/vec2(${w}.,${h}.),mip);
    vec3 slope=(cut.rgb*255.-128.)/127.;
    return vec3(slope.xy,.39*slope.z-.19*cut.a);
   }
   vec3 bootTrail(vec2 p,vec2 forward,float count,float side,bool both,float mip){
    mat2 frame=mat2(forward,vec2(forward.y,-forward.x));
    vec2 d=p*frame;
    if(abs(d.y)>.42)return vec3(0.);
    float n=round(d.x/${walk.step});
    if(n<0.||n>count)return vec3(0.);
    d.x-=n*${walk.step};
    vec2 shift=vec2(${(suitFit.hipY+.052).toFixed(4)},${walk.track/2}*side*(1.-2.*mod(n,2.)));
    float key=n+(side>0.?3.:0.);
    if(!both){
     // A short turn out of the vehicle with an uneven step length.
     shift+=vec2(.044,.071)*sin(vec2(2.2,.63)*n);
    }
    vec3 cut=soleCut(d-shift,key,mip);
    if(both){
     vec3 back=soleCut(-d-shift,key+1.,mip);
     cut+=vec3(-back.xy,back.z);
    }
    return vec3(frame*cut.xy,cut.z);
   }
   vec3 stepsInSoil(vec2 p,float pitch){
    float mip=clamp(log2(${ppm}.*pitch),0.,3.);
    vec2 axis=vec2(${walk.u},${walk.v});
    vec3 cut=bootTrail(p-vec2(${a}),axis,${walk.count.toFixed(1)},-1.,true,mip);
    cut+=bootTrail(p-vec2(${b}),axis,${walk.count.toFixed(1)},1.,true,mip);
    cut+=bootTrail(p-vec2(${door}),vec2(${u},${v}),${count}.,1.,false,mip);
    return cut*(1.-smoothstep(.025,.082,pitch));
   }
  #endif
 `
}
