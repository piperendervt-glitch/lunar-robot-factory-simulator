// All navigation cues go into the post-capture overlay. Neither the world
// (including the picking scene) nor the helmet camera owns these meshes.
import * as T from 'three'
import {ground} from './terrain.mjs'
import {deckGround} from './building-space.mjs'
import {traceArc,traceScreen} from './debug-arc.mjs'
import {warpSite} from './debug-warp.mjs'

const up=new T.Vector3(0,0,1)
const paint=options=>new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,
 side:T.DoubleSide,forceSinglePass:true,toneMapped:false,...options})

// A single camera-facing strip for the whole arc. Widen it with range so
// the far end stays a few pixels wide in each eye.
function strip(ink){
 const g=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(128*6),3)
 const indices=[]
 for(let i=2;i<256;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1)
 g.setAttribute('position',positions.setUsage(T.DynamicDrawUsage));g.setIndex(indices)
 const line=new T.Mesh(g,ink),across=new T.Vector3(),view=new T.Vector3()
 line.frustumCulled=false;line.renderOrder=10
 function update(points,eye){
  const last=points.length-1
  for(let i=0;i<=last;i++){
   const p=points[i]
   view.subVectors(p,eye)
   across.subVectors(points[Math.min(i+1,last)],points[Math.max(0,i-1)]).cross(view)
   across.setLength(.0025+.0023*view.length())
   positions.setXYZ(2*i,p.x-across.x,p.y-across.y,p.z-across.z)
   positions.setXYZ(2*i+1,p.x+across.x,p.y+across.y,p.z+across.z)
  }
  positions.needsUpdate=true;g.setDrawRange(0,last*6)
 }
 return {line,update}
}

export function warpView(scene,actions){
 const ink=paint({}),rim=paint({color:0x071624,opacity:.88}),arc=strip(ink)
 const marker=new T.Group(),compass=new T.Group(),pointer=new T.Group()
 const ring=new T.Mesh(new T.RingGeometry(.79,1,64),ink)
 const edge=new T.Mesh(new T.CylinderGeometry(1,1,1,48,1,true).rotateX(Math.PI/2).translate(0,0,.5),ink)
 const border=new T.Mesh(new T.RingGeometry(.72,1.07,64),rim)
 const arrow=new T.Shape()
 arrow.moveTo(0,1.85);arrow.lineTo(-.66,.4);arrow.lineTo(0,.66);arrow.lineTo(.66,.4)
 const tip=new T.Mesh(new T.ShapeGeometry(arrow),ink)
 const cross=new T.Group()
 for(const sign of [-1,1]){
  const bar=new T.Mesh(new T.PlaneGeometry(1.28,.24),ink)
  bar.rotation.z=sign*Math.PI/4;cross.add(bar)
 }
 pointer.add(tip)
 compass.add(pointer)
 marker.add(border,ring,edge,compass,cross)
 marker.renderOrder=11;ring.renderOrder=tip.renderOrder=12
 const curtain=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{alpha:{value:0}},transparent:true,depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform float alpha;void main(){gl_FragColor=vec4(0.,0.,0.,alpha);}'
 }))
 curtain.renderOrder=200;curtain.frustumCulled=false
 scene.add(arc.line,marker,curtain)
 curtain.visible=marker.visible=arc.line.visible=false

 const mouse=new T.Vector2(),cast=new T.Raycaster(),last=new T.Ray()
 const n=new T.Vector3(),tangent=new T.Vector3(),facing=new T.Matrix4(),inverse=new T.Quaternion()
 let mode,clicked,site,angle,preview,cache,neutral=false,heldT=false
 const events=new AbortController()
 function cursor({x,y}){
  mouse.set(2*x/innerWidth-1,1-2*y/innerHeight)
 }
 window.addEventListener('pointermove',e=>{if(!clicked)cursor(e)},{signal:events.signal})
 window.addEventListener('keyup',e=>{
  if(e.code!=='KeyT')return
  heldT=false
  if(mode==='mouse'&&!clicked)cancel()
 },{signal:events.signal})
 window.addEventListener('blur',()=>{if(mode==='mouse')cancel()},{signal:events.signal})

 function begin(input){
  actions.stop()
  mode=input;heldT=input==='mouse';angle=null;preview=site=null;cache={}
 }
 function cancel(){
  marker.visible=arc.line.visible=clicked=false
  mode=preview=site=cache=null
 }
 function commit(){
  const p=site,again=mode==='mouse'&&heldT
  cancel()
  actions.warp(p,angle)
  if(again)begin('mouse')
 }
 function input(v,left,right,x){
  // A board press belongs to the board until a new rising edge. Never
  // infer a release from a lost controller or a missing tracking pose.
  if(mode==='left'||left.pressed&&left.line.visible){
   if(mode!=='left')begin('left')
   if(v.across||v.forward)neutral=true
   if(x||right.pressed||!left.line.visible||!left.pad)cancel()
   else if(!left.down)commit()
   else if(Math.hypot(v.across,v.forward)>.3)
    angle=actions.heading()-Math.atan2(v.across,v.forward)
   right.pressed=false
  }
  if(neutral){
   if(!v.across&&!v.forward)neutral=false
   v.across=v.forward=0
  }
 }
 function update(scene,w,eye,cam,left){
  const vr=mode==='left'
  if(!vr)cast.setFromCamera(mouse,cam)
  const ray=vr?left.ray:cast.ray
  // Release commits the displayed point. The simulation checks it again.
  if(!preview||!last.equals(ray)){
   last.copy(ray)
   preview=vr?traceArc(ray,(x,y)=>ground(x,y,w),scene,w,cache):traceScreen(ray,scene,w,cache)
   site=preview&&!preview.miss&&preview.normal.z>.2?warpSite(w,preview.point,true):null
  }
  marker.visible=!!preview
  arc.line.visible=vr
  if(preview){
   const {point,normal,points}=preview
   const p=marker.position.copy(site||point)
   const distance=eye.distanceTo(p)
   marker.scale.setScalar(Math.max(.42,.032*distance))
   // Keep the ground contact visible even at a grazing viewing angle.
   edge.visible=!!site&&distance>8
   if(edge.visible)edge.scale.z=Math.min(.18,(distance-8)*.02)
   ink.color.set(site?0x39efff:0xff383e)
   if(site){
    // Follow the local ground, including dips at crater rims. Use the
    // selected face itself for stairs and upper-storey floors.
    const {x,y,z}=site
    if(!site.ladder&&Math.abs(deckGround(x,y,w)-z)<.01){
     n.set(deckGround(x-.1,y,w)-deckGround(x+.1,y,w),
      deckGround(x,y-.1,w)-deckGround(x,y+.1,w),.2).normalize()
    }else n.copy(normal)
    marker.quaternion.setFromUnitVectors(up,n)
   }else marker.quaternion.setFromRotationMatrix(facing.lookAt(eye,p,up))
   inverse.copy(marker.quaternion).invert()
   // Raise only the arrow at long range. A flat arrow viewed edge-on
   // would lose the distinction between pointing toward and away.
   const lift=Math.max(0,Math.min(1,(distance-7)/8))
   tangent.subVectors(eye,p).applyQuaternion(inverse)
   tangent.set(tangent.y,-tangent.x,0).normalize()
   compass.quaternion.setFromAxisAngle(tangent,-.68*lift)
   compass.position.z=1.4*lift
   const a=angle??actions.heading()
   tangent.set(-Math.sin(a),Math.cos(a),0).applyQuaternion(inverse)
   pointer.rotation.z=Math.atan2(-tangent.x,tangent.y)
   pointer.visible=!!site;cross.visible=!site
   if(vr){
    points[points.length-1].copy(p)
    arc.update(points,eye)
   }
  }
  if(clicked)commit()
 }
 return {
  input,update,cancel,
  get active(){return !!mode},
  get visible(){return marker.visible||curtain.visible},
  mouse:()=>begin('mouse'),
  click(e){if(!actions.busy()){cursor(e);clicked=true}},
  shade(alpha){curtain.visible=alpha>0;curtain.material.uniforms.alpha.value=alpha},
  qa:()=>({ring:marker.visible?marker.position.toArray():null,valid:!!site,angle,
   start:arc.line.visible?preview.points[0].toArray():null,alpha:curtain.material.uniforms.alpha.value}),
  dispose(){
   events.abort()
   for(const o of [marker,arc.line,curtain]){
    o.removeFromParent()
    o.traverse(m=>m.geometry?.dispose())
   }
   ink.dispose();rim.dispose();curtain.material.dispose()
  }
 }
}
