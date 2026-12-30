// WebXR grip and button samples come from the same frame, also on replay.
// The pose is visual only. Never consume an edge or change the tool threshold.
import {Quaternion,Euler,MathUtils} from 'three'

export function controllerPose(s,side,az){
 const b=s[side]?.buttons,grip=s.grips[side].orientation
 const value=i=>MathUtils.clamp(b?.[i]?.value??Number(!!b?.[i]?.pressed),0,1)
 const trigger=value(0),squeeze=MathUtils.smoothstep(value(1),.08,1)
 const thumb=[2,3,4,5,6].some(i=>b?.[i]?.touched||b?.[i]?.pressed)
 const index=b?.[0]?.touched ? .18+.82*trigger : trigger
 const fingers=[index,squeeze,squeeze+.32*squeeze*(1-squeeze),squeeze+.6*squeeze*(1-squeeze),
  thumb ? .73+.27*squeeze : .24*squeeze+.1*trigger]
 const orientation=grip&&new Quaternion().setFromEuler(new Euler(Math.PI/2,0,az,'ZXY'))
  .multiply(new Quaternion().copy(grip))
 return {orientation,fingers}
}

// Bind each finger by arc length around the original 50 mm handle.
// Digit boundaries come from the pattern, so a seam or a cap cannot be
// pulled by an adjacent finger even where their padded surfaces touch.
const step=.69,arcs=[.0146,.0149,.0145,.0132].map(r=>.025+1.05*r)
export function fingerWeights(g,link,firstBone,s,inverse,v){
 const {position,skinIndex,skinWeight}=g.attributes
 for(const [digit,first] of link.digits.entries()){
  const end=link.digits[digit+1]??link.end
  for(let i=first;i<end;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(inverse)
   const x=s*v.x,thumb=digit===4
   const t=thumb?MathUtils.smoothstep(-x,.01,.055):
    MathUtils.clamp(Math.atan2(-v.z-.084,x+.044)/step,0,4)
   const j=thumb?0:Math.min(3,Math.floor(t)),id=firstBone+4*digit+j
   skinIndex.setXY(i,j?id-1:skinIndex.getX(i),id)
   const n=Math.round(255*(t-j))
   skinWeight.array[4*i]=255-n
   skinWeight.array[4*i+1]=n
  }
 }
}

// Unroll around a constant length centreline. Fan the fingertips apart
// when straight, keeping the knuckles and thumb web attached to the palm.
export function poseFingers(joints,s,curls,hang=0,rail=false){
 const hand=joints['hand'+s],suffix=s<0?'':'R'
 for(let i=0;i<5;i++){
  const thumb=i===4,rest=thumb?.5:.34+.07*i
  const curl=curls?MathUtils.lerp(curls[i],rest,hang):rest
  const arc=thumb?0:arcs[i]
  const fan=(1.5-i)*.087*(1-curl)
  for(let j=0;j<(thumb?1:4);j++){
   const bone=joints[(thumb?'thumb':'finger'+(4*i+j))+suffix]
   const p=bone.position,q=bone.quaternion
   if(thumb){
    // The thumb has to clear the near side of the fixed rail before
    // the boarding animation can carry that hand back across it.
    if(rail)q.setFromEuler(rotation.set(0,-.89*(1-curl),0))
    else q.setFromEuler(rotation.set(.62*(1-curl),-s*.54*(1-curl),0))
    p.set(-s*.008,.025,-.025).applyQuaternion(q).negate()
    p.x-=s*.008;p.y+=.025;p.z-=.025
   }else{
    const t=step*(j+1),y=.0435-i*.029
    q.setFromEuler(rotation.set(fan,-s*t*(1-curl),0))
    p.set(s*(arc*Math.cos(t)-.044),y,-.084-arc*Math.sin(t)).applyQuaternion(q).negate()
    const depth=arc*(curl<1e-6?t:Math.sin(t*curl)/curl)
    p.x+=s*(arc-.044-arc*(curl<1e-6?0:(1-Math.cos(t*curl))/curl))
    p.y+=y+depth*Math.sin(fan)
    p.z-=.084+depth*Math.cos(fan)
   }
   p.applyQuaternion(hand.quaternion).add(hand.position)
   q.premultiply(hand.quaternion)
   bone.updateMatrixWorld()
  }
 }
}
const rotation=new Euler()
