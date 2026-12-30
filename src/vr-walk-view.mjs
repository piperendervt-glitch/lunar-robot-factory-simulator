import * as T from 'three'
import {vrOptions} from './vr-options.mjs'
import {ink,type,smoke,lit,put,box,drawSheets} from './visor-ink.mjs'

// A single, level transform shared by both views. Tracking's position
// is the target for the pupil midpoint even with asymmetric eye offsets.
export function eyeRig(az,eye,pose,offset=new T.Vector3(),center=true){
 const rig=new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.PI/2,0,az,'ZXY'))
 const [a,b]=pose.views
 const p=a?.transform.position,q=b?.transform.position
 const mid=center&&p&&q?new T.Vector3().addVectors(p,q).multiplyScalar(.5):pose.transform.position
 return rig.setPosition(eye.clone().add(offset.sub(mid).applyMatrix4(rig)))
}

export function walkEye(v,q){
 const {x,y,z}=v.tracking.eye,g=v.gait
 if(v.tracking.applied)return new T.Vector3(x,y,z)
 let bob=0
 if(g.armSpeed&&v.moving==='pace')bob=g.lift*(v.stable?.3:1)
 else if(!v.stable&&!v.step){
  if(v.stickWalking||v.tracking.stickLift)bob=v.tracking.stickLift||0
  else if(vrOptions.mode==='stick'||v.moving&&v.moving!=='walk'&&v.moving!=='pace'&&!g.physicalSpeed)bob=q.bob
 }
 return new T.Vector3(x,y,z+bob)
}

// Separate, unlit pass after the visor. Use one physical sign at binocular
// distance for both asymmetric views. Keep it out of picking and shadows.
export function walkOverlay(){
 let scene,sign,rim,ctx,last,hint,confirmation
 function create(ja){
  scene=new T.Scene()
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=220
  ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const props={transparent:true,depthWrite:false,depthTest:false,toneMapped:false}
  sign=new T.Mesh(new T.PlaneGeometry(1.18,.2535),new T.MeshBasicMaterial({...props,map}))
  rim=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...props,
   uniforms:{opacity:{value:0}},
   vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
   fragmentShader:'varying vec2 p;uniform float opacity;void main(){gl_FragColor=vec4(.005,.012,.02,opacity*smoothstep(.28,1.16,length(p)));}'
  }))
  rim.frustumCulled=false;sign.renderOrder=2
  // Static text gets its own sheets in the preview. The lower two
  // lines never replace the live subtitle, turn cue or controls.
  function sheet(text){
   const c=document.createElement('canvas')
   c.width=1024;c.height=128
   const a=c.getContext('2d')
   type(a,40,1)
   const width=Math.min(1016,Math.ceil(a.measureText(text).width)+80)
   smoke(a,512-width/2,4,width,120,.84,32)
   lit(a,()=>put(a,text,512,78,ink.bright,'center',width-56))
   const map=new T.CanvasTexture(c)
   map.colorSpace=T.SRGBColorSpace
   const line=new T.Mesh(sign.geometry.clone(),new T.MeshBasicMaterial({...props,map}))
   line.scale.y=128/220;line.renderOrder=3;line.frustumCulled=false
   return line
  }
  hint=sheet(ja?'視点がずれたら、左スティックを1秒押し込む':'If the view shifts, hold the left stick down for 1 second')
  confirmation=sheet(ja?'視点を合わせ直しました':'View recentered')
  scene.add(rim,sign,hint,confirmation)
 }
 // What it is about in small letters, and below it what to do or to know.
 function paint(text,turn){
  const cut=text.match(/^(.+?)(?:　| · )(.+)$/),[about,main]=cut?[cut[1],cut[2]]:['',text]
  ctx.clearRect(0,0,1024,220)
  const big=about?46:48
  type(ctx,big,1);const wide=ctx.measureText(main).width
  type(ctx,28,3);const width=Math.min(1000,Math.ceil(Math.max(wide,ctx.measureText(about).width))+(turn?190:96)),x=512-width/2,h=about?146:104,y=110-h/2,color=turn?ink.amber:ink.bright
  smoke(ctx,x-22,y-22,width+44,h+44,.78,40)
  lit(ctx,()=>{
   box(ctx,x,y,width,h,turn?ink.amber:ink.mid,2.5,14)
   if(about){type(ctx,28,3);put(ctx,about,512,y+48,ink.mid,'center',width-60)}
   type(ctx,big,1);put(ctx,main,turn?556:512,about?y+112:127,color,'center',turn?width-170:width-60)
   if(turn){
    ctx.strokeStyle=ink.amber;ctx.lineWidth=7;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();ctx.moveTo(x+45,135);ctx.lineTo(x+45,106)
    ctx.arc(x+71,106,26,Math.PI,2*Math.PI)
    ctx.lineTo(x+97,134);ctx.lineTo(x+81,117);ctx.moveTo(x+97,134);ctx.lineTo(x+113,117);ctx.stroke()
   }
  })
  sign.material.map.needsUpdate=true
 }
 const world=new T.Matrix4(),scale=new T.Vector3()
 return (renderer,cam,v,rig,pose,loading)=>{
  const s=v.tracking,turn=!loading&&v.gait?.turn
  const text=loading||(turn?(v.ja?'その場で後ろを向いてください':'Turn around in place'):s.time<s.until?s.notice:'')
  const upload=!scene&&renderer?.xr.isPresenting
  const help=!loading&&s.time<s.hintUntil,done=!loading&&s.time<s.confirmUntil
  if(!loading&&!upload&&!help&&!done&&(!text&&s.dim<.005||v.debug?.blocked))return
  if(!scene)create(v.ja)
  hint.visible=help;confirmation.visible=done
  if(help||done){
   world.fromArray(pose.transform.matrix).premultiply(rig)
   for(const line of [hint,confirmation])if(line.visible){
    world.decompose(line.position,line.quaternion,scale)
    line.translateZ(-1.55);line.translateY(line===hint?-.69:-.85)
   }
  }
  rim.visible=!loading&&s.dim>=.005
  rim.material.uniforms.opacity.value=.78*s.dim
  sign.visible=!!text
  if(text){
   if(last!==text){paint(text,turn);last=text}
   world.fromArray(pose.transform.matrix).premultiply(rig).decompose(sign.position,sign.quaternion,scale)
   if(turn)sign.rotation.set(Math.PI/2,0,s.bearing,'ZXY')
   sign.translateZ(-1.55);sign.translateY(turn?-.16:-.31-.13*(v.hudOpen||0))
   sign.material.opacity=turn||loading?1:Math.min(1,(s.until-s.time)*5)
  }
  // The sign has no world position until its first notice.
  if(upload)sign.frustumCulled=false
  try{drawSheets(renderer,scene,cam,upload&&scene.children)}
  finally{if(upload)sign.frustumCulled=true}
 }
}
