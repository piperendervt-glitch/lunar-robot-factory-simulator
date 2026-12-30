// The film on the clear shell is lit by the same Sun as the ground and
// drawn into the linear picture before the visor's filter and eye response.
import * as T from 'three'
import {vrVisorFog} from './vr-options.mjs'
import {SENSOR} from './exposure.mjs'
import {FILM,haze,shellPoint,visorFilm,wrap} from './helmet-air.mjs'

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

export function helmetAirView(scene){
 const shared={toSun:{value:new T.Vector3(1,0,0)},sunlight:{value:new T.Vector3()},around:{value:new T.Vector3()},centre:{value:new T.Vector3()}}
 const film=visorFilm(),glass=filmMesh(shared),{mesh}=glass
 mesh.visible=false
 mesh.frustumCulled=false;mesh.receiveShadow=true
 scene.add(mesh)
 let yaw,pitch,since=1
 // The helmet stays with the head's position and the torso's heading.
 function place(position,heading,headYaw,headPitch){
  mesh.position.copy(position);mesh.rotation.z=heading
  shared.centre.value.copy(position)
  yaw=wrap(headYaw-heading);pitch=headPitch
 }
 function update(dt,{light,flow=0,active=true}={}){
  // The breath source and its sound are independent of this optical layer.
  mesh.visible=vrVisorFog
  if(!mesh.visible)return
  if(light){
   shared.toSun.value.copy(light.sun)
   shared.sunlight.value.set(...light.sunlight);shared.around.value.set(...light.around)
  }
  if(yaw===undefined||!active||!(dt>0))return
  dt=Math.min(dt,.1)
  film.step(dt,flow,yaw,pitch)
  since+=dt
  // The film changes over tenths of a second. Every other picture is enough.
  if(since>.02){glass.put(film.mass);since=0}
 }
 return {place,update,film,hide(){mesh.visible=false;yaw=undefined},get visible(){return mesh.visible}}
}
