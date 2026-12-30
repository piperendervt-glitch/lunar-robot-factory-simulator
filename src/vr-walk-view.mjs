import * as T from 'three'
import {vrOptions} from './vr-options.mjs'
import {ink,type,smoke,lit,put,box,drawSheets} from './visor-ink.mjs'

export function walkEye(v,q){
 const {x,y,z}=v.tracking.eye,g=v.gait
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
 let scene,sign,rim,ctx,last
 function create(){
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
  scene.add(rim,sign)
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
 return (renderer,cam,v,rig,pose)=>{
  const s=v.tracking,turn=v.gait?.turn
  const text=turn?(v.ja?'その場で後ろを向いてください':'Turn around in place'):s.time<s.until?s.notice:''
  const upload=!scene&&v.visit&&renderer.xr.isPresenting
  if(!upload&&!text&&s.dim<.005||v.debug?.blocked)return
  if(!scene)create()
  rim.visible=s.dim>=.005
  rim.material.uniforms.opacity.value=.78*s.dim
  sign.visible=!!text
  if(text){
   if(last!==text){paint(text,turn);last=text}
   world.fromArray(pose.transform.matrix).premultiply(rig).decompose(sign.position,sign.quaternion,scale)
   if(turn)sign.rotation.set(Math.PI/2,0,s.bearing,'ZXY')
   sign.translateZ(-1.55);sign.translateY(turn?-.16:-.31-.13*(v.hudOpen||0))
   sign.material.opacity=turn?1:Math.min(1,(s.until-s.time)*5)
  }
  // The sign has no world position until its first notice.
  if(upload)sign.frustumCulled=false
  try{drawSheets(renderer,scene,cam,upload&&scene.children)}
  finally{if(upload)sign.frustumCulled=true}
 }
}
