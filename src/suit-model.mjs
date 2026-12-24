import * as T from 'three'
import {suitMeshes,tapes} from './suit-material.mjs'
import {bearing,rad} from './suit-cut.mjs'
import {forearmParts,gloveParts,forearmLength} from './suit-glove.mjs'
import {helmetParts} from './suit-helmet.mjs'
import {hut,pelvis,consoleParts,hatch,backpack} from './suit-torso.mjs'
import {upperArm,jointPad,thigh,shin,boot,ankleHeight,thighLength,shinLength,upperLength} from './suit-limbs.mjs'

// Absolute sagittal inclinations in degrees (positive swings a distal
// end forward). Convert to parent-relative rotations at the bearing.
// Arm abduction is mirrored. Wrist rotation sets the resting grasp.
const poses={
 stand:{thigh:4,shin:-7,foot:0,toe:7,upper:5,spread:17,elbow:25,inward:22,wrist:-10,roll:21,lean:8,hipY:.018},
 kneel:{thigh:22,foot:-49,toe:0,upper:14,spread:15,elbow:20,inward:17,wrist:-11,roll:36,hipY:-.218}
}
const {cos,sin,hypot,acos,atan2}=Math
const hipHeight=p=>ankleHeight+shinLength*cos(p.shin*rad)+thighLength*cos(p.thigh*rad)
const waist=.135,eyeY=.065
// Fixed length and eye offset, shared by both poses. Solve the waist
// pitch at ground contact rather than sliding the helmet down the HUT.
const eyeZ=(1.57-hipHeight(poses.stand)-waist+eyeY*sin(poses.stand.lean*rad))/cos(poses.stand.lean*rad)
const kneeHeight=.112
const toeRise=ankleHeight*cos(poses.kneel.foot*rad)-.197*sin(poses.kneel.foot*rad)
poses.kneel.shin=-acos((kneeHeight-toeRise)/shinLength)/rad
const foldedHip=kneeHeight+thighLength*cos(poses.kneel.thigh*rad)
poses.kneel.lean=(acos((.65-foldedHip-waist)/hypot(eyeY,eyeZ))-atan2(eyeY,eyeZ))/rad

export function suitModel({fallen=false,far=false,visor=true,tape=tapes[0]}={}){
 const p=fallen?poses.kneel:poses.stand
 const parts=[],links=[]
 // Keep the axes and ranges, not a scene node or a draw call per screw.
 let first=0
 function link(name,parent,offset,rot,pieces){
  const matrix=rot.isMatrix4?rot:new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot.map(a=>a*rad),'ZXY'))
  matrix.setPosition(...offset)
  if(parent)matrix.premultiply(parent.matrix)
  const frame={name,parent:parent?.name,offset,matrix,first}
  for(const [kind,g] of pieces){
   g.applyMatrix4(matrix)
   parts.push([kind,g])
   if(kind!=='glass')first+=g.attributes.position.count
  }
  frame.end=first
  links.push(frame)
  return frame
 }
 const level=[0,0,0],origin=[0,0,0]
 const hip=link('pelvis',null,[0,p.hipY,fallen?foldedHip:hipHeight(p)],level,pelvis(far,p.lean))
 const body=link('hut',hip,[0,0,waist],[-p.lean,0,0],hut(far))
 link('helmet',body,[0,eyeY,eyeZ],level,helmetParts(far,visor))
 link('console',body,[0,.202,.223],level,consoleParts(far))
 const door=link('hatch',body,[0,-.177,.375],[-1.5,0,0],hatch(far))
 link('plss',door,origin,level,backpack(far))
 for(const s of [-1,1]){
  const shoulder=link('shoulder'+s,body,[s*.194,.01,.308],[0,-s*54,0],bearing(far,0,.116,.039))
  // Undo just the port's inclination before applying flexion. Otherwise
  // bowing the torso swings both arms inwards through the thighs.
  const swing=new T.Matrix4().makeRotationY(s*54*rad)
   .multiply(new T.Matrix4().makeRotationX((p.upper+p.lean)*rad))
   .multiply(new T.Matrix4().makeRotationY(-s*p.spread*rad))
  const arm=link('arm'+s,shoulder,[0,0,-.049],swing,upperArm(far,s))
  const elbow=[0,0,-upperLength]
  link('elbow'+s,arm,elbow,[p.elbow/2,s*p.inward/2,0],jointPad(far,false,p.elbow,s,p.inward))
  const forearm=link('forearm'+s,arm,elbow,[p.elbow,s*p.inward,0],forearmParts(far,s,tape))
  link('hand'+s,forearm,[0,0,-forearmLength],[p.wrist,0,s*p.roll],gloveParts(far,s))
  const leg=link('thigh'+s,hip,[s*.128,0,0],[p.thigh,0,-s*p.toe],thigh(far,s,tape))
  const knee=[0,0,-thighLength]
  link('knee'+s,leg,knee,[(p.shin-p.thigh)/2,0,0],jointPad(far,true,p.thigh-p.shin,s))
  const calf=link('shin'+s,leg,knee,[p.shin-p.thigh,0,0],shin(far,s))
  link('boot'+s,calf,[0,0,-shinLength],[p.foot-p.shin,0,0],boot(far,s))
 }
 const root=suitMeshes(parts)
 root.name='EVA'
 root.userData.links=links
 return root
}

// Compute the traps once per cut and pose. Use distance up the leg,
// even when the shin is laid flat. Wear polishes the crowns of the
// tread and the fabric ridges while their recesses retain fines.
const traps=new WeakMap()
function deposits(root){
 const {position,surf,color}=root.children[0].geometry.attributes
 const sections=[]
 const v=new T.Vector3()
 for(const {name,matrix,first,end} of root.userData.links){
  if(!/^(boot|shin|knee)/.test(name))continue
  const inverse=matrix.clone().invert(),mask=new Float32Array(end-first)
  const boot=name.startsWith('boot'),knee=name.startsWith('knee')
  for(let i=first;i<end;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(inverse)
   const h=ankleHeight+v.z+(boot?0:shinLength)
   const grain=.92+.08*sin(79*v.x+35*v.z)*cos(107*v.y-48*v.z)
   let amount
   if(boot){
    const groove=h>.006&&h<.023||Math.abs(h-.05)<.006
    amount=groove?1:h<.006?.56:.98-2.45*h
    if(surf.getX(i)>.5)amount*=.55
   }else if(knee){
    const pad=surf.getY(i)<.9
    const crease=Math.max(0,1-color.getX(i)/.061)
    amount=(pad?.29+.47*crease:.16)*Math.max(0,1-(v.z+.046)/.17)
   }else{
    const radius=.094-.005*(v.z+shinLength-.023)/.286
    const valley=T.MathUtils.clamp((radius+.002-hypot(v.x,v.y))/.005,0,1)
    amount=(.62-h)*(.85+1.26*valley)
   }
   mask[i-first]=Math.min(1,grain*amount)
  }
  sections.push({first,mask})
 }
 traps.set(root,sections)
 return sections
}

export function soilSuit(root,grit){
 if(root.userData.grit===grit)return
 root.userData.grit=grit
 const {dust,weather}=root.children[0].geometry.attributes
 for(const {first,mask} of traps.get(root)??deposits(root)){
  for(let i=0;i<mask.length;i++){
   const amount=grit*mask[i]
   dust.setX(first+i,amount)
   weather.setX(first+i,1-Math.exp(-4.7*amount))
  }
 }
 dust.needsUpdate=true
 weather.needsUpdate=true
}
