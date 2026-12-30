import * as T from 'three'
import {wearSuit} from './suit-wear.mjs'
import {suitMeshes,tapes,applyGrit} from './suit-material.mjs'
import {bootDust} from './suit-boot.mjs'
import {shoulderShell,rad,restSpread} from './suit-cut.mjs'
import {forearmParts,gloveParts,forearmLength,gloveDust} from './suit-glove.mjs'
import {helmetParts} from './suit-helmet.mjs'
import {hut,pelvis} from './suit-cloth-torso.mjs'
import {consoleParts,hatch,backpack,lining,consoleMount,hatchMount} from './suit-torso.mjs'
import {upperArm,jointPad,thigh,shin,boot,legFit,ankleHeight,cuffRise,thighLength,shinLength,upperLength} from './suit-limbs.mjs'

// Absolute sagittal inclinations in degrees (positive swings a distal
// end forward). Convert to parent-relative rotations at the bearing.
// Arm abduction is mirrored. Wrist rotation sets the resting grasp.
const poses={
 stand:{foot:0,lean:8,hipY:.018},
 drive:{shin:9,foot:0,toe:0,lean:7,hipY:0,upper:29,spread:19,elbow:63,inward:10,wrist:-2,roll:0},
 // Turn the thumbs in and set shoulder pitch for contact at the
 // left index and right middle fingertip on both glove meshes.
 kneel:{thigh:22,foot:-49,toe:0,upper:11.19,spread:16,elbow:20,inward:11,wrist:-18,roll:68,hipY:-.218}
}
const {cos,sin,hypot,acos,atan2}=Math
const stance=s=>s===1?
 {thigh:1,shin:-4,toe:5,lateral:-2,upper:3,spread:restSpread,elbow:18,inward:21,wrist:-10,roll:21}:
 {thigh:11,shin:-7,toe:11,lateral:6,upper:0,spread:restSpread,elbow:19,inward:21,wrist:-15,roll:30}
// Solve the pelvic roll from level soles. The supporting foot stays
// closer to the centre line than the relaxed, turned-out foot.
const hipHalf=.104
const height=({thigh,shin,lateral})=>ankleHeight+shinLength*cos(shin*rad)*cos(lateral*rad)+thighLength*cos(thigh*rad)
const high=height(stance(1)),low=height(stance(-1))
const bank=Math.asin((low-high)/(2*hipHalf)),hipHeight=(high+low)/2
// Preserve the standing HUT datum and optical centre, including the
// small sideways shift of the loaded torso over the pelvis.
const waist=1.007242505-hipHeight,eyeY=.120,lean=poses.stand.lean*rad
const eyeZ=(1.57-hipHeight-waist+eyeY*sin(lean))/cos(lean)
const shoulderY=.033,shoulderZ=.403,socket=.049
const shoulderHeight=hipHeight+waist+(shoulderZ-socket*cos(54*rad))*cos(lean)-shoulderY*sin(lean)
export const suitFit={hipHalf,hipY:poses.stand.hipY,hipHeight,lean:poses.stand.lean,bank,stance,
 ankleHeight,thighLength,shinLength,upperLength,forearmLength,shoulderHeight,
 waist,shoulder:[.167+socket*sin(54*rad),shoulderY,shoulderZ-socket*cos(54*rad)],walkTrack:.256}
const kneeHeight=.112
const toeRise=ankleHeight*cos(poses.kneel.foot*rad)-.197*sin(poses.kneel.foot*rad)
poses.kneel.shin=-acos((kneeHeight-toeRise)/shinLength)/rad
const foldedHip=kneeHeight+thighLength*cos(poses.kneel.thigh*rad)
poses.kneel.lean=(acos((.65-foldedHip-waist)/hypot(eyeY,eyeZ))-atan2(eyeY,eyeZ))/rad

// Footplate, hip bearings and eye stay in the same frames as in EVA.
// A seat holds the pressure suit at the hip, leaving the pack behind it free.
const driver=poses.drive
// Hold the eye at the windscreen datum. Solve the femur pitch from
// the loaded cushion height and the level footplate.
const sitting=1.27951329456-waist+eyeY*sin(driver.lean*rad)-eyeZ*cos(driver.lean*rad)
driver.thigh=acos((sitting-ankleHeight-shinLength*cos(driver.shin*rad))/thighLength)/rad
const passenger={...driver,upper:13,spread:19,elbow:68,inward:18,wrist:9,roll:0}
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

function cap(){
 const g=new T.SphereGeometry(1,16,12).scale(.082,.10,.128).translate(0,-.092,-.004).toNonIndexed()
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(3*g.attributes.position.count).fill(.5),3))
 return g
}
// Only a headset's seated crew builds the suit one section at a time.
// All other callers still receive a finished model synchronously.
export function suitModel(options){
 const parts=assembleSuit(options)
 let step
 do step=parts.next();while(!step.done)
 return step.value
}
export function* assembleSuit({fallen=false,far=false,visor=true,tape=tapes[0],driving=false,riding=false,person=1,firstPerson=false,head=false,
 farLegs=far,farForearms=far,farBoots=farLegs,articulated=firstPerson,holding=driving||riding||articulated}={}){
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
   if(articulated&&holding&&g.userData.digit!==undefined)(frame.digits??=[])[g.userData.digit]??=first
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
 const hip=link('pelvis',null,[0,p.hipY,fallen?foldedHip:seated?sitting:hipHeight],[0,roll/rad,0],pelvis(farLegs,p.lean,seated))
 const upright=()=>new T.Matrix4().makeRotationY(-roll)
 const belt=new T.Vector3(roll?-.006249919:0,0,waist).applyMatrix4(upright())
 const body=link('hut',hip,belt.toArray(),upright().multiply(new T.Matrix4().makeRotationX(-p.lean*rad)),lining(hut(far,fallen)))
 yield
 link('helmet',body,[0,eyeY,eyeZ],level,helmetParts(far,visor))
 // Under the helmet, for the shadow of a wearer who has taken it off.
 if(head)link('head',body,[0,eyeY,eyeZ],level,[['cloth',cap()]])
 link('console',body,consoleMount.slice(),level,consoleParts(far,fallen))
 yield
 const door=link('hatch',body,hatchMount.slice(),[-1.5,0,0],hatch(far))
 link('plss',door,origin,level,backpack(far))
 yield
 for(const s of [-1,1]){
  const p=fallen?poses.kneel:seated?(driving?driver:passenger):{...poses.stand,...stance(s)}
  const shoulder=link('shoulder'+s,body,[s*.167,shoulderY,shoulderZ],[0,-s*54,0],shoulderShell(far))
  // Undo just the port's inclination before applying flexion. Otherwise
  // bowing the torso swings both arms inwards through the thighs.
  const swing=new T.Matrix4().makeRotationY(s*54*rad)
   .multiply(new T.Matrix4().makeRotationX((p.upper+p.lean)*rad))
   .multiply(new T.Matrix4().makeRotationY(-s*p.spread*rad))
  const armFrame=body.matrix.clone().invert().multiply(shoulder.matrix)
   .multiply(swing.clone().setPosition(0,0,-socket))
  const arm=link('arm'+s,shoulder,[0,0,-socket],swing,upperArm(far,s,fallen,armFrame))
  const elbow=[0,0,-upperLength]
  link('elbow'+s,arm,elbow,[p.elbow/2,s*p.inward/2,0],jointPad(far,false,p.elbow,s,null,fallen))
  const forearm=link('forearm'+s,arm,elbow,[p.elbow,s*p.inward,0],forearmParts(farForearms,s,tape,false,fallen))
  const hand=link('hand'+s,forearm,[0,0,-forearmLength],[p.wrist,0,s*p.roll],gloveParts(farForearms,s,holding))
  if(hand.digits&&holding){
   // Identical bone order for the close fabric and its coarse shadow.
   // These pivots deform the existing mesh without extra draw calls.
   for(let i=0;i<17;i++)link((i===16?'thumb':'finger'+i)+(s<0?'':'R'),hand,origin,level,[])
   link('deltoid'+s,arm,origin,level,[])
   link('radius'+s,forearm,origin,level,[])
  }
  yield
  const lateral=(p.lateral??0)*rad
  const cut=fallen?null:legFit(s,p.thigh,p.shin,lateral)
  const fit=seated&&!fallen?seatedKnee(cut):cut
  const legFrame=upright()
   .multiply(new T.Matrix4().makeRotationZ(-s*p.toe*rad))
   .multiply(new T.Matrix4().makeRotationX(p.thigh*rad)).setPosition(s*hipHalf,0,0)
  const leg=link('thigh'+s,hip,[s*hipHalf,0,0],legFrame,thigh(farLegs,s,tape,fallen,fit,legFrame))
  const knee=[0,0,-thighLength]
  link('knee'+s,leg,knee,[(p.shin-p.thigh)/2,0,0],jointPad(farLegs,true,p.thigh-p.shin,s,fit))
  const sagittal=new T.Matrix4().makeRotationY(lateral).multiply(new T.Matrix4().makeRotationX(p.shin*rad))
  const calf=link('shin'+s,leg,knee,new T.Matrix4().makeRotationX(-p.thigh*rad).multiply(sagittal),shin(farLegs,s,fallen,fit))
  const shoe=boot(farBoots,s)
  for(const [,g] of shoe)g.translate(0,0,cuffRise)
  link('boot'+s,calf,[0,0,-shinLength],sagittal.invert().multiply(new T.Matrix4().makeRotationX(p.foot*rad)),shoe)
  yield
 }
 // The helmet pass sees only the fabric, cuffs and console. Share the
 // wrist lighting path and omit the face and hard-shell optics there.
 const root=suitMeshes(parts,firstPerson)
 yield
 const pivot=root.children[0].material.userData.optical.pivot
 if(pivot)pivot.value.applyMatrix4(links.find(l=>l.name==='helmet').matrix)
 root.name='EVA'
 root.userData.links=links
 root.userData.distant={hut:far,legs:farLegs,forearms:farForearms,boots:farBoots}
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
    amount=bootDust(v.x,v.y,v.z-cuffRise,side,surf.getY(i),surf.getX(i))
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
