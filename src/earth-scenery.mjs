// What stands around the lanes: grass, trees, hills, boards, ramps, the
// weather mast, rain and snow. All of it built from sums and small canvases.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {LANE,PAD,DECK,deck,ramps,lanes,height,surface,bumps} from './earth-yard.mjs'
import {RUT} from './earth-ground.mjs'
export const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const V=(x,y,z)=>new T.Vector3(x,y,z),f=x=>Number(x).toFixed(4)
export function picture(w,h,paint,colour=true){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);if(colour)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
export const air={lit:{value:new T.Color(0,0,0)},wind:{value:new T.Vector2(0,0)},time:{value:0},snow:{value:0},rut:{value:null}}
const sway=`
 uniform vec2 wind;uniform float time;
 vec2 bend(vec2 p,float k){float s=length(wind);if(s<.01)return vec2(0.);vec2 d=wind/s;float a=dot(p,d);
  float g=sin(a*1.1-time*(1.2+s*.5))*.5+sin(a*2.7+p.x*1.3-time*(2.3+s*.8))*.3+sin(p.y*5.+time*7.)*.12;
  return d*k*(1.-exp(-s*.16))*(.75+.6*g);}`
// Tufts of grass. A cut lawn inside the yard, a meadow beyond.
export function grass(quality=1){
 const r=random(11),pos=[],nor=[],idx=[],blades=9
 for(let b=0;b<blades;b++){
  const a=r()*6.283,q=Math.sqrt(r())*.85,x=Math.cos(a)*q,y=Math.sin(a)*q,t=r()*6.283,lean=.15+r()*.75,l=.55+r()*.45,w=.045+r()*.035,c=Math.cos(t),s=Math.sin(t),i=pos.length/3
  for(const [h,k] of [[0,1],[.5,.8],[1,0]]){
   const o=lean*h*h,zz=l*h*(1-.25*lean*h)
   for(const e of k?[-1,1]:[0]){pos.push(x+c*o-s*e*w*k,y+s*o+c*e*w*k,zz);const n=V(c*.35,s*.35,1).normalize();nor.push(n.x,n.y,n.z)}
  }
  idx.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4)
 }
 const spots=[],R=random(29)
 const plant=(x,y,size,tall,dry)=>spots.push([x,y,height(x,y),R()*6.283,size,tall,R(),dry])
 const step=.047/Math.sqrt(quality)
 for(let y=-9;y<9;y+=step)for(let x=-13.5;x<16;x+=step){
  const a=x+(R()-.5)*step*1.6,b=y+(R()-.5)*step*1.6
  if(surface(a,b)!=='grass'||(a>-11.2&&a<-2.9&&b>-6.1&&b<-.1&&deckUnder(a,b)))continue
  if(R()<.1)continue
  const inLane=a>LANE.x0&&a<LANE.x1&&b>4&&b<6
  plant(a,b,.028+R()*.016,(inLane?.032:.036)+R()*.026,R()<.12?1:0)
 }
 for(let i=0;i<95000*quality;i++){
  const a=R()*6.283,d=9+36*R()**.8,x=1+Math.cos(a)*d*1.25,y=Math.sin(a)*d
  if(x>-13.5&&x<16&&Math.abs(y)<9)continue
  const wild=.5+.5*Math.sin(x*.37+2*Math.sin(y*.23))*Math.cos(y*.31),k=Math.min(1,d/26)
  plant(x,y,.07+.07*k+R()*.04,.09+wild*.20*R()+.05*k,R()<.22+.2*wild?1:0)
 }
 // Mixed, so that drawing only the first part thins the lawn evenly.
 for(let i=spots.length-1;i>0;i--){const j=R()*(i+1)|0;[spots[i],spots[j]]=[spots[j],spots[i]]}
 const g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx)
 const at=new Float32Array(spots.length*4),look=new Float32Array(spots.length*4)
 spots.forEach((s,i)=>{at.set(s.slice(0,4),i*4);look.set(s.slice(4),i*4)})
 g.setAttribute('at',new T.InstancedBufferAttribute(at,4));g.setAttribute('look',new T.InstancedBufferAttribute(look,4));g.instanceCount=spots.length
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.7,side:T.DoubleSide})
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{wind:air.wind,time:air.time,snowy:air.snow,rutMap:air.rut})
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   attribute vec4 at,look;varying vec3 vC;varying float vH;uniform float snowy;uniform sampler2D rutMap;${sway}`)
  .replace('#include <beginnormal_vertex>',`float ca=cos(at.w),sa=sin(at.w);vec3 objectNormal=vec3(ca*normal.x-sa*normal.y,sa*normal.x+ca*normal.y,normal.z);`)
  .replace('#include <begin_vertex>',`vec2 rq=(at.xy-vec2(${f(RUT.x0)},${f(RUT.y0)}))/vec2(${f(RUT.w)},${f(RUT.h)});float flat_=all(greaterThan(rq,vec2(0.)))&&all(lessThan(rq,vec2(1.)))?textureLod(rutMap,rq,0.).g:0.;
   vec2 l=vec2(ca*position.x-sa*position.y,sa*position.x+ca*position.y)*look.x;float tall=look.y*mix(1.,.28,flat_);
   vec3 transformed=vec3(at.xy+l*mix(1.,1.5,flat_),at.z+position.z*tall);transformed.xy+=bend(at.xy,look.y*1.1)*position.z*position.z;vH=position.z;
   float n=sin(at.x*.7+sin(at.y*.9))*cos(at.y*.53)*.5+.5;
   vec3 green=mix(vec3(.052,.098,.016),vec3(.120,.165,.034),look.z*.65+n*.35);green=mix(green,vec3(.34,.27,.12),look.w*(.45+.5*look.z));vC=mix(green*.42,green*1.25,position.z);vC=mix(vC,vec3(.82,.85,.9),snowy*smoothstep(.15,.7,position.z)*.85);`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vC;varying float vH;')
   .replace('#include <map_fragment>','diffuseColor.rgb=vC;')
   .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
   .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=.45+.55*vH;reflectedLight.indirectSpecular*=.25;reflectedLight.directDiffuse*=.6+.5*vH;')}
 const o=new T.Mesh(g,m);o.frustumCulled=false;o.receiveShadow=true
 return o
}
const deckUnder=(x,y)=>x>deck.x0-.05&&x<deck.x1+.05&&y>deck.y0-.05&&y<deck.y1+.05||ramps.some(r=>Math.abs(y-r.y)<r.half+.05&&x<r.x0+.04&&x>deck.x1)

// Broad-leaved trees: limbs that fork, sprays of leaves at their ends.
function tree(seed){
 const r=random(seed),wood=[],leafP=[],leafN=[],leafU=[],leafC=[]
 const limb=(p,d,l,w,n)=>{
  const q=p.clone().addScaledVector(d,l),g=new T.CylinderGeometry(w*.68,w,l,n>2?7:4,1,true);g.translate(0,l/2,0);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d));g.translate(p.x,p.y,p.z);wood.push(g)
  if(n<=2)for(let i=0;i<(n?7:12);i++){
   const c=p.clone().lerp(q,.3+r()*.8).add(V(r()-.5,r()-.5,r()-.5).multiplyScalar(1.15)),s=.46+r()*.5,a=V(r()-.5,r()-.5,r()-.5).normalize(),b=V(r()-.5,r()-.5,r()-.5).cross(a).normalize(),e=a.clone().cross(b)
   const out=c.clone().sub(V(0,0,4.6)).normalize().addScaledVector(V(r()-.5,r()-.5,r()-.5),.7).normalize(),shade=.55+.45*r()
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const k=c.clone().addScaledVector(b,(u-.5)*s*2).addScaledVector(e,(v-.5)*s*2);leafP.push(k.x,k.y,k.z);leafN.push(out.x,out.y,out.z);leafU.push(u,v);leafC.push(shade)}
  }
  if(!n)return
  const k=n>3?2+(r()*2|0):3
  for(let i=0;i<k;i++){
   const a=(i+r()*.7)/k*6.283,t=.35+r()*.42,s=V(Math.cos(a),Math.sin(a),0)
   const c=d.clone().multiplyScalar(Math.cos(t)).addScaledVector(s.addScaledVector(d,-s.dot(d)).normalize(),Math.sin(t)).addScaledVector(V(0,0,1),.12).normalize()
   limb(q,c,l*(.66+r()*.2),w*.62,n-1)
  }
 }
 limb(V(0,0,-.2),V((r()-.5)*.1,(r()-.5)*.1,1).normalize(),1.5+r()*.5,.17,4)
 const l=new T.BufferGeometry;l.setAttribute('position',new T.Float32BufferAttribute(leafP,3));l.setAttribute('normal',new T.Float32BufferAttribute(leafN,3));l.setAttribute('uv',new T.Float32BufferAttribute(leafU,2));l.setAttribute('shade',new T.Float32BufferAttribute(leafC,1))
 return {wood:mergeGeometries(wood),leaves:l}
}
export function forest(){
 const g=new T.Group,r=random(97)
 const spray=picture(256,256,(q,w,h)=>{const k=random(4);q.clearRect(0,0,w,h);for(let i=0;i<85;i++){const a=k()*6.283,d=Math.sqrt(k())*w*.40,x=w/2+Math.cos(a)*d,y=h/2+Math.sin(a)*d,s=11+k()*9;q.save();q.translate(x,y);q.rotate(k()*6.283);const v=150+k()*105;q.fillStyle=`rgb(${v},${v},${v*.9})`;q.beginPath();q.moveTo(-s,0);q.quadraticCurveTo(0,-s*.62,s,0);q.quadraticCurveTo(0,s*.62,-s,0);q.fill();q.strokeStyle='#0003';q.beginPath();q.moveTo(-s,0);q.lineTo(s,0);q.stroke();q.restore()}})
 const bark=new T.MeshStandardMaterial({color:0x4a3c2e,roughness:.95})
 const leaf=new T.MeshStandardMaterial({map:spray,alphaTest:.33,side:T.DoubleSide,roughness:.75})
 leaf.onBeforeCompile=s=>{Object.assign(s.uniforms,{wind:air.wind,time:air.time,snowy:air.snow,lit:air.lit})
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute float shade;varying float vS;varying float vT;uniform float snowy;${sway}`)
   .replace('#include <begin_vertex>',`vec3 transformed=position;vec2 ip=instanceMatrix[3].xy;vT=fract(sin(ip.x*3.1+ip.y*7.7)*43.);transformed.xy+=bend(ip+position.xy*.6+position.z*.3,.22)*smoothstep(1.,6.,position.z);vS=shade*mix(.62,1.12,smoothstep(1.5,7.5,position.z));`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vS;varying float vT;uniform float snowy;uniform vec3 lit;')
   .replace('#include <map_fragment>',`vec4 sp=texture2D(map,vMapUv);diffuseColor.a=sp.a;diffuseColor.rgb=mix(mix(vec3(.085,.150,.032),vec3(.185,.225,.045),vT),vec3(.8,.83,.88),snowy*.55)*sp.rgb*vS*1.25;`)
   .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
   .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=.55+.95*vS;reflectedLight.indirectSpecular*=.2;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.1,.6)*lit*vS*vS;')}
 const spots=[]
 for(let i=0;i<150;i++){const a=(i+r()*.8)/150*6.283,d=38+r()**.7*42+7*Math.sin(a*3);spots.push([1+Math.cos(a)*d*1.1,Math.sin(a)*d,.85+r()*.75,r()*6.283])}
 for(const seed of [3,14,31]){
  const t=tree(seed),mine=spots.filter((_,i)=>i%3===[3,14,31].indexOf(seed))
  for(const [geo,mat] of [[t.wood,bark],[t.leaves,leaf]]){
   const o=new T.InstancedMesh(geo,mat,mine.length)
   mine.forEach(([x,y,s,a],i)=>o.setMatrixAt(i,new T.Matrix4().compose(V(x,y,height(x,y)),new T.Quaternion().setFromAxisAngle(V(0,0,1),a),V(s,s,s*(.95+.15*Math.sin(a))))))
   o.frustumCulled=false;g.add(o)
  }
  // The same sprays, set low, close the edge of the wood.
  const low=new T.InstancedMesh(t.leaves,leaf,70)
  for(let i=0;i<70;i++){const a=r()*6.283,d=47+r()*34,x=1+Math.cos(a)*d*1.1,y=Math.sin(a)*d,s=.42+r()*.5;low.setMatrixAt(i,new T.Matrix4().compose(V(x,y,height(x,y)-1.9*s-r()*.5),new T.Quaternion().setFromAxisAngle(V(0,0,1),r()*6.283),V(s*1.35,s*1.35,s)))}
  low.frustumCulled=false;g.add(low)
 }
 return g
}
// Wooded hills on the horizon, each row paler through more air.
export function hills(){
 const g=new T.Group,mats=[]
 for(const [k,[d,h,s]] of [[260,9,5],[620,27,9],[1500,88,21]].entries()){
  const n=720,p=[],c=[],idx=[],r=random(50+k),w=Array.from({length:9},(_,i)=>[(i+2)*(1+i*.6)|0,r()*6.283,1/(1+i*.7)])
  for(let i=0;i<=n;i++){const a=i/n*6.283185,u=w.reduce((v,[q,o,m])=>v+m*Math.sin(a*q+o),0)/3.2,t=(r()*.5+Math.abs(Math.sin(a*311+k)))*(k<2?3.2:2)
   const top=h*(.62+.38*u)+t;for(const z of [-30,top]){p.push(Math.cos(a)*d,Math.sin(a)*d,z)}
   if(i<n)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
  const q=new T.BufferGeometry;q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setIndex(idx)
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,fog:false,color:0x335533});m.userData.veil=[.38,.66,.86][k];mats.push(m)
  const o=new T.Mesh(q,m);o.frustumCulled=false;o.renderOrder=-9+(2-k)*.1-1;g.add(o)
 }
 g.userData.mats=mats
 return g
}
function timber(seed=1){
 const paint=(q,w,h)=>{const r=random(seed);q.fillStyle='#b48e5f';q.fillRect(0,0,w,h)
  for(let i=0;i<420;i++){const y=r()*h,a=r()*.16;q.strokeStyle=r()>.45?`rgba(92,58,28,${a})`:`rgba(232,200,150,${a})`;q.lineWidth=.6+r()*2.2;q.beginPath();q.moveTo(0,y);q.bezierCurveTo(w*.3,y+(r()-.5)*22,w*.65,y+(r()-.5)*22,w,y);q.stroke()}
  for(let i=0;i<4;i++){const x=r()*w,y=r()*h;for(let k=9;k>0;k--){q.strokeStyle=`rgba(80,46,20,${.32-k*.025})`;q.lineWidth=1.2;q.beginPath();q.ellipse(x,y,k*4.2,k*1.7,0,0,6.283);q.stroke()}q.fillStyle='#52301a';q.beginPath();q.ellipse(x,y,5,3,0,0,6.283);q.fill()}
  for(let i=0;i<w*h/90;i++){q.fillStyle=`rgba(40,24,12,${r()*.10})`;q.fillRect(r()*w,r()*h,3+r()*7,1)}}
 const map=picture(1024,512,paint);map.wrapS=map.wrapT=T.RepeatWrapping
 return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.8,roughness:.78})
}
// Boxes with the grain along their length and the pattern in metres.
function plank(l,w,h,u=0){
 const g=new T.BoxGeometry(l,w,h).toNonIndexed(),p=g.attributes.position,n=g.attributes.normal,t=g.attributes.uv
 for(let i=0;i<p.count;i++){const top=Math.abs(n.getZ(i))>.5,end=Math.abs(n.getX(i))>.5
  t.setXY(i,(end?p.getY(i):p.getX(i))/1.6+u,(top?p.getY(i):p.getZ(i))/.8+u*1.7)}
 return g
}
export function woodwork(){
 const list=[],dark=[],g=new T.Group,put=(to,geo,x,y,z,ry=0,rz=0)=>{geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);to.push(geo)}
 let u=0;const next=()=>u=(u+.37)%7
 // Edges of the lanes, level with the ground so that a wheel can cross.
 const X=(LANE.x0+LANE.x1)/2,L=LANE.x1-LANE.x0
 for(let i=0;i<=lanes.length;i++)for(let k=0;k<3;k++)put(dark,plank(L/3-.006,.034,.1,next()),LANE.x0+(k+.5)*L/3,LANE.y0+i*LANE.width,-.0465)
 for(const x of [LANE.x1+.017])for(let k=0;k<6;k++)put(dark,plank(1.994,.034,.1,next()),x,LANE.y0+1+k*2,-.0465,0,Math.PI/2)
 const thick=.018
 for(const r of ramps){
  const a=r.angle*Math.PI/180,l=DECK/Math.sin(a),c=Math.cos(a),s=Math.sin(a),n=Math.max(1,Math.round(l/1.3))
  for(let i=0;i<n;i++){const m=(i+.5)/n;put(list,plank(l/n-.003,r.half*2,thick,next()),r.x0+(r.x1-r.x0)*m-s*thick/2*1,r.y,DECK*m-c*thick/2,a)}
  for(const e of [-1,0,1])put(dark,plank(l-.02,.038,.07,next()),(r.x0+r.x1)/2-s*.055,r.y+e*(r.half-.03),DECK/2-c*.055,a)
  // Level run from the top of the ramp to the deck.
  const w=r.x1-deck.x1
  if(w>.02){put(list,plank(w,r.half*2,thick,next()),deck.x1+w/2,r.y,DECK-thick/2);for(const e of [-1,1]){put(dark,plank(w,.038,.09,next()),deck.x1+w/2,r.y+e*(r.half-.03),DECK-thick-.045);put(dark,plank(.045,.045,DECK-thick,next()),r.x1+.02,r.y+e*(r.half-.03),(DECK-thick)/2)}}
  for(let q=1.1;q<l-.3;q+=1.1)for(const e of [-1,1]){const t=q/l,z=DECK*t-.07;if(z>.12)put(dark,plank(.045,.045,z,next()),r.x0+(r.x1-r.x0)*t,r.y+e*(r.half-.03),z/2)}
 }
 const dl=deck.x1-deck.x0,dw=deck.y1-deck.y0
 for(let i=0;i<3;i++)for(let k=0;k<4;k++)put(list,plank(dl/3-.004,dw/4-.004,thick,next()),deck.x0+(i+.5)*dl/3,deck.y0+(k+.5)*dw/4,DECK-thick/2)
 for(let k=0;k<=4;k++){put(dark,plank(dl,.038,.09,next()),deck.x0+dl/2,deck.y0+.02+k*(dw-.04)/4,DECK-thick-.045);for(let i=0;i<4;i++)put(dark,plank(.07,.07,DECK-thick,next()),deck.x0+.05+i*(dl-.1)/3,deck.y0+.04+k*(dw-.08)/4,(DECK-thick)/2)}
 for(const e of [deck.x0+.02,deck.x1-.02])put(dark,plank(dw,.038,.12,next()),e,(deck.y0+deck.y1)/2,DECK-thick-.06,0,Math.PI/2)
 const light=timber(3),old=timber(8);old.color.set(0x7d6a57)
 for(const [l,m] of [[list,light],[dark,old]]){const o=new T.Mesh(mergeGeometries(l),m);o.castShadow=o.receiveShadow=true;g.add(o)}
 g.userData.mats=[light,old]
 return g
}
// Lettering on the slab, worn as paint on concrete is.
export function lettering(name){
 const g=new T.Group,m=(text,w,x,y,turn)=>{
  const t=picture(1024,256,(q,W,H)=>{q.fillStyle='#fff';q.textAlign='center';q.textBaseline='middle';let s=190;do{q.font='800 '+(s-=6)+'px Arial, "Yu Gothic UI", Meiryo, sans-serif'}while(q.measureText(text).width>W*.94);q.fillText(text,W/2,H/2+6)
   const r=random(text.length*77+text.charCodeAt(0));q.globalCompositeOperation='destination-out';for(let i=0;i<5200;i++){q.globalAlpha=r()*.65;q.beginPath();q.arc(r()*W,r()*H,r()**3*7+.6,0,7);q.fill()}})
  const o=new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshStandardMaterial({map:t,color:0xe9e6da,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));o.position.set(x,y,.0015);o.rotation.z=turn;o.receiveShadow=true;g.add(o)}
 lanes.forEach((k,i)=>m(name(k),1.35,LANE.x0-.32,LANE.y0+(i+.5)*LANE.width,-Math.PI/2))
 for(const r of ramps)m(r.angle+'°',.9,PAD.x0+.24,r.y,Math.PI/2)
 m(name('bumps'),1.1,PAD.x0+.24,(bumps.y0+bumps.y1)/2,Math.PI/2);m(name('dune'),1.1,PAD.x0+.24,4.1,Math.PI/2)
 const line=(w,h,x,y)=>{const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:0xd9b21c,roughness:.75,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));o.position.set(x,y,.001);o.receiveShadow=true;g.add(o)}
 line(.05,12,LANE.x0-.72,0)
 return g
}
// Weather mast: cups that turn with the wind and a sock that shows where it goes.
export function mast(){
 const g=new T.Group,pole=new T.MeshStandardMaterial({color:0xc9ccce,metalness:.9,roughness:.35}),white=new T.MeshStandardMaterial({color:0xe8e8e4,roughness:.5}),black=new T.MeshStandardMaterial({color:0x17181a,roughness:.5})
 const add=(geo,m,x,y,z,parent=g)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 const up=geo=>geo.rotateX(Math.PI/2)
 add(up(new T.CylinderGeometry(.022,.026,3,20)),pole,0,0,1.5);add(up(new T.CylinderGeometry(.09,.1,.03,28)),pole,0,0,.015)
 add(new T.BoxGeometry(.7,.025,.025),pole,.05,0,2.55)
 const cups=new T.Group;cups.position.set(.36,0,2.64);g.add(cups);add(up(new T.CylinderGeometry(.012,.018,.09,16)),black,.36,0,2.59)
 for(let i=0;i<3;i++){const a=i*2.0944,c=new T.Group;c.rotation.z=a;cups.add(c);const b=add(new T.CylinderGeometry(.0035,.0035,.11,8),pole,.055,0,0,c);b.rotation.z=Math.PI/2;const q=add(new T.SphereGeometry(.03,20,12,0,Math.PI),black,.115,0,0,c);q.material=black.clone();q.material.side=T.DoubleSide}
 // Louvred screen around the thermometer, and the logger box.
 for(let i=0;i<7;i++)add(up(new T.CylinderGeometry(.052,.062,.008,28)),white,-.28,0,2.40+i*.02);add(up(new T.CylinderGeometry(.05,.05,.012,28)),white,-.28,0,2.55)
 add(new T.BoxGeometry(.2,.12,.28),white,0,-.09,1.35);add(new T.BoxGeometry(.012,.004,.05),black,.07,-.152,1.35)
 const panel=add(new T.BoxGeometry(.34,.24,.012),new T.MeshPhysicalMaterial({color:0x0a1226,roughness:.12,clearcoat:1}),0,-.16,1.75);panel.rotation.x=.75
 const sock=new T.Group;sock.position.z=3.02;g.add(sock)
 const ring=new T.TorusGeometry(.1,.005,8,32);ring.rotateY(Math.PI/2);add(ring,pole,.06,0,0,sock)
 const cloth=picture(512,64,(q,w,h)=>{for(let i=0;i<5;i++){q.fillStyle=i%2?'#f1eee6':'#ef5a12';q.fillRect(i*w/5,0,w/5+1,h)}q.fillStyle='#0001';for(let i=0;i<w;i+=3)q.fillRect(i,0,1,h)})
 const n=24,s=28,p=new Float32Array((n+1)*(s+1)*3),uv=[],idx=[]
 for(let i=0;i<=n;i++)for(let k=0;k<=s;k++){uv.push(i/n,k/s);if(i<n&&k<s){const a=i*(s+1)+k;idx.push(a,a+s+1,a+1,a+1,a+s+1,a+s+2)}}
 const tube=new T.BufferGeometry;tube.setAttribute('position',new T.BufferAttribute(p,3));tube.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tube.setIndex(idx)
 const flag=new T.Mesh(tube,new T.MeshStandardMaterial({map:cloth,side:T.DoubleSide,roughness:.85}));flag.castShadow=true;flag.frustumCulled=false;sock.add(flag)
 let lift=0,face=0
 g.position.set(-1.6,6.75,0)
 g.userData={turn(wind,dt,t){
  const v=Math.hypot(wind[0],wind[1]);cups.rotation.z-=v*2.6*dt // the cups run at about a third of the wind
  if(v>.05){const a=Math.atan2(wind[1],wind[0]);face+=Math.atan2(Math.sin(a-face),Math.cos(a-face))*Math.min(1,dt*2.5)}
  sock.rotation.z=face
  // Weight of the cloth against the wind: level from about 8 m/s.
  const want=Math.atan2(v*v,14);lift+=(want-lift)*Math.min(1,dt*2)
  let x=.06,z=0
  for(let i=0;i<=n;i++){
   const q=i/n,a=-(Math.PI/2-lift)*Math.min(1,q*2.4)+.10*Math.sin(t*(3+v*.7)-q*6)*q*Math.min(1,v*.3),r=(.1-.045*q)*(1-.35*(1-Math.min(1,v/5))*Math.min(1,q*3)),c=Math.cos(a),o=Math.sin(a)
   for(let k=0;k<=s;k++){const b=k/s*6.2831853,y=Math.cos(b)*r,e=Math.sin(b)*r*(1+.06*Math.sin(b*4+t*9+i)*Math.min(1,v*.2));p.set([x-o*e,y,z+c*e],(i*(s+1)+k)*3)}
   x+=c*.62/n;z+=o*.62/n}
  tube.attributes.position.needsUpdate=true;tube.computeVertexNormals()}}
 return g
}
// Falling water or snow in a box that goes with the eye.
export function falling(){
 const box=[9,9,6],N=9000,r=random(6),make=(verts,n)=>{const g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(verts,3));const a=new Float32Array(n*4);for(let i=0;i<a.length;i++)a[i]=r();g.setAttribute('seed',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;return g}
 const u={eye:{value:V(0,0,0)},time:air.time,wind:{value:new T.Vector2},light:{value:1}}
 const quad=[-1,0,0,1,0,0,1,1,0,-1,0,0,1,1,0,-1,1,0],wrap=`vec3 B=vec3(${box.map(f)});vec3 fall(float s,vec2 d){vec3 p=seed.xyz*B+vec3(wind*.6+d,-s)*time;return eye+mod(p-eye,B)-.5*B;}`
 const rain=new T.Mesh(make(quad,N),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:u,
  vertexShader:`attribute vec4 seed;uniform vec3 eye;uniform vec2 wind;uniform float time;varying vec2 q;varying float a;${wrap}
   void main(){vec3 v=vec3(wind*.6,-(6.5+2.*seed.w)),p=fall(-v.z,vec2(0.)),d=normalize(v),s=normalize(cross(d,eye-p));float far=distance(eye,p);q=position.xy;a=smoothstep(.35,1.2,far)*(1.-smoothstep(3.,4.4,far));
   gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.x*(.0009+far*.00035)-d*position.y*.13,1.);}`,
  fragmentShader:'varying vec2 q;varying float a;uniform float light;void main(){gl_FragColor=vec4(vec3(.62,.68,.75)*light,a*.30*(1.-q.x*q.x)*sin(q.y*3.1416));}'}))
 const snow=new T.Mesh(make([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0],7000),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,
  vertexShader:`attribute vec4 seed;uniform vec3 eye;uniform vec2 wind;uniform float time;varying vec2 q;varying float a;${wrap}
   void main(){vec3 p=fall(.8+.5*seed.w,vec2(0.));p.xy+=.12*vec2(sin(time*1.3+seed.w*40.),cos(time*1.1+seed.x*40.));vec4 c=viewMatrix*vec4(p,1.);q=position.xy;a=smoothstep(.3,.9,-c.z)*(1.-smoothstep(3.2,4.4,-c.z));c.xy+=position.xy*(.0028+.0035*seed.w);gl_Position=projectionMatrix*c;}`,
  fragmentShader:'varying vec2 q;varying float a;uniform float light;void main(){float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(vec3(.93,.95,1.)*light,a*(1.-d)*.95);}'}))
 for(const o of [rain,snow]){o.frustumCulled=false;o.visible=false;o.renderOrder=5}
 return {rain,snow,uniforms:u}
}
