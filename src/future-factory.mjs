// Six worksites beside the visitors' road and the final open assembly shed.
// All machine geometry is built in metres. +Y of a site faces the road.
import * as T from 'three'
import {group,tilt,along,sheet,box as B,cyl as C,rod as R,withDetail} from './mesh.mjs'
import {beaconWing,pointVertex,pointOptics} from './future-depot.mjs'
import {model} from './assemblies.mjs'
import * as H from './hardware.mjs'
import * as M from './heavy-geometry.mjs'
import * as shop from './heavy-shop-view.mjs'
import {EXCAVATOR} from './heavy.mjs'
import {crane,carrier} from './future-machines.mjs'
import {shareStock} from './future-skin.mjs'
import {digger} from './future-digger.mjs'
import * as dig from './excavator-shapes.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {firedFloor} from './future-floor.mjs'
import {lineServices,shopServices,shopStock} from './future-foundry.mjs'
import {partsRack,frameLine,driveLine,wheelLine,blockYard,paverBay,stageHandling,plotOffsets} from './future-stages.mjs'
import {moduleRows,solarBox,parkedAssembly} from './future-batches.mjs'
import {jigs as assembly,bayRows,eaves,arcOutput,weldPoint,dispatchYaw,glass,shutter,visor,
 auxiliary,workBeam,trolleyX,bridgeY,runwayRate,traverseRate} from './future-room-light.mjs'
import {worksLamps,roomBeams,inspectionFoot} from './future-task-lights.mjs'
import {panels,cosineBeam,coneBeam,guideBeam,aimPanel} from './future-emitters.mjs'
import {heavyMoving} from './future-sign-state.mjs'
import {digits} from './panel-layout.mjs'
import {SHOP} from './heavy-shop.mjs'
import {glow,incandescence} from './metal-view.mjs'
import {lineIds} from './machines.mjs'
import {suitModel} from './suit-model.mjs'
import {inspectors} from './future-inspectors.mjs'
import {MOON} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {lunarSky} from './future-sky.mjs'
import {seenUtc} from './future-date.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {panelStock} from './future-panel-stock.mjs'
import {lunarDeckPress} from './cinematic-metal-press.mjs'

const {steel,edge,white,alloy,dark,safety,seal,foil,rim,both,beam}=M
const plain={rolled:B,brace:beam}
const ochre='e8a22a',red='bf4b24'
const pi=Math.PI,half=pi/2,V=(...v)=>new T.Vector3(...v)
const add=(parent,o,x=0,y=0,z=0,yaw=0)=>{
 parent.add(o)
 o.position.set(x,y,z)
 o.rotation.z=yaw
 return o
}
function base(parent,p,name){
 const o=add(parent,new T.Group(),p.x,p.y,p.z,p.yaw)
 o.name=name
 return o
}
function finish(g,age,screen){
 const {dust,finish,position:p,normal,color,surf}=g.attributes
 let lining=0
 for(let i=0;i<p.count;i++){
  const z=Math.max(0,p.getZ(i)),near=Math.max(0,1-z/.56)
  let amount=age*(.066+.38*near**2)*(.75+.25*normal.getZ(i)+.1*Math.sin(27*p.getX(i)+5*z))
  if(screen){
   // Fine spoil thrown by the passing drum stops at the plinth.
   // Upper horizontal ledges collect dust from the bridge wheels.
   const x=p.getX(i),y=p.getY(i),up=Math.max(0,normal.getZ(i))
   const load=.64+.22*Math.sin(x*2.11+y)+.14*Math.cos(y*.28-x*.74)
   amount+=load*(.24*Math.max(0,1-z/1.5)+.28*up)
  }
  if(screen&&p.getX(i)>screen.width/2-.79&&z>screen.height/3-.77){
   const v=p.getY(i),f=z/screen.height
   const ledge=Math.exp(-4*Math.abs(Math.sin((f-1/3)*4.5*pi)))
   const bank=.66+.21*Math.sin(v*.889)+.115*Math.sin(.346*v+z*.57)
   amount+=bank*(.18*ledge+.16*(1-f))*(.6+.4*Math.max(0,normal.getZ(i)))
  }
  if(screen&&i%3===0){
   // Apply the inner, reflective coating to the downward face of
   // the sunbreak and to the service side of its east wall. Keep
   // the stock number constant over each triangle.
   const h=(z+p.getZ(i+1)+p.getZ(i+2))/3
   const roof=h>screen.height-.55&&normal.getZ(i)<-.98
   const wall=p.getX(i)>screen.width/2-.86&&normal.getX(i)<-.98&&h>screen.height/3
   // Replacement cassettes retain their higher initial reflectance.
   const lot=Math.round(p.getY(i)/2.947)
   lining=roof?.45:wall?.35*(.89+.11*Math.cos(lot*1.81+Math.floor(h/5))):0
  }
  if(lining){
   color.setXYZ(i,lining,lining,.97*lining)
   surf.setXYZ(i,0,.64,0)
   finish.setX(i,(finish.getX(i)&64)|6)
  }
  dust.setX(i,amount)
  finish.setY(i,Math.round(age*(21+187*near**2)))
 }
 dust.needsUpdate=true
 if(screen)panelStock(g,'shed')
 weatherVertices(g,'heavy',{})
 return g
}

// The stowed robot and the 77 deployed landing parts have no relative
// movement here. Cluster vertices in site coordinates to retain the
// silhouettes of the actual assemblies. Keep one original position per
// cell, not its centre, so posts still terminate on the original datum.
function distantStock(parent,parts,cell,metal){
 const key=new Map(),xyz=[],color=[],surf=[],codes=[]
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const matrix=new T.Matrix4(),pose=new T.Matrix4()
 parent.updateWorldMatrix(true,true)
 const inverse=parent.matrixWorld.clone().invert()
 function point(v,p,i){
  v.fromBufferAttribute(p,i).applyMatrix4(matrix)
  const n=round(v.x/cell)+4096*(round(v.y/cell)+4096*round(v.z/cell))
  let q=key.get(n)
  if(!q)key.set(n,q=v.clone())
  return q
 }
 const round=Math.round
 function collect(m){
  const {position:p,color:k,surf:f,finish:t}=m.geometry.attributes
  for(let i=0;i<p.count;i+=3){
   const x=point(a,p,i),y=point(b,p,i+1),z=point(c,p,i+2)
   if(x===y||x===z||y===z)continue
   xyz.push(x.x,x.y,x.z,y.x,y.y,y.z,z.x,z.y,z.z)
   for(let j=i;j<i+3;j++){
    color.push(k.getX(j),k.getY(j),k.getZ(j))
    surf.push(f.getX(j),f.getY(j),f.getZ(j))
    codes.push(t.getX(j),t.getY(j),t.getZ(j))
   }
  }
 }
 for(const part of parts)part.traverseVisible(m=>{
  if(!m.isMesh)return
  if(m.isInstancedMesh){
   for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,pose)
    matrix.multiplyMatrices(inverse,m.matrixWorld).multiply(pose)
    collect(m)
   }
  }else{
   matrix.multiplyMatrices(inverse,m.matrixWorld)
   collect(m)
  }
 })
 const g=new T.BufferGeometry()
 for(const [name,v] of [['position',xyz],['color',color],['surf',surf]])
  g.setAttribute(name,new T.Float32BufferAttribute(v,3))
 g.setAttribute('finish',new T.Uint8BufferAttribute(codes,3))
 g.setAttribute('dust',new T.Float32BufferAttribute(new Float32Array(xyz.length/3),1))
 // These buffers are generated on the first low-detail frame, after
 // the scene's initial pass which supplies the open-sky attributes.
 const sky=new T.BufferAttribute(new Uint8Array(xyz.length/3*2).fill(255),2,true)
 g.setAttribute('visibility',sky)
 g.setAttribute('stowed',sky)
 g.computeVertexNormals()
 const o=add(parent,new T.Mesh(finish(g,.66),metal))
 o.name='distantStock'
 o.castShadow=o.receiveShadow=true
 return o
}

// All ports face the common north service lane. The same bath and
// emission law supply the viewport and the reflection on nearby steel.
function firing(kit){
 const bath=new T.MeshStandardMaterial({color:0x281a15,roughness:.58})
 glow(bath,SHOP.hot,glass)
 bath.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 pot;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\npot=position;')
  sh.fragmentShader='varying vec3 pot;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`$&
   vec2 p=pot.z>3.?pot.xy/.78:vec2(pot.x/.387,(pot.z-1.865)/.179);
   float heat=1.-smoothstep(.07,1.15,length(p));
   totalEmissiveRadiance*=mix(vec3(.009,.001,.00025),vec3(1.),heat);`)
 }
 const plug=kit.mesh(()=>{
  C(0,0,3.537,.803,.084,dark,24)
  B(0,1.55,1.865,.881,.059,.466,dark)
 },false)
 plug.material=bath
 return plug
}

// The circulars carry no workpiece at the edge of a bay. Keep the same
// five portal positions, feed hopper, pot and runout table at every LOD.
function shopParts(l,press){
 shop.floor(l)
 shop.skirt(l,{x:0,y:0},.17,()=>0)
 for(const x of shop.columns)group([x,0,0],0,()=>{
  shop.portal(l,press)
  for(const s of both)B(0,s*5.61,-.216,.813,.782,.146,steel)
 })
 shop.rails(l,press)
 group([4.6,0,0],0,()=>shop.furnace(l))
 // A polished guard returns the upward rays to the inspection deck.
 B(4.6,1.45+visor.reach/2,1.865+visor.rise+.019,2*visor.halfWidth,visor.reach+.258,.038,alloy)
 shop.intake(l)
 shop.cooling(l)
 shop.mill(l)
 shopServices(l)
 if(l)for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
  group([-5.712,2.811+i*.106,.014+j*.14],0,()=>shop.stock('beam',l))
 }
}
function works(kit,hot,deckForm){
 const patterns=[],stock=[],stations=new Map()
 // During a desktop switch the scene traverses only attached LODs.
 // Release any other uploaded shop geometries with their furnace.
 if(kit.cinematic)hot.material.addEventListener('dispose',()=>{
  const spare=new Set(patterns.flatMap(p=>Object.values(p)))
  for(const {fixed,crane} of stock){spare.delete(fixed.geometry);spare.delete(crane.geometry)}
  for(const geometry of spare)geometry.dispose()
 })
 let batches
 const open=hot.material.emissive.clone()
 function pattern(l,press){
  // At the last LOD the folds are sub-pixel. Reuse the plain stock
  // and its draw batches for all six workshops.
  if(!l)press=undefined
  return patterns[press?l+3:l]??={
   fixed:finish(shopStock(kit.mesh(()=>shopParts(l,press),l===2).geometry),.71),
   crane:finish(kit.mesh(()=>shop.bridge(l,press),l===2).geometry,.43)
  }
 }
 function install(site,parent,p){
  const press=site.stage===6?deckForm:undefined
  parent.userData.visitGeometry??=()=>Object.values(pattern(1,press))
  const start=pattern(0)
  const placed=p.u!==undefined,yaw=placed?p.yaw:0
  const portal=add(parent,new T.Group(),placed?p.u:p.x-site.x,placed?p.v:p.y-site.y,.17)
  portal.name='workshop'
  const fixed=add(portal,new T.Mesh(start.fixed,kit.metal))
  const crane=add(portal,new T.Mesh(start.crane,kit.metal),-4.16)
  fixed.castShadow=fixed.receiveShadow=crane.castShadow=crane.receiveShadow=true
  const window=add(portal,hot.clone(),4.6)
  if(!stations.has(parent))stations.set(parent,{stationary:[],bridges:[]})
  const rig=stations.get(parent)
  rig.stationary.push(fixed,window)
  rig.bridges.push(crane)
  stock.push({press,fixed,crane,centre:V(p.x,p.y,p.z+3.7),mouth:V(4.6,1.579,2.035).applyAxisAngle(V(0,0,1),yaw).add(p),yaw,
   shed:!!site.aisle,level:0})
 }
 function update(eye,t,g){
  batches??=Array.from(stations,([parent,rig])=>[
   moduleRows(parent,rig.stationary),moduleRows(parent,rig.bridges,true)
  ]).flat()
  const light=kit.metal.heavyLight
  light?.reset()
  hot.material.emissive.copy(open).multiplyScalar(shutter(t))
  for(const [j,p] of stock.entries()){
   const d=eye.distanceTo(p.centre)
   // The open stages are visible down the road. At 91 m even a
   // 100 mm upright spans a pixel at 1080p. Keep their stock in the
   // same instances as the vehicle passes each portal.
   const exposed=g.density>=2&&!p.shed&&(!kit.cinematic||d<(p.level?210:196))
   const l=g.density>=2&&d<26+(p.level===2?4:0)?2:exposed||d<(g.density?91:58)+(p.level?8:0)?1:0
   if(l!==p.level){
    const geometry=pattern(l,p.press)
    p.fixed.geometry=geometry.fixed
    p.crane.geometry=geometry.crane
    p.level=l
   }
   // At headset scale keep the shed silhouette, but omit distant
   // shadow draws for the machinery under the roof.
   p.fixed.castShadow=p.crane.castShadow=!g.tourVR||d<85
   p.crane.position.x=-4.16+2.283*Math.sin(.24*t+j*2.37)
   // In the full room shader each port already lights the hardware,
   // its steel deck and the adjacent sintered floor.
   const full=!g.tourVR&&g.density>=2
   if(full?!p.shed&&d<144:l)light?.window(eye,p.mouth,hot.material.emissive,p.yaw)
  }
  for(const {stationary,bridges} of stations.values()){
   for(const o of stationary)o.visible=true
   for(const o of bridges)o.visible=true
  }
  for(const apply of batches)apply(true)
 }
 return {install,update}
}

// `sun` carries the heading of the site beside the azimuth itself.
function array(x,y,sun){
 group([x,y,.91],0,()=>{
  H.frame(.96)
  H.plant('solar')
  group([0,0,1.94],pi-sun.az-sun.yaw,()=>tilt([0,0,0],half-sun.el,H.wing))
 })
}
function rail(x,y,length){
 group([x,y,.926],0,()=>{
  for(let i=0;i<length;i++)group([i,0,0],0,()=>H.frame(.96))
 })
 lineServices(x,y,length)
}
// A cassette moves with the wrist of the stock two-link arm. During
// transfer the joint angles remain locked and the turntable slews.
function fitter(kit){
 const cart=kit.mesh(()=>H.carriage(0),false)
 const tool=kit.mesh(()=>{
  H.arm([0,0,.37],[1.31,0,.762],red,1.2,.181)
  group([1.31,0,.415],0,H.cargo)
  // The cable follows the locked joint angles as the whole arm slews.
  M.cable([[0,-.055,.37],[.105,-.129,.62],[.358,-.127,1.42],
   [.372,-.049,1.51],[.392,.086,1.64],[.597,.114,1.904],
   [.739,.116,1.815],[1.531,.114,1.14],[1.612,.077,1.059],
   [1.437,.091,.814],[1.31,.054,.762]],.02,seal)
 },false)
 finish(cart.geometry,.48)
 finish(tool.geometry,.36)
 const robots=[]
 function install(parent,x,y,length){
  const car=add(parent,cart.clone(),x,y,.944)
  const arm=add(car,tool.clone())
  robots.push({car,arm,x,run:length-2.6})
 }
 function update(t){
  for(const [i,{car,arm,x,run}] of robots.entries()){
   const a=t*1.03/run+2.2*i
   car.position.x=x+.441+run*(.5-.5*Math.cos(a))
   arm.rotation.z=.164+.44*Math.cos(a+.7)
  }
 }
 return {install,update}
}
const bench=[-4,0,4]
function firstLine(sun){
 for(const y of [-5.6,-1.6,2.4,6.4])array(8,y,sun)
 for(let i=0;i<lineIds.length;i++)group([i-5.5,0,.93],pi,()=>{
  H.frame(.962)
  H.plant(lineIds[i])
 })
 rail(-5.5,1,12)
 // Short outriggers over the assembly bench, clear of the robot's folded
 // elbow. Power and the control loom enter below the south rail.
 for(const x of bench){
  C(x,-.44,2.185,.053,2.592,steel,8)
  R([x,-.44,3.448],[x,.82,3.448],.047,edge,8)
  R([x,-.44,2.87],[x,.29,3.453],.038,alloy,6)
  R([x+.051,-.44,.741],[x+.051,-.44,3.452],.016,seal,6)
  B(x,.755,3.379,1.091,.342,.129,steel,.033)
  for(const s of both)B(x+.493*s,.755,3.372,.072,.346,.144,ochre)
  for(let i=-3;i<4;i++)B(x+i*.108,.755,3.466,.032,.316,.062,edge)
 }
 // Aluminium feeders terminate at the production and power frames.
 for(const y of [-5.6,-1.6,2.4,6.4])R([8,y,.055],[7.34,y,.055],.035,seal,6)
 R([7.34,-5.6,.055],[7.34,6.4,.055],.035,foil,6)
 R([7.34,0,.055],[5.93,0,.055],.035,seal,6)
 R([5.93,0,.055],[5.93,0,.96],.034,steel,6)
}

function trolley(){
 // Under construction, before fitting the ballast bin and the drums.
 dig.chassis(1)
 for(const s of both)for(const t of both){
  const x=s*EXCAVATOR.axle
  if(s<0)B(x,1.11*t,.432,.472,.396,.947,steel)
  else tilt([x,t*EXCAVATOR.track,1.1],-t*half,()=>dig.wheel(1))
 }
}
function assemblyStand(stage,{rolled:B,brace:beam}=plain){
 // Leave the original rear shields on the crossing side of the
 // works so the low Sun can still reach the pedestrian approach.
 // On the open southern row, shield the furnaces at the inlet end.
 // Turn the existing three 4.3 x 1.9 m sheets around the east posts.
 // Fold the spare length around both corners. The lower edge clears
 // the radiator bank and the entire hopper mouth. Leave the north
 // inspection face open, and keep the screen below the crane rails.
 const halfSpan=5.83,fold=3*4.3/2-halfSpan
 const h=.17+2.211+2.5/2+1.9/2
 // A 0.15 mm foil has no resolvable edge here. Two faces compete for
 // one depth value, but their opposite shadow offsets disagree. Use
 // the existing double-sided stock on its neutral plane. Wind the
 // folds towards the sun (+X, -Y) for the solar and bounce passes.
 function foilPanel(x,y,z,w,d,tint){
  const row=h=>[[x-w/2,y-d/2,h],[x+w/2,y+d/2,h]]
  sheet([row(z-.95),row(z+.95)],tint)
 }
 for(const q of stage.shops){
  const y=q.v
  if(y>0){
   for(let i=2;i<shop.columns.length;i++)
    foilPanel(q.u+shop.columns[i]-2.15,y-halfSpan,4.73,4.3,0,i%2?alloy:'868882')
   continue
  }
  const x=q.u+shop.columns.at(-1)+.22
  foilPanel(x,y,h,0,4.3,alloy)
  for(const side of both){
   foilPanel(x,y+side*(2.15+halfSpan)/2,h,0,halfSpan-2.15,'868882')
   foilPanel(x-fold/2,y+side*halfSpan,h,fold,0,'868882')
  }
 }
 for(const s of both){
  B(s*5.94,0,.123,.491,28,.294,steel)
  B(s*5.94,0,.304,.174,27.99,.105,rim)
  for(let i=-2;i<=2;i++){
   const x=s*5.94,y=i*6.75
   B(x,y,4.42,.46,.46,8.82,i%2?steel:'999d99')
   beam([x,y,6.41],[s*4.012,y,8.65],.218,.235,edge)
   if(s>0)B(0,y,8.76,12.46,.45,.452,steel)
   B(x,y,.426,.671,.693,.623,'51473b')
   B(x,y,.804,.552,.552,.16,dark)
   for(const h of [1.06,6.45,8.62]){
    B(x,y+.245,h,.445,.102,.58,edge)
    for(const u of both)for(const v of both)
     B(x+.135*u,y+.32,h+.17*v,.085,.064,.085,dark)
   }
   B(x+s*.279,y,7.77,.211,.241,.761,dark)
   if(i===-2||i===2)R([x+s*.294,y,.862],[x+s*.294,y,7.95],.063,steel,7)
  }
  for(const v of both)R([s*6.22,-13.55,7.77+.21*v],[s*6.22,13.55,7.77+.21*v],.091,v===1?steel:'895035',8)
  B(s*5.94,0,9.14,.43,27.96,.362,edge)
  B(s*5.94,0,9.36,.216,27.96,.098,rim)
 }
 group([0,6,0],half,trolley)
 group([0,-6,0],half,()=>dig.chassis(1))
 for(const x of both)for(const y of both)B(x*1.11,-6+y*1.65,.432,.472,.396,.946,steel)
}

// Six clear spans. The inner pair of posts stand outside the 20 m traffic
// gauge; their rails carry the moving bridge, independently of the roof.
function portal(width,height,aisle,index){
 const outside=width/2-.882,inside=aisle/2+.68,top=height-.225,lower=top-3.794
 for(const s of both)for(const x of [s*outside,s*inside]){
  const base=s*(Math.abs(x)===outside?width/2-1.484:aisle/2+1.484)
  B(base,0,.397,2.944,2.824,.983,'646362',.162,.103)
  B(base,0,1.126,2.77,2.376,.674,'777573',.154,.083)
  B(x+s*.101,0,1.516,1.561,1.972,.266,dark,.104)
  B(x,0,lower/2,1.012,1.205,lower,'96958f')
  for(const t of both)B(x+t*.527,0,lower/2,.118,1.331,lower,steel)
  for(const z of [1.82,6,12,16.44,lower-.39]){
   B(x,0,z,1.284,1.52,.227,steel)
   for(const t of both)B(x,0,z+t*.167,1.187,1.399,.092,rim)
  }
  beam([x,0,lower-4.382],[x-3.721*s,0,lower],.53,.642,steel)
  for(const t of both)for(const d of both)C(x+t*.648,d*.827,1.712,.072,.25,rim,6)
  // Scrapes at the dolly and pallet heights on the two loading faces.
  // Broken mill scale at the lips of the flanges, heat tint around
  // the splice welds. Vary the wear along the seven portal stations.
  let seed=11927+index*709+Math.round(x*377)
  const sample=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  for(const d of both){
   // The removable steel face on the bearing block is repainted
   // between shunts. Amber corners mark the loading gauge.
   for(const t of both){
    const u=base+1.106*t
    B(u,1.199*d,1.132,.314,.02,.469,'494746',.008)
    for(let k=-1;k<=1;k++){
     const h=1.132+.139*k
     beam([u-.143,1.217*d,h-.049*t],[u+.143,1.217*d,h+.049*t],.057,.029,k===0?'b5813e':'ce9d55')
    }
   }
   for(let i=0;i<11;i++){
    const bottom=i<6,z=(bottom?.29:1.08)+.26*sample()
    const reach=.16+.76*sample(),u=(sample()-.5)*(2.22-reach)
    const v=d*(bottom?1.416:1.192),tilt=.096*(sample()-.5)
    sheet(both.map(t=>Array.from({length:5},(_,k)=>[
     base+u-d*reach*(k-2)/4,v,z+t*(.005+.024*sample())+tilt*k/4
    ])),i%3?'514b42':'968875')
   }
   for(const t of both){
    for(let j=0;j<7;j++){
     const z=2.29+sample()*3.37
     sheet(both.map(a=>Array.from({length:5},(_,k)=>[
      x+t*(.545+.018*sample())-a*d*.022,d*.668,z+.071*k
     ])),j%3?'595346':'a29a89')
    }
    for(const z of [1.82,6,12,16.44,lower-.39]){
     B(x,d*.606,z+t*.263,.91,.008,.094,'615049')
     B(x,d*.61,z+t*.225,.87,.012,.048,'4d4e53')
    }
   }
  }
 }
 for(const z of [lower,top]){
  B(0,0,z,width,.478,.327,steel)
  for(const s of both)B(0,0,z+s*.182,width,.851,.086,alloy)
 }
 for(let j=-8;j<=8;j++){
  const x=j*outside/8
  B(x,0,(lower+top)/2,.185,.357,top-lower,edge)
  if(j<8)beam([x,0,j%2?lower:top],[x+outside/8,0,j%2?top:lower],.224,.283,rim)
  for(const z of [lower+.309,top-.309])B(x,0,z,.625,.391,.345,dark,.018)
 }
}
// An equipment bay number is painted through the same seven-stroke
// stencil used on the shop panels. It has physical size and parallax.
function bay(d,plate=blueGrey){
 B(0,0,0,.084,1.193,1.952,plate)
 const mask=digits[d]
 for(const [bit,z] of [[1,.671],[64,0],[8,-.671]])if(mask&bit)B(-.047,0,z,.031,.657,.163,white)
 for(const [bit,y,z] of [[2,-1,1],[4,-1,-1],[16,1,-1],[32,1,1]])
  if(mask&bit)B(-.047,.369*y,.34*z,.031,.158,.593,white)
 B(-.039,0,-.911,.024,1.21,.118,ochre)
}
const blueGrey='33485a'
function sunbreak(x,h,span,i){
 const bottom=h/3,strip=(h-bottom)/3,pitch=span/10
 const n=i+3,station=n+1,at=j=>(i+j/10)*span
 // Machinery doors interrupt the low bank where the gallery takes
 // deliveries. Pale replacement cassettes keep the original bolt pitch.
 const hatch=[-1,4,-1,2,-1,5][n],number=[2,8,1,7,4,8][n]
 const ventilator=[7,1,5,8,2,1][n],replacement=[5,6,8,1,3,7][n]
 for(let j=0;j<10;j++){
  const y=at(j+.5),slot=hatch>=0&&(j===hatch||j===hatch+1)
  for(let k=0;k<3;k++){
   if(k===0&&slot)continue
   const z=bottom+(k+.5)*strip
   const grille=(j===ventilator||j===ventilator+1)&&k>0
   const stencil=j===number&&k===1
   const newSkin=j===replacement&&k===n%3
   const stand=grille?.218:.237+.071*k+.053*Math.sin(j*7+i*8)
   const finish=grille?'444649':newSkin?'b9b9b5':
    [steel,'989b95',edge,'605d56',steel,'a3acb8','a3a6a3'][(4*n+3*k+Math.floor(j/2))%7]
   const angle=(.2+.1*((n+j+3*k)%4))*pi/180
   group([x+stand,y,z],(j%3?1:-1)*angle,()=>B(0,0,0,.282,pitch-.058,strip-.087,finish,.039))
   B(x+stand+.187,at(j+1)-.054,z,.221,.157,strip-.11,'4d5358')
   if(stencil){
    group([x+.614,y,z],pi,()=>bay(station,'182129'),2.362)
   }else if(grille){
    // Keep the north side of each leaf open to space and the other
    // side behind its neighbour. Only three transverse stays cross
    // each 5.5 m radiator, bolted into the recessed header.
    const rake=.21+.054*(n%3)
    for(let f=-3;f<=3;f++)group([x+.59,y+.383*f,z],rake,
     ()=>B(0,0,0,.514,.033,strip-.219,'484a4a'))
    for(const f of [-1,0,1])B(x+.587,y,z+f*(strip/2-.16),.531,pitch-.174,.123,'575c60')
   }else if(j===0||j===9){
    beam([x+.629,y-pitch*.397,z-2.41],[x+.629,y+pitch*.397,z+2.41],.156,.216,'484a4a')
    B(x+.619,y-pitch*.391,z,.175,.221,strip-.084,'57575a')
   }else if((j+n+2*k)%5===0){
    for(const t of both)B(x+stand+.137,y+t*.88,z,.162,.136,strip-.107,'62676d')
   }else{
    for(const t of both)B(x+stand+.151,y,z+t*1.624,.142,pitch-.162,.121,newSkin?alloy:'565b5e')
   }
  }
  B(x+.402,y,bottom-.291,.725,pitch,.638,slot?red:'4d5052')
  for(const k of [1,2]){
   const z=bottom+k*strip
   B(x+.398,y,z,.722,pitch,.231,'24282a')
   B(x+.759,y,z+.093,.158,pitch-.04,.074,'575b5d')
  }
 }
 if(hatch<0)return
 const y=at(hatch+1),z=bottom+strip
 for(const t of both){
  const v=y+t*pitch
  B(x+.268,v,bottom+strip/2,.794,.402,strip,'343638')
  B(x+.695,v,bottom+strip/2,.126,.279,strip,'98542f')
  for(let j=0;j<3;j++)B(x+.759,v,bottom+.371+.498*j,.064,.286,.21,'232627')
 }
 // The raised panels nest above the transfer opening. Slender
 // horizontal rollers carry the shutter down both guide channels.
 for(let j=0;j<4;j++)B(x+.538,y,z-.287-.224*j,.647,2*pitch-.083,.192,j%2?'555a5c':'383a3b')
 R([x+.522,y-pitch,z-1.119],[x+.522,y+pitch,z-1.119],.163,'62615b',10)
}
function screens(w,h,span,x){
 // Two reflector roofs cover 76 percent of the plan. The gap is above
 // the loading aisle. Each fold rests on a transverse purlin.
 const reach=.381*w
 for(const s of both){
  const centre=(w-reach)/2*s,a=(w/2-reach)*s
  B(a,0,h-.544,.382,6*span,.991,edge)
  for(let i=-2;i<=2;i++)B(centre+i*4.741,0,h-.776,.207,6*span,.697,dark)
  for(let i=-3;i<3;i++){
   for(let j=0;j<6;j++){
    const v=(i+j/6)*span,y=v+span/12
    B(centre,v,h-.733,reach,.382,.659,steel)
    for(let k=-2;k<=2;k++){
     const u=centre+k*reach/5
     // Seams follow the common purlins, but roof cassettes are replaced
     // by bay. Each sits at a slightly different angle on its cleats.
     const panel=['939592',steel,'76808a',edge,'b9b8b3','a3acb8'][(k*k+7*(i+3)+j*(s+2)+j*k+24)%6]
     tilt([u,y,h-.251],.008*Math.cos(u*.13+y),()=>B(0,0,0,reach/5-.036,span/6-.049,.389,panel))
     B(u-reach/10+.079,y,h-.189,.139,span/6-.016,.378,alloy)
     B(u,y,h-.511,.16,span/6,.181,edge)
    }
   }
   // Deep vertical sunbreak along the solar side. The lower third
   // stays clear for loading. Banks of fins are tied into the header.
   if(s>0)sunbreak(x,h,span,i)
  }
 }
 for(const y of both)for(const s of both){
  const u=span*3*y
  B(s*(w-reach)/2,u,h-2.021,reach,1.271,3.916,'5e5d59',.037)
  for(let k=0;k<12;k++){
   const a=(w/2-(k+.5)*reach/12)*s
   B(a,u+.689*y,h-2.07,reach/12-.073,.141,3.61,[steel,'939993',edge,'a4a397','605d58'][k%5])
   B(a,u+.806*y,h-3.3,reach/12-.047,.13,.354,k<3?red:blueGrey)
  }
  if(y>0){
   // The last workshop of each row faces the arriving vehicle.
   const number=s<0?[0,6]:[1,2]
   for(const j of [0,1])group([20*s-(j-.5)*1.96,u+.989,h-1.997],-half,()=>bay(number[j],'182129'),1.57)
   for(const j of [-1,1])B(20*s,u+1.03,h-2+j*1.652,4.18,.494,.121,steel)
  }
 }
}
function ladder(x,y,h){
 for(const s of both){
  C(x+s*.301,y,h/2,.044,h,alloy,8)
  for(let i=1;i<Math.floor(h/1.8)+1;i++)R([x+s*.301,y,i*1.8],[x+s*.301,y-.581,i*1.8],.041,steel,6)
 }
 for(let i=1;i<h/.311;i++)R([x-.302,y,i*.311],[x+.302,y,i*.311],.026,i%5?edge:safety,6)
}
function shed(p){
 const {width:w,height:h,length:l,aisle}=p
 const span=(l-3.18)/6,x=w/2-.882,c=aisle/2+.68
 for(let j=-3;j<=3;j++)group([0,j*span,0],0,()=>portal(w,h,aisle,j))
 screens(w,h,span,x)
 // Clamp the sign rails to the front portal's three central stiffeners.
 for(const s of both){
  B(0,89.327,h-2+s*.523,9.96,.171,.125,steel)
  for(const u of [-x/8,0,x/8])B(u,88.864,h-2+s*.523,.153,.886,.177,alloy)
 }
 for(const s of both){
  for(const z of [h-4.018,h-.225]){
   B(x*s,0,z,.797,l,.306,steel)
   B(x*s,0,z+.178,.953,l,.079,alloy)
  }
  // Top service walk with a double rail, accessed from the open end.
  B((x-1.072)*s,0,11.65,1.592,l,.191,edge)
  for(const d of both)for(const z of [12.24,12.78])R([(x-1.072+d*.753)*s,-l/2,z],
   [(x-1.072+d*.753)*s,l/2,z],.045,safety,6)
  for(let j=-42;j<=42;j++){
   const y=j*span/14
   for(const d of both)B((x-1.072+d*.753)*s,y,12.187,.063,.067,1.195,alloy)
   if(!(j%2))beam([x*s,y,10.421],[(x-1.72)*s,y,11.633],.111,.161,steel)
   if(j<42)beam([x*s,y,j%2?h-4.01:h-.225],[x*s,y+span/14,j%2?h-.225:h-4.01],.142,.172,alloy)
  }
  ladder(x*s,l/2-.479,12.822)
  B(c*s,0,16.749,.485,l,.601,edge)
  B(c*s,0,17.069,.78,l,.142,steel)
  B(c*s,0,17.196,.215,l,.131,rim)
  for(let j=-3;j<=3;j++)group([(c-.617)*s,j*span,7.674],s>0?0:pi,()=>bay(j+4))
  for(const z of [7.2,7.671,8.212]){
   const pipe=s*(x-.565)
   R([pipe,-l/2,z],[pipe,l/2,z],.209,z<8?alloy:blueGrey,12)
   // Graphite packing and dust at each flanged expansion coupling.
   for(let j=-9;j<=8;j++){
    const y=(j+.37)*span/3
    R([pipe,y-.23,z],[pipe,y+.24,z],.214,'675747',10)
    R([pipe,y-.092,z],[pipe,y+.092,z],.247,steel,10)
    R([pipe,y-.028,z],[pipe,y+.028,z],.249,'332f2b',10)
   }
  }
  for(let j=-42;j<=42;j++)B(s*(x-.461),j*span/14,7.724,.739,.106,1.721,dark)
  for(const z of [9.437,9.673])B(s*(x-.882),0,z,1.621,l,.107,edge)
  for(let j=0;j<6;j++)R([s*(x-1.443+.222*j),-l/2,9.566],[s*(x-1.443+.222*j),l/2,9.566],.083,j===2?red:seal,6)
  // Expansion joints across the sintered service lanes.
  B(s*(aisle/2-.389),0,.016,.328,l,.054,dark)
  for(let i=0;i<l/4;i++)B(s*(aisle/2-.389),(i+.5)*4-l/2,.047,.117,2.73,.014,safety)
 }
}

function gantry(aisle){
 for(const s of both){
  B(0,s*1.093,.743,aisle+1.671,.575,.731,ochre)
  for(let i=-9;i<=9;i++)B(i,1.391*s,.721,.055,.081,.64,alloy)
  B(s*3.5,3.27,.191,1.672,.661,.241,dark,.059)
  for(const u of both){
   const x=s*3.5+u*.526
   B(x,2.29,.342,.091,2.071,.131,steel)
   beam([x,1.29,1.024],[x,3.27,.342],.075,.09,alloy)
  }
  for(const t of both){
   B(0,s*1.093,.743+.391*t,aisle+1.752,.795,.119,t<0?red:alloy)
   const x=t*(aisle/2+.68)
   B(x,s*1.093,.418,.927,1.942,.602,steel,.078)
   for(const v of both)R([x-.514,s*1.093+.56*v,.253],[x+.514,s*1.093+.56*v,.253],.253,dark,14)
  }
 }
 for(let i=-8;i<=8;i++)B(i*1.172,0,1.078,.14,2.415,.181,alloy)
 for(const s of both)B(0,s*1.093,1.226,aisle,.116,.119,rim)
}
function trolleyDrive(){
 B(0,0,1.427,4.771,2.935,.452,steel,.104)
 for(const s of both){
  for(const t of both)B(s*.585,t*.398,1.167,.296,.241,.341,edge)
  R([-1.54,s*.898,1.923],[1.54,s*.898,1.923],.474,edge,22)
  for(let i=-7;i<=7;i++)R([i*.151,s*.898,1.923],[i*.151+.071,s*.898,1.923],.491,dark,18)
  B(1.974*s,0,1.942,.702,2.321,1.046,white,.073)
 }
}
const sling=7.16
function lifted(){
 for(const s of both){
  // Four falls run between the bridge girders, then straddle the
  // drum's bearings. Each pair terminates at the corresponding trunnion.
  B(s*.61,0,-sling,.341,1.61,.548,ochre,.047)
  for(const t of both){
   R([s*.398,t*.585,0],[s*.61,t*.633,-sling],.047,rim,8)
   R([s*.61,.781*t,-sling],[s*.61,.847*t,-sling],.113,dark,12)
   R([s*.61,.844*t,-sling],[s*.61,.889*t,-sling],.071,steel,8)
   B(s*.61,.623*t,-sling-.245,.286,.106,.089,red)
   R([s*.61,t*.653,-sling],[s*.667,t*1.473,-sling-1.365],.047,alloy,6)
  }
 }
 B(0,0,-sling,1.621,.276,.22,ochre)
 group([0,0,-sling-1.365],0,()=>tilt([0,0,0],half,()=>dig.drum(1)))
}

// At the last jig the shop turns the chassis across the aisle for
// fitting the second drum. The exit lane beyond Y=81 stays clear.
const stock=[[-5.172,-10],[-4.812,4],[5.163,20],[4.946,39]]
function loadLane(samples){
 // Jointing rails are outside the full extension of the wheel hubs.
 for(const y of [-70,-46,...assembly.map(p=>p[1])]){
  for(const s of both){
   B(s*6.72,y,.103,.714,13.2,.264,steel)
   B(s*6.72,y,.281,.263,13,.092,rim)
   for(let i=-3;i<=3;i++){
    B(s*6.72,y+i*1.88,.243,.679,.071,.042,dark)
    samples.push([s*6.72,y+i*1.88,.669,.83])
   }
   if(y< -10)continue
   const v=y+4.971*s
   B(s*6.72,v,3.838,.273,.32,7.142,edge)
   B(s*6.72,v,.581,.457,.628,.831,ochre)
   beam([s*6.72,v,5.847],[s*5.224,v,7.329],.141,.143,alloy)
   B(s*5.562,v,7.372,2.587,.413,.278,steel)
   B(s*4.824,v,7.083,1.342,.87,.407,dark,.061)
  }
 }
 group([0,-70,0],half,()=>crane(.70,1))
 group([0,-46,0],half,()=>carrier(.85,1))
 for(const s of both){
  for(const y of [-3.7,0,3.7])samples.push([s*5.5,-46+y,.595,.934])
  for(const y of [-3.15,-1.05,1.05,3.15])samples.push([s*2.79,-70+y,.59,.956])
 }
 // The fitting robot welds the first side frame to the sill. Its
 // shoulder stands on an anchored sliding bed beside the support jig.
 const [x,y]=assembly[0]
 group([x-3.204,y,1.06],0,()=>{
  B(0,0,-.543,.629,4.276,1.072,steel)
  for(const s of both)B(s*.337,0,-.076,.126,4.417,.176,alloy)
  H.carriage(0)
  H.arm([0,0,.37],[1.838,0,.421],red,1.2,.072)
 })
 for(const [u,v] of stock){
  for(const j of both){
   B(u,v+j*1.674,.124,2.023,.454,.242,steel)
   samples.push([u,v+j*1.674,.68,.908])
  }
  for(let i=-2;i<=2;i++){
   const a=u+i*.351
   B(a,v,.552,.266,4.726,.615,dark)
   for(const z of [.271,.838])B(a,v,z,.343,4.768,.065,alloy)
   for(const b of both)B(a,v+b*1.728,.586,.35,.137,.693,steel)
  }
 }
}
function assemblyStages(hall,part,samples){
 const stages=[]
 for(const [i,[x,y]] of assembly.entries()){
  const o=part(hall,()=>digger(i+1,1),false,.279),yaw=i===3?dispatchYaw:half
  if(i===3)access(o.geometry,'excavator','built')
  o.name='excavatorStep'+(i+1)
  o.rotation.z=yaw
  o.position.set(x,y,.007)
  stages.push(o)
  for(const s of both)for(const t of both){
   const dx=t*EXCAVATOR.axle,dy=s*(i?EXCAVATOR.track:1.192)
   const u=x+dx*Math.cos(yaw)-dy*Math.sin(yaw),v=y+dx*Math.sin(yaw)+dy*Math.cos(yaw)
   for(const z of [-.253,0,.253])samples.push([u-z*Math.sin(yaw),v+z*Math.cos(yaw),.389,.977])
   samples.push([u,v,.786,.456])
  }
  for(let k=-2;k<=2;k++)samples.push([x+k*.918*Math.cos(yaw),y+k*.918*Math.sin(yaw),1.294,.594])
 }
 return stages
}
function cubicles(p){
 // Maintenance cabinets and exterior service runs at the steps of the
 // gallery. The emergency handrail is also the access ladder's top rail.
 for(const s of both){
  const x=(p.width/2-1.88)*s
  for(let i=-3;i<3;i++){
   const y=(i+.5)*28
   B(x,y,.202,1.727,6.72,.509,steel)
   for(let j=-2;j<=2;j++){
    const u=y+1.24*j
    B(x,u,1.896,1.31,1.208,2.862,dark,.051,.022)
    B(x-.671*s,u,1.886,.061,1.135,2.764,j%2?alloy:white,.026,.014)
    for(let k=0;k<8;k++)B(x-.704*s,u,2.394+k*.084,.028,.916,.047,edge)
    B(x-.726*s,u+.418,1.673,.077,.031,.337,dark)
   }
   for(const t of both)R([x+.21*t,y,3.233],[x+.21*t,y,11.636],.091,t<0?foil:alloy,8)
   // The three feeder plugs terminate at the power cabinet. The paired
   // lines above service the radiator header and the powder hoppers.
   for(let j=-1;j<=1;j++){
    const u=s*20+.29*j,v=y+6.424
    M.cable([[u,y+6.246,.403],[u,v,.403],[u,v+.214,.109],[x+s*j*.19,v+.214,.109],
     [x+s*j*.19,y+3.752,.109],[x+s*j*.19,y+3.455,.639],[x+s*j*.19,y+3.12,.639]],.067,j===1?red:dark)
   }
   for(const d of both){
    const a=x-.417*s,b=y+6.534*d
    for(const t of both)B(a+.465*t,b,.966,.198,1.711,1.934,steel)
    C(a,b,2.917,1.171,2.93,i%2?white:alloy,16,.117)
    C(a,b,4.386,.268,.253,dark,12)
    group([a,b,0],0,()=>{for(const z of [1.622,3.393,4.196])M.ring(z-.084,z+.084,1.212,.076,edge,14)})
    M.cable([[a,b,4.413],[a,b,6.62],[x,b,7.143],[x+.61*s,b,7.143]],.123,alloy)
   }
  }
 }
}
// The outgoing vehicle is checked between two freestanding work lights.
// Both stands stay outside the rail and vehicle envelopes.
// Keep the west stand over the apron. The east stand looks obliquely
// through the portal at the outgoing axle, outside the traffic gauge.
export const inspection=[[-26,131,12.5,...inspectionFoot],[20,112,12.5,-1,76,1.2]]
// Two hooded heads, mounted just outside the 20 m vehicle envelope.
function signalBrackets(){
 for(const s of both){
  const x=10.68*s
  B(x,89.23,6.51,.494,.556,1.51,steel)
  B(x,89.56,6.51,.982,.391,1.981,dark,.129)
  for(const z of [6.066,6.954]){
   R([x,89.72,z],[x,89.84,z],.381,edge,20)
   R([x,89.829,z],[x,89.876,z],.331,seal,20)
   B(x,90.01,z+.371,.781,.593,.044,alloy)
   for(const u of both)B(x+u*.374,89.965,z+.175,.046,.524,.412,edge)
  }
 }
}
function signals(parent,kit){
 const lenses=[6.066,6.954].map((z,i)=>{
  const o=add(parent,kit.mesh(()=>{
   for(const s of both)R([s*10.68,89.874,z],[s*10.68,89.908,z],.297,white,20)
  },false))
  o.name=i?'dispatchHold':'dispatchGo'
  o.material=new T.MeshBasicMaterial()
  o.castShadow=o.receiveShadow=false
  return o
 })
 return (frame,near)=>{
  const run=frame.column&&heavyMoving(frame)
  for(const [i,o] of lenses.entries()){
   o.visible=near
   o.material.color.setHex(i?0xff980e:0x08ff87).multiplyScalar(SENSOR*((i?!run:run)?.087:.000051))
  }
 }
}
// Both light batches use the same beam axes and powers as the 3D grid.
// Lamp positions are the optical centres, not the edges of the glass.
function fixedBeams(x,y,z){
 const lamp=worksLamps.find(a=>a[0]===x&&a[1]===y&&a[2]===z)
 return roomBeams(lamp).map(cosineBeam)
}
function lightingFrames(lit){
 for(let j=-5;j<=5;j++){
  if(lit)lit(5.91*j,90.24,20.735,5.75,.115,.112,guideBeam([0,1,-.25],24))
  else B(5.91*j,89.82,20.735,5.842,.76,.19,dark)
 }
 function flood(source,target,spot){
  along(source,target,()=>{
   if(lit)lit(0,0,.18,1.41,.57,.06,spot??fixedBeams(...source)[0])
   else{
    B(0,0,0,1.58,.76,.32,dark,.051)
    B(0,0,-.19,1.49,.65,.16,alloy)
   }
  })
 }
 for(const s of both){
  // The robot on the outer service rail welds the end ring of the
  // front drum before the machine leaves the jig.
  if(s===1&&!lit){
   B(6.72,78.1,.705,.819,1.166,.769,steel)
   C(6.72,78.1,1.194,.287,.263,edge,12)
   const [x,y,z]=weldPoint,wrist=[x+.22,y+.36,z+.25]
   H.arm([6.72,78.1,1.31],wrist,red,1.97,.107)
   R(wrist,weldPoint,.048,alloy,8)
   R(wrist,[x+.117,y+.19,z+.13],.082,'98603a',8)
  }
  if(!lit){
   // Under the two solid roof strips, above the shop portal cranes.
   B(s*21,0,20.51,.37,171,.49,steel)
   for(const y of bayRows){
    B(21*s,y,20.26,.81,2.64,.21,dark)
    B(21*s,y,22.55,.123,.17,4.42,alloy)
   }
  }else for(const y of bayRows)lit(s*21,y,20.12,.73,2.48,.099,...fixedBeams(s*21,y,20.12))
  for(const [i,y] of bayRows.entries()){
   if(!lit)B(s*20.68,y,20.57,.73,.27,.152,alloy)
   flood([s*20.43,y,20.83],[s*18.27,y-2.2,24.83])
   if(i%2)continue
   if(!lit){
    B(s*10.34,y,16.04,.98,.32,.24,steel)
    B(s*30.37,y,11.36,1.42,.38,.29,alloy)
   }
   flood([s*9.91,y,16.13],[0,y-6,17.23])
   flood([s*29.79,y,11.44],[s*32,y-5,20])
  }
  for(const x of eaves){
   if(!lit){
    if(x!==10.5&&x!==31.5)B(x*s,88.41,19.68,.21,.36,2.806,steel)
    B(x*s,90.91,18.41,.185,5.3,.245,alloy)
    B(x*s,93.5,17.62,.213,.24,1.90,steel)
    beam([x*s,88.41,20.9],[x*s,93.33,18.44],.109,.118,steel)
   }
   flood([x*s,93.5,18.5],[x*s,89.5,22.5])
   flood([x*s,93.5,17.84],[(x-4)*s,79.5,8.84])
   flood([x*s,93.5,16.68],[(x-2)*s,76.5,1.68])
  }
  if(!lit)B(s*10.5,93.5,18.74,.212,.21,.51,steel)
  flood([s*10.5,93.5,18.98],[s*1.5,88.5,23.48])
  if(!lit)B(s*10.68,89.83,12.46,.278,2.43,.224,steel)
  flood([s*10.68,90.8,12.3],[0,86.8,1.2])
 }
 for(const [x,y,z,u,v,h] of inspection){
  if(!lit){
   B(x,y,.17,2.61,2.58,.51,'878682',.25)
   C(x,y,6.37,.237,12.34,alloy,8)
   B(x,y,12.08,5.33,.51,.344,steel)
   for(const s of both){
    B(x+s*1.41,y+.47,9.23,2.1,.15,5.7,'384351')
    beam([x,y,9.47],[x+s*2.45,y,12.08],.169,.127,alloy)
    for(let i=-2;i<=2;i++)B(x+s*1.41,y+.38,9.23+i*1.1,2.11,.064,.057,alloy)
   }
  }
  // One 30 kW circuit per pair. The live spot uses their midpoint.
  const spot=coneBeam([u-x,v-y,h-z],auxiliary.inspection*150/2,.89,.93)
  for(const s of both)flood([x+s*1.38,y,z],[u,v,h],spot)
 }
}
function serviceLights(p,lit){
 for(const s of both)for(const y of bayRows){
  const x=(p.aisle/2+.68)*s
  lit(x,y,16.361,.326,1.31,.174,...fixedBeams(s*10.68,y,16.36))
  lit((p.width/2-1.063)*s,y,11.518,.359,2.137,.098,...fixedBeams(s*31.94,y,11.52))
 }
 for(const s of both)lit(s*20,p.length/2-.347,p.height-.437,3.836,.075,.079,guideBeam([0,1,-.25],24))
 for(const [,y] of assembly)for(const s of both)
  lit(s*4.824,y+4.971*s,6.884,1.262,.801,.091,...fixedBeams(s*4.824,y+4.971*s,6.88))
 // Recessed kerb markers point into the loading lane.
 for(const s of both)for(let i=-4;i<=4;i++)
  lit(9.61*s,i*20,.061,.069,1.49,.034,guideBeam([-s,0,1],1))
}

// The high-output sources cover a few metres around each workbench.
// The arc ejects small droplets. No smoke or air drag: each follows a
// lunar ballistic trajectory until it has cooled or reached the floor.
// The same draw carries the glowing inspection windows and hoist lamps.
// Fraction scattered by the inspection glass/lens (assumed 1.5%).
// The port and the flare share the same shutter and spectral radiance.
// Normalise the two beacon lobes in the plane of the 0.329 m² port.
export const portPSF=.015*.329/(Math.PI*2.3**2*(.65/53+beaconWing/6))
const portTint=[650,550,450].map(n=>glass*incandescence(SHOP.hot,n))
function weldingLights(root,plan){
 const data=[],seed=[]
 for(const q of plan.shops){
  data.push(q.x-plan.factory.x+4.6,q.y-plan.factory.y+1.636,2.035)
  seed.push(-1)
 }
 for(const s of both){
  data.push(s*5.25,1.54,18.02)
  seed.push(-2)
 }
 for(const [x,y,z] of [weldPoint,[assembly[0][0]-1.366,assembly[0][1],1.461]]){
  for(let i=0;i<45;i++){
   data.push(x,y,z)
   seed.push(i)
  }
 }
 const g=new T.BufferGeometry(),time={value:0},bridgeY={value:0},power={value:new T.Vector2()}
 g.setAttribute('position',new T.Float32BufferAttribute(data,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seed,1))
 const material=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{time,bridgeY,power},vertexShader:`
   ${pointVertex}
   attribute float seed;
   uniform float time,bridgeY;
   uniform vec2 power;
   varying vec4 tint;
   varying float port;
   void main(){
    port=seed== -1.?1.:0.;
    vec3 p=position;
    float size=.29;
    float pulse=power.x;
    if(seed< -1.5){
     p.y+=bridgeY;
     tint=vec4(1.,.38,.06,.06);
    }else if(seed<0.){
     size=9.2;
     vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz);
     tint=vec4(vec3(${portTint}),${portPSF}*power.y*max(eye.y,0.));
    }else if(seed==0.){
     size=1.91;
     tint=vec4(.49,.736,1.,2.*pulse);
    }else{
     float life=.48+.11*sin(seed*7.179);
     float age=fract(.618*seed+time/life);
     float t=age*life;
     float a=seed*2.4+position.x;
     p+=t*vec3(3.11*sin(a),1.41+cos(seed*7.12),2.8*cos(a)-1.7-${.5*MOON.g}*t);
     size=.295;
     tint=vec4(1.,.6-.47*age,.106,1.17*(1.-age)*pulse*smoothstep(.012,.092,p.z));
    }
    vec4 q=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*q;
    float diameter=clamp(size*540.*projectionMatrix[1][1]/max(.1,-q.z),2.,seed== -1.?128.:64.);
    pointImage(diameter,port>.5?vec2(212.,24.):vec2(61.,5.7));
   }`,fragmentShader:`
   varying vec4 lobes;
   varying vec4 tint;
   varying float port;
   void main(){
    vec2 d=2.*gl_PointCoord-1.;
    float r=dot(d,d);
    vec2 peaks=port>.5?vec2(.65,${beaconWing}):vec2(1.,.085);
    float profile=dot(peaks*lobes.xy,exp(-lobes.zw*r));
    gl_FragColor=vec4(tint.rgb*${SENSOR.toFixed(1)},tint.a*profile);
   }`})
 pointOptics(material)
 const points=add(root,new T.Points(g,material))
 return (t,y,visible)=>{
  points.visible=visible
  time.value=t
  bridgeY.value=y
  power.value.set(arcOutput(t),shutter(t))
 }
}

// Re-use the airlock's three light slots over this part of the route.
// The fixtures themselves remain in place at every viewing distance.
function illumination(kit,benchSite,hall,bridge,load){
 const lamps=kit.lock?.children.filter(m=>m.isSpotLight)??[]
 const defaults=lamps.map(m=>[m.position.clone(),m.target.position.clone(),m.color.clone(),
  m.intensity,m.angle,m.distance,m.penumbra])
 const diffuser=(parent,color,strength,draw)=>{
  const m=kit.mesh(draw,false)
  m.material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(SENSOR*strength)})
  m.castShadow=m.receiveShadow=false
  add(parent,m)
  return m
 }
 diffuser(benchSite,0xffecd7,.92,()=>{
  for(const x of bench)B(x,.755,3.304,.921,.315,.051,'ffffff')
 })
 const bridgeLens=add(bridge,panels(kit,'bridgeLens',0xf3f8ff,lit=>{
  for(const s of both)lit(s*3.5,3.27,.052,1.576,.568,.093,
   cosineBeam([0,0,0,0,0,-1,auxiliary.bridge/1000,8]))
 }))
 diffuser(load,0xff8014,.54,()=>{
  for(const s of both)B(s*.61,0,-sling+.206,.345,1.091,.049,'ffffff')
 })
 const weld=diffuser(hall,0xc9eaff,2,()=>{
  C(assembly[0][0]-1.366,assembly[0][1],1.461,.054,.106,white,12)
 })
 diffuser(hall,0xff4a0d,.13,()=>{
  for(const [x,y] of [stock[1],stock[2]])for(const s of both){
   B(x+s*.351,y,.875,.267,2.821,.016,white)
   B(x+s*.351,y-2.39,.541,.262,.017,.56,white)
  }
 })
 const p=V(),up=V(0,0,1)
 function aim(i,parent,x,y,z,tx,ty,tz,color,power,angle,range){
  const m=lamps[i]
  p.subVectors(parent.position,kit.lock.position)
  m.position.set(x,y,z).applyAxisAngle(up,parent.rotation.z).add(p)
  m.target.position.set(tx,ty,tz).applyAxisAngle(up,parent.rotation.z).add(p)
  m.color.setHex(color)
  m.intensity=SENSOR*power
  m.angle=angle
  m.distance=range
  m.penumbra=parent===hall?.93:.65
 }
 let active=false
 return (eye,t,full)=>{
  weld.material.color.setHex(0xd7eaff).multiplyScalar(SENSOR*2*arcOutput(t))
  // Same 110 W, eighth-power lobe and moving aim as indoorLight.
  for(const [i,s] of both.entries())aimPanel(bridgeLens,i,[load.position.x-3.5*s,-3.27,10-17.31])
  if(lamps.length<3)return
  const d=eye.distanceTo(benchSite.parent.position)
  const k=eye.distanceTo(hall.position)
  if(d<85){
   for(let i=0;i<3;i++){
    const x=bench[i]
    aim(i,benchSite,x,.755,3.248,x,.29,.88,0xffecd7,.53*Math.min(1,(85-d)/22),1.05,6)
   }
  }else if(k<181){
   const f=Math.min(1,(181-k)/24)
   const y=bridge.position.y
   // From the stop keep the closest crossing lit and aim the two
   // inspection floods at the loading apron. The jigs retain their
   // fixed task lights even as the moving spots fade out of range.
   if(full&&k>=142){
    if(!kit.street?.(eye,aim))aim(0,hall,4.824,79.971,6.799,.78,75,1.39,0xfffaf3,workBeam(auxiliary.jig,.96)*f,.96,23)
    const fade=f*Math.min(1,(k-142)/7)
    for(const [i,p] of inspection.entries())aim(i+1,hall,...p,0xfffcf7,workBeam(auxiliary.inspection,.89)*fade,.89,64)
    active=true
    return
   }
   const fade=full?Math.min(1,(142-k)/7):f
   if(k<142||!kit.baseLighting?.(eye,t,aim)){
    aim(0,hall,-4.824,assembly[0][1]-4.971,6.799,1.71,-5,1.6,0xfff3e5,fade*workBeam(auxiliary.jig+(full?0:95),1.12),1.12,34)
    // The desktop lighting pass already projects both crane lamps.
    aim(1,hall,-3.5,y+3.27,17.237,load.position.x,y,10,0xf5f8ff,full?0:fade*workBeam(2*auxiliary.bridge,1.186),1.186,46)
   }
   const [x,v]=assembly[eye.y-hall.position.y>48?3:2]
   aim(2,hall,4.824,v+4.971,6.799,x,v,1.39,0xfff1df,fade*workBeam(auxiliary.jig+(full?0:95),.96),.96,23)
  }else if(!kit.baseLighting?.(eye,t,aim)){
   if(active)for(const [i,m] of lamps.entries()){
    const [source,target,color,intensity,angle,distance,penumbra]=defaults[i]
    m.position.copy(source)
    m.target.position.copy(target)
    m.color.copy(color)
    Object.assign(m,{intensity,angle,distance,penumbra})
   }
   active=false
   return
  }
  active=true
 }
}

export function factories(plan,kit){
 const root=new T.Group(),sky=kit.cinematic&&kit.sky||lunarSky(seenUtc())
 const deckForm=kit.cinematic?lunarDeckPress():undefined
 const stations=plan.stages.map(s=>base(root,s,'stage'+s.stage))
 const suns=plan.stages.map(s=>({...sky,yaw:s.yaw}))
 const plots=plotOffsets.map(([x,y],i)=>{
  const o=add(stations[i],new T.Group(),x,y)
  o.name='plot'+(i+1)
  return o
 })
 const [stage1,stage2,stage3,stage4,stage5,stage6]=plots
 const p=plan.factory,hall=base(root,p,'factory')
 const heat=works(kit,firing(kit),deckForm)
 const robots=fitter(kit)
 const stock=new Set()
 const part=(parent,draw,fine=false,age=.63,screen)=>{
  const m=kit.mesh(draw,fine)
  finish(m.geometry,age,screen)
  if(!fine&&m.geometry.attributes.position.count>=4096)stock.add(m.geometry)
  return add(parent,m)
 }
 const origin=parkedAssembly(withDetail(()=>model('lander-open',kit.metal)))
 add(stage1,origin,-4.722,-.32,0,pi)
 for(const m of origin.children)finish(m.geometry,.81)
 const rover=parkedAssembly(model('rover',kit.metal))
 for(const m of rover.children)finish(m.geometry,.73)
 const inspector=inspectors(suitModel({far:true,person:4}))
 const attendants=[]
 const first=part(stage1,()=>{
  rail(-9.31,-.31,5)
  for(const y of [-8.6,-5.2,-1.8,1.6])array(6.35,y,suns[0])
  R([6.04,-8.6,.049],[6.04,1.6,.049],.042,seal,6)
  R([6.04,0,.049],[5.14,0,.049],.046,edge,6)
  R([5.14,0,.049],[4.629,0,1.52],.045,foil,6)
  partsRack()
 })
 const second=part(stage2,()=>{firstLine(suns[1]);frameLine()})
 for(const s of plan.stages)for(const q of s.shops)heat.install(s,stations[s.stage-1],q)
 const third=part(stage3,()=>{
  rail(-4.76,7.42,9)
  for(const y of [-4,0,4])array(12,y,suns[2])
  driveLine()
 })
 robots.install(stage1,-9.31,-.31,5)
 robots.install(stage2,-5.5,1,12)
 robots.install(stage3,-4.76,7.42,9)
 const fourth=part(stage4,blockYard),fifth=part(stage5,paverBay)
 const sixth=part(stage6,()=>{assemblyStand(plan.stages[5],deckForm);wheelLine()})
 first.name='spliceRack';second.name='trussLine'
 third.name='driveBench';fourth.name='blockYard'
 fifth.name='paverBay';sixth.name='wheelRack'
 const handling=stageHandling(root,plots,part,kit,deckForm)
 for(const q of plan.shops)heat.install(p,hall,q)
 const structure=part(hall,()=>shed(p),false,.63,p)
 structure.name='shed'
 const stockViews=[
  {site:stage1,at:stations[0],parts:[origin,first],cell:.092,range:152},
  {site:stage2,at:stations[1],parts:[second],cell:.092,range:152},
  {site:stage3,at:stations[2],parts:[third],cell:.092,range:152},
  {site:stage4,at:stations[3],parts:[fourth],cell:.092,range:152},
  {site:stage5,at:stations[4],parts:[fifth],cell:.092,range:152},
  {site:hall,parts:[structure],cell:.214,range:392}
 ]
 const cabinets=part(hall,()=>cubicles(p))
 const samples=[[-3.76,57.24,.698,.694],[-3.864,-4.14,.698,.694],
  [14,82.73,.698,.694],[12.54,81.4,.312,.923],[13.76,81.16,.35,.925]]
 const lane=part(hall,()=>loadLane(samples))
 const jigs=assemblyStages(hall,part,samples)
 for(const s of both){
  for(let j=-3;j<=3;j++)for(const x of [11.484,p.width/2-1.484]){
   const y=j*(p.length-3.18)/6
   samples.push([x*s,y,1.603,.83])
   for(let k=-1;k<=1;k++)for(const t of both){
    samples.push([x*s+t*1.37,y+k*1.24,.646,.89],[x*s+k*.87,y+t*1.32,.646,.89])
   }
  }
  for(let j=-3;j<3;j++){
   const y=(j+.5)*28
   for(let k=-8;k<=8;k++)for(const t of both)
    samples.push([20*s+k,y+t*5.91,.68,.85])
   for(const t of both)samples.push([s*30.70,y+t*6.534,1.11,.85])
  }
 }
 const floor=add(hall,firedFloor(kit,p,samples))
 for(const part of [structure,cabinets,lane,floor])solarBox(part)
 // Keep the two inspectors together at the dispatch point. All other
 // mobile tools in the working shed are uncrewed.
 for(const [x,y] of [[-3.76,57.24],[-3.864,-4.14],[14,82.73]])
  attendants.push(add(hall,rover.clone(),x,y,-.025,pi))
 const dispatch=add(hall,new T.Group(),12.54,81.4,.003)
 for(const [i,[x,y,z,a]] of plan.teams.factory.entries())add(dispatch,inspector(i),x-12.54,y-81.4,z-.003,a)
 attendants.push(dispatch)
 const bridge=part(hall,()=>gantry(p.aisle))
 bridge.name='assemblyBridge'
 bridge.position.z=17.262
 const trolley=part(bridge,trolleyDrive)
 trolley.name='assemblyTrolley'
 const load=part(hall,lifted)
 load.name='assemblyLoad'
 load.rotation.z=half
 const lighting=illumination(kit,stage2,hall,bridge,load)
 hall.add(panels(kit,'workLenses',0xfffaf2,lit=>serviceLights(p,lit)))
 // The lighting structure spans the indoor service rails and the
 // inspection apron beyond the edge of the 66 by 180 m building.
 const lightingRig=base(root,p,'dispatchLighting')
 const brackets=part(lightingRig,signalBrackets)
 const signal=signals(lightingRig,kit)
 const activity=weldingLights(lightingRig,plan)
 const frames=part(lightingRig,()=>lightingFrames(false))
 const extra=add(lightingRig,panels(kit,'workProjectors',0xfffaf2,lightingFrames))
 frames.castShadow=false
 const eyeAt=V()
 // A change of day can start beside any plot. Reserve the distant
 // cut even for a building that is close in the entry view.
 const distant=v=>v.proxy??=distantStock(v.site,v.parts,v.cell,kit.metal)
 // Do the clustering during loading. Crossing a distance threshold
 // on foot should only change visibility, never rebuild the shed.
 if(kit.cinematic)for(const v of stockViews)distant(v).visible=false
 root.userData.visitGeometry=()=>{
  for(const v of stockViews)if(!v.proxy)distant(v).visible=false
  for(const v of stockViews)stock.add(v.proxy.geometry)
  for(const g of stock)shareStock(g)
 }
 function update(eye,frame,g){
  const t=frame.time
  for(const v of stockViews){
   const range=kit.cinematic?2*v.range:v.range
   const far=(kit.cinematic||g.density<2)&&eye.distanceToSquared((v.at||v.site).position)>(range-(v.proxy?.visible?14:0))**2
   if(far||v.proxy)distant(v).visible=far
   for(const o of v.parts)o.visible=!far
  }
  heat.update(eye,t,g)
  robots.update(t)
  handling.update(t,frame,eye)
  // Small-angle pendulum with a moving suspension point. The bridge
  // starts at rest along the runway. The transverse trolley is already
  // cycling, so use the periodic solution of L theta'' + g theta = -x''.
  const w=runwayRate,w0=Math.sqrt(MOON.g/sling)
  const y=bridgeY(t),x=trolleyX(t),rate=traverseRate
  bridge.position.y=y
  trolley.position.x=x
  load.position.set(x,y,18.52)
  load.rotation.x=3.6*w*w/(MOON.g-sling*w*w)*(Math.sin(w*t)-w/w0*Math.sin(w0*t))
  load.rotation.y=-x*rate*rate/(MOON.g-sling*rate*rate)
  const full=!g.tourVR&&g.density>=2
  // The lower third of the sunbreak is open for loading. From an
  // oblique approach neither the roof nor the wall hides the floor,
  // the line of jigs or the electrical cabinets behind those slots.
  brackets.visible=full||eye.distanceToSquared(hall.position)<370**2
  signal(frame,brackets.visible)
  frames.visible=extra.visible=full
  activity(t,y,frames.visible)
  lighting(eye,t,full)
  for(const o of attendants){
   eyeAt.copy(o.parent.position).add(o.position)
   o.visible=full&&!kit.cinematic||eye.distanceToSquared(eyeAt)<(kit.cinematic?340:g.density?132:85)**2
  }
  if(dispatch.visible)for(const o of dispatch.children)o.userData.inspect(t)
  const range=Math.hypot(eye.x-p.x,Math.max(0,Math.abs(eye.y-p.y)-p.length/2),eye.z-p.z-5)
  floor.visible=full||range<367
  // Preserve the shell, floor, active lamps and crane at long range.
  // The small indoor fixtures occupy just a few pixels through slots.
  const inside=full&&!kit.cinematic,scale=kit.cinematic?1.5:1
  for(const o of jigs)o.visible=inside||range<209*scale
  cabinets.visible=inside||range<204*scale
  lane.visible=inside||range<250*scale
 }
 return {root,update,moving:[...handling.moving,dispatch]}
}
