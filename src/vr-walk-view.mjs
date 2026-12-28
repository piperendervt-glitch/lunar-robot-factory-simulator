import * as T from 'three'
import {vrOptions} from './vr-options.mjs'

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
  canvas.width=1024;canvas.height=160
  ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const props={transparent:true,depthWrite:false,depthTest:false,toneMapped:false}
  sign=new T.Mesh(new T.PlaneGeometry(1.18,.184),new T.MeshBasicMaterial({...props,map}))
  rim=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...props,
   uniforms:{opacity:{value:0}},
   vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
   fragmentShader:'varying vec2 p;uniform float opacity;void main(){gl_FragColor=vec4(.005,.012,.02,opacity*smoothstep(.28,1.16,length(p)));}'
  }))
  rim.frustumCulled=false;sign.renderOrder=2
  scene.add(rim,sign)
 }
 function paint(text,turn){
  ctx.clearRect(0,0,1024,160);ctx.shadowBlur=0
  ctx.font='600 51px "Yu Gothic UI",sans-serif'
  const width=Math.min(1000,Math.ceil(ctx.measureText(text).width)+(turn?174:106))
  const x=512-width/2
  ctx.beginPath();ctx.roundRect(x,15,width,130,32)
  ctx.fillStyle='rgba(5,16,24,.6)';ctx.fill()
  ctx.strokeStyle=turn?'#ffc67a':'#73dfd3';ctx.lineWidth=3;ctx.stroke()
  if(turn){
   ctx.lineWidth=7;ctx.lineCap='round';ctx.lineJoin='round'
   ctx.beginPath();ctx.moveTo(x+45,105);ctx.lineTo(x+45,76)
   ctx.arc(x+71,76,26,Math.PI,2*Math.PI)
   ctx.lineTo(x+97,104);ctx.lineTo(x+81,87);ctx.moveTo(x+97,104);ctx.lineTo(x+113,87);ctx.stroke()
  }
  ctx.shadowColor='rgba(0,8,14,.95)';ctx.shadowBlur=8
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#eff9fa'
  ctx.fillText(text,turn?558:512,80,turn?835:900)
  sign.material.map.needsUpdate=true
 }
 const world=new T.Matrix4(),scale=new T.Vector3()
 return (renderer,cam,v,rig,pose)=>{
  const s=v.tracking,turn=v.gait?.turn
  const text=turn?(v.ja?'その場で後ろを向いてください':'Turn around in place'):s.time<s.until?s.notice:''
  if(!text&&s.dim<.005||v.debug?.blocked)return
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
  const clear=renderer.autoClear
  renderer.autoClear=false
  try{renderer.render(scene,cam)}finally{renderer.autoClear=clear}
 }
}
