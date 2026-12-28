// Draws the film on the clear shell and the motes in front of the eyes. Both
// are lit by the same Sun as the ground, through the shell, and are drawn into
// the linear picture before the visor's filter and the eye's response.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {FILM,MOTES,haze,shellPoint,visorFilm,helmetMotes,sunlit,wrap} from './helmet-air.mjs'

const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
// Equipment that shades the wearer shades the helmet. The edge of a shadow
// from metres away is wider than the shell, so one value serves all of it.
const shade=`
 #include <common>
 #include <packing>
 #include <shadowmap_pars_vertex>
 uniform vec3 centre;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
 #endif
 float open(){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
   vec3 p=(directionalShadowMatrix[0]*vec4(centre,1.)).xyz;
   if(any(greaterThan(abs(p-.5),vec3(.49))))return 1.;
   float sum=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
    sum+=step(p.z-.00003,unpackRGBAToDepth(textureLod(directionalShadowMap[0],p.xy+vec2(float(i)/32.,float(j)/18.)*.09,0.)));
   return sum/9.;
  #else
   return 1.;
  #endif
 }`
const lights=()=>T.UniformsUtils.clone(T.UniformsLib.lights)

function filmMesh(shared){
 const {nu,nv,az,low,high}=FILM,n=40,m=30,position=[],uv=[],index=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  position.push(...shellPoint(az*(2*i/n-1),low+(high-low)*j/m,.985))
  // Texel centres of the outer cells lie on the edge of the patch.
  uv.push((.5+(nu-1)*i/n)/nu,(.5+(nv-1)*j/m)/nv)
 }
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const k=j*(n+1)+i
  index.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 const data=new Uint16Array(nu*nv),map=new T.DataTexture(data,nu,nv,T.RedFormat,T.HalfFloatType)
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 const material=new T.ShaderMaterial({lights:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
  // Scattered light is added. Only part of the view behind is lost to it.
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{...lights(),...shared,film:{value:map}},
  vertexShader:shade+`
   varying vec2 vAt;varying vec3 vRay,vOut;varying float vOpen;
   void main(){
    vec4 worldPosition=modelMatrix*vec4(position,1.);
    vAt=uv;vRay=worldPosition.xyz-cameraPosition;
    vOut=mat3(modelMatrix)*(position/vec3(.0161,.0213,.0272));
    vOpen=open();
    gl_Position=projectionMatrix*viewMatrix*worldPosition;
   }`,
  fragmentShader:`
   uniform sampler2D film;uniform vec3 toSun,sunlight,around;
   varying vec2 vAt;varying vec3 vRay,vOut;varying float vOpen;
   void main(){
    // The cells of the film are 4.5 degrees wide. A cubic spline through them
    // keeps the edge of a small patch round, where straight lines show squares.
    vec2 cells=vec2(${FILM.nu}.,${FILM.nv}.),q=vAt*cells-.5,f=fract(q),i=floor(q)+.5;
    vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,d=f*f*f/6.,g=a+(4.+3.*f*f*(f-2.))/6.,s=1.-g;
    vec2 p=(i-a/g)/cells,r=(i+1.+d/s)/cells;
    float h=mix(mix(texture2D(film,r).r,texture2D(film,vec2(p.x,r.y)).r,g.x),mix(texture2D(film,vec2(r.x,p.y)).r,texture2D(film,p).r,g.x),g.y);
    if(h<.001)discard;
    // Drops of water send nearly all light onwards, a little to the side
    // (Henyey-Greenstein, g = 0.9). Towards the Sun the film glares.
    float c=dot(normalize(vRay),toSun);
    float phase=.01512/pow(1.81-1.8*c,1.5);
    phase=phase/(1.+1.4*phase);
    float through=smoothstep(-.05,.25,dot(normalize(vOut),toSun));
    vec3 light=sunlight*vOpen*through*phase+around;
    gl_FragColor=vec4(h*light*${SENSOR.toFixed(1)},.6*h);
   }`})
 const mesh=new T.Mesh(g,material)
 mesh.renderOrder=60
 return {mesh,put(mass){
  for(let k=0;k<mass.length;k++)data[k]=T.DataUtils.toHalfFloat(haze(mass[k]))
  map.needsUpdate=true
 }}
}
function moteMesh(shared){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 const at=new T.InstancedBufferAttribute(new Float32Array(4*MOTES),4),lit=new T.InstancedBufferAttribute(new Float32Array(MOTES),1)
 at.setUsage(T.DynamicDrawUsage);lit.setUsage(T.DynamicDrawUsage)
 g.setAttribute('at',at);g.setAttribute('lit',lit)
 g.instanceCount=MOTES
 const material=new T.ShaderMaterial({lights:true,transparent:true,depthWrite:false,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  uniforms:{...lights(),...shared},
  vertexShader:shade+`
   attribute vec4 at;attribute float lit;
   varying vec2 vAt;varying vec3 vLight;
   uniform vec3 toSun,sunlight,around;
   void main(){
    vec4 worldPosition=modelMatrix*vec4(at.xyz,1.);
    vec3 ray=worldPosition.xyz-cameraPosition;
    float d=length(ray);
    // An eye that looks at the ground cannot focus a hand's breadth away. A
    // pupil of 2.2 mm turns each speck into a soft disc, as bright as its
    // light spread over that disc.
    float blur=.0011*max(0.,1./d-.6),r=length(vec2(at.w/d,blur));
    float c=dot(ray/d,toSun),phase=.0509/pow(1.36-1.2*c,1.5)+.03;
    float share=at.w*at.w/(d*d*r*r);
    vLight=(sunlight*open()*lit*phase*5.+around)*share*smoothstep(.055,.085,d);
    vAt=position.xy;
    vec4 view=viewMatrix*worldPosition;
    view.xy+=position.xy*r*d;
    gl_Position=at.w>0.?projectionMatrix*view:vec4(2.,2.,2.,1.);
   }`,
  fragmentShader:`
   varying vec2 vAt;varying vec3 vLight;
   void main(){
    float r=length(vAt),disc=(1.-smoothstep(.72,1.,r))*(.85+.3*r*r);
    gl_FragColor=vec4(vLight*disc*${SENSOR.toFixed(1)},0.);
   }`})
 const mesh=new T.Mesh(g,material)
 mesh.renderOrder=61
 return {mesh,put(air,sun){
  const {pos,size,up}=air
  let n=0
  for(let k=0;k<MOTES;k++)if(up[k]){
   const p=[pos[3*k],pos[3*k+1],pos[3*k+2]]
   at.setXYZW(n,...p,size[k]);lit.setX(n,sunlit(p,sun));n++
  }
  for(let k=n;k<MOTES;k++)at.setW(k,0)
  at.needsUpdate=lit.needsUpdate=true
 }}
}

export function helmetAirView(scene){
 const shared={toSun:{value:new T.Vector3(1,0,0)},sunlight:{value:new T.Vector3()},around:{value:new T.Vector3()},centre:{value:new T.Vector3()}}
 const box=new T.Group(),film=visorFilm(),motes=helmetMotes(),glass=filmMesh(shared),specks=moteMesh(shared)
 for(const {mesh} of [glass,specks]){mesh.frustumCulled=false;mesh.receiveShadow=true;box.add(mesh)}
 scene.add(box)
 const local=new T.Vector3(),up=new T.Vector3(0,0,1)
 let last,strides=0,fallen=false,since=1
 // The helmet stays with the head's position and the torso's heading.
 function place(position,heading,headYaw,headPitch){
  box.position.copy(position);box.rotation.z=heading
  shared.centre.value.copy(position)
  last??={heading,yaw:headYaw,pitch:headPitch,spin:0,nod:0,turn:0}
  Object.assign(last,{nextHeading:heading,nextYaw:headYaw,nextPitch:headPitch})
 }
 function update(dt,{light,flow=0,active=true,eva,stride=1,landing}={}){
  box.visible=true
  if(light){
   shared.toSun.value.copy(light.sun)
   shared.sunlight.value.set(...light.sunlight);shared.around.value.set(...light.around)
  }
  if(!last||!active||!(dt>0))return
  dt=Math.min(dt,.1)
  const dh=wrap((last.nextHeading??last.heading)-last.heading),dy=wrap((last.nextYaw??last.yaw)-last.yaw),dp=(last.nextPitch??last.pitch)-last.pitch
  Object.assign(last,{heading:last.nextHeading,yaw:last.nextYaw,pitch:last.nextPitch})
  // The view turns by 30 degrees at once when a stick is pushed. The gas is
  // carried along with it, and only shaken a little.
  const snap=Math.abs(dh)>.3
  if(snap)motes.jolt(.25)
  const spin=clip(dy/dt,-8,8),nod=clip(dp/dt,-8,8),turn=snap?0:clip(dh/dt,-8,8)
  if(eva){
   // Each landing of a stride, and a fall, shakes the neck ring.
   const n=Math.floor((eva.distance||0)/stride)
   if(landing??(n!==strides&&Math.abs(n-strides)<4))motes.jolt(.42)
   strides=n
   if(eva.fallen&&!fallen)motes.jolt(1.2)
   fallen=!!eva.fallen
  }
  film.step(dt,flow,wrap(last.yaw-last.heading),last.pitch)
  motes.step(dt,{flow,spin:spin-turn,nod,turn,grit:eva?.suit?.grit||0,film})
  since+=dt
  // The film changes over tenths of a second. Every other picture is enough.
  if(since>.02){glass.put(film.mass);since=0}
  local.copy(shared.toSun.value).applyAxisAngle(up,-last.heading)
  specks.put(motes,local.toArray())
 }
 return {place,update,film,motes,hide(){box.visible=false;last=null},get visible(){return box.visible}}
}
