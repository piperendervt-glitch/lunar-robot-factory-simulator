// Renderer. Draws the simulation state and decides nothing. Light comes from where the world layer
// puts the Sun and Earth: one hard directional source, sunlit ground as the only fill, a black sky.
import * as T from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
import {geometry,box as B,cyl as C,group,mix} from './mesh.mjs'
import * as H from './hardware.mjs'
import {ground,clamp,cell,G,WARP,track,HOME,BAY,ROVER,PLANT} from './sim.mjs'
import {EARTH_DIR,SUN_RADIUS,SOIL,MOON} from './physics.mjs'
const pi=Math.PI,V=(...p)=>new T.Vector3(...p),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
// Metalness, roughness and self-emission by paint code. Bare metal reflects the ground and the black sky.
const SURF={e4e7e9:[0,.55,0],a3acb8:[1,.36,0],'586574':[.85,.48,0],'242d38':[.3,.7,0],'111922':[0,.9,0],
 edb84d:[.68,.4,0],f3f1e8:[.04,.8,0],'17202c':[.23,.82,0],'204968':[.48,.13,0],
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
 const height=(x,y,h=ground(x,y)-.012)=>{
  for(const a of pits.values()){const q=((x-a.x)**2+(y-a.y)**2)/.81;if(q<2.2)h+=a.f*(.035*Math.exp(-((q-1.2)**2)*14)-.2*Math.max(0,1-q)**1.2)}
  return h
 }
 function dig(id,x,y,f){
  let a=pits.get(id)
  if(!a){a={x,y,f:0,list:[]};pits.set(id,a);for(let i=0;i<p.count;i++)if((p.getX(i)-x)**2+(p.getY(i)-y)**2<2.4)a.list.push(i)}
  if(Math.abs(f-a.f)<.04&&f<1)return
  a.f=f
  for(const i of a.list)p.setZ(i,height(p.getX(i),p.getY(i),base[i]))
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
 return {terrain,earth,rocks,stars,dig,ink,marks,road:height}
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
 const {terrain,earth,rocks,stars,dig,ink,marks,road}=landscape(scene,rnd)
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
 const base=group3(scene)
 make(base,H.ship)
 let decal=add(base,label('L U N A R     /     0 1',103),-4.83,-1.492,1.642)
 decal.rotation.x=pi/2;decal.scale.set(.9,1.15,1)
 const hingeTrack=make(base,H.hingeTrack)
 const lidRail=make(base,()=>B(-1.677,0,0,5.07,.116,.101,'586574'))
 const doors=[-1,1].map(s=>{
  const d=group3(lidRail)
  make(d,()=>{H.hatch(s);H.nose(s)},0,0,-1.48)
  return d
 })
 const legs=[]
 for(let s of [-1,1])for(let front of [false,true]){
  const root=make(base,()=>H.leg(s,front),front?-1.93:-6.88,s*(front?1.414:1.46),front?.885:1.035)
  const shoe=make(root,()=>H.foot(front),0,s*(front?.276:.23),front?-.785:-.935)
  legs.push({root,shoe,s,front})
 }
 const garage=make(base,H.garage),bridge=make(base,H.bridge),noseDeck=make(base,H.traverser)
 const furnace=make(base,H.gantry),hopper=make(base,H.hopper)
 const slat=pack(H.shutter),shutter=Array.from({length:16},()=>mesh(garage,slat))
 // Rigid nested rails below the tray, with slide shoes on its rear wall.
 const slides=[0,1,2].map(k=>make(base,()=>{
  for(let x of [-1.31,-.69])B(x,0,0,.079,.8,.03,k===1?'a3acb8':'586574')
 }))
 make(garage,()=>{
  for(let x of [-1.31,-.69])B(x,-1.314,.219,.087,.052,.58,'586574')
 })
 const intakeRails=[0,1,2].map(k=>make(base,()=>{
  for(let x of [-3.07,-2.33])B(x,0,0,.065,.87,.037,k===1?'a3acb8':'586574')
 }))
 const intakeJacks=[0,1].map(k=>make(base,()=>{
  for(let x of [-3.07,-2.33])C(x,0,0,.05-.015*k,.281,k?'a3acb8':'586574',8)
 }))
 // Lamps on the lander. Too weak to matter in sunlight, the only local light at night.
 const work=add(base,new T.PointLight(0x7ceeff,0,4,2),-2.31,-.1,2.05)
 const flood=add(base,new T.SpotLight(0xfff0dc,0,26,.95,.55,2),-3.45,-1.51,2.8)
 add(base,flood.target,-1.6,-6.5,0);flood.castShadow=true;flood.shadow.mapSize.set(1024,1024);flood.shadow.bias=-.0004
 Object.assign(flood.shadow.camera,{near:.5,far:26})
 const mast=add(noseDeck,new T.PointLight(0xfff0dc,0,15,2),0,-1.38,1.08)
 add(base,halo(0xfff0dc,.5,.7),-3.45,-1.51,2.8);add(noseDeck,halo(0xfff0dc,.34,.7),0,-1.34,1.02)
 const flames=[]
 function fire(parent,x,y,z){
  const o=group3(parent,x,y,z)
  for(let j=0;j<3;j++){
   const plume=new T.CylinderGeometry(.168-.046*j,.032-.01*j,1,12,1,true)
   add(o,new T.Mesh(plume,new T.MeshBasicMaterial({color:[0x336fff,0x5deaff,0xffffff][j],side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,opacity:.31+j*.19,depthWrite:false})),0,-.5,0)
  }
  o.rotation.x=pi/2
  add(o,halo(0x72cfff,1.15,3))
  return o
 }
 for(let x of [-6.2,-.85])for(let y of [-1.03,1.03])flames.push(fire(base,x,y,.16))
 const lattice=group3(base),boxes=new Map(),tileGeom=new T.BoxGeometry(.975,.975,1)
 const tileMat=new T.MeshBasicMaterial({visible:false})
 const cargo=pack(H.cargo),tire=pack(H.tire),vehicle=pack(H.roverBody),wingGeom=pack(H.wing)
 const heapGeom=pack(H.loadHeap),surface=heapGeom.attributes.position
 for(let i=0;i<surface.count;i++){
  const x=surface.getX(i),y=surface.getY(i),z=surface.getZ(i)
  if(z>0)surface.setZ(i,z+.009*Math.sin(x*79+y*43)+.006*Math.sin(x*24-y*57))
 }
 heapGeom.computeVertexNormals()
 const stakeGeom=pack(()=>{C(0,0,.3,.011,.6,'a3acb8',6);B(.085,0,.545,.15,.006,.095,'de511b');C(0,0,.61,.02,.02,'74faff',8)})
 const utility=make(noseDeck,()=>{})
 add(hopper,halo(0x46edff,.6),-2.7,-1.84,1.08)
 const workers=[0,1].map(i=>{let a=group3(base);make(a,()=>H.carriage(i));return a})
 const armMesh=make(base,()=>{}),spark=add(base,halo(0xfff0c8,.9,4))
 // The part in the furnace is full size from the first layer. A clip plane at the sinter line reveals it.
 const layer=new T.Plane(V(0,0,-1),0),printMat=metal.clone()
 printMat.onBeforeCompile=metal.onBeforeCompile;printMat.clippingPlanes=[layer];renderer.localClippingEnabled=true
 const material=make(base,()=>{}),carrier=make(base,()=>{});material.material=printMat
 let shown='',carried='',door=0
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
 const shiplet=make(scene,H.shiplet),smallLegs=[],smallPlume=fire(shiplet,0,0,.14)
 for(let j=0;j<4;j++){
  const mount=group3(shiplet);mount.rotation.z=j*pi/2
  smallLegs.push(make(mount,()=>H.shipletLeg(j),0,.56,.55))
 }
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
 // The simulation books a deposit at once. The view drains that load through
 // a powered roller over one second. Each batch follows a ballistic arc to
 // the grate, including after the vehicle has left the dock.
 const grains=add(scene,new T.InstancedMesh(new T.OctahedronGeometry(.021),soil,1800))
 grains.frustumCulled=false;grains.castShadow=grains.receiveShadow=true
 const grainMatrix=new T.Matrix4(),transfers=[]
 function discharge(clock){
  grains.count=0
  for(let n=transfers.length-1;n>=0;n--){
   const {start,source,load}=transfers[n],age=clock-start
   if(age>3.1||age<0){transfers.splice(n,1);continue}
   const count=Math.ceil(200*load/ROVER.cap)
   for(let k=0;k<count&&grains.count<1800;k++){
    const flight=1.88+.14*Math.sin(k*7.3),u=(age-k/count)/flight
    if(u<0||u>1)continue
    const x=source.x+(-2.7+.244*Math.sin(k*9)-source.x)*u
    const y=source.y+(-1.54+.122*Math.cos(k*4.1)-source.y)*u
    const z=source.z+(1.245-source.z)*u+.5*G*flight*flight*u*(1-u)
    grains.setMatrixAt(grains.count++,grainMatrix.makeTranslation(x,y,z))
   }
  }
  grains.visible=!!grains.count
  if(grains.visible)grains.instanceMatrix.needsUpdate=true
 }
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
  const exposure=4.5/(day+1.19e-4*s.earth+4e-4)
  if(lastT<0||clock<lastT)expo=exposure
  else expo+=(exposure-expo)*(1-Math.exp(-dt*1.6))
  sun.intensity=s.vis*expo;sun.position.set(-1+s.x*60,-2+s.y*60,Math.max(s.z,.02)*60);sun.castShadow=s.vis>0
  bounce.intensity=s.vis*up*SOIL.albedo*expo;scatter.intensity=.02*s.vis*(.2+up)*expo
  shine.intensity=1.19e-4*s.earth*expo
  scene.environmentIntensity=Math.min(2.5,(s.vis*up*SOIL.albedo/pi+2e-5*s.earth)*expo+.0004*expo)
  const lamp=1.6e-3*expo;flood.intensity=lamp*2;mast.intensity=lamp*.5;uGlow.value=clamp(expo*.01,.05,2.4)
  for(const [h,gain] of halos)h.material.opacity=clamp(expo*.0015*gain,.02,1)
  stars.material.opacity=.85*clamp((expo-500)/5000)
  earth.material.uniforms.uSun.value.set(s.x,s.y,s.z);earth.material.uniforms.uGain.value=Math.min(expo,90)*.3
  earth.rotation.y=w.t*WARP/86164*2*pi
  disc.visible=glare.visible=s.vis>0&&s.z>-.03
  disc.position.set(s.x,s.y,s.z).multiplyScalar(150).add(cam.position);disc.lookAt(cam.position)
  glare.position.copy(disc.position);glare.material.opacity=.42*s.vis
  film.uniforms.uTime.value=clockT+=dt;film.uniforms.uGrain.value=.01+.035*clamp(expo/9000)
  // Horizontal terminal descent. The four belly bells stay parallel to Z.
  // Each ramp moves a rigid assembly, including when scrubbing the film in QA.
  const ramp=(a,b)=>smooth((t-a)/(b-a)),height=8.6*(1-clamp(t/3.85))**2
  const unfold=ramp(1.35,3.37),open=ramp(4.01,5.47),aft=ramp(5.45,7.25)
  const lateral=ramp(5.08,6.44),lower=ramp(6.44,7.22),align=ramp(7.14,7.65)
  base.position.z=height;base.rotation.set(w.roll,w.pitch,0)
  for(let {root,shoe,s,front} of legs){
   root.rotation.y=(front?1:-1)*(1-unfold)*pi/2
   shoe.rotation.set(s*(1-unfold)*pi/2,-root.rotation.y,0,'YXZ')
  }
  for(let o of flames){
   o.visible=t<3.85
   o.scale.y=Math.min(.17+height,2.42+.18*Math.sin(t*87+o.position.x))*(1-ramp(3.73,3.85))
  }
  hingeTrack.position.z=3.09+.42*ramp(4.81,5.47)
  loc(lidRail,-5.57*aft,0,hingeTrack.position.z)
  doors.forEach((d,i)=>d.rotation.x=(i?1:-1)*open*pi/2)
  loc(garage,0,2.115*(1-lateral),.48*(1-lower))
  slides.forEach((o,k)=>loc(o,0,.411-(.319+.708*k)*lateral,.351+.03*k))
  intakeRails.forEach((o,k)=>loc(o,0,.04-.56*k*lateral,.398+.037*k))
  intakeJacks.forEach((o,k)=>loc(o,0,.474-1.54*lateral,.41+(.157+k*.193)*lower))
  loc(bridge,0,0,1.172*(1-ramp(6.36,7.16)))
  loc(noseDeck,.24*(1-align),0,.32*(1-align))
  loc(hopper,0,1.54*(1-lateral),-.409*(1-lower))
  // Clear the moving arm and cargo before the transfer. The rails stay open
  // along the whole centre line, including above the tallest printed frame.
  const ready=q=>q?smooth((q.p-.61)/.17):0
  let retract=ready(j)
  if(j?.phase==='back')retract=Math.max(smooth(j.s/.8),ready(w.jobs[1]))
  furnace.position.z=-.54*(1-ramp(5.66,6.93))-.89*retract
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
  // A second print may finish before the first carriage returns. Leave
  // it on the bed until its own pickup and keep the transfer lane clear.
  const print=j?.p<1?j:w.jobs[1]
  const layerFraction=print?print.p*(j.phase==='grip'?smooth((j.q-2.5)/1.5):1):0
  spark.visible=layerFraction>0&&layerFraction<1
  material.visible=layerFraction>0
  work.intensity=(spark.visible?3+Math.sin(clock*30):1)*lamp
  if(print){
   if(shown!==part(print)){shown=part(print);replace(material,()=>print.k?H.plant(print.k):H.frame(print.h))}
   const top=print.k==='solar'?1.94:print.k?.78:print.h+.018
   loc(material,-2.7,0,BED+(print.k?0:print.h));layer.constant=BED+top*layerFraction
   loc(spark,-2.7+.42*Math.sin(24*clock),.4*Math.sin(7.3*clock),layer.constant+.02)
  }
  carrier.visible=!!j&&j.p>=1&&!j.fixed
  const arm=[]
  workers.forEach((o,i)=>{
   const side=i===0?-1:1,park=ramp(7.65,9)
   let v=[.24*(1-align)-1.23*park,side*HOME,1.19+.32*(1-align)]
   const job=w.jobs.find(k=>k.who===i)
   o.rotation.set(0,0,0)
   const rest=()=>[v[0]-.014,v[1],v[2]+.59]
   let p=rest()
   const [offset,grip]=job?H.grasp(job):[0,0],pick=[-2.7+offset,0,BED+grip]
   if(job===j&&j&&j.p>=1){
    const d=j.dest,path=track(w,j),at=[0]
    for(let k=1;k<path.length;k++)at.push(at[k-1]+Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1],path[k][2]-path[k-1][2]))
    let k=1;while(k<path.length-1&&at[k]<j.s)k++
    const f=clamp((j.s-at[k-1])/(at[k]-at[k-1]||1))
    v=mix(path[k-1],path[k],f);o.rotation.z=j.a
    if(Math.abs(path[k][2]-path[k-1][2])>.02){
     const climb=smooth(f*4)*smooth((1-f)*4)
     v[0]+=.61*climb
     o.rotation.y=pi/2*climb
    }
    // Carry inboard of the shoulder, never directly over it. Keep .6 m
    // lateral clearance when slewing a frame from one side to the other.
    const high=[v[0]+.62+offset,v[1]-.58*side,v[2]+grip+(j.k?.65:.621)]
    const to=[d.x+offset,d.y,d.z+grip-(j.k?0:j.h)]
    if(j.phase==='grip'){
     const lift=Math.min(high[2],3.257)
     p=via([pick,[pick[0],0,lift],[-1.86+offset,0,high[2]],high],j.q/PLANT.grip)
    }else if(j.phase==='out')p=high
    else if(j.phase==='lock'){
     const over=[to[0],to[1],high[2]],reach=[high]
     if((to[1]-v[1])*side>.3)reach.push([v[0]+.72,v[1],high[2]])
     if(j.q<=PLANT.place)p=via([...reach,over,to],j.q/PLANT.place)
     else{
      const leave=smooth((j.q-PLANT.place)/(PLANT.release-PLANT.place)),dx=to[0]-v[0],dy=to[1]-v[1]
      const a=Math.atan2(dy,dx),az=a+((a<0?-pi:pi)-a)*smooth((leave-.25)/.75)
      const radius=.014+(Math.hypot(dx,dy)-.014)*(1-smooth((leave-.25)/.75))
      const clear=to[2]+.25*smooth(leave/.25)
      p=[v[0]+radius*Math.cos(az),v[1]+radius*Math.sin(az),clear+(rest()[2]-clear)*smooth((leave-.45)/.55)]
     }
    }else p=rest()
    if(!j.fixed){
     if(carried!==part(j)){carried=part(j);replace(carrier,()=>j.k?H.plant(j.k):H.frame(j.h))}
     loc(carrier,p[0]-offset,p[1],p[2]-grip+(j.k?0:j.h))
    }
   }else if(job&&(job===j||j.phase==='back')){
    const approach=Math.min((job.p-.76)/.24,job===j?1:1-j.s/.95)
    p=via([rest(),[v[0]-.4,v[1]-.15*side,pick[2]+.185],[pick[0],0,pick[2]+.185],pick],approach)
   }
   loc(o,...v)
   const shoulder=V(0,0,.37).applyEuler(o.rotation).add(o.position)
   arm.push([shoulder.toArray(),p,i?'377c94':'de511b'])
  })
  let mark=JSON.stringify(arm);if(old!==mark){old=mark;replace(armMesh,()=>arm.forEach(a=>H.arm(...a)))}
  // Slats follow the curved guide and park under the roof.
  const step0=clamp(clock-(draw.last??clock),0,1);draw.last=clock
  const want=w.rovers.some(r=>Math.hypot(r.x-BAY.x,r.y-BAY.y)<1.5&&(r.hold||0)<PLANT.hoist-.2)
  if(!land)door=ramp(6.38,7.49)
  else if(lastT<0)door=want||!clock?1:0
  else door=clamp(door+(want?1:-1)*step0/1.5)
  shutter.forEach((o,k)=>{
   const u=(k+.5)*.089+1.55*door-1.365,r=.128,a=clamp(u/r,0,pi/2)
   loc(o,BAY.x,-2.9+r*(1-Math.cos(a))+Math.max(0,u-r*pi/2),1.365+Math.min(u,0)+r*Math.sin(a))
   o.rotation.x=-a
  })
  // Mission time that passed since the last frame drives everything that flies or leaves a mark.
  const step=land?clamp(lastT<0?0:w.t-lastT,0,.6):clamp(t-lastIntro,0,.1)
  lastT=land?w.t:-1;lastIntro=t
  while(fleet.length<w.rovers.length){
   const o=group3(scene),wheels=[]
   mesh(o,vehicle)
   for(let x of [-.418,0,.418])for(let s of [-1,1]){
    let wheel=mesh(o,tire,x,s*.457,.18);wheel.rotation.x=pi/2;wheels.push(wheel)
   }
   const tool=make(o,()=>H.arm([.29,-.13,.635],[.67,-.11,.55],'de511b',.4,0))
   let heap=add(o,new T.Mesh(heapGeom,soil),-.25,0,.6);heap.castShadow=heap.receiveShadow=true
   add(o,halo(0xdff3ff,.5,.8),.613,-.23,.42)
   let beam=null
   if(!fleet.length){beam=add(o,new T.SpotLight(0xeaf4ff,0,12,.6,.7,2),.6,0,.48);add(o,beam.target,3.2,0,-.1)}
   fleet.push({o,wheels,heap,tool,beam,last:null})
  }
  let inked=false
  fleet.forEach((f,i)=>{
   const {o,wheels,heap,tool,beam}=f
   const r=w.rovers[i];o.visible=!!r
   if(!r)return
   const rollOut=ramp(7.5,9)
   let {x,y,a}=r
   if(!land){y=BAY.y+garage.position.y+(y-BAY.y)*rollOut;a=-pi/2}
   // Fit one plane to all six contact patches, including the depression left
   // by the scoop. Preserve the axle coordinates in rover space.
   const hx=Math.cos(a),hy=Math.sin(a)
   let z=0,pitch=0,roll=0
   for(const wheel of wheels){
    const {x:u,y:v}=wheel.position,X=x+hx*u-hy*v,Y=y+hy*u+hx*v
    const lane=Math.abs(X-BAY.x)<.615&&Y>-3.15
    const h=lane?Math.max(road(X,Y),-.002-.14*smooth((-Y-2.87)/.28)):road(X,Y)
    z+=h;pitch+=u*h;roll+=v*h
    wheel.rotation.z=-r.wheel+(1-rollOut)*1.55/.16
   }
   loc(o,x,y,z/6+garage.position.z+height-.02-r.sink)
   o.rotation.set(Math.atan(roll/(6*.457**2)),-Math.atan(pitch/(4*.418**2)),a,'ZYX')
   if(!land){f.load=0;f.unload=null}
   if(r.load===0&&f.load>0&&r.grip>0){
    f.unload={start:clock-1+r.grip,source:o.localToWorld(V(.023,-.19,.76)),load:f.load}
    transfers.push(f.unload)
   }
   f.load=r.load
   const mass=r.load||(f.unload?f.unload.load*clamp(1+f.unload.start-clock):0)
   heap.visible=mass>0
   if(heap.visible){
    const k=mass/ROVER.cap
    heap.scale.set(.75+.25*k,.9,k)
    heap.position.x=-.25+.066*(1-k)
   }
   if(beam)beam.intensity=lamp*3*rollOut
   if((r.grip>0&&r.load>0)||tool.userData.active){
    const k=r.load?Math.sin(r.grip*pi):0
    tool.userData.active=k>0
    const stow=[.67,-.11,.55]
    const b=r.dig?mix(stow,[.76,-.11,.115],k):via([stow,[.75,-.11,.89],[.33,-.11,1.19],[-.21,-.11,1.04]],k)
    replace(tool,()=>H.arm([.29,-.13,.635],b,'de511b',.4,0))
   }
   if(!land)return
   // Ruts as deep as the Bekker sinkage, one stroke per wheel line.
   const now=[-1,1].map(side=>inkXY(x-hy*side*.457,y+hx*side*.457))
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
  discharge(clock)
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
  // Keep the return flight clear of the deployed fairings.
  if(!land)draw.arrival=undefined
  if(w.order&&w.order.left<=7)draw.arrival=w.t+w.order.left
  const left=w.order?.left??Math.min(0,(draw.arrival??-20)-clock)
  shiplet.visible=left<=7&&left>=-9&&land
  if(shiplet.visible){
   const [x,y]=H.supplySite,h=Math.max(0,left,-left-2),z=ground(x,y)+h*h*.52
   loc(shiplet,x,y,z)
   for(let l of smallLegs)l.rotation.x=-2.41*(1-smooth((h-1)/2.5))
   smallPlume.visible=h>0;smallPlume.scale.y=Math.min(1.4,h*h*.52+.15)
   if(h>0&&z<4)for(let n=Math.floor(40*step*30*(1-z/4)+rnd());n>0;n--){
    const q=rnd()*pi*2,sp=2+rnd()*7
    throwDust(x+Math.cos(q)*.6,y+Math.sin(q)*.6,ground(x,y)+.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.05+rnd()*.2))
   }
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
  if(t<3.85&&height<3)for(let n=Math.floor(360*step*ramp(1.5,3)+rnd());n>0;n--){
   const q=rnd()*pi*2,sp=3+rnd()*9,nozzle=flames[n%4].position
   throwDust(nozzle.x+Math.cos(q)*.24,nozzle.y+Math.sin(q)*.24,.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.04+rnd()*.12))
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
  const r=w.rovers[0],m=u.mode,build=m==='build'
  let a=u.az,b=u.alt,dist=u.dist
  let goal=V(-2.92,-1.16,1.67)
  if(build)goal=V(sel.x-.64,sel.y,sel.z-(aspect<.94?1.12:.04))
  if(m==='drive')goal=V(r.x,r.y,.5+ground(r.x,r.y))
  if(__QA__&&u.focus)goal=V(...u.focus)
  if(!land){
   const approach=ramp(0,4.1),settle=ramp(4.2,9)
   goal=V(-2.95+.03*settle,-1.16*settle,1.09+height+.58*settle)
   a=-.52+.89*approach+.03*settle;b=-.12+.27*approach+.16*settle;dist=14.85-.4*settle
  }
  let portrait=clamp((1.28-aspect)*1.35)
  dist*=1+portrait*(build?.62:1.04)
  cam.fov=37+portrait*6
  // Keep both ends of the horizontal ship in frame on a narrow screen.
  if(!land)dist=Math.max(dist,(7.56-1.36*ramp(5.45,9))/(aspect*Math.tan(cam.fov*pi/360)))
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
