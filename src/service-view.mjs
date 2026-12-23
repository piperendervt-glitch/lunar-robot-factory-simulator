import * as T from 'three'
import {lead} from './site-lead.mjs'
import {box as B,cyl as C} from './mesh.mjs'
import {rates} from './power.mjs'
import {SERVICE} from './services.mjs'
import {SOIL} from './physics.mjs'
import {tag} from './selection.mjs'
import {barePair} from './bare-wire-view.mjs'

// The carrier lays a flexible mosaic directly on the height field.
// Retain one geometry per apron, including the partial rows of a job.
export function supplyAprons(scene){
 const list=[],width=SERVICE.tile*3,h=SERVICE.paving/(width*width*SOIL.rho)
 function mosaic(){
  const geometry=new T.PlaneGeometry(width,width,36,36)
  const material=new T.MeshStandardMaterial({color:0xacb6bd,roughness:.9})
  const tiles={value:0}
  material.onBeforeCompile=s=>{
   s.uniforms.apronTiles=tiles
   s.vertexShader='varying vec2 surfaceUV;\n'+s.vertexShader.replace('#include <uv_vertex>',
    '#include <uv_vertex>\nsurfaceUV=uv;')
   s.fragmentShader='varying vec2 surfaceUV;uniform float apronTiles;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=surfaceUV*3.,v=floor(p);
    if(v.y*3.+(v.y==1.?2.-v.x:v.x)>=apronTiles)discard;
    vec2 seam=abs(fract(p*5.)-.5),edge=abs(fract(p)-.5);
    float groove=max(seam.x,seam.y),lip=max(edge.x,edge.y);
    diffuseColor.rgb*=groove>.469?.26:lip>.46?1.35:1.;
    float radius=length(p-1.5);
    if(abs(radius-1.27)<.033||lip>.471)diffuseColor.rgb*=vec3(2.5,1.8,1.1);
   `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.receiveShadow=true
  scene.add(mesh)
  return {mesh,tiles}
 }
 return (w,land,road)=>{
  const installed=w.aprons||[]
  while(list.length<installed.length)list.push(mosaic())
  for(const [i,a] of list.entries()){
   const p=installed[i],{mesh,tiles}=a
   mesh.visible=land&&!!p?.tiles
   if(!mesh.visible)continue
   tiles.value=p.tiles
   mesh.material.color.setHex(p.damage?0x525359:p.sealed?0xc3dadd:0xacb6bd)
   if(a.pad===p&&a.rev===w.terrain.rev)continue
   mesh.position.set(p.x,p.y,0)
   a.pad=p;a.rev=w.terrain.rev
   const pos=mesh.geometry.attributes.position
   for(let j=0;j<pos.count;j++)pos.setZ(j,road(p.x+pos.getX(j),p.y+pos.getY(j))+h)
   pos.needsUpdate=true
   mesh.geometry.computeVertexNormals()
   mesh.geometry.computeBoundingSphere()
  }
 }
}

export function serviceReel(){
 B(.09,0,0,.21,.47,.46,'4f6068',.04)
 C(0,0,0,.174,.27,'ec991f',16)
 for(const z of [-.16,.16])C(0,0,z,.19,.032,'dee8ef',16)
 C(0,0,-.224,.071,.11,'48555e',12)
}

// The visitor's detector, its mast and antenna share the pallet between
// the two pods. All coordinates here are local to the existing cargo deck.
export function portView({scene,garage,add,make,group3,label,shipLevel,metal}){
 const aprons=supplyAprons(scene)
 const visitor=group3(scene)
 make(visitor,()=>{
  B(0,0,.66,1.05,1.18,.12,'35414a',.07)
  B(0,0,.98,.94,1.06,.52,'dfaf58',.07)
  B(0,0,1.27,.98,1.08,.09,'eff4ee',.04)
  for(const x of [-.4,0,.4])B(x,0,.98,.04,1.075,.53,'67717b')
  for(const y of [-.4,.4])B(0,y,.98,.956,.04,.53,'657781')
  C(-.23,0,1.72,.052,.87,'c9c7bf',10)
  C(-.23,0,1.35,.105,.22,'435462',12)
  B(-.23,0,2.19,.52,.29,.24,'dfefef',.035)
  B(-.23,.15,2.19,.46,.035,.19,'243642',.02)
  for(const x of [-.36,-.1])B(x,.18,2.19,.083,.033,.095,'6eadbc')
  C(.22,.19,1.58,.16,.51,'f0eee7',12)
  C(.22,.19,1.84,.165,.06,'325775',12)
 })
 const marker=add(visitor,label('S U R V E Y   /   0 1',90,'#fdfcf9'),0,.553,.98)
 marker.rotation.set(Math.PI/2,Math.PI,0);marker.scale.setScalar(.41)
 const hose=add(scene,new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:0xe69127})))
 hose.castShadow=hose.receiveShadow=true
 const reel=make(garage,serviceReel,-1.83,-2.46,.8)
 const coupler=make(scene,()=>{
  B(0,0,.08,.28,.26,.15,'d8dfe1',.03)
  B(0,0,.12,.285,.17,.09,'313e47',.02)
  C(0,0,.17,.072,.04,'d9ac47',12)
 })
 const pilot=add(coupler,new T.Mesh(new T.SphereGeometry(.047,12,8),new T.MeshBasicMaterial()),0,0,.185)
 tag(visitor,'port')
 for(const part of [hose,reel,coupler])tag(part,'cable','port')
 let lastLine,lineCount,lineEnd,lineRevision,bare
 function umbilical(w,land,road){
  aprons(w,land,road)
  const p=w.port,line=p.line,unit=p.receiver==='guest'?p.guest:p.receiver==='own'?p.own:null
  reel.visible=!!w.equipment.cable
  hose.visible=land&&!!line&&line.length>1
  if(bare)bare.visible=!!(p.localLine&&hose.visible)
  coupler.visible=hose.visible&&!!unit
  if(!hose.visible)return
  if(unit){
   const bus=rates(w)
   const live=id=>!w.tip&&bus.loads.some(l=>l.id===id&&l.kw*l.fraction>0)
   pilot.material.color.setHex(live('guestPump')?0x7dccff:live('guestPower')?0x37f9cb:0x242328)
  }
  hose.material.color.setHex(p.pumping?0x59cfff:0xffb62b)
  if(lastLine===line&&lineCount===line.length&&lineEnd===unit&&lineRevision===w.terrain.rev)return
  lastLine=line;lineCount=line.length;lineEnd=unit;lineRevision=w.terrain.rev
  const points=line.map(({x,y})=>new T.Vector3(x,y,road(x,y)+.037))
  const source=reel.localToWorld(new T.Vector3(0,0,-.245))
  points.unshift(source,new T.Vector3(source.x,source.y,road(source.x,source.y)+.08),
   new T.Vector3(-2.15,-2.44,road(-2.15,-2.44)+.037))
  if(unit){
   const {x,y}=unit,toe=y+2.75,h=road(x,toe)
   coupler.position.set(x,toe,h)
   points.push(new T.Vector3(x,toe,h+.075),new T.Vector3(x,toe-.17,h+.12),
    new T.Vector3(x,y+.75,shipLevel(unit,1,road)+.65))
  }
  if(p.localLine){
   bare??=barePair(scene,'port',metal)
   bare.visible=true
   const r=lead(w)
   const terminal=unit?points.at(-3):new T.Vector3(r.x,r.y,road(r.x,r.y)+.68)
   bare.route(line,0,source,terminal,road)
  }
  hose.geometry.dispose()
  hose.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,.033,8,false)
 }
 return {visitor,umbilical,reel}
}
