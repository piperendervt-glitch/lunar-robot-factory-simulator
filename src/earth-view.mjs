// Picture of the test yard. It reads the rover and the weather and decides nothing.
import * as T from 'three'
import {height,LANE,bumps,dune} from './earth-yard.mjs'
import {paintGround,groundMaterial,tracks} from './earth-ground.mjs'
import {skyDome,sunlight} from './earth-sky.mjs'
import {grass,forest,hills,woodwork,lettering,mast,falling,air,random} from './earth-scenery.mjs'
import {buildRover,partMaterials} from './earth-parts.mjs'
import {conditions,windVector} from './earth-env.mjs'
import {cover as raised,matrix} from './earth-rover.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function sheet(x0,x1,y0,y1,nx,ny,z=height,drop=()=>0){
 const p=new Float32Array((nx+1)*(ny+1)*3),n=new Float32Array(p.length),idx=[],e=.006
 for(let j=0,i=0;j<=ny;j++)for(let k=0;k<=nx;k++,i+=3){
  const x=x0+(x1-x0)*k/nx,y=y0+(y1-y0)*j/ny,a=(z(x-e,y)-z(x+e,y))/(2*e),b=(z(x,y-e)-z(x,y+e))/(2*e),l=1/Math.hypot(a,b,1)
  p.set([x,y,z(x,y)-drop(x,y)],i);n.set([a*l,b*l,l],i)
  if(j<ny&&k<nx){const q=j*(nx+1)+k;idx.push(q,q+1,q+nx+2,q,q+nx+2,q+nx+1)}
 }
 const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(idx)
 return g
}
// The boards of ramps and deck are timber, so the soil under them is level.
const soil=(x,y)=>x>-11.4&&x<-2.7&&y>-6.4&&y<.2?0:height(x,y)
export async function yardView(canvas,{name,pause=()=>Promise.resolve(),graphics,quality=graphics?([.55,.75,1,graphics.cinematic?1.3:1.1][graphics.density]??1):1}={}){
 const renderer=new T.WebGLRenderer({canvas,antialias:graphics?.aa!==0,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=graphics?.shadow!==0;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene,cam=new T.PerspectiveCamera(42,1,.02,4000);cam.up.set(0,0,1)
 const fog=scene.fog=new T.FogExp2(0xffffff,.001)
 const sun=new T.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.setScalar(graphics?[512,1024,2048,4096][graphics.shadow]||4096:4096);sun.shadow.bias=-.0002;sun.shadow.normalBias=.012;sun.shadow.radius=2.2;scene.add(sun,sun.target)
 const paints=paintGround(renderer)
 for(let i=0;i<paints.passes;i++){paints.draw(i);if(i%4===3)await pause(.05+.25*i/paints.passes)}
 const print=tracks(renderer);air.rut.value=print.texture
 const earth=groundMaterial(paints,print.texture),g=earth.userData.uniforms
 const ground=new T.Group;scene.add(ground)
 const put=geo=>{const o=new T.Mesh(geo,earth);o.receiveShadow=true;ground.add(o);return o}
 // Fine where wheels sink or bumps rise, coarse out in the meadow.
 const strip=(x,y)=>y>bumps.y0-.03&&y<bumps.y1+.03&&x>-10.95&&x<-2.45
 const fine=(x,y)=>x>LANE.x0&&x<LANE.x1&&y>-4&&y<4||((x-dune.x)/dune.rx)**2+((y-dune.y)/dune.ry)**2<1.2&&y>1.8
 put(sheet(-18,20,-11,11,380,220,soil,(x,y)=>strip(x,y)||fine(x,y)?.06:0))
 put(sheet(LANE.x0,LANE.x1,-4,4,Math.round(550*quality),Math.round(400*quality)))
 put(sheet(-11.02,-2.5,bumps.y0,bumps.y1,852,28))
 put(sheet(dune.x-3.45,dune.x+3.45,1.8,dune.y+2.05,345,200,height))
 await pause(.4)
 {const n=96,rings=30,p=[],m=[],idx=[]
  for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){const a=i/n*6.2831853,c=Math.cos(a),s=Math.sin(a),k=1/Math.max(Math.abs(c)/18.8,Math.abs(s)/10.9),t=(j/rings)**2.4,r=k+(240-k)*t,x=1+c*r,y=s*r;p.push(x,y,height(x,y)-.004);m.push(0,0,1);if(j<rings&&i<n){const q=j*(n+1)+i;idx.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2)}}
  const o=new T.BufferGeometry;o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setAttribute('normal',new T.Float32BufferAttribute(m,3));o.setIndex(idx);o.computeVertexNormals();put(o)}
 const green=new T.Group;scene.add(green);const lawn=grass(quality),blades=lawn.geometry.instanceCount;green.add(lawn);await pause(.55)
 green.add(forest());await pause(.68)
 const far=hills();green.add(far)
 const wood=woodwork(),paint=lettering(name),station=mast();scene.add(wood,paint,station)
 const drops=falling();scene.add(drops.rain,drops.snow)
 const sky=skyDome(renderer);scene.add(sky.dome)
 const around=new T.Scene,dome2=sky.dome.clone();around.add(dome2)
 const pmrem=new T.PMREMGenerator(renderer);let reflection
 // Grains thrown up by a slipping wheel.
 const GR=700,grains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),GR),flying=Array.from({length:GR},()=>({life:0})),dice=random(8);let nextGrain=0
 grains.frustumCulled=false;grains.castShadow=true;grains.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(grains);for(let i=0;i<GR;i++){grains.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));grains.setColorAt(i,new T.Color(1,1,1))}
 const mats=partMaterials(),dryRough=Object.fromEntries(Object.entries(mats).map(([k,m])=>[k,m.roughness]))
 let rover,parts,look={yaw:-2.55,pitch:.2,dist:1.3,at:V(0,0,.1)},eyeView=false,env,now,exposure=1
 const last=[null,null,null,null]
 const tint={sand:[.42,.31,.19],loam:[.10,.065,.04],clay:[.24,.16,.10],gravel:[.2,.18,.15],grass:[.12,.12,.05],snow:[.85,.87,.9],regolith:[.12,.115,.11]}
 function build(p){if(rover){rover.traverse(o=>o.geometry?.dispose());rover.removeFromParent()}parts=p;rover=buildRover(p,mats);scene.add(rover)}
 // A second, faint rover: where a far one last said it was.
 let faint=null,faintParts,faintMats
 function ghost(o){
  if(!o){if(faint)faint.visible=false;return}
  if(!faint||faintParts!==o.p){
   if(faint){faint.traverse(q=>q.geometry?.dispose());faint.removeFromParent()}
   faintMats??=Object.fromEntries(Object.entries(mats).map(([k,m])=>{const c=m.clone();c.transparent=true;c.opacity=.3;c.depthWrite=false;return [k,c]}))
   faintParts=o.p;faint=buildRover(o.p,faintMats);faint.traverse(q=>{q.castShadow=false});scene.add(faint)
  }
  faint.visible=true;faint.position.set(...o.pos);faint.quaternion.set(...o.q);faint.userData.wheels.forEach((w,i)=>{w.rotation.y=o.wheels[i].angle%(Math.PI*2)})
 }
 // Light of one weather. `again` also makes a new sky, which takes a while.
 function light(e){
  env=e;now=conditions(e)
  const moon=e.place==='moon',up=now.sun[2],haze=6e-6*(1+5*e.cover**4+(e.humidity>.85?3:0)+(e.snow?3:0))
  sky.uniforms.sun.value.set(...now.sun);sky.uniforms.haze.value=haze;sky.uniforms.cover.value=e.cover;sky.uniforms.storm.value=e.rain?Math.min(1,e.rain/14):0
  sky.show.moon.value=+moon;dome2.material=sky.dome.material
  const c=moon?[1,1,1]:sunlight(up,haze),share=moon?1:clamp(1-1.17*e.cover**3,0,1)
  sun.color.setRGB(c[0],c[1],c[2]);sun.intensity=(up>-.01?20:0)*share;sky.show.disc.value.setRGB(...c).multiplyScalar(share)
  // A camera opens up under cloud, though not all the way.
  const level=20*Math.max(0,up)*c[1]*share+ (moon?0:20*Math.max(.02,up)*(.18+.12*e.cover))
  exposure=moon?.24:clamp(4.6/(level+1.4),.16,4)*(e.snow?.80:1)*(1+.55*e.cover**6)
  renderer.toneMappingExposure=exposure
  g.wet.value=now.wet;g.moon.value=+moon;g.snow.value=e.snow>.005?1:0;air.snow.value=g.snow.value;g.rain.value=e.rain?Math.min(1,e.rain/8):0
  air.lit.value.copy(sun.color).multiplyScalar(sun.intensity*.055)
  green.visible=!moon;fog.density=moon?0:.0009+.004*(e.humidity>.85)+.003*(e.rain/20)+(e.snow?.006:0)+.0012*e.cover
  drops.rain.visible=!moon&&e.rain>0;drops.snow.visible=!moon&&e.snow>.005
  if(e.rain)drops.rain.geometry.instanceCount=Math.round(9000*Math.min(1,e.rain/20+.15))
  const h=g.snow.value?raised(e):0;ground.position.z=h;paint.visible=!h&&!moon;for(const m of wood.userData.mats){m.roughness=.78-.4*now.wet;m.color.copy(m.userData.dry??=m.color.clone()).multiplyScalar(1-.42*now.wet)}
  for(const [k,m] of Object.entries(mats))m.roughness=dryRough[k]*(e.rain?.55:1)
 }
 // The colour of the lowest sky, for haze and for what lies far off.
 function horizon(){
  const w=16,b=new Uint16Array(w*4),s=[0,0,0];
  for(let i=0;i<8;i++){renderer.readRenderTargetPixels(horizon.target(),i*128,40,1,1,b);for(let k=0;k<3;k++)s[k]+=T.DataUtils.fromHalfFloat(b[k])/8}
  const c=new T.Color(...s);fog.color.copy(c)
  const lit=(sun.intensity*Math.max(0,now.sun[2])+3)*.022
  for(const m of far.userData.mats)m.color.setRGB(.42*lit,.62*lit,.26*lit).lerp(c,1-(1-m.userData.veil)*(1-.75*env.cover*(env.humidity>.85?1:.4)))
  if(env.snow)for(const m of far.userData.mats)m.color.lerp(c,.6)
  drops.uniforms.light.value=Math.max(...s)*1.1
  sky.show.ground.value.setRGB(.10,.125,.05).multiplyScalar((sun.intensity*Math.max(0,now.sun[2])+s[1]*3)/Math.PI*(env.snow?6:1))
 }
 horizon.target=()=>sky.now()
 function reflect(){
  const d=sky.show.disc.value.clone();sky.show.disc.value.setRGB(0,0,0);const o=pmrem.fromScene(around,0,.1,100);sky.show.disc.value.copy(d)
  reflection?.dispose();reflection=o;scene.environment=env.place==='moon'?null:o.texture
  if(env.place==='moon'&&!moonFill.parent)scene.add(moonFill);else if(env.place!=='moon')moonFill.removeFromParent()
 }
 const moonFill=new T.HemisphereLight(0x000000,0x8a8780,2.2)
 async function weather(e,wait=pause){
  light(e)
  for(let i=0;i<sky.parts;i++){sky.begin(i);await wait(.75+.2*i/sky.parts)}
  horizon();reflect()
 }
 // The rover stays in the middle of what the panel leaves free.
 function resize(w,h,ratio,right=0,below=0){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);cam.aspect=w/h;cam.setViewOffset(w,h,right/2,below/2,w,h)}
 const M=new T.Matrix4,Q=new T.Quaternion,S=V(1,1,1),P=V(0,0,0)
 function stamp(o){
  const m=matrix(o.q),h=Math.atan2(m[3],m[0])
  o.wheels.forEach((w,i)=>{
   const x=o.pos[0]+m[0]*w.at[0]+m[1]*w.at[1]+m[2]*w.at[2],y=o.pos[1]+m[3]*w.at[0]+m[4]*w.at[1]+m[5]*w.at[2],was=last[i]
   const soft=!['concrete','timber'].includes(w.ground)
   if(w.load<=0||!soft){last[i]=null;return}
   if(!was||Math.hypot(x-was[0],y-was[1])>1){last[i]=[x,y];return}
   const d=Math.hypot(x-was[0],y-was[1]);if(d<.004)return
   const n=Math.min(24,Math.ceil(d/.012))
   for(let k=1;k<=n;k++)print.add(was[0]+(x-was[0])*k/n,was[1]+(y-was[1])*k/n,h,Math.max(.007,d/n*.7),Math.max(w.sink,w.ground==='grass'?.001:.0012),o.p.width,o.way-d*(1-k/n),clamp(Math.abs(w.slip)*1.6,0,1))
   last[i]=[x,y]
   const c=tint[w.ground],throwing=Math.abs(w.slip)*Math.abs(w.omega)*o.p.wheel/2
   if(c&&w.ground!=='grass'&&throwing>.12)for(let k=0;k<3;k++)if(dice()<throwing*1.6){
    const f=flying[nextGrain],j=nextGrain;nextGrain=(nextGrain+1)%GR
    const s=Math.sign(w.omega),a=.5+dice()*.7,v=throwing*(.5+dice()*.9)*(env.wet>.5&&w.ground!=='sand'?.6:1)
    Object.assign(f,{life:2,x:x-s*Math.cos(h)*o.p.wheel*.33,y:y-s*Math.sin(h)*o.p.wheel*.33,z:height(x,y)+.012,u:o.vel[0]-s*Math.cos(h)*v*Math.cos(a)+(dice()-.5)*.25,v:o.vel[1]-s*Math.sin(h)*v*Math.cos(a)+(dice()-.5)*.25,w:v*Math.sin(a)*1.3+.12,r:.0007+dice()**3*.0026})
    f.x+=(dice()-.5)*o.p.width*.8*-Math.sin(h);f.y+=(dice()-.5)*o.p.width*.8*Math.cos(h)
    grains.setColorAt(j,new T.Color(...c).multiplyScalar((.7+dice()*.6)*(1-.45*now.wet)));grains.instanceColor.needsUpdate=true}
  })
 }
 function fly(dt){let any=false
  flying.forEach((f,i)=>{if(f.life<=0)return;any=true
   if(f.w!==null){f.w-=now.g*dt;f.x+=f.u*dt;f.y+=f.v*dt;f.z+=f.w*dt;const z=height(f.x,f.y)+ground.position.z;if(f.z<=z){f.z=z;f.w=null}}
   f.life-=f.w===null?dt:0;const r=f.life>0?f.r*Math.min(1,f.life*3):0;grains.setMatrixAt(i,M.compose(P.set(f.x,f.y,f.z),Q.identity(),S.setScalar(r)))})
  if(any)grains.instanceMatrix.needsUpdate=true;S.setScalar(1)}
 const target=V(0,0,.1)
 function frame(o,e,dt){
  if(env.place!==e.place||Math.abs(env.wet-e.wet)>.01)light(e)
  if(parts!==o.p){build(o.p)}
  if(dt)stamp(o)
  print.draw();fly(dt)
  air.time.value+=dt;g.time.value=air.time.value
  const wind=now.rho?windVector(e,.5,o.t):[0,0,0];air.wind.value.set(wind[0],wind[1]);drops.uniforms.wind.value.set(wind[0]*1.4,wind[1]*1.4)
  station.userData.turn(now.rho?windVector(e,2.6,o.t):[0,0,0],dt,air.time.value)
  rover.position.set(...o.pos);rover.quaternion.set(...o.q);rover.userData.wheels.forEach((w,i)=>{w.rotation.y=o.wheels[i].angle%(Math.PI*2)})
  const m=matrix(o.q),yaw=Math.atan2(m[3],m[0]),low=o.pos[2]-height(o.pos[0],o.pos[1])-ground.position.z
  g.rover.value.set(o.pos[0],o.pos[1],yaw,m[8]>.5?clamp(1.6-low/o.p.cg*.6,0,1):.3);g.under.value.set(o.s.long+.05,o.p.track+o.p.width)
  if(eyeView){
   const eye=rover.userData.eye.clone().applyQuaternion(rover.quaternion).add(rover.position);cam.position.copy(eye);cam.fov=68
   cam.up.set(0,0,1).applyQuaternion(rover.quaternion);cam.lookAt(eye.clone().add(V(1,0,-.22).applyQuaternion(rover.quaternion)));look.at.copy(rover.position)
  }else{
   cam.up.set(0,0,1);cam.fov=42;look.at.lerp(target.set(o.pos[0],o.pos[1],o.pos[2]+.02),dt?1-Math.exp(-dt*9):1)
   const c=Math.cos(look.pitch);cam.position.set(look.at.x+Math.cos(look.yaw)*c*look.dist,look.at.y+Math.sin(look.yaw)*c*look.dist,look.at.z+Math.sin(look.pitch)*look.dist)
   cam.position.z=Math.max(cam.position.z,height(cam.position.x,cam.position.y)+ground.position.z+.05);cam.lookAt(look.at)
  }
  cam.updateProjectionMatrix();drops.uniforms.eye.value.copy(cam.position)
  const span=clamp(look.dist*2.2,3.2,15),d=V(...now.sun),tx=span*2/4096
  // Whole texels, or shadow edges crawl as the rover moves.
  sun.target.position.set(Math.round(look.at.x/tx/16)*tx*16,Math.round(look.at.y/tx/16)*tx*16,0);sun.position.copy(sun.target.position).addScaledVector(d,30)
  const s=sun.shadow.camera;if(s.right!==span){s.left=s.bottom=-span;s.right=s.top=span;s.near=5;s.far=60;s.updateProjectionMatrix();sun.shadow.normalBias=.004+span*.0012}
  if(dt&&env.place!=='moon')sky.drift(dt)
  renderer.render(scene,cam)
 }
 return {scene,cam,renderer,look,weather,light,resize,frame,ghost,
  get onboard(){return eyeView},set onboard(v){eyeView=v},
  smooth:()=>print.clear(),
  thin(share){lawn.geometry.instanceCount=Math.round(blades*share)},
  lift:()=>last.fill(null),
  behind(o){const m=matrix(o.q);look.yaw=Math.atan2(m[3],m[0])+Math.PI;look.pitch=.32},
  dispose(){sky.dispose();paints.dispose();print.dispose();pmrem.dispose();reflection?.dispose();scene.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){m.map?.dispose();m.dispose()}});renderer.dispose();renderer.forceContextLoss?.()}}
}
