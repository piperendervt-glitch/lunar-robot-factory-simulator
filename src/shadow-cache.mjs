import {Matrix4,Vector3} from 'three'

// A camera move by itself does not change a light's depth map. Three
// submits each map immediately after updating the scene matrices. Check
// those matrices here, including off-screen objects that could cast into
// view. Never suppress updates for an animation that changes a caster.
export function cacheShadows(scene,near,far,centre){
 const target=new Vector3(),previousSun=new Vector3(),right=new Vector3(),up=new Vector3()
 const casters=new WeakMap(),lights=new WeakMap(),reuse=[]
 let active,sun,range,distance,oldRange,oldDistance,oldLayers,frame=0,count=0
 const before=scene.onBeforeRender,after=scene.onAfterRender
 function align(light){
  // Quantize only the light-space centre. The map still samples the
  // current solar direction, with the same depth range and resolution.
  const p=light.target.position,{camera:c,mapSize:s}=light.shadow
  const x=(c.right-c.left)/s.x,y=(c.top-c.bottom)/s.y
  const u=p.dot(right),v=p.dot(up)
  p.addScaledVector(right,x*Math.round(u/x)-u).addScaledVector(up,y*Math.round(v/y)-v)
  light.position.copy(p).addScaledVector(sun,range+1)
 }
 scene.onBeforeRender=function(renderer,world,camera,...args){
  before.call(this,renderer,world,camera,...args)
  const map=renderer.shadowMap
  if(!active||!map.enabled||!map.autoUpdate||renderer.xr.isPresenting)return
  let dirty=oldLayers!==camera.layers.mask||map.needsUpdate,n=0
  oldLayers=camera.layers.mask
  frame++
  scene.traverseVisible(o=>{
   if(!o.castShadow||!o.layers.test(camera.layers))return
   if(o.isSpotLight){
    let spot=lights.get(o)
    if(!spot)lights.set(o,spot={pose:new Matrix4(),aim:new Matrix4()})
    if(spot.last===frame-1&&spot.pose.equals(o.matrixWorld)&&spot.aim.equals(o.target.matrixWorld)&&
       spot.angle===o.angle&&spot.distance===o.distance&&o.shadow.map)reuse.push(o.shadow)
    else{
     spot.pose.copy(o.matrixWorld);spot.aim.copy(o.target.matrixWorld)
     spot.angle=o.angle;spot.distance=o.distance
    }
    spot.last=frame
    return
   }
   if(!o.geometry||!o.material)return
   const m=o.material,g=o.geometry,p=g.attributes.position
   if(m.visible===false)return
   n++
   let state=casters.get(o)
   if(!state)casters.set(o,state={matrix:new Matrix4()})
   // Unknown depth deformation, per-group visibility and moving cutting
   // planes must use the full pass regardless of the geometry revision.
   if(Array.isArray(m)||m.clipShadows||m.displacementMap||o.isSkinnedMesh||o.morphTargetInfluences||
      state.last!==frame-1||state.position!==p||state.version!==p?.version||
      state.index!==g.index||state.revision!==g.index?.version||
      state.instances!==o.instanceMatrix?.version||state.count!==o.count||
      state.start!==g.drawRange.start||state.size!==g.drawRange.count||
      state.side!==(m.shadowSide??m.side)||!state.matrix.equals(o.matrixWorld)){
    dirty=true
    state.position=p;state.version=p?.version
    state.index=g.index;state.revision=g.index?.version
    state.instances=o.instanceMatrix?.version;state.count=o.count
    state.start=g.drawRange.start;state.size=g.drawRange.count
    state.side=m.shadowSide??m.side;state.matrix.copy(o.matrixWorld)
   }
   state.last=frame
  })
  if(n!==count)dirty=true
  count=n
  if(dirty)reuse.length=0
  // Limit the motion of a projected point even at the far end of the
  // map to about 1/8 of the smaller 8.79 mm near texel.
  if(!dirty&&near.shadow.map&&far.shadow.map&&oldRange===range&&oldDistance===distance&&
     target.distanceToSquared(near.target.position)<.25&&previousSun.distanceTo(sun)*range<.001){
   reuse.push(near.shadow,far.shadow)
   // The transition between maps must follow the observer even while
   // the depth maps stand still. Leave half a metre of guard band.
   centre.x=.5+(right.dot(near.target.position)-right.dot(target))/32
   centre.y=.5+(up.dot(near.target.position)-up.dot(target))/18
  }else{
   target.copy(near.target.position);previousSun.copy(sun)
   oldRange=range;oldDistance=distance
  }
  for(const shadow of reuse)shadow.autoUpdate=false
 }
 scene.onAfterRender=function(...args){
  for(const shadow of reuse)shadow.autoUpdate=true
  reuse.length=0
  after.apply(this,args)
 }
 return (enabled,d,r,width)=>{
  centre.set(.5,.5,.5,enabled?.47:.5)
  if(!enabled){active=false;oldLayers=null;return}
  active=true;sun=d;range=r;distance=width
  right.set(-d.y,d.x,0).normalize()
  up.crossVectors(d,right)
  align(near);align(far)
 }
}
