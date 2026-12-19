// Renderer. Draws the simulation state and decides nothing. Light comes from where the world layer
// puts the Sun and Earth: one hard directional source, sunlit ground as the only fill, a black sky.
import * as T from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
import {geometry,box as B,cyl as C,group,rod,mix} from './mesh.mjs'
import * as H from './hardware.mjs'
import {ground,clamp,cell,G,WARP,track,HOME,BAY,ROVER,PLANT} from './sim.mjs'
import {EARTH_DIR,SUN_RADIUS,SOIL,MOON} from './physics.mjs'
const pi=Math.PI,V=(...p)=>new T.Vector3(...p),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
// Metalness, roughness and self-emission by paint code. Bare metal reflects the ground and the black sky.
const SURF={e4e7e9:[0,.55,0],a3acb8:[1,.36,0],'586574':[.85,.48,0],'242d38':[.3,.7,0],'111922':[0,.9,0],
 ffa128:[1,.3,0],de511b:[0,.5,0],ffd779:[1,.32,0],'74faff':[0,.3,1],'377c94':[0,.5,0],'4de3af':[0,.4,1],
 b77943:[1,.36,0],'194388':[.55,.14,0],'265098':[.55,.14,0],c9cfd3:[.9,.4,0],'8a949d':[1,.4,0],'384351':[.6,.5,0],'454e56':[.8,.5,0]}
function pack(fn){
 const arr=geometry(fn),n=arr.length/2,p=new Float32Array(n),c=new Float32Array(n),s=new Float32Array(n)
 for(let i=0;i<n;i+=3){
  const hex=((Math.round(arr[2*i+3]*255)<<16)|(Math.round(arr[2*i+4]*255)<<8)|Math.round(arr[2*i+5]*255)).toString(16).padStart(6,'0')
  const m=SURF[hex]||[0,.6,0]
  for(let j=0;j<3;j++){p[i+j]=arr[2*i+j];c[i+j]=arr[2*i+j+3]**2.17;s[i+j]=m[j]}
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3))
 g.setAttribute('surf',new T.BufferAttribute(s,3));g.computeVertexNormals();return g
}
function label(str,size=74,color='#151f28'){
 const c=document.createElement('canvas');c.width=1024;c.height=144
 let x=c.getContext('2d');x.fillStyle=color;x.textAlign='center';x.font='bold '+size+'px Arial';x.fillText(str,512,104)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.Mesh(new T.PlaneGeometry(2.23,.32),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.6}))
}
function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=64
 const q=c.getContext('2d'),g=q.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffff77');g.addColorStop(.45,'#ffffff19');g.addColorStop(1,'#ffffff00')
 q.fillStyle=g;q.fillRect(0,0,64,64);return new T.CanvasTexture(c)
}
// Regolith does not shade like a matte ball. Lunar-Lambert (Lommel-Seeliger plus a Lambert part) keeps
// low-Sun ground bright, and the shadow-hiding surge brightens the spot opposite the Sun.
const LUNAR=`float mu=saturate(dot(geometryNormal,geometryViewDir));
 float cg=clamp(dot(directLight.direction,geometryViewDir),-1.,1.);
 float moon=min(3.,(1.5/(dotNL+mu+.02)+.25)*(1.+.55/(1.+sqrt((1.-cg)/(1.+cg+1e-4))/.055)));
 reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ) * moon;`
const lunar=src=>src.replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',LUNAR))
const BOX=[-11.5,-12.5,24,12] // world rectangle covered by the track canvas
function landscape(s,rnd){
 const put=(o,x,y,z)=>{s.add(o);return loc(o,x,y,z)}
 const load=(name,srgb)=>{const t=new T.TextureLoader().load(name);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5.5,5.5);t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t}
 const N=313
 let g=new T.PlaneGeometry(140,140,N-1,N-1),p=g.attributes.position,base=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i)
  // Concentrate vertices in the playable basin.
  x*=.28+.72*(x/70)**4;y*=.28+.72*(y/70)**4
  let d=Math.hypot(x,y),h=ground(x,y)+clamp((d-17)/30)*(.8+Math.cos(.19*x)*Math.sin(y*.21)*1.1+Math.sin(.09*x-.13*y)*1.5+rnd()*.06)
  base[i]=h-.012;p.setXYZ(i,x,y,base[i]);g.attributes.uv.setXY(i,x/140+.5,y/140+.5)
 }
 g.computeVertexNormals()
 // Wheel ruts and dug soil are painted into a canvas that the ground shader reads as darkening and relief.
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512
 const ink=canvas.getContext('2d');ink.fillStyle='#000';ink.fillRect(0,0,1024,512);ink.lineCap='round'
 const marks=new T.CanvasTexture(canvas);marks.generateMipmaps=false;marks.minFilter=T.LinearFilter
 const groundMat=new T.MeshStandardMaterial({map:load('regolith.jpg',true),normalMap:load('relief.jpg'),roughness:1,metalness:0})
 groundMat.color.setRGB(.238,.228,.214) // times the 0.58 mean of the map: normal albedo 0.13
 groundMat.onBeforeCompile=sh=>{
  sh.uniforms.uTrack={value:marks};sh.uniforms.uBox={value:new T.Vector4(BOX[0],BOX[1],1/BOX[2],1/BOX[3])}
  sh.vertexShader='varying vec3 vWorld;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
  sh.fragmentShader='varying vec3 vWorld;uniform sampler2D uTrack;uniform vec4 uBox;\n'+lunar(sh.fragmentShader)
   .replace('#include <map_fragment>',`vec4 sampledDiffuseColor=texture2D(map,vMapUv);
    float fine=texture2D(map,vMapUv*9.7+.37).g;
    vec2 tuv=(vWorld.xy-uBox.xy)*uBox.zw;
    float tr=texture2D(uTrack,tuv).r;
    diffuseColor.rgb*=sampledDiffuseColor.rgb*mix(1.,fine/.58,.55)*(1.-.3*tr);`)
   .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
    vec3 mapD=texture2D(normalMap,vNormalMapUv*9.7+.37).xyz*2.-1.;
    vec2 tg=vec2(texture2D(uTrack,tuv+vec2(1./1024.,0.)).r,texture2D(uTrack,tuv+vec2(0.,1./512.)).r)-tr;
    mapN=normalize(vec3(mapN.xy+mapD.xy*.6+tg*1.5,mapN.z));`))
 }
 const terrain=put(new T.Mesh(g,groundMat));terrain.receiveShadow=terrain.castShadow=true
 // Excavated bowls. Each site loses 0.15 m over 2.5 m² when empty; the ground mesh is reshaped to match.
 const pits=new Map()
 const height=i=>{
  let h=base[i];const x=p.getX(i),y=p.getY(i)
  for(const a of pits.values()){const q=((x-a.x)**2+(y-a.y)**2)/.81;if(q<2.2)h+=a.f*(.035*Math.exp(-((q-1.2)**2)*14)-.2*Math.max(0,1-q)**1.2)}
  return h
 }
 function dig(id,x,y,f){
  let a=pits.get(id)
  if(!a){a={x,y,f:0,list:[]};pits.set(id,a);for(let i=0;i<p.count;i++)if((p.getX(i)-x)**2+(p.getY(i)-y)**2<2.4)a.list.push(i)}
  if(Math.abs(f-a.f)<.04&&f<1)return
  a.f=f
  for(const i of a.list)p.setZ(i,height(i))
  const n=g.attributes.normal,at=(i,k)=>k===0?p.getX(i):k===1?p.getY(i):p.getZ(i)
  for(const i of a.list){
   const l=i-1,r=i+1,u=i-N,d=i+N
   const ax=at(r,0)-at(l,0),ay=at(r,1)-at(l,1),az=at(r,2)-at(l,2),bx=at(u,0)-at(d,0),by=at(u,1)-at(d,1),bz=at(u,2)-at(d,2)
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,len=Math.hypot(nx,ny,nz)||1
   n.setXYZ(i,nx/len,ny/len,nz/len)
  }
  p.needsUpdate=n.needsUpdate=true
 }
 const noise=()=>rnd()*2-1
 const rockMat=new T.MeshStandardMaterial({roughness:.95,flatShading:true});rockMat.onBeforeCompile=sh=>{sh.fragmentShader=lunar(sh.fragmentShader)}
 const rg=new T.DodecahedronGeometry(1,0),rocks=put(new T.InstancedMesh(rg,rockMat,1900))
 rocks.castShadow=rocks.receiveShadow=true
 for(let j=0;j<rocks.count;j++){
  let x=noise()*21-1,y=noise()*19,d=Math.hypot(x,y),r=.011+Math.pow(rnd(),5)*(.046+clamp((d-5)/10)*.51)
  if(y>-3&&y<2&&x<2&&x>-9)r*=.23
  let a=loc(new T.Object3D(),x,y,ground(x,y)-r*.195-.01)
  a.rotation.set(noise()*.45,noise()*.3,j*1.63);a.scale.set(r*(.7+rnd()),r,r*(.45+rnd()*.7));a.updateMatrix()
  rocks.setMatrixAt(j,a.matrix);let c=.1+rnd()*.12;rocks.setColorAt(j,new T.Color(c*1.02,c,c*.95))
 }
 let pos=[]
 for(let i=0;i<2500;i++){let a=rnd()*pi*2,t=Math.asin(rnd());pos.push(160*Math.sin(a)*Math.cos(t),160*Math.cos(a)*Math.cos(t),160*Math.sin(t))}
 const stars=put(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)),new T.PointsMaterial({color:0xb9c4d0,opacity:0,transparent:true,size:1.1,sizeAttenuation:false,depthWrite:false})))
 // Earth at its true place and size: 66.5° up in the west, 1.9° across, phase set by the same Sun.
 const earth=new T.Mesh(new T.SphereGeometry(150*Math.tan(.95*pi/180),64,48),new T.ShaderMaterial({
 uniforms:{uSun:{value:V(1,0,0)},uGain:{value:1}},
 vertexShader:'varying vec3 p;varying vec3 n;varying vec3 e; void main(){p=normal;n=normalize(mat3(modelMatrix)*normal);e=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;varying vec3 n;varying vec3 e;uniform vec3 uSun;uniform float uGain;
 float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec3 p){vec3 a=floor(p),d=fract(p);d=d*d*(3.-2.*d);
 return mix(mix(mix(h(a),h(a+vec3(1,0,0)),d.x),mix(h(a+vec3(0,1,0)),h(a+vec3(1,1,0)),d.x),d.y),mix(mix(h(a+vec3(0,0,1)),h(a+vec3(1,0,1)),d.x),mix(h(a+vec3(0,1,1)),h(a+1.),d.x),d.y),d.z);}
 float f(vec3 x){float a=0.,b=.52;for(int i=0;i<7;i++){a+=b*noise(x);x=x*2.1+4.1;b*=.52;}return a;}
 void main(){float sun=smoothstep(-.06,.35,dot(n,uSun));
 float land=smoothstep(.53,.56,f(p*4.4));float cloud=smoothstep(.42,.70,f(p*vec3(7.,7.,14.)+f(p*4.)*3.6));
 vec3 col=mix(vec3(.021,.16,.34),vec3(.16,.26,.26),land);
 col=mix(col,vec3(.98),cloud)+pow(1.-max(e.z,0.),2.)*vec3(.35,.62,1.);gl_FragColor=vec4(col*sun*uGain,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 put(earth,EARTH_DIR[0]*150,EARTH_DIR[1]*150,EARTH_DIR[2]*150)
 return {terrain,earth,rocks,stars,dig,ink,marks}
}
// Grain that grows with sensor gain, and a little lens falloff.
const Film={uniforms:{tDiffuse:{value:null},uTime:{value:0},uGrain:{value:.012}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform float uTime,uGrain;varying vec2 vUv;
 float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 d=vUv-.5;
 c.rgb*=1.-.34*dot(d,d);c.rgb+=(h(gl_FragCoord.xy+fract(uTime)*311.)-.5)*uGrain;gl_FragColor=c;}`}
export function view(canvas){
 let seed=554;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,.047,264)
 cam.up.set(0,0,1);scene.background=new T.Color(0)
 const {terrain,earth,rocks,stars,dig,ink,marks}=landscape(scene,rnd)
 // What polished metal sees: bright ground below, nothing above.
 {const env=new T.Scene();env.add(new T.Mesh(new T.SphereGeometry(5,32,16),new T.ShaderMaterial({side:T.BackSide,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){gl_FragColor=vec4(vec3(smoothstep(.04,-.1,normalize(d).z)),1.);}'})))
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(env,.02).texture;pm.dispose()}
 const sun=new T.DirectionalLight(0xfff6ea,1);sun.target.position.set(-1,-2,0)
 sun.castShadow=true;sun.shadow.mapSize.set(4096,4096)
 Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:120})
 sun.shadow.bias=-.00018;sun.shadow.normalBias=.022;sun.shadow.radius=1.3
 const bounce=new T.HemisphereLight(0x000000,0xfff3e6,0),scatter=new T.AmbientLight(0xfff3e6,0)
 const shine=new T.DirectionalLight(0x9fc2ff,0);shine.position.set(...EARTH_DIR)
 scene.add(sun,sun.target,bounce,scatter,shine)
 const glowMap=glowTexture(),halos=[]
 const halo=(color,size,gain=1)=>{let s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.scale.setScalar(size);halos.push([s,gain]);return s}
 const disc=new T.Mesh(new T.CircleGeometry(150*Math.tan(SUN_RADIUS),40),new T.MeshBasicMaterial({color:new T.Color(60,57,50),fog:false}))
 const glare=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xfff2dc,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.5}));glare.scale.setScalar(26)
 scene.add(disc,glare)
 const uGlow={value:1}
 const metal=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 metal.onBeforeCompile=sh=>{
  sh.uniforms.uGlow=uGlow
  sh.vertexShader='attribute vec3 surf;varying vec3 vSurf;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSurf=surf;')
  sh.fragmentShader='varying vec3 vSurf;uniform float uGlow;\n'+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vSurf.y;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vSurf.x;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vSurf.z*uGlow;')
 }
 const soil=new T.MeshStandardMaterial({color:new T.Color(.14,.134,.126),roughness:1});soil.onBeforeCompile=sh=>{sh.fragmentShader=lunar(sh.fragmentShader)}
 const add=(p,o,...v)=>{p.add(o);return loc(o,...v)}
 const group3=(p,...v)=>add(p,new T.Group(),...v)
 const mesh=(p,g,...v)=>{let o=add(p,new T.Mesh(g,metal),...v);o.castShadow=o.receiveShadow=true;return o}
 const make=(p,fn,...v)=>mesh(p,pack(fn),...v)
 const replace=(o,fn)=>{o.geometry.dispose();o.geometry=pack(fn)}
 let pivot=group3(scene),deck=group3(pivot,4.76,0,-1.61),base=group3(deck,4,0,0)
 make(base,H.ship)
 let decal=add(base,label('L U N A R     /     0 1',103),-4.83,-1.492,1.642)
 decal.rotation.x=pi/2;decal.scale.set(.9,1.15,1)
 let doors=[-1,1].map(i=>make(base,()=>H.hatch(i),-1.985,0,3.1))
 for(let i=0;i<2;i++)make(doors[i],()=>H.nose(i?1:-1),1.79,0,0)
 // Lamps on the lander. Too weak to matter in sunlight, the only local light at night.
 const work=add(base,new T.PointLight(0x7ceeff,0,4,2),-2.31,-.1,2.05)
 const flood=add(base,new T.SpotLight(0xfff0dc,0,26,.95,.55,2),-3.4,-1.5,3.05)
 add(base,flood.target,-1.6,-6.5,0);flood.castShadow=true;flood.shadow.mapSize.set(1024,1024);flood.shadow.bias=-.0004
 Object.assign(flood.shadow.camera,{near:.5,far:26})
 const mast=add(base,new T.PointLight(0xfff0dc,0,22,2),.2,0,3.35)
 add(base,halo(0xfff0dc,.5,.7),-3.4,-1.52,3.05);add(base,halo(0xfff0dc,.5,.7),.2,0,3.35)
 const flames=[]
 const fire=(x,y,z,side)=>{
  let o=group3(base,x,y,z)
  for(let j=0;j<3;j++){
   add(o,new T.Mesh(new T.ConeGeometry(.235-j*.069,1,12,1,true),new T.MeshBasicMaterial({color:[0x447bff,0x5deaff,0xffffff][j],side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,opacity:.28+j*.17,depthWrite:false})),0,.5,0)
  }
  o.rotation.z=side?0:pi/2
  if(side)o.rotation.x=-pi/2
  add(o,halo(0x72cfff,1.7,3))
  flames.push({o,side})
 }
 for(let j=0;j<6;j++)fire(-8.74,.76*Math.cos(j*pi/3),1.61+.76*Math.sin(j*pi/3),0)
 for(let y of [-.73,.73])fire(-1.38,y,.43,1)
 const lattice=group3(base),boxes=new Map(),tileGeom=new T.BoxGeometry(.975,.975,1)
 const tileMat=new T.MeshBasicMaterial({visible:false})
 const cargo=pack(H.cargo),tire=pack(H.tire),vehicle=pack(H.roverBody),wingGeom=pack(H.wing)
 const heapGeom=new T.SphereGeometry(.27,14,8,0,pi*2,0,pi/2);heapGeom.rotateX(pi/2)
 const stakeGeom=pack(()=>{C(0,0,.3,.011,.6,'a3acb8',6);B(.085,0,.545,.15,.006,.095,'de511b');C(0,0,.61,.02,.02,'74faff',8)})
 const utility=make(base,()=>{}),beacon=add(base,halo(0x46edff,.9),-2.7,-1.96,1.02)
 const workers=[0,1].map(i=>{let a=group3(base);make(a,()=>H.carriage(i));return a})
 const armMesh=make(base,()=>{}),spark=add(base,halo(0xfff0c8,.9,4))
 // The part in the furnace is full size from the first layer. A clip plane at the sinter line reveals it.
 const layer=new T.Plane(V(0,0,-1),0),printMat=metal.clone()
 printMat.onBeforeCompile=metal.onBeforeCompile;printMat.clippingPlanes=[layer];renderer.localClippingEnabled=true
 const material=make(base,()=>{}),carrier=make(base,()=>{});material.material=printMat
 let shown='',carried='',door=1
 const shut=make(base,H.shutter,BAY.x,-2.9,1.42)
 // Point at fraction s of the way along a polyline, by length.
 const via=(pts,s)=>{
  const at=[0];for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]))
  const u=clamp(s)*at[at.length-1];let k=1;while(k<pts.length-1&&at[k]<u)k++
  return mix(pts[k-1],pts[k],smooth((u-at[k-1])/(at[k]-at[k-1]||1)))
 }
 const highlight=add(base,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0xffc554,depthTest:false,transparent:true,opacity:.98})))
 const ghost=add(base,new T.Mesh(tileGeom,new T.MeshBasicMaterial({color:0x51ffd6,opacity:.135,transparent:true,depthWrite:false})))
 const outline=add(ghost,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0x73ffe7,transparent:true,opacity:.92})))
 const fleet=[],stakes=new Map(),wings=new Map(),picks=new Map(),pickGeom=new T.CircleGeometry(.95,16)
 const shiplet=make(scene,()=>{
  C(0,0,.56,.58,1.06,'c9cfd3',16);C(0,0,.68,.598,.13,'de511b',16)
  C(0,0,1.18,.47,.25,'8a949d',12);C(0,0,1.36,.31,.16,'384351',12)
  for(let i of [-1,1])for(let k of [-1,1])rod([.66*i,.66*k,0],[.31*i,.31*k,.59],.051,'454e56')
 })
 add(shiplet,halo(0x70dfff,2,3),0,0,-.1)
 let streak=add(scene,new T.Mesh(new T.CylinderGeometry(.03,.03,1,6),new T.MeshBasicMaterial({color:new T.Color(6,7,9),transparent:true,blending:T.AdditiveBlending,depthWrite:false})))
 add(streak,halo(0x8cddff,2.4,4))
 let beltBoxes=[],pulse=add(base,halo(0xffc25c,1,2))
 // Dust is thrown, not blown: with no air each grain flies a parabola under 1.62 m/s² and stops where it lands.
 const DUST=1600,dustG=new T.BufferGeometry(),pt=new Float32Array(DUST*3).fill(-99),vel=new Float32Array(DUST*3)
 dustG.setAttribute('position',new T.BufferAttribute(pt,3))
 const dust=add(scene,new T.Points(dustG,new T.PointsMaterial({size:.045,color:0x8a8378,transparent:true,opacity:.75,depthWrite:false})))
 dust.frustumCulled=false
 let grain=0
 const throwDust=(x,y,z,vx,vy,vz)=>{const i=grain*3;grain=(grain+1)%DUST;pt[i]=x;pt[i+1]=y;pt[i+2]=z;vel[i]=vx;vel[i+1]=vy;vel[i+2]=vz}
 const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}))
 const bloom=new UnrealBloomPass(new T.Vector2(4,4),.18,.5,1.4),film=new ShaderPass(Film)
 composer.addPass(new RenderPass(scene,cam));composer.addPass(bloom);composer.addPass(new OutputPass());composer.addPass(film)
 let prev='',W=0,Ht=0,Q,old='',cameraPos=null,aim=null,expo=10,lastT=-1,lastIntro=0,clockT=0
 let ray=new T.Raycaster()
 const project=vec=>{let v=vec.clone().project(cam);return [(v.x+1)*W/2,(1-v.y)*Ht/2,v.z<1&&v.z>-1]}
 const post=(x,y,z)=>project(base.localToWorld(V(x,y,z)))
 const inkXY=(x,y)=>[(x-BOX[0])/BOX[2]*1024,(1-(y-BOX[1])/BOX[3])*512]
 function draw(w,u,dt){
  let t=u.intro,land=t>=9,j=w.jobs[0],clock=w.t,aspect=innerWidth/innerHeight
  if(W!==innerWidth||Ht!==innerHeight||Q!==u.lite){
   W=innerWidth;Ht=innerHeight;Q=u.lite
   const ratio=Q?.73:Math.min(1.8,devicePixelRatio,Math.sqrt(2800000/(W*Ht)))
   renderer.setPixelRatio(ratio);renderer.setSize(W,Ht,false);composer.setPixelRatio(ratio);composer.setSize(W,Ht)
   cam.aspect=aspect;renderer.shadowMap.enabled=!Q
   rocks.visible=!Q;metal.needsUpdate=soil.needsUpdate=true;terrain.material.needsUpdate=rocks.material.needsUpdate=true
  }
  // Light. Intensities keep their physical ratios (Sun 1, full earthshine 1.2e-4) and one exposure scales them all.
  const s=w.sun,up=clamp(s.z),day=s.vis*(.5+.5*up)
  expo+=(4.5/(day+1.19e-4*s.earth+4e-4)-expo)*(1-Math.exp(-dt*(lastT<0?99:1.6)))
  sun.intensity=s.vis*expo;sun.position.set(-1+s.x*60,-2+s.y*60,Math.max(s.z,.02)*60);sun.castShadow=s.vis>0
  bounce.intensity=s.vis*up*SOIL.albedo*expo;scatter.intensity=.02*s.vis*(.2+up)*expo
  shine.intensity=1.19e-4*s.earth*expo
  scene.environmentIntensity=Math.min(2.5,(s.vis*up*SOIL.albedo/pi+2e-5*s.earth)*expo+.0004*expo)
  const lamp=2.5e-3*expo;flood.intensity=lamp*2;mast.intensity=lamp*.5;uGlow.value=clamp(expo*.01,.05,2.4)
  for(const [h,gain] of halos)h.material.opacity=clamp(expo*.0015*gain,.02,1)
  stars.material.opacity=.85*clamp((expo-500)/5000)
  earth.material.uniforms.uSun.value.set(s.x,s.y,s.z);earth.material.uniforms.uGain.value=Math.min(expo,90)*.3
  earth.rotation.y=w.t*WARP/86164*2*pi
  disc.visible=glare.visible=s.vis>0&&s.z>-.03
  disc.position.set(s.x,s.y,s.z).multiplyScalar(150).add(cam.position);disc.lookAt(cam.position)
  glare.position.copy(disc.position);glare.material.opacity=.42*s.vis
  film.uniforms.uTime.value=clockT+=dt;film.uniforms.uGrain.value=.01+.035*clamp(expo/9000)
  // Scripted vertical landing, damped rotation around the tail, then deployment.
  const turn=smooth((t-3.1)/4.25),open=smooth((t-7.15)/1.85)
  const ang=(1-turn)*pi/2
  pivot.rotation.y=-ang
  pivot.position.set(-8.76+Math.sin(ang)*1.5,0,1.61*Math.cos(ang)+.065*Math.sin(ang)+8.6*(1-smooth(t/3.12)))
  deck.rotation.set(w.roll,w.pitch,0);doors.forEach((d,i)=>d.rotation.x=(i?1:-1)*open*1.46)
  for(let {o,side} of flames){
   o.visible=side?t>3.06&&t<7.22:t<3.01
   if(o.visible)o.scale.y=(side?2.1:3.3)*(.85+.15*Math.sin(t*87))*(side?Math.sin(pi*turn):1-smooth((t-2.1)/.98))
  }
  const sig=w.rev+'|'+w.cells.map(c=>c.id+':'+c.k).join(',')
  if(sig!==prev){
   prev=sig;lattice.clear();boxes.clear()
   replace(utility,()=>{
    for(let c of w.cells)group([c.x,c.y,c.z],0,()=>{H.frame(c.h,c);if(c.k)H.plant(c.k)})
   })
   for(let c of w.cells){
    let o=add(lattice,new T.Mesh(tileGeom,tileMat),c.x,c.y,c.z-c.h/2)
    o.scale.z=c.h;o.userData.id=c.id;boxes.set(c.id,o)
   }
   for(let [id,o] of wings)if(cell(w,id)?.k!=='solar'){o.removeFromParent();wings.delete(id)}
   for(let c of w.cells)if(c.k==='solar'&&!wings.has(c.id))wings.set(c.id,mesh(base,wingGeom,c.x,c.y,c.z+1.94))
  }
  // Arrays face the Sun while any of the disc is up, then park flat.
  if(wings.size){
   const n=s.vis>0?V(s.x,s.y,Math.max(s.z,0)).normalize():V(0,0,1),x=V(-n.y,n.x,0)
   if(x.lengthSq()<1e-6)x.set(0,1,0);x.normalize()
   const m=new T.Matrix4().makeBasis(x,n.clone().cross(x),n)
   for(const o of wings.values())o.quaternion.setFromRotationMatrix(m)
  }
  let sel=cell(w,u.sel)||w.cells[0]
  highlight.visible=ghost.visible=land&&u.mode==='build'
  if(highlight.visible){
   loc(highlight,sel.x,sel.y,sel.z-sel.h/2);highlight.scale.set(1.04,1.04,sel.h+.045)
   const q=u.preview,d=q?.dest
   if(!d||j&&u.sel===j.id)ghost.visible=false
   else{
    loc(ghost,d.x,d.y,d.z+(q.k?.389:-d.h/2))
    ghost.scale.set(.976,.976,q.k?.75:d.h)
    ghost.material.color.set(q.err&&q.err!=='stock'?0xff5641:0x28ffcc);outline.material.color.copy(ghost.material.color)
   }
  }
  const BED=1.376,part=q=>(q.k||'')+q.h
  let print=w.jobs.find(job=>job.p<1)
  work.intensity=(print?3+Math.sin(clock*30):1)*lamp
  spark.visible=material.visible=!!print
  if(print){
   if(shown!==part(print)){shown=part(print);replace(material,()=>print.k?H.plant(print.k):H.frame(print.h))}
   const top=print.k?.78:print.h
   loc(material,-2.7,0,BED+(print.k?0:print.h));layer.constant=BED+top*print.p
   loc(spark,-2.7+.42*Math.sin(24*clock),.4*Math.sin(7.3*clock),BED+top*print.p+.02)
  }
  carrier.visible=!!j&&j.p>=1&&!j.fixed
  let arm=[]
  workers.forEach((o,i)=>{
   let side=i===0?-1:1,v=[-1.23,side*HOME,1.19]
   o.visible=t>6.9
   let job=w.jobs.find(k=>k.who===i),held=false
   o.rotation.set(0,0,0)
   const rest=()=>[v[0]+.3*Math.cos(o.rotation.z),v[1]+.3*Math.sin(o.rotation.z),v[2]+.62]
   let p=rest()
   // Gripper point above the bed for the part this builder waits for.
   const pick=q=>[-2.7,0,BED+(q.k?.77:q.h+.069)]
   if(job===j&&j&&j.p>=1){
    const d=j.dest,path=track(w,j),at=[0]
    for(let k=1;k<path.length;k++)at.push(at[k-1]+Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1],path[k][2]-path[k-1][2]))
    let k=1;while(k<path.length-1&&at[k]<j.s)k++
    const f=clamp((j.s-at[k-1])/(at[k]-at[k-1]||1))
    v=mix(path[k-1],path[k],f);o.rotation.z=j.a
    if(Math.abs(path[k][2]-path[k-1][2])>.02){
     // Swing onto the outside face of the column for the climb.
     let climb=smooth(f*4)*smooth((1-f)*4)
     v[0]+=.61*climb
     o.rotation.y=pi/2*climb
    }
    // The part rides at full size above the carriage, then the arm sets it down at arm speed.
    const high=[v[0],v[1],v[2]+(j.k?1.39:.69+j.h)],to=[d.x,d.y,d.z+(j.k?.78:.075)]
    held=!j.fixed
    // Lift straight up out of the furnace, clear both carriages, then swing over the deck.
    const from=pick(j)
    if(j.phase==='grip')p=via([from,[from[0],from[1],high[2]],[-1.6,0,high[2]],high],j.q/PLANT.grip)
    else if(j.phase==='out')p=high
    else if(j.phase==='lock')p=j.q<PLANT.place+.2?via([high,[to[0],to[1],high[2]],to],j.q/(PLANT.place-.4)):mix(to,rest(),smooth((j.q-PLANT.place-.2)/(PLANT.release-PLANT.place-.3)))
    if(held){
     if(carried!==part(j)){carried=part(j);replace(carrier,()=>j.k?H.plant(j.k):H.frame(j.h))}
     loc(carrier,p[0],p[1],p[2]-(j.k?.77:.069))
    }
   }else if(job&&job.p<1)p=mix(rest(),pick(job),smooth((job.p-.88)/.1))
   loc(o,...v);arm.push([[v[0],v[1],v[2]+.37],p,i?'377c94':'de511b'])
  })
  armMesh.visible=t>6.9
  const step0=clamp(clock-(draw.last??clock),0,.1);draw.last=clock
  let mark=JSON.stringify(arm);if(old!==mark){old=mark;replace(armMesh,()=>arm.forEach(a=>H.arm(...a)))}
  beacon.visible=t>7.3
  // The shutter rolls up for a rover that is inside or about to leave, and down behind it.
  const want=!land?t>6.6:w.rovers.some(r=>Math.hypot(r.x-BAY.x,r.y-BAY.y)<1.5&&(r.hold||0)<PLANT.hoist-.2)
  door=clamp(door+(want?-1:1)*(land?step0:.03)/1.5,.03,1);shut.scale.z=door
  // Mission time that passed since the last frame drives everything that flies or leaves a mark.
  const step=land?clamp(lastT<0?0:w.t-lastT,0,.6):clamp(t-lastIntro,0,.1)
  lastT=land?w.t:-1;lastIntro=t
  while(fleet.length<w.rovers.length){
   let o=group3(scene),body=mesh(o,vehicle),wheels=[]
   for(let x of [-.418,0,.418])for(let s of [-1,1]){
    let wheel=mesh(o,tire,x,s*.457,.18);wheel.rotation.x=pi/2;wheels.push(wheel)
   }
   let tool=make(o,()=>H.arm([.29,-.13,.635],[.61,-.11,.49],'de511b',.4,0))
   let heap=add(o,new T.Mesh(heapGeom,soil),-.25,0,.6);heap.castShadow=heap.receiveShadow=true
   let lampHalo=add(o,halo(0xdff3ff,.5,.8),.613,-.23,.42),beam=null
   if(!fleet.length){beam=add(o,new T.SpotLight(0xeaf4ff,0,12,.6,.7,2),.6,0,.48);add(o,beam.target,3.2,0,-.1)}
   fleet.push({o,wheels,heap,tool,beam,last:null})
  }
  let inked=false
  fleet.forEach((f,i)=>{
   const {o,wheels,heap,tool,beam}=f
   let r=w.rovers[i];o.visible=!!r&&t>7.42
   if(!o.visible)return
   let {x,y,a}=r,x1=Math.cos(a)*.35,y1=Math.sin(a)*.35
   if(!land){y=BAY.y+(y-BAY.y)*smooth((t-7.42)/1.58);a=-pi/2}
   loc(o,x,y,ground(x,y)+.02-r.sink)
   o.rotation.set(Math.atan((ground(x-y1,y+x1)-ground(x+y1,y-x1))/.7),-Math.atan((ground(x+x1,y+y1)-ground(x-x1,y-y1))/.7),a,'ZYX')
   heap.visible=r.load>1;if(heap.visible){const k=r.load/ROVER.cap;heap.scale.set(.75+.25*k,.9,.15+.85*k)}
   wheels.forEach(wheel=>wheel.rotation.z=r.wheel)
   if(beam)beam.intensity=lamp*3
   if(r.grip>0||tool.userData.active){
    let k=Math.sin(r.grip*pi);tool.userData.active=r.grip>0
    // Digging swings the scoop down into the soil ahead; unloading lifts it over the hopper.
    replace(tool,()=>H.arm([.29,-.13,.635],r.dig?[.74,-.11,.36-.34*k]:[.61-.78*k,-.11,.49+.49*k],'de511b',.4,0))
   }
   if(!land)return
   // Ruts as deep as the Bekker sinkage, one stroke per wheel line.
   const hx=Math.cos(a),hy=Math.sin(a),now=[-1,1].map(side=>inkXY(x-hy*side*.457,y+hx*side*.457))
   if(f.last&&Math.hypot(now[0][0]-f.last[0][0],now[0][1]-f.last[0][1])>.6){
    ink.strokeStyle='rgba(255,255,255,'+clamp(.25+r.sink*32).toFixed(3)+')';ink.lineWidth=ROVER.b/BOX[2]*1024
    for(let k=0;k<2;k++){ink.beginPath();ink.moveTo(...f.last[k]);ink.lineTo(...now[k]);ink.stroke()}
    f.last=now;inked=true
   }else if(!f.last)f.last=now
   // Slipping wheels throw soil backwards at up to rim speed.
   const spin=Math.abs(r.slip*r.w)
   for(let n=Math.min(12,Math.floor(spin*900*step+rnd()));n>0;n--){
    const side=rnd()<.5?-1:1,back=-(.3+rnd()*.7)*Math.abs(r.w)*Math.sign(r.w||1),out=(rnd()-.5)*.5
    throwDust(x-hx*.42-hy*side*.457,y-hy*.42+hx*side*.457,ground(x,y)+.04,hx*(back+r.v)-hy*out,hy*(back+r.v)+hx*out,(.25+rnd()*.75)*Math.abs(r.w))
   }
   if(r.dig){
    for(let n=Math.floor(6*step*30+rnd());n>0;n--){const q=rnd()*pi*2,sp=.3+rnd()*.9;throwDust(x+hx*.8,y+hy*.8,ground(x,y)+.05,Math.cos(q)*sp*.5+hx*.3,Math.sin(q)*sp*.5+hy*.3,sp)}
    const [cx,cy]=inkXY(x+hx*.75,y+hy*.75),gr=ink.createRadialGradient(cx,cy,2,cx,cy,36)
    gr.addColorStop(0,'rgba(255,255,255,'+(.5*step).toFixed(3)+')');gr.addColorStop(1,'rgba(255,255,255,0)')
    ink.fillStyle=gr;ink.fillRect(cx-36,cy-36,72,72);inked=true
   }
  })
  if(inked)marks.needsUpdate=true
  // Survey stakes on live dig sites, and the bowls they leave.
  for(let [id,o] of stakes)if(!w.sites.some(a=>a.id===id)){o.removeFromParent();stakes.delete(id);picks.get(id).removeFromParent();picks.delete(id);if(land)dig(id,0,0,1)}
  for(let a of w.sites){
   if(!stakes.has(a.id)){
    const z=ground(a.x,a.y)
    stakes.set(a.id,mesh(scene,stakeGeom,a.x+.95,a.y+.2,z-.02))
    let o=add(scene,new T.Mesh(pickGeom,tileMat),a.x,a.y,z+.25);o.userData.id=a.id;picks.set(a.id,o)
   }
   if(a.m<PLANT.site-1)dig(a.id,a.x,a.y,1-a.m/PLANT.site)
  }
  // Cargo lander: constant 1.04 m/s² net deceleration to touchdown.
  shiplet.visible=!!w.order&&w.order.left<=5
  if(shiplet.visible){
   const z=ground(-5.7,2.9)+.2+w.order.left**2*.52;loc(shiplet,-5.7,2.9,z)
   if(z<4)for(let n=Math.floor(40*step*30*(1-z/4)+rnd());n>0;n--){const q=rnd()*pi*2,sp=2+rnd()*7;throwDust(-5.7+Math.cos(q)*.6,2.9+Math.sin(q)*.6,ground(-5.7,2.9)+.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.05+rnd()*.2))}
  }
  // A canister leaving at 2.4 km/s is gone within a frame or two. Only the flash is visible.
  let port=w.cells.find(c=>c.k==='driver'),age=w.t-w.last
  streak.visible=!!port&&!!w.last&&age<.22
  if(streak.visible){
   const d=V(.866,0,.5),len=Math.min(60,age*MOON.vEscape)
   loc(streak,port.x+.4+d.x*len/2,port.y,port.z+.7+d.z*len/2);streak.scale.set(1,len,1)
   streak.quaternion.setFromUnitVectors(V(0,1,0),d);streak.material.opacity=1-age/.22
  }
  pulse.visible=w.pulse>.01&&!!j
  if(pulse.visible){loc(pulse,j.dest.x-.44,j.dest.y-.44,j.dest.z+.06);pulse.scale.setScalar(w.pulse*2)}
  const belts=w.cells.filter(a=>a.k==='belt')
  while(beltBoxes.length<belts.length)beltBoxes.push(mesh(base,cargo))
  beltBoxes.forEach((o,i)=>{
    let b=belts[i];o.visible=!!b&&w.progress>0
    if(b){o.scale.setScalar(.55);loc(o,b.x+(clock*.44%1-.5)*.718,b.y,b.z+.29)}
  })
  // Engine plume: grains leave fast and low and travel far.
  if(t>1&&t<7.3)for(let n=Math.floor(260*step+rnd());n>0;n--){
   const q=rnd()*pi*2,sp=3+rnd()*9,cx=-7.22+turn*5.8
   throwDust(cx+Math.cos(q)*.8,Math.sin(q)*.8,.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.04+rnd()*.22))
  }
  if(step>0){
   for(let i=0;i<DUST*3;i+=3){
    if(pt[i+2]<-50)continue
    vel[i+2]-=G*step;pt[i]+=vel[i]*step;pt[i+1]+=vel[i+1]*step;pt[i+2]+=vel[i+2]*step
    if(vel[i+2]<0&&pt[i+2]<ground(pt[i],pt[i+1]))pt[i+2]=-99
   }
   dustG.attributes.position.needsUpdate=true
  }
  dust.material.color.setScalar(clamp(.08+sun.intensity*.05+lamp*8))
  const r=w.rovers[0],m=u.mode,baseview=m==='base',build=m==='build'
  let a=u.az,b=u.alt,dist=u.dist
  let goal=V(-2.47,-1.16,1.01)
  if(build)goal=V(sel.x-.64,sel.y,sel.z-(aspect<.94?1.12:.04))
  if(m==='drive')goal=V(r.x,r.y,.5+ground(r.x,r.y))
  if(!land){
   const t1=smooth((t-2.8)/4.55),t2=smooth((t-6.95)/2.05)
   goal=V(-7.25+4.78*t1,-1.16*t2,4.71+8.6*(1-smooth(t/3.12))-3.27*t1-.43*t2)
   a=.24+.33*turn-.17*t2;b=.115+.053*t1+.146*t2;dist=21.8-7.35*t1
  }
  let portrait=clamp((1.28-aspect)*1.35)
  dist*=1+portrait*(build?.62:1.04)
  cam.fov=37+portrait*6
  let eye=goal.clone().addScaledVector(V(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b)),dist)
  eye.z=Math.max(eye.z,ground(eye.x,eye.y)+.5)
  if(!cameraPos||u.snap){cameraPos=eye;aim=goal;u.snap=false}
  else{let amt=land?1-Math.exp(-dt*6.5):1;cameraPos.lerp(eye,amt);aim.lerp(goal,amt)}
  cam.position.copy(cameraPos);cam.lookAt(aim)
  cam.setViewOffset(W,Ht,build&&aspect>1.2?122:0,land?(build?.04:.026)*Ht:0,W,Ht)
  cam.updateProjectionMatrix()
  if(Q)renderer.render(scene,cam);else composer.render(dt)
  return {project,post,ground:(x,y,h)=>project(V(x,y,ground(x,y)+h)),r:project(fleet[0].o.localToWorld(V(0,0,1.44)))}
 }
 return {draw,pick(x,y,build){
  ray.setFromCamera(new T.Vector2(2*x/W-1,1-2*y/Ht),cam)
  let hits=ray.intersectObjects([...(build?boxes:picks).values()],false)
  if(hits.length)return {id:hits[0].object.userData.id}
  if(build&&ghost.visible&&ray.intersectObject(ghost,false).length)return {place:true}
  const p=ray.intersectObject(terrain,false)[0]?.point
  return p?{x:p.x,y:p.y}:null
 }}
}
