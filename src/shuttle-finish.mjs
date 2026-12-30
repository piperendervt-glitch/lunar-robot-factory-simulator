import * as T from 'three'
import {finish} from './cargo-lander-finish.mjs'
import {mantle} from './shuttle-weave.mjs'

// In XR the first pose may not exist during prepare(). A normal camera
// pass then has nothing to draw, even though the colour program links.
// Warm both cuts with a single-pixel pass. Use the same light counts
// as the live rig and keep the normal cache for stationary shadows.
const flights=new WeakMap(),legDepth=new WeakMap()

// The same shoe and rod motion for the colour and solar depth passes.
// Only the four shoes and exposed rods sit this far out below the wiping lips.
function legStroke(shader,extension){
 shader.uniforms.extensionS=extension
 shader.vertexShader='uniform float extensionS;\n'+shader.vertexShader.replace('#include <begin_vertex>',`$&
   if(position.z<1.02 && dot(position.xy,position.xy)>36.){
    float travel=extensionS*(1.-smoothstep(.72,1.02,position.z));
    transformed+=travel*vec3(sign(position.xy)*(7.8-5.28)/(sqrt(2.)*(4.62-.34)),-1.);
   }`)
}
export function settleLegs(lower,travel){
 const extension=lower.material.userData.extension
 if(!extension)return
 extension.value=travel
 // Return to the ordinary, cacheable depth pass once the hull is at rest.
 lower.customDepthMaterial=travel!==0?legDepth.get(lower.material):undefined
}

export function registerCrew(group,fine){
 if(typeof document==='undefined')return
 const m=group.children[0].material
 if(!flights.has(m))flights.set(m,[])
 flights.get(m)[+fine]=group
}

function preload(m,renderer,uniforms){
 const planes=flights.get(m)
 let world=planes?.find(g=>g?.parent?.name==='craft')
 if(!world)return
 while(world.parent)world=world.parent
 flights.delete(m)
 const maps=['fabric','ink','foil','pleats','courses','closure'].map(k=>uniforms[k].value)
 // Finish the compile batch before touching the renderer's state.
 queueMicrotask(()=>{
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,32)
  // Three shares its solar material between casters. The preceding
  // caster may leave the UV or two-sided variant active. Prime all
  // three observed programs with the same light and shadow counts.
  const mask=(side,map=null)=>new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side,map})
  const masks=[mask(T.BackSide),mask(T.DoubleSide),mask(T.BackSide,uniforms.ink.value)]
  m.addEventListener('dispose',()=>masks.forEach(material=>material.dispose()))
  scene.matrixWorldAutoUpdate=false
  world.traverseVisible(o=>{if(o.isLight)scene.children.push(o)})
  camera.position.z=16
  let pass=0
  for(const group of planes.filter(Boolean))for(const part of group.children){
   const o=new T.Mesh(part.geometry,masks[pass++%masks.length])
   o.frustumCulled=false
   scene.add(o)
  }
  function prepare(draw){
   const rt=new T.WebGLRenderTarget(1,1)
   const target=renderer.getRenderTarget(),xr=renderer.xr.enabled
   const cube=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
   const shadow=renderer.shadowMap,auto=shadow.autoUpdate,update=shadow.needsUpdate
   try{
    shadow.autoUpdate=shadow.needsUpdate=false
    renderer.xr.enabled=false
    renderer.setRenderTarget(rt)
    if(draw)renderer.render(scene,camera)
    else renderer.compile(scene,camera)
   }finally{
    renderer.setRenderTarget(target,cube,level)
    renderer.xr.enabled=xr
    shadow.autoUpdate=auto
    shadow.needsUpdate=update
    rt.dispose()
   }
  }
  // Querying the first depth program here blocks all XR callbacks
  // behind the links for the terrain, hull and suits. Submit its links
  // now and do the same one-pixel draw after the visit's link fence.
  if(renderer.xr.isPresenting&&world.userData.staggerSun){
   prepare(false)
   const jobs=world.userData.crewDepthJobs??=new Set()
   const cancel=()=>jobs.delete(draw)
   const draw=()=>{
    prepare(true)
    cancel()
    m.removeEventListener('dispose',cancel)
   }
   jobs.add(draw)
   m.addEventListener('dispose',cancel)
  }else prepare(true)
  let timer,retries=300
  const cancel=()=>clearTimeout(timer)
  const upload=()=>{
   for(let i=maps.length-1;i>=0;i--)if(maps[i].image){
    renderer.initTexture(maps[i])
    maps.splice(i,1)
   }
   if(maps.length&&retries-- > 0)timer=setTimeout(upload,16)
   else m.removeEventListener('dispose',cancel)
  }
  m.addEventListener('dispose',cancel)
  upload()
 })
}

// Same yarns, hot metals and laminate lobes, with different cutting patterns,
// lamp locations and objects in the reflected hemisphere. Keep the L27
// material and all of its textures immutable, even on a shared apron.
export function crewFinish(kit){
 const m=finish(kit,'crew')
 if(m.userData.crewCut||typeof document==='undefined')return m
 m.userData.crewCut=true
 const extension=m.userData.extension={value:0}
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
  side:m.shadowSide??[T.BackSide,T.FrontSide,T.DoubleSide][m.side],map:m.map||null})
 depth.onBeforeCompile=shader=>legStroke(shader,extension)
 depth.customProgramCacheKey=()=>'S04-leg-depth'
 legDepth.set(m,depth)
 m.addEventListener('dispose',()=>depth.dispose())
 const courses=new T.TextureLoader().load(mantle)
 courses.anisotropy=4
 const previous=m.onBeforeCompile
 m.customProgramCacheKey=()=> 'S04'
 m.onBeforeCompile=(shader,renderer)=>{
  previous.call(m,shader,renderer)
  shader.uniforms.courses={value:courses}
  preload(m,renderer,shader.uniforms)
  // Rotate survey rays, view parallax and lamp incidence into the
  // local XY plane. At the berth the vehicle is turned from studio zero.
  const bearing='varying vec2 vHeadingS;\n'
  legStroke(shader,extension)
  shader.vertexShader=bearing+shader.vertexShader.replace('vLocal=position;',
   'vLocal=position; vHeadingS=modelMatrix[0].xy;')
  shader.fragmentShader=bearing+shader.fragmentShader
  // These bounds are deliberately checked. A change in the stock finish
  // should not silently bring the cargo deck back into the reflections.
  function replace(start,stop,code){
   const s=shader.fragmentShader,a=s.indexOf(start),b=s.indexOf(stop,a+1)
   if(a<0||b<0)throw Error('Crew finish: missing '+start)
   shader.fragmentShader=s.slice(0,a)+code+s.slice(b)
  }
  replace('bool cargo=','// Integrate both sides',`
     bool cargo=true;
     vec2 tile=pt*vec2(4.,12.);
     float cut=floor(tile.y*.5);
     float height=cut<.5?.68:cut<1.5?.94:cut<2.5?.96:1.43;
     float v=fract(tile.y),h=v*height,along=tile.x*3.88;
     vec2 uv=pt;
     diffuseColor.rgb*=1.-(1.-smoothstep(5.13,5.48,p.z))*(.094+.049*grit);
     `)
  replace('// Spill on the fixed hardware','#if NUM_DIR_LIGHTS > 0',`
   // Hemisphere visible through adjacent pipes, tanks, window reveals
   // and rolled edges. Never apply a sky term to the direct solar beam.
   mat2 frameS=mat2(vHeadingS,vec2(-vHeadingS.y,vHeadingS.x));
   float accessS=clamp(vCoat.w-1.,0.,1.);
   irradiance*=mix(.36,1.,accessS);
   radiance*=mix(.51,1.,accessS);
   // Two 240 W, 120 lm/W work lights on the inboard lip of each jet
   // carrier. Use the nearer of the two splayed beams. A field stop
   // shields the passenger opening. Only the lens faces emit.
   if(p.z>5.38&&p.z<8.96&&radiusL>4.4){
    vec2 k=sign(p.xy)*.70710678;
    vec2 across=vec2(-k.y,k.x);
    float offset=dot(p.xy,across),side=abs(offset);
    vec2 outboard=offset<0.?-across:across;
    vec3 toLens=vec3(k*6.25+outboard*.248,5.391)-p;
    vec3 dir=toLens*inversesqrt(max(.01,dot(toLens,toLens)));
    vec3 axisS=vec3(-.48*k+.55*outboard,.68345);
    float incidence=max(0.,dot(dir,vec3(worldN.xy*frameS,worldN.z)));
    float aim=max(0.,dot(-dir,axisS));
    float stop=smoothstep(5.42,6.42,p.z)*(1.-smoothstep(8.46,8.96,p.z));
    float shield=max(smoothstep(7.17,7.50,p.z),smoothstep(.98,1.4,side));
    float beam=1242.45*pow(aim,11.)*stop*shield/max(.4,dot(toLens,toLens));
    irradiance+=vec3(.996,.982,.941)*incidence*beam;
    if(abs(p.z-5.391)<.001&&abs(radiusL-6.255)<.022&&abs(side-.248)<.021){
     vec3 eye=geometryViewDir*mat3(viewMatrix);
     eye.xy=eye.xy*frameS;
     float hit=smoothstep(.66,.96,dot(eye,axisS));
     vec3 intercept=p+eye*(1.25/max(.01,-dot(k,eye.xy)));
     hit*=max(smoothstep(7.34,7.5,intercept.z),
              smoothstep(1.28,1.46,abs(dot(intercept.xy,vec2(-k.y,k.x)))));
     totalEmissiveRadiance+=vec3(1.,.96,.88)*hit*1536.;
    }
   }
   // One 180 W lamp per landing leg, 120 lm/W. Evaluate the closest
   // lens in the same local axes as its housing. Ten-power cosine,
   // normalised over 2 pi, with inverse square falloff and a hood.
   if(p.z<4.8 && radiusL>3.8){
    vec3 lamp=vec3(sign(p.x)*3.703,sign(p.y)*4.302,4.754);
    vec3 d=lamp-p;
    vec3 axis=normalize(vec3(.383*sign(p.x),.246*sign(p.y),-1.));
    float a=max(0.,dot(normalize(d),vec3(worldN.xy*frameS,worldN.z)));
    float beam=pow(max(0.,dot(-normalize(d),axis)),10.);
    float coneL=1.-smoothstep(.06,.21,p.z-4.43);
    irradiance+=vec3(1.,.96,.88)*a*beam*coneL*854./max(.38,dot(d,d));
   }
   `)
  replace('float angle=1.-saturate','if(metalFilm||(vCoat',`
     // The silvered laminate sees only the lower hemisphere. A faint
     // second image at the internal interface follows the curved pane.
     vec3 ray=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
     vec3 sun=directionalLights[0].direction*mat3(viewMatrix);
     ray.xy=ray.xy*frameS;
     float rough=.012+min(.09,fwidth(ray.z));
     float hill=.017*sin(ray.x*8.+ray.y*3.)+.009*cos(24.*ray.y);
     float horizon=1.-smoothstep(-rough,rough,ray.z-hill);
     float cosine=abs(dot(geometryNormal,geometryViewDir));
     float mu=max(0.,-ray.z);
     float disk=clamp(2.*sun.z/max(.07,sun.z+mu),0.,1.25);
     vec3 soil=directionalLights[0].color*(.104*RECIPROCAL_PI*disk);
     float grain=texture(foil,ray.xy*vec2(1.4,1.7)+ray.zz*vec2(.6,3.1)).b;
     vec3 reflected=(.58+.68*grain)*mix(irradiance*RECIPROCAL_PI,soil,.67);
     float fresnel=.76+.24*pow(1.-cosine,4.);
     radiance=mix(radiance*.009,reflected*fresnel,horizon);
     // Transmission into a shallow dark cabin. Trace to the recessed
     // roller and the backs of the two seats, lit by diffuse return.
     vec2 st=vSheet-.5;
     vec2 view=vec2(dot(normalize(p.xy).yx*vec2(-1.,1.),(geometryViewDir*mat3(viewMatrix)).xy*frameS),
                    (geometryViewDir*mat3(viewMatrix)).z);
     float rail=1.-smoothstep(.012,.024,abs(st.y-.39-.04*view.y));
     vec2 bay=st-vec2(.21,.132)*view;
     float depth=sign(bay.x)*.018+.015*sin(p.x+2.*p.y);
     vec2 seat=vec2(abs(bay.x)-.198,bay.y+depth);
     vec2 back=vec2(abs(seat.x)-.064,seat.y+.139);
     float seats=1.-smoothstep(.048,.069,length(max(back,vec2(0.))));
     vec2 pad=abs(seat-vec2(0.,.016))-vec2(.041,.047);
     float welt=1.-smoothstep(.014,.033,length(max(pad,vec2(0.))));
     float stem=(1.-smoothstep(.006,.013,abs(abs(seat.x)-.033)))*
                (1.-smoothstep(.027,.041,abs(seat.y+.064)));
     float trim=1.-smoothstep(.006,.017,abs(seat.x+.048));
     float opening=1.-smoothstep(.37,.5,max(abs(st.x),abs(st.y)));
     irradiance*=.16+.62*opening;
     vec3 transmitted=irradiance*RECIPROCAL_PI+.034*soil;
     radiance+=transmitted*vec3(.92,.84,.72)*(.038+1.77*rail+(.31+.85*trim)*seats+.58*welt+.91*stem)*opening;
    }
    `)
  shader.fragmentShader=shader.fragmentShader
   .replace('if(finishId==3.){',`if(finishId==4.){
     // Neutral reflective coating, with a slightly cool absorbing layer.
     diffuseColor.rgb=vec3(.209,.242,.261);
     metalnessFactor=.993;
     roughnessFactor=.046;
     slope*=.042;
    }else if(finishId==3.){`)
   .replace('float rub=0.;',`float rub=0.;
     if(p.x>5.15 && abs(p.y)<.75 && p.z>5.39 && p.z<7.6){
      float bezel=length(vec2(p.y,p.z-6.77));
      float grip=length(vec2(p.y-.32,p.z-6.27));
      float boot=1.-smoothstep(5.49,5.83+.12*grit,p.z);
      float stain=saturate(.72*boot+.41*(1.-smoothstep(.26,.326,bezel)));
      float arc=(1.-smoothstep(.021,.088,abs(grip-.32)))*smoothstep(6.19,6.31,p.z);
      rub=(.94*arc+1.41*stain+.23*(1.-smoothstep(.05,.14,grip)));
     }`)
   .replace('if(textile){',`if(finishId==4.){
     reflectedLight.directSpecular=mix(prior,reflectedLight.directSpecular,.14);
    }
    if(textile){`)
   .replace('radiance=radiance*(1.-cover)+solar*gain;',`
     radiance=radiance*(1.-cover)+solar*gain;
     radiance*=mix(.43,1.,accessS);
    `)
   .replace('vec3 atL=p+podBase;',`
     vec3 atL=p+podBase;
     rayL.xy=rayL.xy*frameS;
     sunL.xy=sunL.xy*frameS;
    `)
   .replace('1.04-w,1.04+w','1.06-w,1.06+w').replace('1.0816-d*d','1.1236-d*d')
   .replace('6.-delta.z','4.84-delta.z').replace('6.-atL.z','4.62-atL.z')
   .replace('cargo?8.:1.','cargo?12.:1.').replace('cargo?4.:.5','cargo?6.:.5')
   .replace('1.3/768.','2.1/2304.')
   .replace('vec2(2.94);','vec2(4.63);').replace('abs(p.z-6.38)','abs(p.z-5.08)')
   .replace('vec2(2.94,0.)','vec2(3.97,0.)').replace('originL,4.2','originL,2.98')
   .replace(',-.68,.68)',',-.16,.16)').replace('1.95-.156','1.425-.105').replace('-.156*diagonal','-.105*diagonal')
   .replace('atL.z<5.94','atL.z<4.84').replace('5.96-atL.z','4.86-atL.z').replace('3.98-w,4.06+w','4.89-w,5.04+w')
 }
 return m
}
