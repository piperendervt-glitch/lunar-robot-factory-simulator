import {parkFootprint} from './park-space.mjs'
import * as T from 'three'
import {lunar} from './regolith.mjs'
import {solarShader} from './shadows.mjs'
import {localLight} from './photo-light.mjs'
import {onDeck} from './building-space.mjs'
import {townBlocked} from './town-space.mjs'
import {paved,pressed,terrainDelta} from './terrain.mjs'
import {SERVICE} from './services.mjs'
import {landerWall} from './traverse.mjs'

// Loose stones that stand on the ground and throw their own shadows.
// Surveyor 1 counted N = 3e5 y^-1.77 fragments of at least y mm on 100 m²
// (JPL Technical Report 32-1023, 1966). That site was a blocky one. A third
// of its count is an assumption for a site chosen for landing.
export const SLOPE=1.77,SHARE=.35
export const stoneCount=mm=>SHARE*3e5*mm**-SLOPE/100
// Smaller stones are drawn by the ground's own shading. Larger ones would
// stop a wheel, so they would have to be in the simulation first.
export const SMALLEST=30,LARGEST=140
export const perMetre=stoneCount(SMALLEST)-stoneCount(LARGEST)
const wide=SMALLEST**-SLOPE,narrow=LARGEST**-SLOPE
export const diameter=u=>(narrow+u*(wide-narrow))**(-1/SLOPE)/1000
// How far they are drawn, and the smallest one worth drawing out there.
export const REACH=46,TILE=11.5
export const smallestAt=(d,density)=>(density>2?.03:.05)*Math.max(1,d/11)

function random(i,j){
 let a=Math.imul(i,374761393)^Math.imul(j,668265263)^0x5bd1e995
 return ()=>{
  a=a+0x6d2b79f5|0
  let t=Math.imul(a^a>>>15,1|a)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}
// Impacts throw stones out in patches. The mean of the pattern is one.
function patch(x,y){
 const at=(i,j)=>random(i+4096,j-977)()
 const i=Math.floor(x/9),j=Math.floor(y/9),s=x/9-i,t=y/9-j
 const u=s*s*(3-2*s),v=t*t*(3-2*t)
 return .25+1.5*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v)
}
// The stones of one square metre. Always the same ones for one place.
export function stonesOf(i,j){
 const rnd=random(i,j),out=[],mean=perMetre*patch(i+.5,j+.5)
 // Poisson: count how many exponential gaps fit into the mean.
 for(let sum=-Math.log(1-rnd());sum<mean;sum-=Math.log(1-rnd()))
  out.push({x:i+rnd(),y:j+rnd(),d:diameter(rnd()),shape:rnd()*SHAPES|0,turn:2*Math.PI*rnd(),
   long:.72+.28*rnd(),flat:.55+.27*rnd(),sunk:.1+.35*rnd(),tone:rnd(),lean:.5*(rnd()-.5)})
 return out
}

const SHAPES=14
// A broken stone: a ball cut by flat faces in random directions.
function shapes(detail){
 const ball=new T.IcosahedronGeometry(1,detail).attributes.position,wave=.05*Math.min(1,detail/3)
 return Array.from({length:SHAPES},(_,k)=>{
  const rnd=random(k,31),faces=[]
  for(let i=0;i<13;i++){
   const z=2*rnd()-1,a=2*Math.PI*rnd(),r=Math.sqrt(1-z*z)
   faces.push([r*Math.cos(a),r*Math.sin(a),z,.6+.34*rnd()])
  }
  const at=(x,y,z)=>{
   let r=1
   for(const [a,b,c,h] of faces){const q=a*x+b*y+c*z;if(q*r>h)r=h/q}
   // No face is quite flat.
   return r*(1+wave*Math.sin(5.3*x+k)*Math.sin(4.7*y-2*k)+wave*Math.sin(9.1*z+3*k)*Math.sin(8.3*x+1.7*y))
  }
  const out=new Float32Array(ball.count*3)
  for(let i=0;i<ball.count;i++){
   const x=ball.getX(i),y=ball.getY(i),z=ball.getZ(i),l=Math.hypot(x,y,z),r=at(x/l,y/l,z/l)/l
   out[3*i]=x*r;out[3*i+1]=y*r;out[3*i+2]=z*r
  }
  return out
 })
}
// Above the ground only, with a little left below for slopes.
const buried=-.55
const forms=[],form0=n=>forms[n]??=shapes(n)
// s.near: metres from where the camera looks.
export function stoneMesh(list){
 const position=[],normal=[],color=[],parts=[]
 for(const s of list){
  const from=position.length/3,form=form0(s.d<.05?+(s.near<7):s.near<9?3:+(s.near<20||s.d>.1))[s.shape]
  const r=s.d/2,c=Math.cos(s.turn),n=Math.sin(s.turn),lift=r*s.flat*(1-2*s.sunk)
  // Dust lies on most of them. A freshly broken face is paler.
  const tone=.115+.1*s.tone*s.tone
  const p=new Float64Array(9)
  for(let i=0;i<form.length;i+=9){
   let low=true
   for(let k=0;k<9;k+=3){
    const x=form[i+k]*r,y=form[i+k+1]*r*s.long,z=form[i+k+2]*r*s.flat+s.lean*x
    p[k]=x*c-y*n;p[k+1]=x*n+y*c;p[k+2]=z+lift
    if(z+lift>buried*r)low=false
   }
   if(low)continue
   const ax=p[3]-p[0],ay=p[4]-p[1],az=p[5]-p[2],bx=p[6]-p[0],by=p[7]-p[1],bz=p[8]-p[2]
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
   const l=Math.hypot(nx,ny,nz)||1
   nx/=l;ny/=l;nz/=l
   for(let k=0;k<9;k+=3){
    // Edges are worn: turn each corner a little towards the ball.
    const qx=p[k],qy=p[k+1],qz=p[k+2]-lift,q=Math.hypot(qx,qy,qz)||1
    const ex=nx+.28*qx/q,ey=ny+.28*qy/q,ez=nz+.28*qz/q,e=Math.hypot(ex,ey,ez)
    position.push(s.x+p[k],s.y+p[k+1],s.z+p[k+2]);normal.push(ex/e,ey/e,ez/e)
    color.push(tone,.978*tone,.94*tone)
   }
  }
  parts.push({x:s.x,y:s.y,z:s.z,from,to:position.length/3})
 }
 return {position:Float32Array.from(position),normal:Float32Array.from(normal),color:Float32Array.from(color),parts}
}

function material(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0})
 m.userData.hardware=true
 m.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 vStone;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nvStone=position;')
  sh.fragmentShader=`varying vec3 vStone;
   float stoneSeed(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
   vec4 stoneNoise(vec3 p){
    vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),v=6.*f*(1.-f);
    float a=stoneSeed(i),b=stoneSeed(i+vec3(1,0,0)),c=stoneSeed(i+vec3(0,1,0)),d=stoneSeed(i+vec3(1,1,0));
    float e=stoneSeed(i+vec3(0,0,1)),g=stoneSeed(i+vec3(1,0,1)),h=stoneSeed(i+vec3(0,1,1)),k=stoneSeed(i+1.);
    float q0=mix(mix(a,b,u.x),mix(c,d,u.x),u.y),q1=mix(mix(e,g,u.x),mix(h,k,u.x),u.y);
    vec3 slope=v*vec3(mix(mix(b-a,d-c,u.y),mix(g-e,k-h,u.y),u.z),mix(mix(c-a,d-b,u.x),mix(h-e,k-g,u.x),u.z),q1-q0);
    return vec4(slope,mix(q0,q1,u.z));
   }
   `+lunar(sh.fragmentShader)
   .replace('#include <normal_fragment_maps>',`
    // Pits and grains of a broken face, 3, 9 and 27 millimetres across.
    // Coordinates near the stone keep enough digits a kilometre from the base.
    float stoneStep=length(fwidth(vStone));
    vec3 stoneAt=vStone-floor(vStone/8.)*8.;
    vec4 lump=stoneNoise(stoneAt*37.+3.)*(1.-smoothstep(.006,.02,stoneStep));
    vec4 coarse=stoneNoise(stoneAt*110.)*(1.-smoothstep(.002,.007,stoneStep));
    vec4 grain=stoneNoise(stoneAt*330.+7.)*(1.-smoothstep(.0007,.0025,stoneStep));
    vec3 bump=.3*lump.xyz+.34*coarse.xyz+.26*grain.xyz;
    normal=normalize(normal-(viewMatrix*vec4(bump,0.)).xyz);
    diffuseColor.rgb*=1.+.3*(coarse.w-.5*(1.-smoothstep(.002,.007,stoneStep)))+.3*(grain.w-.5*(1.-smoothstep(.0007,.0025,stoneStep)));`)
  solarShader(sh);localLight(sh,m)
 }
 m.customProgramCacheKey=()=>'loose stones'
 return m
}

// Under a wheel, a foot or a slab a stone is pressed into the soil. In dug
// or dumped ground it went with the soil.
export function gone(w,x,y){
 return pressed(w,x,y)>500||Math.abs(terrainDelta(x,y,w))>.008||paved(w,x,y)||onDeck(x,y,w)
}
export function covered(w,x,y){
 const pad=w.port
 if(pad&&Math.abs(x-pad.x)<1.6*SERVICE.tile&&Math.abs(y-pad.y)<1.6*SERVICE.tile)return true
 return landerWall(x,y)||townBlocked(w,x,y,.12)||w.landers?.some(l=>Math.hypot(l.x-x,l.y-y)<1.5)||
  parkFootprint(w,x,y,.12)||w.winter?.towers.some(t=>Math.hypot(t.x-x,t.y-y)<1)||!!w.fission&&Math.hypot(w.fission.x-x,w.fission.y-y)<1
}

export function stoneField(scene){
 const group=new T.Group(),mat=material(),tiles=new Map()
 group.name='loose stones';scene.add(group)
 let key='',queue=[],seen,checked=0
 function build(tile,w,ox,oy,density,height){
  const list=[]
  const x0=tile.i*TILE,y0=tile.j*TILE
  for(let i=Math.floor(x0);i<x0+TILE;i++)for(let j=Math.floor(y0);j<y0+TILE;j++)for(const s of stonesOf(i,j)){
   if(s.x<x0||s.y<y0||s.x>=x0+TILE||s.y>=y0+TILE)continue
   const d=Math.hypot(s.x-ox,s.y-oy)
   if(d>REACH||s.d<smallestAt(d,density))continue
   if(gone(w,s.x,s.y)||covered(w,s.x,s.y))continue
   list.push({...s,z:height(s.x,s.y),near:d})
  }
  const {position,normal,color,parts}=stoneMesh(list)
  tile.parts=parts
  tile.mesh.visible=parts.length>0
  if(!parts.length)return
  const g=tile.mesh.geometry,next=(g.attributes.position?.version||0)+1
  for(const [name,array] of Object.entries({position,normal,color})){
   const a=new T.BufferAttribute(array,3);a.version=next
   g.setAttribute(name,a)
  }
  g.computeBoundingSphere()
 }
 // One that a wheel has just reached. Keep the vertices, so that the tree of
 // the rays only needs to follow them.
 function sink(tile,w){
  const p=tile.mesh.geometry.attributes.position
  let hit=false
  for(const s of tile.parts){
   if(s.down||!gone(w,s.x,s.y))continue
   s.down=hit=true
   for(let i=s.from;i<s.to;i++)p.setXYZ(i,s.x+.001*(p.getX(i)-s.x),s.y+.001*(p.getY(i)-s.y),s.z-.3+.001*(p.getZ(i)-s.z))
  }
  if(hit)p.needsUpdate=true
 }
 // height: of the surface as it is drawn.
 function update(w,ox,oy,density,height,show=true){
  group.visible=show&&density>1
  if(!group.visible)return
  const now=[ox,oy,density,w.terrain.impacts?.length||0,w.buildings?.length||0,w.habitats?.length||0,w.landers?.length||0,
   w.port?.x,w.port?.y,!!w.driver,w.winter?.towers.length||0,w.park?.units.length?w.rev:0].join()
  if(now!==key){
   key=now
   const wanted=new Set()
   for(let i=Math.floor((ox-REACH)/TILE);i<=Math.floor((ox+REACH)/TILE);i++)for(let j=Math.floor((oy-REACH)/TILE);j<=Math.floor((oy+REACH)/TILE);j++){
    const x=Math.max(i*TILE,Math.min(ox,(i+1)*TILE)),y=Math.max(j*TILE,Math.min(oy,(j+1)*TILE))
    if(Math.hypot(x-ox,y-oy)<REACH)wanted.add(i+','+j)
   }
   for(const [k,t] of tiles)if(!wanted.has(k)){group.remove(t.mesh);t.mesh.geometry.dispose();tiles.delete(k)}
   for(const k of wanted)if(!tiles.has(k)){
    const [i,j]=k.split(',').map(Number),mesh=new T.Mesh(new T.BufferGeometry(),mat)
    mesh.castShadow=mesh.receiveShadow=true;mesh.visible=false;mesh.matrixAutoUpdate=false
    group.add(mesh);tiles.set(k,{i,j,mesh,parts:[]})
   }
   const far=t=>Math.hypot((t.i+.5)*TILE-ox,(t.j+.5)*TILE-oy)
   queue=[...tiles.values()].sort((a,b)=>far(b)-far(a))
  }
  // Nearest first, a few milliseconds in each frame.
  const start=performance.now()
  while(queue.length&&performance.now()-start<4)build(queue.pop(),w,ox,oy,density,height)
  const rev=w.terrain.rev+'/'+w.terrain.trackRev
  if(rev!==seen&&start-checked>400){
   seen=rev;checked=start
   for(const t of tiles.values())if(t.parts.length)sink(t,w)
  }
 }
 return {update,group,material:mat,busy:()=>queue.length}
}
