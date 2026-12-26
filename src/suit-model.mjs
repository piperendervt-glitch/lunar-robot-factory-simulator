import * as T from 'three'
import {wearSuit} from './suit-wear.mjs'
import {suitMeshes,tapes,applyGrit} from './suit-material.mjs'
import {bootDust} from './suit-boot.mjs'
import {shoulderShell,rad} from './suit-cut.mjs'
import {forearmParts,gloveParts,forearmLength,gloveDust} from './suit-glove.mjs'
import {helmetParts} from './suit-helmet.mjs'
import {hut,pelvis} from './suit-cloth-torso.mjs'
import {consoleParts,hatch,backpack,lining} from './suit-torso.mjs'
import {upperArm,jointPad,thigh,shin,boot,legFit,ankleHeight,thighLength,shinLength,upperLength} from './suit-limbs.mjs'

// Absolute sagittal inclinations in degrees (positive swings a distal
// end forward). Convert to parent-relative rotations at the bearing.
// Arm abduction is mirrored. Wrist rotation sets the resting grasp.
const poses={
 stand:{foot:0,lean:8,hipY:.018},
 drive:{thigh:77,shin:9,foot:0,toe:0,lean:7,hipY:0,upper:41,spread:15,elbow:57,inward:11,wrist:-7,roll:0},
 kneel:{thigh:22,foot:-49,toe:0,upper:14,spread:15,elbow:20,inward:17,wrist:-11,roll:36,hipY:-.218}
}
const {cos,sin,hypot,acos,atan2}=Math
const stance=s=>s===1?
 {thigh:1,shin:-5,toe:4,upper:7,spread:18,elbow:24,inward:22,wrist:-10,roll:21}:
 {thigh:13,shin:-8,toe:13,upper:2,spread:20,elbow:27,inward:24,wrist:-15,roll:30}
// Solve both hip bearings from level soles. A small lateral inclination
// of the lower leg sets the planted foot closer to the centre of mass.
const inclination=5*rad
const height=({thigh,shin})=>ankleHeight+shinLength*cos(shin*rad)*cos(inclination)+thighLength*cos(thigh*rad)
const high=height(stance(1)),low=height(stance(-1))
const bank=Math.asin((low-high)/.256),hipHeight=(high+low)/2
const waist=.135,eyeY=.120
// Fixed length and eye offset, shared by both poses. Solve the waist
// pitch at ground contact rather than sliding the helmet down the HUT.
const eyeZ=(1.57-hipHeight-waist*cos(bank)+eyeY*sin(poses.stand.lean*rad))/cos(poses.stand.lean*rad)
const kneeHeight=.112
const toeRise=ankleHeight*cos(poses.kneel.foot*rad)-.197*sin(poses.kneel.foot*rad)
poses.kneel.shin=-acos((kneeHeight-toeRise)/shinLength)/rad
const foldedHip=kneeHeight+thighLength*cos(poses.kneel.thigh*rad)
poses.kneel.lean=(acos((.65-foldedHip-waist)/hypot(eyeY,eyeZ))-atan2(eyeY,eyeZ))/rad

// Footplate, hip bearings and eye stay in the same frames as in EVA.
// A seat holds the pressure suit at the hip, leaving the pack behind it free.
const driver=poses.drive
const passenger={...driver,upper:22,spread:13,elbow:67,inward:27,wrist:-14,roll:19}
const sitting=ankleHeight+shinLength*cos(driver.shin*rad)+thighLength*cos(driver.thigh*rad)
export const drivingFit={hip:sitting,eye:[
 eyeY*cos(driver.lean*rad)+eyeZ*sin(driver.lean*rad),
 sitting+waist-eyeY*sin(driver.lean*rad)+eyeZ*cos(driver.lean*rad)
]}
// At driving flexion the rear cut is too short for the standing pleat.
// Re-loft the courses between the actual cut edges in the bisector
// frame. Leave the shared positions and normals of both seams intact.
function seatedKnee(fit){
 const turn=sin((driver.thigh-driver.shin)*rad/2)
 return (name,u,j,m,p)=>{
  if(name!=='knee'||j===0||j===m)return fit(name,u,j,m,p)
  const a=fit(name,u,0,m,p.slice()),b=fit(name,u,m,m,p.slice())
  const t=j/m,q=1-t
  const y=q*a[1]+t*b[1]+2*t*q*turn*(b[2]-a[2])*.88
  return [q*a[0]+t*b[0],y,q*a[2]+t*b[2],p[3]]
 }
}

export function suitModel({fallen=false,far=false,visor=true,tape=tapes[0],driving=false,riding=false,person=1}={}){
 const seated=driving||riding
 const p=fallen?poses.kneel:seated?(driving?driver:passenger):poses.stand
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
   if(kind!=='glass'&&!g.userData.film)first+=g.attributes.position.count
  }
  frame.end=first
  links.push(frame)
  return frame
 }
 const level=[0,0,0],origin=[0,0,0]
 const roll=fallen||seated?0:bank
 const hip=link('pelvis',null,[0,p.hipY,fallen?foldedHip:seated?sitting:hipHeight],[0,roll/rad,0],pelvis(far,p.lean))
 const upright=()=>new T.Matrix4().makeRotationY(-roll)
 const body=link('hut',hip,[0,0,waist],upright().multiply(new T.Matrix4().makeRotationX(-p.lean*rad)),lining(hut(far,fallen)))
 link('helmet',body,[0,eyeY,eyeZ],level,helmetParts(far,visor))
 link('console',body,[0,.202,.223],level,consoleParts(far,fallen))
 const door=link('hatch',body,[0,-.177,.025],[-1.5,0,0],hatch(far))
 link('plss',door,origin,level,backpack(far))
 for(const s of [-1,1]){
  const p=fallen?poses.kneel:seated?(driving?driver:passenger):{...poses.stand,...stance(s)}
  const shoulder=link('shoulder'+s,body,[s*.194,.01,.308],[0,-s*54,0],shoulderShell(far))
  // Undo just the port's inclination before applying flexion. Otherwise
  // bowing the torso swings both arms inwards through the thighs.
  const swing=new T.Matrix4().makeRotationY(s*54*rad)
   .multiply(new T.Matrix4().makeRotationX((p.upper+p.lean)*rad))
   .multiply(new T.Matrix4().makeRotationY(-s*p.spread*rad))
  const arm=link('arm'+s,shoulder,[0,0,-.049],swing,upperArm(far,s,fallen))
  const elbow=[0,0,-upperLength]
  link('elbow'+s,arm,elbow,[p.elbow/2,s*p.inward/2,0],jointPad(far,false,p.elbow,s,p.inward))
  const forearm=link('forearm'+s,arm,elbow,[p.elbow,s*p.inward,0],forearmParts(far,s,tape,false,fallen))
  link('hand'+s,forearm,[0,0,-forearmLength],[p.wrist,0,s*p.roll],gloveParts(far,s,driving))
  const lateral=fallen||seated?0:inclination
  const cut=fallen?null:legFit(s,p.thigh,p.shin,lateral)
  const fit=seated&&!fallen?seatedKnee(cut):cut
  const legFrame=upright()
   .multiply(new T.Matrix4().makeRotationZ(-s*p.toe*rad))
   .multiply(new T.Matrix4().makeRotationX(p.thigh*rad)).setPosition(s*.128,0,0)
  const leg=link('thigh'+s,hip,[s*.128,0,0],legFrame,thigh(far,s,tape,fallen,fit,legFrame))
  const knee=[0,0,-thighLength]
  link('knee'+s,leg,knee,[(p.shin-p.thigh)/2,0,0],jointPad(far,true,p.thigh-p.shin,s,fit))
  const sagittal=new T.Matrix4().makeRotationY(lateral).multiply(new T.Matrix4().makeRotationX(p.shin*rad))
  const calf=link('shin'+s,leg,knee,new T.Matrix4().makeRotationX(-p.thigh*rad).multiply(sagittal),shin(far,s,fallen,fit))
  link('boot'+s,calf,[0,0,-shinLength],sagittal.invert().multiply(new T.Matrix4().makeRotationX(p.foot*rad)),boot(far,s))
 }
 const root=suitMeshes(parts)
 const pivot=root.children[0].material.userData.optical.pivot
 if(pivot)pivot.value.applyMatrix4(links.find(l=>l.name==='helmet').matrix)
 root.name='EVA'
 root.userData.links=links
 wearSuit(root,person,links)
 return root
}

// Compute the traps once per cut and pose. Use distance up the leg,
// even when the shin is laid flat. Wear polishes the crowns of the
// tread and the fabric ridges while their recesses retain fines.
const traps=new WeakMap()
function deposits(root){
 const {position,normal,surf,clothUV,wear}=root.children[0].geometry.attributes
 const sections=[]
 const v=new T.Vector3(),face=new T.Vector3()
 for(const {name,matrix,first,end} of root.userData.links){
  if(!/^(boot|shin|knee|hand|plss)/.test(name))continue
  const inverse=matrix.clone().invert(),mask=new Float32Array(end-first)
  const boot=name.startsWith('boot'),knee=name.startsWith('knee'),hand=name.startsWith('hand')
  const side=name.endsWith('-1')?-1:1
  for(let i=first;i<end;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(inverse)
   const h=ankleHeight+v.z+(boot?0:shinLength)
   // Adjacent cuts use different joint frames but share one dust field.
   const grain=knee||name.startsWith('shin')?
    .96+.04*sin(79*wear.getX(i)+35*wear.getZ(i))*cos(107*wear.getY(i)-48*wear.getZ(i)):
    .96+.04*sin(79*v.x+35*v.z)*cos(107*v.y-48*v.z)
   let amount
   if(hand){
    amount=gloveDust(v.x,v.y,v.z,side,surf.getY(i)<.7)
   }else if(name==='plss'){
    // Rubbed underside, following the inclined bottom of the pack.
    const bottom=v.z+.12*(v.y+.023)
    const corner=T.MathUtils.smoothstep(Math.abs(v.x),.13,.214)
    const rub=.5+.5*cos(95*v.x-37*v.y+67*v.z)
    amount=(.38+corner*(.47+.32*rub))*(1-T.MathUtils.smoothstep(bottom,-.277,-.216))
   }else if(boot){
    amount=bootDust(v.x,v.y,v.z,side,surf.getY(i),surf.getX(i))
   }else if(knee){
    amount=.158*(1-T.MathUtils.smoothstep(v.z,-.070,.082))
    if(surf.getY(i)<.9){
     // Fines collect where the lower face bears weight, then drag
     // over the folded edge. Use the knee frame in either pose.
     const front=T.MathUtils.smoothstep(v.y,.038,.101)
     const bearing=1-T.MathUtils.smoothstep(Math.abs(v.z+.023+side*.14*v.x),.013,.065)
     // The upper lip of each pleat traps fallout, while
     // the near-vertical facing sheds most of it.
     const shelf=face.fromBufferAttribute(normal,i).transformDirection(inverse).z
     amount+=.075+front*(.045+.16*bearing+.77*T.MathUtils.smoothstep(shelf,.04,.44)
      +.24*T.MathUtils.smoothstep(-shelf,.46,.94))
    }
   }else{
    // The overshoe and the turned hem overlap near h=.16. The spray
    // from the opposite foot crosses the inseam and trails up the back.
    // Let both the spray and trapped fines die out before the knee cut.
    const taper=1-T.MathUtils.smoothstep(h,.142,.36)
    const inside=T.MathUtils.smoothstep(-side*v.x,.005,.084)
    const back=T.MathUtils.smoothstep(-v.y,.005,.079)
    const streak=.5+.5*sin(201*v.x+162*v.y+42*h+side+sin(95*v.y-13*h))
    const lip=face.fromBufferAttribute(normal,i).transformDirection(inverse).z
    const trapped=.21*T.MathUtils.smoothstep(-lip,.08,.48)
    const hem=clothUV.getX(i)===0?.25*(1-T.MathUtils.smoothstep(h,.169,.193)):0
    amount=.158+taper*(.434+.057*sin(89*v.x-127*v.y+98*h)+trapped+hem)
     +Math.sqrt(taper)*(inside+back)*(.048+.32*streak**5)
   }
   mask[i-first]=T.MathUtils.clamp(hand?amount:grain*amount,0,1)
  }
  sections.push({first,mask})
 }
 traps.set(root,sections)
 return sections
}

export function soilSuit(root,grit){
 if(root.userData.grit===grit)return
 root.userData.grit=grit
 applyGrit(root,traps.get(root)??deposits(root),grit)
}
