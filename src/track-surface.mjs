import * as T from 'three'
import {recentTracks} from './wheel-marks.mjs'
import {ROVER} from './power.mjs'
import {SCALE,STRIDE,eachNode,paved} from './terrain.mjs'
import {lead} from './tread-profile.mjs'
import {MOON,SOIL} from './physics.mjs'
import {stride} from './eva-physics.mjs'
import {onDeck} from './building-space.mjs'
import {onGarageFloor} from './deposition.mjs'

// Constant, linear and quadratic coefficients in the three basis weights.
// The derivative is continuous even where the nearest node changes.
export const spline=[[.125,.75,.125],[-.5,0,.5],[.5,-1,.5]]

// Cache the 10 cm pressure archive in 16 m blocks. Moving the centre
// copies rows of bytes, without scanning the entire mission's tracks.
export const trackRange=45000
// Both maps keep their full backing store for a move of the origin or a
// context restore. Between moves, upload only the new impressions. The
// source of the copy is the CPU array of the single-channel DataTexture.
function patchUpload(renderer){
 const box=new T.Box2()
 return {
  begin(){box.makeEmpty()},
  include(x,y,r=0){
   box.min.x=Math.min(box.min.x,Math.ceil(x-r))
   box.min.y=Math.min(box.min.y,Math.ceil(y-r))
   box.max.x=Math.max(box.max.x,Math.floor(x+r)+1)
   box.max.y=Math.max(box.max.y,Math.floor(y+r)+1)
  },
  commit(texture,full){
   if(!renderer||full){texture.needsUpdate=true;return}
   const n=texture.image.width
   box.min.clampScalar(0,n)
   box.max.clampScalar(0,n)
   if(box.min.x>=box.max.x||box.min.y>=box.max.y)return
   const record=renderer.properties.get(texture)
   // Before the first ordinary upload (or after a restored context)
   // let the renderer take the entire current image.
   if(!record.__webglTexture||record.__version!==texture.version){
    texture.needsUpdate=true
    return
   }
   const gl=renderer.getContext(),{x,y}=box.min
   const type=texture.type===T.HalfFloatType?gl.HALF_FLOAT:gl.UNSIGNED_BYTE
   // Both uncompressed maps have one component, one level, no flip,
   // and a known row stride. No need to synchronously query the driver
   // for five unpack parameters for each new tread impression.
   renderer.state.activeTexture(gl.TEXTURE0)
   renderer.state.bindTexture(gl.TEXTURE_2D,record.__webglTexture)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
   gl.pixelStorei(gl.UNPACK_ROW_LENGTH,n)
   try{
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,box.max.x-x,box.max.y-y,gl.RED,type,texture.image.data,y*n+x)
   }finally{gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0)}
  }
 }
}
export function pressureMap(range=10000,renderer){
 const patch=patchUpload(renderer)
 const span=16*SCALE,half=4*span,n=2*half+1,tiles=new Map()
 const bytes=new Uint8Array(n*n),texture=new T.DataTexture(bytes,n,n,T.RedFormat)
 texture.magFilter=texture.minFilter=T.LinearFilter
 let source,rev,x0,y0
 function write(i,j,pa){
  const a=Math.floor(i/span),b=Math.floor(j/span),key=a+b*STRIDE
  let block=tiles.get(key)
  if(!block)tiles.set(key,block=new Uint8Array(span*span))
  const value=Math.round(255*clamp(pa/range))
  block[i-a*span+(j-b*span)*span]=value
  const x=i-x0,y=j-y0
  if(x>=0&&x<n&&y>=0&&y<n){
   if(bytes[x+y*n]!==value)patch.include(x,y)
   bytes[x+y*n]=value
  }
 }
 function update(t,ox,oy,changes){
  patch.begin()
  const x=ox*SCALE-half,y=oy*SCALE-half
  let redraw=x!==x0||y!==y0
  if(source!==t.pressure||rev!==t.trackRev){
   if(source===t.pressure&&changes?.from===rev&&changes.to===t.trackRev){
    for(const k of [...changes.deletes,...Object.keys(changes.writes)]){
     const j=Math.round(k/STRIDE)
     write(k-j*STRIDE,j,source[k]||0)
    }
   }else{
    tiles.clear()
    eachNode(t.pressure,write)
    redraw=true
   }
   source=t.pressure;rev=t.trackRev
  }else if(!redraw)return
  if(redraw){
   x0=x;y0=y;bytes.fill(0)
   for(let b=Math.floor(y/span);b*span<y+n;b++)for(let a=Math.floor(x/span);a*span<x+n;a++){
    const block=tiles.get(a+b*STRIDE)
    if(!block)continue
    const u=a*span-x,v=b*span-y,left=Math.max(0,-u),right=Math.min(span,n-u)
    for(let j=Math.max(0,-v);j<Math.min(span,n-v);j++)
     bytes.set(block.subarray(j*span+left,j*span+right),(j+v)*n+u+left)
   }
  }
  patch.commit(texture,redraw)
 }
 return {texture,update}
}
const vec=a=>'vec3('+a.map(x=>x.toFixed(3)).join(',')+')'
export const markLimit=.005
export const trackShader=`
 uniform sampler2D uTrack,uPrint;
 uniform vec4 uWindow;
 uniform vec3 uPrintFocus;
 void basis(float t,out vec3 weight,out vec3 slope){
  const vec3 a=${vec(spline[0])},b=${vec(spline[1])},c=${vec(spline[2])};
  weight=a+t*(b+t*c);
  slope=b+(2.*t)*c;
 }
 // Return smoothed pressure and its two analytic gradients, in 10 kPa
 // and 10 kPa/metre. The texture border is zero and must never repeat.
 vec3 pressureField(vec2 p){
  ivec2 n=textureSize(uTrack,0);
  p*=${SCALE}.;
  vec2 node=floor(p+.5);
  ivec2 k=ivec2(node)+n/2;
  if(any(lessThan(k,ivec2(1)))||any(greaterThanEqual(k,n-1)))return vec3(0.);
  vec3 x,y,dx,dy;
  basis(p.x-node.x,x,dx);
  basis(p.y-node.y,y,dy);
  vec3 row,slope;
  for(int j=0;j<3;j++){
   ivec2 q=k+ivec2(0,j-1);
   vec3 v=vec3(texelFetchOffset(uTrack,q,0,ivec2(-1,0)).r,
               texelFetch(uTrack,q,0).r,texelFetchOffset(uTrack,q,0,ivec2(1,0)).r);
   row[j]=dot(v,x);slope[j]=dot(v,dx);
  }
  float fade=1.-smoothstep(52.,63.,max(abs(p.x),abs(p.y))/${SCALE}.);
  return (${trackRange/10000}*fade)*vec3(dot(row,y),${SCALE}.*vec2(dot(slope,y),dot(row,dy)));
 }
 // Suppress fine cuts beyond Nyquist and blend out at the cache edges.
 vec3 imprint(vec2 p,float pressure,float footprint){
  vec2 q=(p-uWindow.xy)*uWindow.z;
  // Fade about the actual (continuous) target. Keep the snapped cache
  // border and its last texel beyond the fade even on the smallest map.
  bool wide=uPrintFocus.z<0.||uPrintFocus.z>1.;
  float radius=length(p-uPrintFocus.xy)*uWindow.z;
  float fade=wide?(1.-smoothstep(.35,.44,radius))*(1.-smoothstep(.021,.063,footprint)):
    (1.-smoothstep(.29,.40,radius))*(1.-smoothstep(.009,.031,footprint));
  // Unsigned legacy wheel cuts need archived pressure. A signed sole
  // impression already carries its depth, even on untouched ground.
  if(uPrintFocus.z<=0.)fade*=smoothstep(.025,.32,pressure);
  if(uWindow.z==0.||fade==0.)return vec3(0.);
  vec2 uv=q+.5,d=vec2(uWindow.w*uWindow.z,0.);
  float c=texture2D(uPrint,uv).r;
  if(uPrintFocus.z==1.&&c==0.)return vec3(0.);
  vec2 grad=vec2(texture2D(uPrint,uv+d).r-texture2D(uPrint,uv-d).r,
                 texture2D(uPrint,uv+d.yx).r-texture2D(uPrint,uv-d.yx).r);
  if(uPrintFocus.z>0.)return fade*vec3(-grad/(2.*uWindow.w),68.*c);
  return fade*vec3(grad*(.005/(2.*uWindow.w)),(wide?-.31:-.12)*c);
 }
 // R16F contains signed heights in metres, zero on undisturbed soil.
 // Separate from the slowly varying wheel pressure gradient.
 vec4 imprint(vec2 p,float pressure,float width,vec3 sunlight,float incidence,out float flatten){
  flatten=0.;
  vec4 clearMark=vec4(0.,0.,0.,1.);
  bool wide=uPrintFocus.z<0.||uPrintFocus.z>1.;
  if(uWindow.z==0.||width>=(wide?.063:.017))return clearMark;
  if(uPrintFocus.z<=0.)return vec4(imprint(p,pressure,width),1.);
  float radius=length(p-uPrintFocus.xy)*uWindow.z;
  float fade=wide?(1.-smoothstep(.35,.44,radius))*(1.-smoothstep(.021,.063,width)):
   (1.-smoothstep(.29,.40,radius))*(1.-smoothstep(.005,.017,width));
  if(fade<=0.)return clearMark;
  vec2 uv=(p-uWindow.xy)*uWindow.z+.5,d=vec2(uWindow.w*uWindow.z,0.);
  float h=textureLod(uPrint,uv,0.).r;
  vec2 toward=sunlight.xy*d.x;
  // Test whether there is a print or a raised shoulder within reach.
  if(h==0.&&textureLod(uPrint,uv+toward*1.5,0.).r<=0.&&
      textureLod(uPrint,uv+toward*4.,0.).r<=0.&&
      textureLod(uPrint,uv+toward*8.,0.).r<=0.)return clearMark;
  flatten=fade*min(1.,abs(h)/${markLimit});
  vec2 slope=vec2(textureLod(uPrint,uv-d,0.).r-textureLod(uPrint,uv+d,0.).r,
                  textureLod(uPrint,uv-d.yx,0.).r-textureLod(uPrint,uv+d.yx,0.).r)/(2.*uWindow.w);
  float q=-1.;
  if(incidence>0.){
   // Use the actual texel pitch of the sole or large-wheel map.
   // Allow for the finite disc and unresolved grains within a pixel.
   for(int i=1;i<=16;i++){
    float t=float(i),r=t*uWindow.w;
    float dz=textureLod(uPrint,uv+t*toward,0.).r-h;
    q=max(q,(dz-r*incidence)/(.00465*r+.00018+.075*width));
   }
  }
  float tone=clamp(h*(h<0.?32.:96.),-.14,.27);
  if(wide)tone=clamp(h*86.,-.32,.27);
  return vec4(fade*vec3(slope,tone),1.-fade*smoothstep(-1.,1.,q));
 }
`

const clamp=x=>Math.max(0,Math.min(1,x))
// The centre of a V is 14 mm ahead of its ends. A fresh print replaces
// whatever the front and middle axles left in that particular footprint.
export function printDepth(old,x,y){
 const r=ROVER.b*.5
 const d=Math.abs(x+lead*Math.abs(y)/r)
 const area=clamp((r-Math.abs(y))/.012)*clamp((.035-d)/.011)
 return old+area*(.3+.7*clamp((.014-d)/.01)-old)
}

// The pressure law gives loaded penetration. Assume 48% remains at
// release. No change to the simulation's contact or ground height.
export const residual=(pa,width)=>Math.min(markLimit,.48*(pa/(SOIL.kc/width+SOIL.kphi))**(1/SOIL.n))
// Additional penetration of an excavator tooth into the residual bed.
export const toothDepth=pa=>Math.min(.012,.18*1.5*pa/(SOIL.kc/.8+SOIL.kphi))
// The common shop tyre has a 64 mm bar, raked 0.29 radians from
// the axle. Scale each coordinate to the large-wheel stock first.
export function grouserCut(along,across){
 const d=Math.abs(along+.298*(across-.192))
 if(across>=.4||d>=.057)return 0
 return clamp((.4-across)/.033)*clamp((.057-d)/.035)
}
const gait=stride()
const bootDepth=residual(MOON.g*gait.kg/(.144*.277),.144)
// A stable variant per contact. The nominal ankle remains on the trail,
// but toe-off moves the pressure centre and sometimes leaves a partial heel.
function contact(step){
 let h=Math.imul(step,0x6c8e9cf5)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 const unit=n=>((h>>>n)&255)/255-.5
 return {yaw:18*unit(0),dx:.036*unit(8),dy:.022*unit(16),
  roll:2*unit(24),lean:2*unit(4),phase:step*2.39}
}
// The world owns only a route. Keep the part that was loaded unchanged,
// even when the next tick replaces its final point or consumes the route.
// A repeated placement replaces the previous impression at that spot.
const sessions=new WeakMap()
export function bootArchive(e){
 const saved=e.trail?.map(({x,y})=>({x,y}))||[],fresh=new Map()
 let serial=0
 return (wearer,landings)=>{
  sessions.set(wearer,{saved,fresh})
  for(const {x,y,yaw,side} of landings){
   const key=Math.round(x*50)+','+Math.round(y*50)
   fresh.delete(key)
   fresh.set(key,{x,y,c:-Math.sin(yaw),s:Math.cos(yaw),side,step:--serial})
   if(fresh.size>2048)fresh.delete(fresh.keys().next().value)
  }
 }
}
export function bootSteps(w,centre,range){
 const e=w?.crew?.eva,session=sessions.get(e),path=session?.saved??e?.trail
 if(e?.phase!=='outside'||!path||w.terrain?.estimated)return []
 const out=[]
 let distance=0
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  if(!len)continue
  const c=dx/len,s=dy/len
  // Clip before expanding a long straight walk into individual steps.
  const along=c*(centre.x-a.x)+s*(centre.y-a.y)
  const first=Math.floor((distance+Math.max(0,along-range))/gait.length)+1
  const last=Math.floor((distance+Math.min(len,along+range))/gait.length)
  for(let j=first;j<=last;j++){
   const d=j*gait.length-distance,side=j%2?1:-1
   const x=a.x+c*d-s*side*.128,y=a.y+s*d+c*side*.128
   if(Math.abs(x-centre.x)>range||Math.abs(y-centre.y)>range||
     onGarageFloor(x,y)||onDeck(x,y,w)||paved(w,x,y))continue
   const toe=(side*7+contact(j).yaw)*Math.PI/180
   out.push({x,y,c:c*Math.cos(toe)-s*Math.sin(toe),s:s*Math.cos(toe)+c*Math.sin(toe),step:j})
  }
  distance+=len
 }
 if(session)for(const p of session.fresh.values()){
  const {x,y}=p
  if(Math.abs(x-centre.x)<=range&&Math.abs(y-centre.y)<=range&&
    !onGarageFloor(x,y)&&!onDeck(x,y,w)&&!paved(w,x,y))out.push(p)
 }
 return out
}

// A shallow spill of soil with offset clumps. Cross cell boundaries
// continuously and leave gaps where displaced fines simply slumped.
function shoulder(edge,along,seed){
 const t=along*34,k=Math.floor(t)
 let crest=0
 for(let j=k-1;j<=k+1;j++){
  let hash=Math.imul(j+seed*37,0x6c8e9cf5)
  hash=Math.imul(hash^(hash>>>16),0x7feb352d)
  const h=(hash&255)/255,offset=(hash>>>8&255)/255
  const width=.31+.62*(hash>>>16&255)/255
  const s=(t-j-.07-.86*offset)/width
  const v=(edge-.003-.011*(hash>>>24)/255)/(.006+.009*width)
  const mound=clamp(1-s*s-v*v+.58*s*v)
  crest=Math.max(crest,(.035+.285*h*h)*mound*mound)
 }
 return .058*clamp(1-((edge-.004)/.012)**2)+crest
}
// Coordinates measured from the sole centre. Nine pairs of slanted
// lugs, 31.5 mm apart, share the cut of boot() in suit-limbs.mjs.
export function soleHeight(x,y,step,load){
 const a=Math.abs(x)-.108,b=Math.abs(y)-.037
 if(Math.max(a,b)>.069)return 0
 const cut=(a>0&&b>0?Math.sqrt(a*a+b*b):Math.max(a,b))-.041
 if(cut>.028)return 0
 const crumbs=Math.sin(136*x+219*y+step)*Math.sin(282*x-114*y)
 const wear=load?Math.sin(48*x-61*y+load.phase):0
 const edge=cut+crumbs*.005+wear*.006
 if(edge>.025)return 0
 // Use continuous coordinates on each shoulder, including the toe.
 const lip=edge>-.008?1.63*shoulder(edge,a>b?y:x,step+(a>b?(x<0?31:71):(y<0?113:157))):0
 const j=Math.round((x+.128)/.0315)
 const w=.078-.016*((j-4)/4)**4
 const offset=x+.128-.0315*j-.151*(Math.abs(y)-.51*w)
 // Dust slumps in behind the rubber at the edges of each 22 mm tread.
 // Leave only a rounded trough after unloading.
 const rib=clamp(1-(offset/(.0085+.0012*crumbs))**2)
 const lug=j<0||j>8?0:rib*rib*clamp((w-Math.abs(y)+.009*crumbs+.007*wear)/.014)
 // The loaded side keeps a complete print. As contact pressure falls
 // away, loose patches and individual lugs fail to cut through the dust.
 const loadFraction=load?clamp(1.24+load.roll*x*12+load.lean*y*15+.29*wear+.2*crumbs):1
 const sole=Math.max(clamp(1.72-10*Math.abs(x)-14*Math.abs(y)),loadFraction)
 return bootDepth*(lip*(.42+.58*loadFraction)-clamp((.004-edge)/.009)*
  (.255*sole+.745*lug*loadFraction))
}

// Rasterise on the surface itself, without any transparent overlays or
// terrain displacement. Motion adds only newly crossed grousers.
export function printing(renderer){
 const patch=patchUpload(renderer)
 const window=new T.Vector4(),focus=new T.Vector3(),map={value:null}
 let size,ppm,bytes,history,first,next,fine,boots=[]
 function allocate(n,pixels,signed=false){
  size=n;ppm=pixels;fine=signed
  bytes=fine?new Uint16Array(n*n):new Uint8Array(n*n)
  map.value?.dispose()
  const texture=map.value=new T.DataTexture(bytes,n,n,T.RedFormat,fine?T.HalfFloatType:T.UnsignedByteType)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  history=null
 }
 allocate(1,1)
 // Moving one metre is exactly an integer number of texels. Slide the
 // overlap in place and stamp only the newly exposed strips, including
 // partial prints along both edges.
 function scroll(dx,dy){
  if(Math.max(Math.abs(dx),Math.abs(dy))>=size)return
  const left=Math.max(0,-dx),right=Math.min(size,size-dx)
  const top=Math.max(0,-dy),bottom=Math.min(size,size-dy)
  const offset=dy*size+dx
  bytes.copyWithin(Math.max(0,-offset),Math.max(0,offset))
  bytes.fill(0,0,top*size)
  bytes.fill(0,bottom*size)
  for(let row=top*size;row<bottom*size;row+=size){
   if(left)bytes.fill(0,row,row+left)
   if(right<size)bytes.fill(0,row+right,row+size)
  }
  return {left,right,top,bottom}
 }
 function stamp({x,y,c,s,scale=1,step,side,node,heavy,acrossScale=1,alongScale=1,layer=Infinity},pressure,overlap){
  const X=(x-window.x)*ppm+size/2-.5,Y=(y-window.y)*ppm+size/2-.5
  const bank=heavy&&focus.z===2
  const r=heavy?Math.ceil((.435*Math.max(acrossScale,alongScale)+(bank?.044:0))*ppm):Math.ceil((step?.23:fine?.112:.09)*ppm*scale)
  if(X< -r||X>=size+r||Y< -r||Y>=size+r)return false
  if(overlap&&X-r>=overlap.left&&X+r<overlap.right&&Y-r>=overlap.top&&Y+r<overlap.bottom)return false
  const depth=step?bootDepth:heavy?Math.min(layer,toothDepth(pressure[node]||0)):residual(pressure[node]||0,ROVER.b*scale)
  if(!depth)return false
  const load=step?contact(step):null
  patch.include(X,Y,r)
  for(let j=Math.max(0,Math.ceil(Y-r));j<=Math.min(size-1,Y+r);j++)
   for(let i=Math.max(0,Math.ceil(X-r));i<=Math.min(size-1,X+r);i++){
    if(overlap&&i>=overlap.left&&i<overlap.right&&j>=overlap.top&&j<overlap.bottom)continue
    const u=(i-X)/ppm,v=(j-Y)/ppm,k=j*size+i
    if(heavy){
     const a=c*u+s*v,b=c*v-s*u,across=Math.abs(b)/acrossScale
     // A little displaced soil slumps off either end of the tooth.
     // Use the existing signed metre grid and the pressure at this
     // contact. Repeated passes cannot pile an ever higher crest.
     if(bank&&across>=.4){
      const edge=(across-.4)*acrossScale
      const end=(a/alongScale+.298*.208)*alongScale
      if(edge<.046&&Math.abs(end)<.095*alongScale){
       const patch=shoulder(edge*.5,end*.63,node+(b<0?9:31))
       const lip=depth*1.54*patch*clamp((.095-Math.abs(end/alongScale))/.042)
       if(lip>0&&lip>T.DataUtils.fromHalfFloat(bytes[k]))bytes[k]=T.DataUtils.toHalfFloat(lip)
      }
      continue
     }
     const cut=grouserCut(a/alongScale,across)
     if(!cut)continue
     if(fine){
      const old=T.DataUtils.fromHalfFloat(bytes[k])
      bytes[k]=T.DataUtils.toHalfFloat(old+cut*(-depth-old))
     }else bytes[k]=Math.round(bytes[k]+(255-bytes[k])*cut)
     continue
    }
    const a=(c*u+s*v)/scale,b=(c*v-s*u)/scale
    if(!fine){
     bytes[k]=Math.round(255*printDepth(bytes[k]/255,a,b))
    }else if(step){
     // The last in suit-boot extends from -103 to +207 mm relative
     // to the ankle. Only reconstructed prints have random placement.
     // Positive across the sole points towards its outside edge.
     const z=step<0?soleHeight(a-.052,-side*b,step,load):soleHeight(a-load.dx,b-load.dy,step,load)
     if(z)bytes[k]=T.DataUtils.toHalfFloat(z)
    }else{
     if(Math.abs(a)>.05)continue
     const lip=clamp((Math.abs(b)-.037)/.032)
     const chip=lip*Math.sin(177*a+89*b+node%113)*Math.cos(65*a-294*b)
     const side=b+chip*.0045
     const edge=Math.abs(side)-ROVER.b*.5
     if(edge<0){
      if(Math.abs(a+lead*Math.abs(side)/(ROVER.b*.5))>.035)continue
      const old=T.DataUtils.fromHalfFloat(bytes[k])
      const h=-depth*printDepth(-old/depth,a+.002*chip,side)
      if(h!==old)bytes[k]=T.DataUtils.toHalfFloat(h)
     }else if(edge<.025&&Math.abs(a)<.033){
      const h=depth*(1.45+.38*chip)*shoulder(edge,a,node+(b<0?0:17))*clamp((.033-Math.abs(a))/.01)
      if(h>0&&h>T.DataUtils.fromHalfFloat(bytes[k]))bytes[k]=T.DataUtils.toHalfFloat(h)
     }
    }
   }
  return true
 }
 function update(pressure,goal,quality,w,enhanced=true,headset=false){
  patch.begin()
  const current=quality>0?recentTracks.get(pressure):null
  const walking=quality>0&&sessions.has(w?.crew?.eva)
  // The shuttle starts seated, before the first boot archive exists.
  // Reserve the walking format for the whole headset visit.
  const signed=enhanced&&quality>=2||walking||!!(headset&&w?.treads?.printMetres&&w.crew?.eva)
  const steps=signed?bootSteps(w,goal,9):[]
  if(!current?.marks.length&&!steps.length){
   if(size>1)allocate(1,1)
   window.z=0
   return
  }
  const n=[0,1024,1536,2048][quality]
  // The large excursion tyres have 108 mm between teeth. Cover a
  // 40 m square for their longer sightlines with the same texture
  // budget. The regular EVA and small rover retain fine sole detail.
  const metres=w?.treads?.printMetres
  const density=metres?Math.round(n/metres):[0,120,160,200][quality]
  if(size!==n||fine!==signed)allocate(n,density,signed)
  // From boots to a seat or a window camera only the metres per
  // texel change. Repaint the same image without replacing its storage.
  else if(ppm!==density){ppm=density;history=null}
  focus.set(goal.x,goal.y,metres?(fine?2:-1):(fine?1:0))
  let dirty=false,overlap,wheelChanged=false
  let reset=current!==history||current?.first!==first
  // A step leaving the coarse search radius need not invalidate the
  // whole wheel map. A shortened return path inside the window must.
  const carried=boots.length?new Set():null
  if(boots.length&&!reset){
   const previous=new Map(boots.map(p=>[p.step,p]))
   for(const p of steps){
    const q=previous.get(p.step)
    if(!q)continue
    if(Math.abs(q.x-p.x)+Math.abs(q.y-p.y)+Math.abs(q.c-p.c)+Math.abs(q.s-p.s)>1e-6)reset=true
    carried.add(p.step)
    previous.delete(p.step)
   }
   const margin=size/(2*ppm)+.2
   for(const p of previous.values())
    if(Math.max(Math.abs(p.x-window.x),Math.abs(p.y-window.y))<margin)reset=true
  }
  const oldCount=next
  if(reset||Math.max(Math.abs(goal.x-window.x),Math.abs(goal.y-window.y))>.75){
   const x=Math.round(goal.x),y=Math.round(goal.y)
   if(!reset&&(fine||headset&&metres))overlap=scroll((x-window.x)*ppm,(y-window.y)*ppm)
   window.set(x,y,ppm/size,1/ppm)
   history=current;first=current?.first;next=0
   if(!overlap){bytes.fill(0);reset=true}
   dirty=true
  }
  if(history)for(;next<history.marks.length;next++){
   if(!stamp(history.marks[next],pressure,next<oldCount?overlap:null))continue
   dirty=true
   if(next>=oldCount)wheelChanged=true
  }
  for(const p of steps){
   const kept=carried?.has(p.step)&&!wheelChanged&&!reset
   if(kept&&!overlap)continue
   if(stamp(p,pressure,kept?overlap:null))dirty=true
  }
  boots=steps
  if(dirty)patch.commit(map.value,reset||overlap)
 }
 return {update,bind(sh){
  sh.uniforms.uPrint=map;sh.uniforms.uWindow={value:window};sh.uniforms.uPrintFocus={value:focus}
 }}
}
