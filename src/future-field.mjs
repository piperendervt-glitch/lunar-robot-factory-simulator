// Read-only far field of the excursion. All positions use the site's
// surveyed height datum. Only the rendering transforms follow the
// curvature of the outer relief rings.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {solarBox} from './future-batches.mjs'
import {box as B,cyl as C,rod as R,group,tilt,stock,lathe} from './mesh.mjs'
import {MOON,clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {brokenBed} from './earth-surface.mjs'
import {parkView,panels,frame as mastFrame} from './park-view.mjs'
import {solarSkin,arrayBraces} from './future-solar.mjs'
import {tower,chassis} from './park-geometry.mjs'
import {guideway,loadingBay} from './driver-view.mjs'
import {driverAxis} from './driver-profile.mjs'
import * as ship from './hardware.mjs'
import {lunarSky} from './future-sky.mjs'
import {flight,hoist,arrivalLead,plumeLight} from './future-flight.mjs'
import {padMarkers,rimLight,taxiLight,taxi,landingFlood} from './future-lighting.mjs'
import {rideDuration} from './future-ride.mjs'
import {beacons,depot,tug} from './future-depot.mjs'

const {abs,min,max,hypot,PI,sin,cos}=Math,both=[-1,1]
function add(parent,name,object=new T.Group()){
 parent.add(object)
 object.name=name
 return object
}
function drop(p,origin){
 const dx=p.x-origin.x,dy=p.y-origin.y,r=max(abs(dx),abs(dy))
 return r<768?0:(dx*dx+dy*dy)*(1-(768/r)**2)/(2*MOON.radius)
}
const distance=(p,e)=>hypot(p.x-e.x,p.y-e.y,p.z-e.z)

// A shared thin-film material integrates grid coverage over a pixel.
// The surveyed rotor pose, panel edges and panel count survive every LOD.
function arrays(parent,plan,kit){
 const root=add(parent,'towers'),sun=lunarSky(plan.utc)
 const near=add(root,'near')
 const looseSoil=new T.MeshStandardMaterial({color:0x615d59,roughness:1})
 const glass=solarSkin()
 const close=parkView({scene:near,metal:kit.metal,looseSoil,cover:glass,brace:arrayBraces})
 const rows=plan.towers.map(t=>({t,...mastFrame(t,sun.az)}))
 const local={park:{units:[]}}
 // The shared laminate maps the original 4 x 10 pattern in mast space.
 const first=rows[0].t
 const sheets=panels(1).scale(first.width/3,1,(first.top-first.bottom)/2)
 sheets.translate(0,-1.2,(first.top+first.bottom)/2)
 function batch(name,g,m=kit.metal,size=rows.length){
  const o=add(root,name,new T.InstancedMesh(g,m,size))
  o.castShadow=o.receiveShadow=true
  o.userData.instances=[]
  return o
 }
 const pv=batch('panels',sheets,glass)
 for(let i=0;i<rows.length;i++)pv.setColorAt(i,new T.Color(1,1,1))
 const mast=batch('lattice',kit.mesh(()=>{tower(0,false);arrayBraces(0)},false).geometry)
 const floor=batch('turntable',kit.mesh(()=>chassis(0),false).geometry)
 // Average the lattice steel into the silhouette when the four chord
 // centres are closer than a few pixels. The distant panel already
 // covers the sub-pixel edge members of the frame.
 const slim=batch('distant-mast',kit.mesh(()=>{
  B(0,0,17.7,.54,.54,32.6,'989491')
 },false).geometry)
 const shoe=batch('supports',kit.mesh(()=>B(0,0,.5,1.38,1.38,1,'736c64'),false).geometry)
 const batches=[pv,mast,floor,slim,shoe]
 function put(o,id,m,dz=0){
  const i=o.count++
  o.userData.instances[i]=id
  o.setMatrixAt(i,m)
  o.instanceMatrix.array[i*16+14]-=dz
 }
 let previous='',plug,leads
 const under=new T.Matrix4()
 return (eye,g,origin)=>{
  const key=[Math.floor(eye.x/6),Math.floor(eye.y/6),Math.floor(eye.z/6),
   Math.round(origin.x/10),Math.round(origin.y/10),g.density,g.tourVR].join()
  if(previous!==key){
   previous=key
   local.park.units=[]
   for(const o of batches)o.count=0
   for(const entry of rows){
    const {t,deck,rotor}=entry
    const d=hypot(eye.x-t.x,eye.y-t.y,eye.z-clamp(eye.z,t.baseZ,t.baseZ+t.height))
    entry.close=d<(entry.close?170:150)
    if(entry.close){
     local.park.units.push(t)
     continue
    }
    const dz=drop(t,origin)
    put(pv,t.id,rotor,dz)
    entry.full=d<(g.tourVR?310:entry.full?780:700)
    if(entry.full){
     put(mast,t.id,rotor,dz)
     put(floor,t.id,deck,dz)
    }else put(slim,t.id,rotor,dz)
    under.makeScale(1,1,t.baseZ-t.z+1.58).setPosition(t.x,t.y,t.z-.12)
    put(shoe,t.id,under,dz)
   }
   for(const o of batches){
    o.visible=!!o.count
    o.userData.instances.length=o.count
    o.instanceMatrix.needsUpdate=true
    o.boundingBox=o.boundingSphere=null
   }
  }
  close(local,eye,kit.ground,sun,g.density)
  // The row line is buried. Only the short pair of leads between
  // the junction and the fixed drum rises above the soil.
  const t=local.park.units.find(p=>distance(p,eye)<18)
  if(!t){
   if(leads)leads.visible=false
   return
  }
  if(plug!==t){
   if(leads){
    leads.removeFromParent()
    leads.geometry.dispose()
    leads.material.dispose()
   }
   plug=t
   const geometry=kit.mesh(()=>{
    const {deck}=rows[t.id-1]
    for(const side of both){
     const a=new T.Vector3(.084*side,1.203,.367).applyMatrix4(deck)
     let start=a.toArray()
     for(let i=1;i<=3;i++){
      const x=t.x+.059*side,y=t.y+1.203+i,z=kit.ground(x,y)
      const cable=[x,y,z+.061]
      R(start,cable,Math.sqrt(5/PI)*.001,'bdc4c8',6)
      C(x,y,z+.03,.007,.068,'d0c1aa',6)
      start=cable
     }
     C(start[0],start[1],start[2]-.05,.008,.102,'586574',6)
    }
   },false).geometry
   const jacket=new T.MeshStandardMaterial({color:0xaca9a1,roughness:.76,transparent:true,depthWrite:false})
   leads=add(root,'tower-leads',new T.Mesh(geometry,jacket))
  }
  leads.visible=true
  leads.material.opacity=clamp((16-distance(t,eye))/11)
 }
}

// The inside and outside toes of the berm overlap the graded apron.
// Taper the shoulders at the access gate on the south side of each pad.
export function berm(p,material,fine=false){
 const xyz=[],uv=[],bed=[],depth=[],triangles=[]
 const n=fine?640:112,h=p.berm,r=p.bermRadius,a=p.crown/2,w=a+h/p.grade
 const section=fine?[-w-.34,-w,-w+.22,-3,-2,-a-.28,-a,0,a,a+.28,2,3,w-.22,w,w+.34]:
  [-w-.23,-w+.42,-a-.3,0,a+.3,w-.42,w+.23]
 const step=section.length,opening=p.gate/(2*r)
 for(let i=0;i<=n;i++){
  const angle=opening+i*(2*PI-2*opening)/n,u=sin(angle),v=-cos(angle)
  const shoulder=.19*sin(angle*12)+.135*cos(angle*23)
  const gate=p.grade*min(angle-opening,2*PI-opening-angle)*r
  for(let j=0;j<step;j++){
   const side=section[j],x=u*(r+side+shoulder),y=v*(r+side+shoulder)
   const height=min(gate,h,p.grade*(w-abs(side)))
   const edge=max(0,1-abs(abs(side)-a)/.46)
   const weather=brokenBed(x+p.x,y+p.y,height)
   const z=min(h,height-.084*edge**2+weather+.033*cos(angle*58+side*.38))
   const k=xyz.length/3
   xyz.push(x,y,gate<.01?-.14:z)
   uv.push((x+p.x)/140+.5,(y+p.y)/140+.5)
   depth.push(max(0,z))
   bed.push(max(0,z),0,0,0)
   if(i&&j)triangles.push(k-step-1,k-step,k,k-step-1,k,k-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('bedForm',new T.Float32BufferAttribute(bed,4))
 g.setAttribute('disturbed',new T.Float32BufferAttribute(depth,1))
 g.setIndex(triangles)
 g.computeVertexNormals()
 const object=new T.Mesh(g,material)
 object.receiveShadow=object.castShadow=true
 return object
}

// Reuse the deployed gameplay supply pallet, its two pods, eight fitted
// legs, two aft jacks and cargo hoist. Local +Y is the unloading lane.
export function cargoLander(p,kit,fine=false,approach=false){
 const m=kit.mesh(()=>{
  ship.shipletDeck()
  for(const side of both){
   group([1.02*side,.25,0],0,()=>{
    ship.shiplet()
    for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>{
     tilt([0,.56,.55],-2.41,()=>ship.shipletLeg(i))
    })
   },.59)
   group([.946*side,-.807,.41],0,()=>stock(1,.41,ship.shipletJack))
  }
  // Seat the underside of the tip on the fired surface.
  const h=.6-.0955*cos(Math.atan(.255)),stretch=hypot(2,h)/2
  tilt([0,.75,.6],approach?0:-PI/2-Math.atan(h/2),()=>stock(1,stretch,()=>{
   tilt([0,0,0],PI/2,ship.shipletRamp)
  }))
  C(0,-1.29,2.688,.064,.179,'bdc4c8',8)
  if(approach){
   group([0,-1.29,2.68],0,ship.cargoJib)
   group([0,-.335,.608],0,container)
  }
 },fine)
 m.scale.setScalar(p.scale)
 m.rotation.z=p.yaw
 return m
}

function container(){
 B(0,0,.199,.49,.46,.395,'dcdcd8',.024,.017)
 for(const s of both){
  B(.17*s,0,.201,.043,.472,.401,'989491')
  B(0,.231*s,.104,.446,.009,.04,'bc8260')
  B(.086*s,0,.431,.092,.122,.069,'586574',.012)
 }
 B(0,0,.416,.277,.124,.04,'bc8260',.012)
}

function unloading(apron,p,origin,kit){
 const crane=add(apron,'unloading')
 crane.scale.setScalar(origin.scale)
 crane.rotation.z=origin.yaw
 crane.position.set(origin.x-p.x,origin.y-p.y,0)
 const boom=add(crane,'cargo-jib',kit.mesh(ship.cargoJib,false))
 boom.position.set(0,-1.29,2.68)
 const line=add(boom,'winch',kit.mesh(ship.cargoLine,false))
 const crate=add(boom,'pallet',kit.mesh(container,false))
 line.position.set(0,.955,-.08)
 const stand=add(crane,'skid',kit.mesh(()=>B(0,-2.245,.007,.694,.692,.014,'989491'),false))
 stand.castShadow=false
 return t=>{
  const state=hoist(t)
  boom.rotation.z=state.angle
  line.scale.z=state.payout
  crate.position.set(0,.955,state.z-2.68)
 }
}

// Only the unpaved rim can shed fines. Resolve each narrow fan as
// multiple short tracks of grains on straight radial ballistic paths.
export function rimLaunch(i){
 const u=i*.31237%1,v=i*.76189%1,speed=7.5+3.5*u
 return [speed,speed*Math.tan((1+2*v)*PI/180)]
}
function rimDust(apron,p,grains){
 const count=4096,rays=new Float32Array(count*4)
 for(let i=0;i<count;i++){
  const a=i*2.3999632297
  rays.set([cos(a),sin(a),...rimLaunch(i)],4*i)
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 g.setAttribute('ray',new T.InstancedBufferAttribute(rays,4))
 g.instanceCount=count
 g.boundingSphere=new T.Sphere(new T.Vector3(),p.bermRadius)
 const pulse={value:0},time={value:0}
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,pulse,...grains?.uniforms},
  vertexShader:`${grains?.vertex??''}
   uniform float time,pulse; attribute vec4 ray; varying vec2 beamUV; varying vec2 scatter;
   void main(){
    float speed=ray.w;
    float duration=2.*speed/${MOON.g};
    float seed=fract(61.789*speed);
    float age=fract(time/duration+seed)*duration;
    float radius=${(p.diameter/2).toFixed(1)}+age*ray.z;
    float extent=min(age,duration-age)*ray.z;
    vec2 xy=ray.xy*(radius+position.x*min(.74,extent))
             +vec2(-ray.y,ray.x)*position.y*(.12+.09*seed);
    vec4 packet=vec4(xy,.012+age*(speed-${MOON.g/2}*age),1.);
    gl_Position=projectionMatrix*modelViewMatrix*packet;
    beamUV=position.xy;
    float launch=time-age;
    float powered=launch<80.||launch>=160.?1.:0.;
    float bank=.62+.38*cos(46.*ray.x+13.*ray.y);
    float opacity=.17*pulse*bank*sin(3.14159*age/duration)*powered;
    scatter=vec2(opacity,grainLight((modelMatrix*packet).xyz));
   }`,
  fragmentShader:`varying vec2 beamUV; varying vec2 scatter;void main(){
   float q=max(0.,1.-dot(beamUV,beamUV));
   gl_FragColor=vec4(vec3(.037,.036,.035)*${(SENSOR/PI).toFixed(2)}*scatter.y,q*q*scatter.x);
  }`})
 const dust=add(apron,'rim-dust',new T.Mesh(g,material))
 if(grains)dust.onBeforeRender=grains.refresh
 return state=>{
  dust.visible=state.height<45&&(!!state.thrust||state.t<81.5)
  pulse.value=clamp(1-state.height/45)
  time.value=state.t
 }
}

// The rack faces the centre. Each row of heads shares a reflector
// angle. Two 2.1 x 4 m radiator panels carry waste heat below the rack.
function floodRacks(parent,p,kit){
 const {poles,beams}=landingFlood(p),root=add(parent,'flood-racks')
 function batch(name,draw,lens=false){
  const m=kit.mesh(draw,false)
  const surface=lens?new T.MeshBasicMaterial({color:new T.Color(1,.986,.967).multiplyScalar(.36*SENSOR)}):m.material
  const mesh=add(root,name,new T.InstancedMesh(m.geometry,surface,poles.length))
  for(const [j,{x,y,a}] of poles.entries())mesh.setMatrixAt(j,new T.Matrix4().makeRotationZ(a-PI/2).setPosition(x,y,0))
  mesh.castShadow=mesh.receiveShadow=!lens
 }
 function bank(glass){
  const h=poles[0].z
  if(!glass){
   C(0,.49,.19,.94,.53,'736c64',10)
   C(0,.49,h/2,.203,h,'989491',10)
   for(const z of [.58,3.61,7.1,h-1.21])C(0,.49,z,.34,.195,'384351',10)
   for(const s of both){
    B(s*1.406,.49,h-3.74,2.1,.121,4,'586574')
    for(let j=-2;j<=2;j++)B(s*1.406,.404,h-3.74+j*.8,2.03,.074,.763,'989491')
    R([0,.49,h-4],[s*2.04,.49,h-1.03],.072,'bdc4c8',6)
    B(s*1.53,.43,h,.153,.163,2.74,'586574')
   }
  }
  for(const [i,b] of beams.entries()){
   const z=h+.97*(1-i)
   if(!glass)B(0,.422,z,4.77,.291,.228,'384351')
   for(let j=0;j<b.count;j++)tilt([.794*(j-(b.count-1)/2),0,z],b.slope,()=>{
    if(glass)B(0,-.151,0,.629,.021,.584,'ffffff')
    else{
     B(0,.082,0,.732,.449,.724,'586574')
     B(0,-.14,.376,.762,.746,.042,'26313b')
    }
   })
  }
 }
 batch('flood-frames',()=>bank(false))
 batch('flood-lenses',()=>bank(true),true)
 return root
}

// One mould for each size of inset lens. Concentrate light in the
// central prism, keeping the integral over the emitting band unchanged.
function markerLens(light){
 const rings=[.16,.84,.38,1.26,.54,1.5,.72,2.13,3.58]
 rings.push(...rings.slice(0,-1).reverse())
 const mean=(rings.reduce((a,b)=>a+b)-rings[0])/(rings.length-1)
 const g=new T.CylinderGeometry(light.r,light.r,light.h,24,rings.length-1,true).rotateX(PI/2)
 const vertex=[]
 for(const y of rings)for(let i=0;i<=24;i++)vertex.push(y/mean,y/mean,y/mean)
 g.setAttribute('color',new T.Float32BufferAttribute(vertex,3))
 const color=new T.Color(...light.tint).multiplyScalar(SENSOR*light.cd/136000)
 return new T.Mesh(g,new T.MeshBasicMaterial({color,vertexColors:true}))
}
function markerMount(green){
 const body='384351',rim='989491',bolts='bdc4c8'
 if(green){
  C(0,0,-1.887,.34,.64,'736c64',12)
  C(0,0,-.94,.11,1.72,'dcdcd8',12)
  C(0,0,-1.54,.22,.087,body,12)
  lathe([[-.7,0],[-.7,.235],[-.557,.46],[-.37,.46],[-.34,.53],[-.244,.53],[-.244,0]],body,16)
  C(0,0,.33,.53,.18,body,16,.027)
  C(0,0,-.563,.47,.06,rim,16)
 }else{
  // Sintered ballast, breakaway collar, gland and top retaining ring.
  C(0,0,-taxi.height,.26,.28,'736c64',16,.029)
  C(0,0,-.427,.191,.034,body,16,.006)
  C(0,0,-.388,.092,.064,rim,16)
  C(0,0,-.267,.068,.226,'dcdcd8',16)
  C(0,0,-.249,.077,.019,body,16)
  C(0,0,-.201,.084,.036,rim,16)
  lathe([[-.188,0],[-.188,.1],[-.156,.166],[-.111,.166],[-.101,.155],[-.101,0]],body,24)
  C(0,0,-.117,.17,.013,rim,24)
  C(0,0,.117,.17,.032,body,24,.006)
  C(0,0,.14,.118,.022,rim,16,.006)
  for(let i=0;i<6;i++)group([0,0,0],i*PI/3,()=>C(.147,0,-.4,.016,.023,bolts,6))
 }
 const {r,h}=green?rimLight:taxiLight
 for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>{
  C(r*1.065,0,0,.042*r,h,body,6)
  C(r*1.065,0,h/2+(green?.181:.034),r*.082,r*.109,bolts,6)
 })
}
function entranceLights(parent,p,kit,moulds){
 const {rim,lane}=padMarkers(p,kit.ground),detail=add(parent,'marker-racks')
 function batch(name,points,unit,shadow){
  const mesh=add(detail,name,new T.InstancedMesh(unit.geometry,unit.material,points.length))
  for(const [i,at] of points.entries())mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(...at))
  mesh.castShadow=mesh.receiveShadow=shadow
 }
 for(const [name,points,light] of [['lamps',rim,rimLight],['taxi',lane,taxiLight]]){
  const green=light===rimLight
  const {stand,lens}=moulds[name]??={stand:kit.mesh(()=>markerMount(green),false),lens:markerLens(light)}
  batch('stand',points,stand,true)
  batch(name,points,lens,false)
  beacons(parent,points,new T.Color(...light.tint),green?13:6).multiplyScalar(.21)
 }
 return d=>{detail.visible=d<480}
}
function landingField(parent,plan,kit){
 const root=add(parent,'pads'),moulds={}
 const list=plan.pads.map((p,i)=>{
  const group=add(root,'pad-'+(i+1))
  group.position.set(p.x,p.y,p.z)
  group.userData.diameter=p.diameter
  const dirt=add(group,'berm',berm(p,kit.terrain))
  return {p,group,dirt,markers:entranceLights(group,p,kit,moulds)}
 })
 const origin=plan.lander,lander=add(parent,'lander')
 const {p,group:apron}=list[origin.pad]
 const floods=floodRacks(apron,p,kit)
 lander.position.set(origin.x,origin.y,origin.z)
 const hull=add(lander,'supply',cargoLander(origin,kit))
 const truck=tug(apron,kit)
 const unload=unloading(apron,p,origin,kit)
 const spray=rimDust(apron,p,kit.grains)
 const approach=add(apron,'approach')
 const ship=add(approach,'approach-ship',cargoLander(origin,kit,false,true))
 const engines=add(approach,'engines')
 const glow=new T.MeshBasicMaterial({color:new T.Color(1,.945,.86).multiplyScalar(.47*SENSOR)})
 const spots=add(engines,'throats',kit.mesh(()=>{
  C(0,0,.651,1.116,.109,'f2f0e6')
  for(const side of both)C(side*1.02*origin.scale,.25*origin.scale,.37,.54,.094,'f2f0e6')
 },false))
 spots.material=glow
 spots.castShadow=false
 const jet=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 nozzle,sight;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    nozzle=position;
    sight=-p.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 nozzle,sight;
   void main(){
    // The cone only bounds the volume. Use the closest point of the
    // sight line to the exhaust axis, in metres from the throat.
    vec3 v=normalize(sight);
    vec3 q=nozzle-v*dot(nozzle.xy,v.xy)/max(.0001,dot(v.xy,v.xy));
    float h=max(0.,-q.z),d2=dot(q.xy,q.xy);
    // A narrow luminous core and a much fainter expanding skirt.
    // Cooling and dilution suppress the light far down the axis.
    float r=.33+.086*h,s=.84+.38*h;
    float core=.036*exp(-d2/(r*r)-.206*h)/(r*r);
    float skirt=.0038*exp(-d2/(s*s)-.255*h)/(s*s);
    float tail=(1.-smoothstep(14.,23.,h))*(1.-smoothstep(0.,.37,q.z));
    gl_FragColor=vec4(vec3(1.,.971,.926)*${SENSOR.toFixed(1)},(core+skirt)*tail);
   }`})
 // A closed volume with front faces only evaluates each line of sight
 // once, even when the observer sees the nozzle nearly end-on.
 const plume=new T.CylinderGeometry(1.1,16,24,32).rotateX(PI/2).translate(0,0,-12)
 for(const side of [-1,0,1]){
  const stream=add(engines,'exhaust',new T.Mesh(plume,jet))
  stream.position.set(side*1.02*origin.scale,side?.25*origin.scale:0,side?.37:.65)
  if(side)stream.scale.setScalar(.56)
 }
 let detailed,nearShip
 return (eye,g,focus,time)=>{
  for(const a of list){
   a.group.position.z=a.p.z-drop(a.p,focus)
   const d=distance(a.p,eye),close=d<(a.fine?.visible?465:410)
   a.markers(d)
   a.dirt.visible=!close
   if(close&&!a.fine)a.fine=add(a.group,'berm-detail',berm(a.p,kit.terrain,true))
   if(a.fine)a.fine.visible=close
  }
  lander.position.z=list[origin.pad].group.position.z
  floods.visible=distance(p,eye)<520
  const state=flight(time)
  approach.position.z=state.height
  truck.move(state.truckY,distance(p,eye))
  unload(time)
  spray(state)
  engines.visible=!!state.thrust
  const {spread,lux}=plumeLight(state)
  kit.terrain.userData.plume?.value.set(spread,lux/136000)
  const close=g.density>0&&distance(origin,eye)<(detailed?.visible?174:144)
  hull.visible=!close
  if(close&&!detailed)detailed=add(lander,'supply-detail',cargoLander(origin,kit,true))
  if(detailed)detailed.visible=close
  const high=g.density>0&&hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z-state.height)<(nearShip?.visible?174:144)
  ship.visible=!high
  if(high&&!nearShip)nearShip=add(approach,'approach-detail',cargoLander(origin,kit,true,true))
  if(nearShip)nearShip.visible=high
 }
}

// Every stretch uses the same arc interpolation, rail gauge, coils,
// support stock and bank spacing as a completed in-game line.
export function station(d,s,ground,width){
 const arc=driverAxis(d,s),x=d.x,y=d.y+arc.d,z=d.z+arc.h
 const pier=d.crossings.every(v=>abs(y-v)>width/2+.85)
 return {x,y,z,pier,ground:ground(x,y)}
}
// At the stop both eyes can see the entire guideway. Reuse its exact
// surveyed vertices in longer runs while the terrain origin is fixed.
// Curvature is still applied per 100 m span, including the transition
// across the 768 m radius. Never accumulate offsets between visits.
function joinRails(root,blocks){
 const runs=[]
 for(let i=0;i<blocks.length;i+=8){
  const group=blocks.slice(i,i+8),first=group[0].mesh
  const geometry=mergeGeometries(group.map(b=>b.mesh.geometry))
  const rail=solarBox(new T.Mesh(geometry,first.material))
  rail.castShadow=first.castShadow
  rail.receiveShadow=first.receiveShadow
  rail.userData.from=first.userData.from
  rail.userData.to=group.at(-1).mesh.userData.to
  rail.visible=false
  add(root,first.name+'-run',rail)
  runs.push({group,rail})
 }
 return (active,focus)=>{
  for(const run of runs){
   const {rail,group}=run
   rail.visible=!!active&&group.every(b=>b.mesh.visible)
   if(!rail.visible)continue
   if(run.x!==focus.x||run.y!==focus.y){
    const g=rail.geometry,p=g.attributes.position
    let offset=0
    for(const {mesh} of group){
     const src=mesh.geometry.attributes.position
     for(let i=0;i<src.count;i++)p.setZ(offset++,src.getZ(i)+mesh.position.z)
    }
    p.needsUpdate=true
    g.boundingBox=g.boundingSphere=null
    run.x=focus.x;run.y=focus.y
   }
   for(const b of group)b.mesh.visible=false
  }
 }
}
function massDriver(parent,plan,kit){
 const d=plan.driver,root=add(parent,'driver'),blocks=[]
 const at=s=>station(d,s,kit.ground,plan.road.width)
 const bay=add(root,'loading-bay',kit.mesh(()=>loadingBay(0),false))
 bay.position.set(d.x,d.y,d.z)
 bay.rotation.set(0,-d.track[0].pitch,d.yaw,'ZYX')
 function span(lo,hi,level){
  const m=kit.mesh(()=>guideway(undefined,d,lo,hi,level,kit.ground,at,true),level===2)
  m.userData.from=lo;m.userData.to=hi
  return add(root,'rail-'+lo+'-'+level,m)
 }
 for(let s=0;s<d.length;s+=100){
  blocks.push({s,p:at(s+50),mesh:span(s,s+100,0),coarse:true})
 }
 // Build the batches before the shuttle brakes. The desktop
 // observers use this same stationary curvature origin.
 const runs=joinRails(root,blocks)
 return (eye,g,focus,stopped)=>{
  bay.position.z=d.z-drop(d,focus)
  for(const b of blocks){
   const m=b.mesh,dist=distance(b.p,eye)
   m.position.z=-drop(b.p,focus)
   m.visible=b.coarse=dist>(b.coarse?112:123)
   if(m.visible&&!b.parts)continue
   b.parts??=Array.from({length:10},(_,i)=>({s:b.s+10*i,p:at(b.s+10*i+5),meshes:[]}))
   for(const a of b.parts){
    const r=distance(a.p,eye)
    a.lod=g.density>1&&r<(a.lod===2?26:22)?2:r<85?1:0
    if(!m.visible)a.meshes[a.lod]??=span(a.s,a.s+10,a.lod)
    a.meshes.forEach((o,l)=>{o.visible=!m.visible&&l===a.lod})
   }
  }
  runs(stopped,focus)
 }
}

export function field(plan,kit){
 const root=new T.Group()
 root.name='field'
 const power=arrays(root,plan,kit),land=landingField(root,plan,kit),rail=massDriver(root,plan,kit)
 const stores=depot(root,plan,kit,drop)
 return {root,update(eye,frame,g,goal=eye){
  const time=(frame.elapsed??rideDuration())-rideDuration()+arrivalLead
  power(eye,g,goal)
  land(eye,g,goal,time)
  stores(eye,g,goal,time)
  rail(eye,g,goal,frame.stopped)
 }}
}
