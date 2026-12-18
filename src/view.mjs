import * as T from 'three'
import {geometry,box as B,cyl as C,group,tilt,rod,mix} from './mesh.mjs'
import * as H from './hardware.mjs'
import {ground,clamp,cell,dirs,G} from './sim.mjs'
const pi=Math.PI,V=(...p)=>new T.Vector3(...p),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
function pack(fn){
 const arr=geometry(fn),p=new Float32Array(arr.length/2),c=new Float32Array(p.length)
 for(let i=0;i<p.length;i+=3)for(let j=0;j<3;j++){p[i+j]=arr[2*i+j];c[i+j]=arr[2*i+j+3]**2.17}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();return g
}
function label(str,size=74,color='#151f28'){
 const c=document.createElement('canvas');c.width=1024;c.height=144
 let x=c.getContext('2d');x.fillStyle=color;x.textAlign='center';x.font='bold '+size+'px Arial';x.fillText(str,512,104)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.Mesh(new T.PlaneGeometry(2.23,.32),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}))
}
function halo(color,size){
 const c=document.createElement('canvas');c.width=c.height=64
 const q=c.getContext('2d'),g=q.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffff77');g.addColorStop(.45,'#ffffff19');g.addColorStop(1,'#ffffff00')
 q.fillStyle=g;q.fillRect(0,0,64,64)
 let s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.scale.setScalar(size);return s
}
function landscape(s,rnd){
 const put=(o,x,y,z)=>{s.add(o);return loc(o,x,y,z)}
 const tex=new T.TextureLoader().load('regolith.jpg')
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(5.5,5.5);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6
 let g=new T.PlaneGeometry(140,140,312,312),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i)
  // Concentrate vertices in the playable basin.
  x*=.28+.72*(x/70)**4;y*=.28+.72*(y/70)**4
  let d=Math.hypot(x,y),h=ground(x,y)+clamp((d-17)/17)*(.81+Math.cos(.29*x)*Math.sin(y*.31)*.91+Math.sin(.13*x-.22*y)*1.25+rnd()*.49)
  p.setXYZ(i,x,y,h-.024);g.attributes.uv.setXY(i,x/140+.5,y/140+.5)
 }
 g.computeVertexNormals()
 const groundMat=new T.MeshStandardMaterial({map:tex,color:0xaaa9a9,roughness:1,bumpMap:tex,bumpScale:.019})
 const terrain=put(new T.Mesh(g,groundMat));terrain.receiveShadow=true
 const noise=()=>rnd()*2-1
 const rg=new T.DodecahedronGeometry(1,0),rocks=put(new T.InstancedMesh(rg,new T.MeshStandardMaterial({roughness:1,flatShading:true}),1900))
 rocks.castShadow=rocks.receiveShadow=true
 for(let j=0;j<rocks.count;j++){
  let x=noise()*21-1,y=noise()*19,d=Math.hypot(x,y),r=.011+Math.pow(rnd(),5)*(.046+clamp((d-5)/10)*.51)
  if(y>-3&&y<2&&x<2&&x>-9)r*=.23
  let a=loc(new T.Object3D(),x,y,ground(x,y)-r*.195-.01)
  a.rotation.set(noise()*.45,noise()*.3,j*1.63);a.scale.set(r*(.7+rnd()),r,r*(.45+rnd()*.7));a.updateMatrix()
  rocks.setMatrixAt(j,a.matrix);let c=.062+rnd()*.16;rocks.setColorAt(j,new T.Color(c*.97,c*.98,c))
 }
 let pos=[]
 for(let i=0;i<2500;i++){let a=rnd()*pi*2,t=rnd()*pi*.5;pos.push(160*Math.sin(a)*Math.cos(t),160*Math.cos(a)*Math.cos(t),160*Math.sin(t))}
 const stars=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
 put(new T.Points(stars,new T.PointsMaterial({color:0x939da8,opacity:.53,transparent:true,size:.92,sizeAttenuation:false})))
 // Stylised remote Earth. Fractal cloud bands and a thin blue limb.
 const earth=new T.Mesh(new T.SphereGeometry(5.6,64,48),new T.ShaderMaterial({
 vertexShader:'varying vec3 p;varying vec3 n; void main(){p=normal;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;varying vec3 n;
 float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec3 p){vec3 a=floor(p),d=fract(p);d=d*d*(3.-2.*d);
 return mix(mix(mix(h(a),h(a+vec3(1,0,0)),d.x),mix(h(a+vec3(0,1,0)),h(a+vec3(1,1,0)),d.x),d.y),mix(mix(h(a+vec3(0,0,1)),h(a+vec3(1,0,1)),d.x),mix(h(a+vec3(0,1,1)),h(a+1.),d.x),d.y),d.z);}
 float f(vec3 x){float a=0.,b=.52;for(int i=0;i<7;i++){a+=b*noise(x);x=x*2.1+4.1;b*=.52;}return a;}
 void main(){float sun=smoothstep(-.04,.6,dot(n,normalize(vec3(-.78,.65,.21))));
 float land=smoothstep(.53,.56,f(p*4.4));float cloud=smoothstep(.42,.70,f(p*vec3(7.,7.,14.)+f(p*4.)*3.6));
 vec3 col=mix(vec3(.021,.16,.34),vec3(.16,.26,.26),land);
 col=mix(col,vec3(.98),cloud)+pow(1.-max(n.z,0.),2.)*vec3(.35,.62,1.);gl_FragColor=vec4(col*sun+.004,1.);
 #include <colorspace_fragment>
 }`}))
 put(earth,13,112,19)
 return {terrain,earth,rocks}
}
export function view(canvas){
 let seed=554;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,.047,264)
 cam.up.set(0,0,1);scene.background=new T.Color(0x01030a)
 const {terrain,earth,rocks}=landscape(scene,rnd)
 const sun=new T.DirectionalLight(0xfff1de,4.15);loc(sun,-12,-14,13);sun.target.position.set(-1,0,0)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.15,far:55})
 sun.shadow.bias=-.00011;sun.shadow.normalBias=.009
 const fill=loc(new T.HemisphereLight(0xc6ddff,0x868696,.91),0,0,10)
 const edge=loc(new T.DirectionalLight(0xbddaff,1.07),7,8,3)
 scene.add(sun,sun.target,fill,edge)
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.31,roughness:.51,side:T.DoubleSide})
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
 const work=add(base,new T.PointLight(0x7ceeff,2,3),-2.31,-.1,2.05)
 const flames=[]
 const fire=(x,y,z,side)=>{
  let o=group3(base,x,y,z)
  for(let j=0;j<3;j++){
   let q=add(o,new T.Mesh(new T.ConeGeometry(.235-j*.069,1,12,1,true),new T.MeshBasicMaterial({color:[0x447bff,0x5deaff,0xffffff][j],side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,opacity:.28+j*.17,depthWrite:false})),0,.5,0)
  }
  o.rotation.z=side?0:pi/2
  if(side)o.rotation.x=-pi/2
  add(o,halo(0x72cfff,1.7))
  flames.push({o,side})
 }
 for(let j=0;j<6;j++)fire(-8.74,.76*Math.cos(j*pi/3),1.61+.76*Math.sin(j*pi/3),0)
 for(let y of [-.73,.73])fire(-1.38,y,.43,1)
 const lattice=group3(base),boxes=new Map(),tileGeom=new T.BoxGeometry(.975,.975,1)
 const tileMat=new T.MeshBasicMaterial({visible:false})
 const cargo=pack(H.cargo),tire=pack(H.tire),vehicle=pack(H.roverBody)
 const utility=make(base,()=>{}),beacon=add(base,halo(0x46edff,1.71),-2.7,-1.96,1.02)
 const workers=[0,1].map(i=>{let a=group3(base);make(a,()=>H.carriage(i));return a})
 const armMesh=make(base,()=>{}),shine=add(base,halo(0x42faff,1.6))
 const material=make(base,()=>{}),carrier=make(base,()=>{})
 const highlight=add(base,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0xffc554,depthTest:false,transparent:true,opacity:.98})))
 const ghost=add(base,new T.Mesh(tileGeom,new T.MeshBasicMaterial({color:0x51ffd6,opacity:.135,transparent:true,depthWrite:false})))
 const outline=add(ghost,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0x73ffe7,transparent:true,opacity:.92})))
 const fleet=[],ore=new Map(),glow=halo(0xffa12b,1.2)
 const shiplet=make(scene,()=>{
  C(0,0,.56,.58,1.06,'c9cfd3',16);C(0,0,.68,.598,.13,'ea6324',16)
  C(0,0,1.18,.47,.25,'8a949d',12);C(0,0,1.36,.31,.16,'384351',12)
  for(let i of [-1,1])for(let k of [-1,1])rod([.66*i,.66*k,0],[.31*i,.31*k,.59],.051,'454e56')
 })
 add(shiplet,halo(0x70dfff,2),0,0,-.1)
 let projectile=mesh(scene,cargo);add(projectile,halo(0x8cddff,2))
 let beltBoxes=[],pulse=add(base,halo(0xffc25c,1))
 const fall=mesh(scene,cargo),streak=add(fall,halo(0xffb568,2))
 const dustG=new T.BufferGeometry(),pt=new Float32Array(480*3)
 dustG.setAttribute('position',new T.BufferAttribute(pt,3))
 const dust=add(scene,new T.Points(dustG,new T.PointsMaterial({size:.053,color:0xb8a99b,transparent:true,opacity:.71,depthWrite:false})))
 dust.frustumCulled=false
 let motes=Array.from({length:480},()=>[rnd()*pi*2,rnd(),rnd()])
 let prev='',W=0,Ht=0,Q,old='',cameraPos=null,aim=null,prevMode='',frameTime=0
 let ray=new T.Raycaster()
 const project=vec=>{let v=vec.clone().project(cam);return [(v.x+1)*W/2,(1-v.y)*Ht/2,v.z<1&&v.z>-1]}
 const post=(x,y,z)=>project(base.localToWorld(V(x,y,z)))
 function draw(w,u,dt){
  let t=u.intro,land=t>=9,j=w.jobs[0],clock=w.t,aspect=innerWidth/innerHeight
  if(W!==innerWidth||Ht!==innerHeight||Q!==u.lite){
   W=innerWidth;Ht=innerHeight;Q=u.lite
   renderer.setPixelRatio(Q?.73:Math.min(1.8,devicePixelRatio,Math.sqrt(2800000/(W*Ht))))
   renderer.setSize(W,Ht,false);cam.aspect=aspect;renderer.shadowMap.enabled=!Q
   rocks.visible=!Q;metal.needsUpdate=true;terrain.material.needsUpdate=true
  }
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
  let print=w.jobs.find(job=>job.p<1)
  work.intensity=print?3+Math.sin(clock*30):1.2
  shine.visible=material.visible=!!print
  if(print){
   replace(material,()=>print.k?H.plant(print.k):H.frame(print.h))
   let z=1.38+(print.k?0:print.h*.76*print.p)
   material.scale.set(.83,.83,.76*print.p);loc(material,-2.7,0,z)
   loc(shine,-2.64+.3*Math.sin(24*clock),-.38,1.41+.82*print.p)
  }
  carrier.visible=!!j&&j.p===1&&!j.fixed
  let arm=[]
  workers.forEach((o,i)=>{
   let s=i===0?-1:1,home=[-1.23,s*.697,1.19],v=home,p=[-.89,.697*s,1.75]
   o.visible=t>6.9
   let job=w.jobs.find(k=>k.who===i)
   o.rotation.set(0,0,0)
   if(job===j&&j&&j.p===1){
    const a=j.time,d=j.dest
    let path=j.path.map(id=>cell(w,id)).filter(Boolean).map(c=>[c.x,c.y,c.z+.017])
    path.unshift(home)
    let f=clamp(Math.min((a-.65)/j.road,1-(a-1.92-j.road)/j.road))*(path.length-1)
    let k=Math.min(path.length-2,Math.floor(f))
    v=mix(path[k],path[k+1],smooth(f-k))
    if(k>0){
     let dx=path[k+1][0]-path[k][0],dy=path[k+1][1]-path[k][1],dz=path[k+1][2]-path[k][2]
     if(Math.abs(dz)>.02){
      let climb=smooth((f-k)*4)*smooth((k+1-f)*4)
      v[0]+=.61*climb
      o.rotation.y=pi/2*climb
     }else o.rotation.z=Math.atan2(dy,dx)
    }
    const to=[d.x,d.y,d.z+(j.k?.78:.075)]
    const pick=[-2.69,0,1.38+(j.k?.61:.76*j.h)],fold=[v[0]+.28,v[1],v[2]+.93]
    let stretch=smooth((a-.69-j.road)/.87)*(1-smooth((a-j.road-1.64)/.39))
    p=mix(mix(pick,fold,smooth(a/.61)),to,stretch)
    if(carrier.visible){
     let sc=.8-.42*smooth(a/.56)+.62*stretch
     loc(carrier,p[0],p[1],p[2]-(j.k?.77*sc:.069));carrier.scale.setScalar(sc)
     replace(carrier,()=>j.k?H.plant(j.k):H.frame(j.h))
    }
   }else if(job&&job.p<1)p=[-2.27,.44*s,1.72+job.p*.49]
   loc(o,...v);arm.push([[v[0],v[1],v[2]+.37],p,i?'377c94':'e06b18'])
  })
  armMesh.visible=t>6.9
  let mark=JSON.stringify(arm);if(old!==mark){old=mark;replace(armMesh,()=>arm.forEach(a=>H.arm(...a)))}
  beacon.visible=t>7.3;beacon.material.opacity=.68+.31*Math.cos(clock*3)
  while(fleet.length<w.rovers.length){
   let o=group3(scene),body=mesh(o,vehicle),wheels=[]
   for(let x of [-.418,0,.418])for(let s of [-1,1]){
    let wheel=mesh(o,tire,x,s*.457,.18);wheel.rotation.x=pi/2;wheels.push(wheel)
   }
   let tool=make(o,()=>H.arm([.29,-.13,.635],[.61,-.11,.49],'e27a2c'))
   let light=add(o,halo(0xa8efff,.66),.613,-.23,.42)
   let pack0=mesh(o,cargo,-.244,0,.58)
   fleet.push({o,wheels,pack0,tool,light})
  }
  fleet.forEach(({o,wheels,pack0,tool},i)=>{
   let r=w.rovers[i];o.visible=!!r&&t>7.42
   if(!o.visible)return
   let {x,y,a}=r,x1=Math.cos(a)*.35,y1=Math.sin(a)*.35
   if(!land){const f=smooth((t-7.42)/1.58);y=-.7-2.15*f;x=-1.15}
   loc(o,x,y,ground(x,y)+.02+(!land?.96*(1-smooth((t-7.42)/1.58)):0))
   o.rotation.set(Math.atan((ground(x-y1,y+x1)-ground(x+y1,y-x1))/.7),-Math.atan((ground(x+x1,y+y1)-ground(x-x1,y-y1))/.7),a,'ZYX')
   pack0.visible=!!r.load;wheels.forEach(wheel=>wheel.rotation.z=r.wheel)
   if(r.grip>0||tool.userData.active){
    let k=Math.sin(r.grip*pi);tool.userData.active=r.grip>0
    replace(tool,()=>H.arm([.29,-.13,.635],[.61-.78*k,-.11,.49+.49*k],'e27a2c'))
   }
  })
  for(let [id,o] of ore)if(!w.rocks.some(a=>a.id===id)){o.removeFromParent();ore.delete(id)}
  for(let a of w.rocks)if(!ore.has(a.id)){
   let o=mesh(scene,cargo,a.x,a.y,ground(a.x,a.y)+.01);o.rotation.set(.09,-.12,1.3*a.id);o.scale.setScalar(1.19)
   o.userData.id=a.id;ore.set(a.id,o);add(o,glow.clone(),0,0,.34)
  }
  shiplet.visible=!!w.order&&w.order.left<=5
  if(shiplet.visible)loc(shiplet,-5.7,2.9,ground(-5.7,2.9)+.2+w.order.left**2*.52)
  let port=w.cells.find(c=>c.k==='driver'),age=w.t-w.last
  projectile.visible=!!port&&!!w.last&&age<1.75
  if(projectile.visible)loc(projectile,port.x+.46+age*7,port.y,port.z+.77+age*6)
  pulse.visible=w.pulse>.01&&!!j
  if(pulse.visible){loc(pulse,j.dest.x-.44,j.dest.y-.44,j.dest.z+.06);pulse.scale.setScalar(w.pulse*2)}
  const belts=w.cells.filter(a=>a.k==='belt')
  while(beltBoxes.length<belts.length)beltBoxes.push(mesh(base,cargo))
  beltBoxes.forEach((o,i)=>{
    let b=belts[i];o.visible=!!b
    if(b){o.scale.setScalar(.55);loc(o,b.x+(clock*.44%1-.5)*.718,b.y,b.z+.29)}
  })
  fall.visible=!!w.fall
  if(w.fall){let a=w.fall,l=1.5-w.t+a.born;loc(fall,a.x+1.25*l,a.y-l,ground(a.x,a.y)+6*l+G*l*l/2);fall.rotation.y=clock*6}
  let hit=w.rocks.at(-1),burn=hit&&hit.born&&w.t-hit.born<1.45
  dust.visible=!!burn||t>1&&t<7.45
  if(dust.visible){
   for(let i=0;i<motes.length;i++){
    let [a,v,f]=motes[i],time=burn?clock-hit.born:(t+f)%1.2
    let h=(burn?1.32:.65)*v*time-G*time*time/2
    let r=(burn?0:1)+time*(.2+3*f)
    pt[i*3]=(burn?hit.x:-7.22+turn*5.8)+Math.cos(a)*r
    pt[i*3+1]=(burn?hit.y:0)+Math.sin(a)*r
    pt[i*3+2]=(burn?ground(hit.x,hit.y):0)+h-(h<0?9:0)
   }
   dustG.attributes.position.needsUpdate=true
  }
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
  renderer.render(scene,cam)
  return {project,post,ground:(x,y,h)=>project(V(x,y,ground(x,y)+h)),r:project(fleet[0].o.localToWorld(V(0,0,1.44)))}
 }
 return {draw,pick(x,y,build){
  ray.setFromCamera(new T.Vector2(2*x/W-1,1-2*y/Ht),cam)
  let hits=ray.intersectObjects([...(build?boxes:ore).values()],false)
  if(hits.length)return {id:hits[0].object.userData.id}
  if(build&&ghost.visible&&ray.intersectObject(ghost,false).length)return {place:true}
  const p=ray.intersectObject(terrain,false)[0]?.point
  return p?{x:p.x,y:p.y}:null
 }}
}
