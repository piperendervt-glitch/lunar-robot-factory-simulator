// Permanent abrasion is part of the substrate (linear RGB). Loose fines
// still use the ordinary mass/coverage attributes, including in the BVH.
import {BufferAttribute,Matrix4,Vector3,MathUtils} from 'three'
import {ankleHeight,shinLength,thighLength,upperLength} from './suit-limbs.mjs'
import {forearmLength} from './suit-glove.mjs'
import {charts} from './suit-folds.mjs'

const {abs,max,min,exp,hypot,imul,floor}=Math
const step=MathUtils.smoothstep
const sat=x=>min(1,max(0,x))
const bell=x=>exp(-x*x)
const blend=(a,b,t)=>a+(b-a)*t
// Round sub-millimetre drift from the float mesh and its inverse pose.
const rounded=x=>Math.round(x*10000)*.0001

// Smooth value noise in garment space. Mix the integer coordinates
// before interpolation, so adjacent panels don't repeat a tiled image.
function random(i){
 i=imul(i^(i>>>16),0x7feb352d)
 i=imul(i^(i>>>15),0x846ca68b)
 return ((i^(i>>>16))>>>0)/4294967296
}
const row=(q,t)=>blend(random(q),random(q+1),t)
function field(x,y,z,seed){
 const i=floor(x),j=floor(y),k=floor(z)
 const a=step(x-i,0,1),b=step(y-j,0,1),c=step(z-k,0,1)
 const n=seed+i+101*j+17011*k
 return blend(blend(row(n,a),row(n+101,a),b),blend(row(n+17011,a),row(n+17112,a),b),c)-.5
}

// Contact paths in link millimetres. Chest, caps and cuffs use X/Z,
// sleeve outsides and flank use Y/Z. Start, end, half width, pressure,
// then an optional flag for the three deeply rubbed areas.
// A thumb and the three fingers reaching up under the console, the two
// loaded edges of the braces, one flank, then separate left/right knocks.
const contacts={
 hut:[[-69,105,-24,58,11,.56,true],[-35,109,7,53,10,.94,true],
      [-10,113,29,65,10,.82,true],[16,109,49,77,9,.61,true],
      [-130,357,-112,269,16,.96],[149,262,168,345,17,.87]],
 flank:[[98,71,10,118,15,.92]],
 'arm-1':[[9,-26,49,-72,15,.73]],
 arm1:[[-57,-71,-12,-48,11,.61]],
 'cap-1':[[-63,-23,-15,-46,14,.81]],
 cap1:[[52,-108,14,-68,15,.69]],
 'elbow-1':[[-42,36,16,-22,27,1]],
 elbowFront:[[-51,-33,-16,31,16,1,true]],
 elbow1:[[-13,-55,-29,28,23,.96]],
 'forearm-1':[[42,-104,12,-178,19,.91],[-35,-156,-8,-176,10,.72]],
 forearm1:[[-3,-173,31,-112,17,1,true],[-43,-132,-15,-99,13,.73]],
 'cuff-1':[[-19,-183,13,-157,11,.64]],
 cuff1:[[-27,-144,11,-153,13,.76]]
}
function contactPath(paths,shift){
 return paths.map(([x,z,end,h,r,force,heavy])=>{
  const dx=end-x,dz=h-z,len=hypot(dx,dz)
  return {x:x+shift,z:z-shift*.5,dx:dx/len,dz:dz/len,len,r,force,heavy}
 })
}
function stroke(paths,x,z,out){
 for(const p of paths){
  const u=x-p.x,v=z-p.z,t=u*p.dx+v*p.dz
  if(t< -p.r||t>p.len+p.r)continue
  const d=v*p.dx-u*p.dz
  const edge=abs(d)/p.r
  if(edge>1.33)continue
  const pressure=p.force*(1-step(edge,.06,1.33))*step(t,-p.r,.38*p.len)*
   (1-step(t,p.len*.66,p.len+p.r))
  if(pressure>out.force){out.force=pressure;out.cross=d;out.heavy=p.heavy}
 }
}

// Heights relative to the same ankle, including the turned hem of the
// overshoe. At the two sewn cuts sample both panels in the knee frame.
// Outside the overlap use the individual link, even on a folded leg.
function legFrame(part,side,links){
 const knee=links.find(l=>l.name==='knee'+side)
 const q=new Vector3(),inv=knee.matrix.clone().invert()
 return (p,n,vertex,normal,i)=>{
  if(part==='thigh')p.z+=thighLength
  if(part==='boot')p.z-=shinLength
  if(part==='thigh'||part==='shin'){
   const t=1-step(abs(p.z),.119,.18)
   if(t>0){
    p.lerp(q.fromBufferAttribute(vertex,i).applyMatrix4(inv),t)
    n.lerp(q.fromBufferAttribute(normal,i).transformDirection(inv),t)
   }
  }
  p.z+=shinLength+ankleHeight
 }
}

// The last triangle of each resin piece belongs to the flat closing fan.
// Use its centre and normal to follow the curled fingertip, including the
// hand wrapped around a tool. The thumb is the fifth, opposed digit.
function capFrame(position,normal,surf,inv,side,i,end,digit){
 while(i<end&&abs(surf.getY(i)-.57)<.001)i++
 const tip=new Vector3().fromBufferAttribute(position,i-3).applyMatrix4(inv)
 const axis=new Vector3().fromBufferAttribute(normal,i-3).transformDirection(inv)
 const back=new Vector3(-side*axis.z,0,side*axis.x).normalize()
 if(digit===5){
  const up=new Vector3(0,1,0).addScaledVector(axis,-axis.y).normalize()
  // The thumb rolls another 45 degrees to close the grip.
  if(tip.y<.05)up.sub(back).normalize()
  back.copy(up)
 }
 return {end:i,tip,axis,back}
}

// Hold the additional traps only until the original boot, knee, glove
// and pack masks have been computed. Nothing needs rebuilding as grit rises.
const loose=new WeakMap()
export function extendGrit(root,sections){
 const additions=loose.get(root)
 if(!additions)return
 for(const section of additions){
  const base=sections.find(s=>s.first===section.first)
  if(!base)sections.push(section)
  else for(let i=0;i<base.mask.length;i++)
   base.mask[i]=section.floor?max(base.mask[i],section.mask[i]):min(1,base.mask[i]+section.mask[i])
 }
 loose.delete(root)
}

export function wearSuit(root,person,links){
 const mesh=root.children[0].geometry
 const {position,normal,surf,color,clothUV}=mesh.attributes
 const wear=new BufferAttribute(new Int16Array(4*position.count),4,true)
 mesh.setAttribute('wear',wear)
 // Keep the leg weights (-1 to .45) separate from the jacket (.51 to
 // 1). The other byte is signed distance across the contact in each cut.
 const rub=new BufferAttribute(new Int8Array(2*position.count),2,true)
 mesh.setAttribute('rub',rub)
 const seed=imul(person,0x1f123bb5),load=.94+.12*random(seed)
 const p=new Vector3(),n=new Vector3(),additions=[]
 for(const {name,first,end,matrix} of links){
  const inv=matrix.clone().invert(),side=name.endsWith('-1')?-1:1
  const part=name.replace(/-?1$/,'')
  const a=seed+side*8443,offset=random(a)
  const shift=8*(offset-.5)
  const paths=contactPath(contacts[name]||[],shift)
  const frontPath=part==='arm'?contacts['cap'+side]:part==='forearm'?contacts['cuff'+side]:
   name==='elbow-1'?contacts.elbowFront:null
  const frontStrokes=frontPath?contactPath(frontPath,shift):null
  const flank=part==='hut'?contactPath(contacts.flank,shift):null
  const strokeAt={force:0,cross:0,heavy:false}
  const sleeve=/^(arm|forearm|shoulder|elbow)$/.test(part)
  const leg=/^(boot|shin|knee|thigh)$/.test(part)?legFrame(part,side,links):null
  const mask=/^(boot|knee|thigh|forearm|hand|hut|pelvis|plss|console)$/.test(part)?new Float32Array(end-first):null
  if(mask)additions.push({first,mask,floor:part==='knee'})
  let cap,digit=0
  for(let i=first;i<end;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(inv)
   n.fromBufferAttribute(normal,i).transformDirection(inv)
   if(leg)leg(p,n,position,normal,i)
   const x=rounded(p.x),y=rounded(p.y),z=leg?rounded(p.z*.5)*2:rounded(p.z),u=abs(x)
   const r=Math.round(surf.getY(i)*1000),metal=surf.getX(i)
   const green=color.getY(i)
   const broad=field(5*x+1.1*z,4*y,4*z,a)
   const mottled=field(23*x-8*z,19*y+5*x,31*z+7*y,a+680)
   const patch=field(57*x,49*y-23*z,41*z+11*x,a-154)
   const mottling=.54*broad+.78*mottled+.48*patch
   // The cutter already knows where a seam turns back and where the
   // outer cloth is pressed down. Keep the dyed ID strip legible.
   const fold=r===940?step(.73-green,.012,.19):0
   const lip=step(abs(n.z),.17,.73)
   const jacket=(r===940&&(sleeve||part==='hut'||part==='pelvis'))||
    (r===840&&part==='elbow')||(r===960&&(part==='hut'||part==='hatch'))
   let old=.12,fresh=0,polish=0,pressure=0,across=0
   if(leg){
    const inside=step(-side*x,.01,.083),rear=step(-y,.01,.08)
    const rise=z-.058*mottling-.036*inside-.029*rear
    const below=1-step(rise,.36,.738)
    const heel=1-step(rise,.07,.35)
    old=.149+.635*below+.135*heel+.16*fold+.144*lip+
     (.25-.13*heel)*mottling+.048*(inside+rear)
    let wipe=0
    if(z>.39&&r===940){
     // Cloth above the facing is pressed into the same soil as the
     // lower lip. Let the high-water mark break up along the courses.
     const climb=z-.052*mottled-.049*patch-.025*inside-.023*rear
     const packed=1-step(climb,.592,.757)
     old=blend(old,.132+.755*packed+.103*fold+.065*lip+.108*patch+.056*mottled,step(z,.39,.57))
     if(part==='thigh'&&z>.62){
      // The seat film runs under the packed dust, filling only the
      // gaps it leaves. Keep the four finger tracks on top of both.
      const seat=.275+.081*step(.89-z,0,.19)+.092*rear+.093*broad
      old+=seat*(1-packed)*step(z,.62,.687)
     }
     const drag=z-.69-.013*side
     across=side*x-.003-(.43+.13*side)*drag+.016*broad+.005*mottled
     const reach=step(y,.041,.083)*step(z,.59,.65)*
      (1-step(abs(drag-.34*across+.019*patch),.009,max(.042,.084-12*across*across)))
     // Only a trace of dry grit at the overlap with the hip film.
     pressure=reach>0?-reach:step(z,.783,.841)*step(y,.01,.086)*(.085+.09*lip)
     // The worker sees the broad four contact strips. Resolve the
     // fraying edges between vertices in the colour pass.
     wipe=reach*(.72*bell((across+.031)/.009)+bell((across+.011)/.009)
      +.91*bell((across-.012)/.01)+.63*bell((across-.032)/.008))
     old+=wipe*(.137+.14*patch)
    }
    if(part==='boot'){
     const toe=step(y,.117,.194)*bell((z-.065)/.039)
     old-=.095*step(z,.028,.069)*(1-step(z,.102,.15))*(1-lip)*(.77+.64*mottling)
     polish=toe*sat(.4+1.84*patch+.42*bell((z+.17*x-.063)/.005))
     fresh=.062*step(z,.105,.153)
    }
    if(r===840)old=.32+.24*lip+.44*mottling
    // On canvas keep the original traps on the four pressure pleats.
    // Raise only the cloth minimum up to the amount on the thigh cut.
    if(part==='knee'&&r===940)fresh=.198*step(z,.413,.554)
    if(part==='thigh')fresh=.198+step(z,.62,.72)*(.132+.112*mottling+.095*wipe-.116*step(z,.73,.885))
   }else if(part==='hand'){
    const grip=step(-x*side,-.024,.032),tips=step(-z,.074,.164)
    old=.51+.24*grip+.11*tips+.23*mottling
    polish=step(x*side,.018,.046)*sat(.4+.77*patch)
    const blendIn=step(-z,.004,.05)
    old=blend(.64,old,blendIn)
    if(r===570){
     if(!cap||i>=cap.end)cap=capFrame(position,normal,surf,inv,side,i,end,++digit)
     const depth=cap.axis.dot(cap.tip)-cap.axis.dot(p),outward=cap.back.dot(n)
     const rim=step(depth,.019,.034),contact=step(-outward,.24,.76)
     const crown=step(outward,.12,.69)*(1-step(depth,.004,.014))
     old=.96+.09*contact+.11*rim-.39*crown+.12*patch
     polish=(1-contact)*(1-rim)
    }else if(r===840){
     // The shield turns under at the hem. Leave a rubbed crest just
     // inside it on the knuckle side of the dart.
     const hem=max(step(abs(y),.029,.046),step(abs(z+.044),.023,.038))
     const crest=bell((z+.064-.18*y)/.009)*bell((y+.008)/.026)
     old=blend(.64,.895+.17*hem-.24*crest+.23*patch,step(-z,.005,.026))
     polish=0
    }
    fresh=.215+blendIn*(-.085+.086*grip+.048*tips+.062*mottling)
   }else if(sleeve){
    const outside=step(x*side,.012,.086),under=step(-y,.002,.069)
    const ring=step(-z,.174,.228)
    if(part==='forearm'){
     const cuff=step(-z,.048,.224)
     old=jacket?.332+.125*cuff+.081*under+.064*outside:
      blend(.19+.465*cuff+.14*under*cuff+.19*fold+.19*lip+.21*patch+.11*mottled,.64,ring)
     fresh=blend(step(-z,.012,.19)*(.202+.115*under+.09*mottling),.215,ring)
    }else if(part==='elbow')old=.37+.115*outside+.055*under
    else{
     const pit=step(-x*side,.026,.076)*bell((z+.066)/.087)
     old=.163+.184*step(-z,-.018,.185)+.124*outside+.186*pit
    }
   }else if(part==='hut'||part==='pelvis'){
    const h=part==='hut'?z:z-.135
    const web=bell((u-.134-.22*max(0,h-.286))/.026)
    const panel=bell(max(0,u-.075)/.032)*bell(max(0,abs(h-.221)-.046)/.031)
    const front=step(y,.038,.123)
    const belly=bell((h-.096)/.071)
    old=.189+.18*(1-step(h,.028,.365))+.11*step(u,.157,.211)+
     front*(.089*panel+.11*web+.068*belly)*step(h,.036,.119)
    fresh=(.208+.067*front+.11*mottling+.063*fold)*(1-step(h,.056,.21))
    const belt=1-step(part==='hut'?abs(h):-h,.042,.102)
    if(!jacket)old=.367+.077*mottling
    fresh=blend(fresh,.213+.05*fold,belt)
   }else if(part==='hatch'){
    old=.22+.16*fold+.28*mottling+.18*bell((z-.20)/.04)
   }else if(part==='console'){
    const guard=step(u,.042,.076)
    old=.36+.243*guard+.09*step(-z,.01,.08)+.39*mottling
    fresh=.138*(1-step(z,-.12,.04))
   }else if(part==='plss'){
    const lower=1-step(z,-.237,.113),corner=step(u,.148,.217)
    const seam=bell((abs(z)-.157)/.012),clip=bell((u-.13)/.032)*bell((abs(z)-.155)/.04)
    const handle=bell((z+.211)/.025)*bell(x/.075)
    const back=step(-y,.13,.211)
    const scuff=field(7*x,21*y,98*z+5*x,a-27)
    old=.139+.405*lower+.175*corner+.213*fold+.23*seam+.28*mottling+
     back*(.24*clip+.25*handle+.52*scuff*bell((z+.038)/.127))
    polish=back*step(scuff,.09,.43)
    fresh=(.264+.103*corner+.086*mottling)*(1-step(z,-.138,.08))
   }else if(part==='helmet'){
    const height=z-.007,pivot=hypot(y+.094,height)
    const seat=step(u,.117,.173)*bell((pivot-.04)/.019)
    const trim=step(y,-.068,-.024)*bell((hypot(x/.176,height/(height>0?.115:.156))-1)/.071)
    if(r===299){
     const gap=height-.71*(y+.094)**2
     const seam=bell(gap/.008)*step(-y,.089,.119)
     const c=(y+.113)/.135
     const lower=1-step(z+.107+.021*c+.025*max(0,c)**2,.006,.051)
     const port=step(-y,.23,.26)*bell((hypot(x,.95*(z+.057)-.319*(y+.288))-.03)/.012)
     const pins=step(u,.177,.192)*bell((pivot-.0215)/.005)
     // The peak slides back with the visor on the clear-shell model.
     const rim=height>0&&root.children.length>1?
      step(y,-.085,-.046)*bell((hypot(x/.176,height/.185)-1)/.047):trim
     const haze=.112+.175*(1-step(z,-.09,.184))+.058*step(-y,.076,.276)+.135*broad
     const trapped=.396*lower+.39*seat+.18*pins+.36*port
     const joint=.49*seam*blend(1.8,1,step(gap,-.004,.004))
     old=1.6*max(.058,haze)+1.8*trapped+joint+.48*rim
     // Powder accumulating on top of other powder returns some light.
     // Roll off before the cap so the lower rim keeps a soft edge.
     if(old>.52)old=.52+.42*(1-exp((.52-old)/.42))
    }
    else if(r===910||r===430){
     const c=(y+.113)/.163
     const turn=z+.021*c+.025*max(0,c)**2
     // Grey fines collect on the upper roll and rub across the front flap.
     const flap=bell((x+.014-.17*(turn+.174))/.038)*step(y,.015,.059)
     old=.063+.29*bell((turn+.12)/.01)+.32*flap+.255*mottling
    }else if(r===310)old=.48+.36*seat+.37*mottling
    else if(r===87)old=.014+.26*trim+.026*mottling
    else old=r===680?.22:0
   }
   if(r===520&&metal>.1)old+=.24
   if(jacket){
    // Align the large-scale film at the belt and elbow. Soften the
    // variation where the two sleeve cuts slide over each other.
    const h=part==='pelvis'?z-.135:part==='arm'?z+upperLength:z
    const wash=field(5*x+1.6*h,5*y,5*h,a+31)
    const edge=field(12*x,14*y,15*h+3*y,a-76)
    old+=(.29*wash+.157*edge)*(sleeve?.5+.5*step(abs(h),.07,.153):1)+.114*fold+.047*lip
    let lap=1
    if(part==='pelvis'){
     // Keep the full film across the curved overlap. A little more
     // dust is pressed into the seat than into the front of the lap.
     const cut=-.112+.6*min(u,.134)+.31*max(u-.134,0)+(x<0?.008:0)
     const sideLap=.059*step(u,.14,.203)*(1-step(y,.035,.14))
     const hem=z-cut-sideLap
     lap=step(hem,.018,.13)
     const seat=.395+.08*step(-y,.01,.08)+.06*fold+.067*edge+.093*wash
     // The left trouser front rises farther under the turned edge.
     const join=(1-step(z,.056,.104))*(1-step(hem-.03*step(-x,0,.106),0,.064)*step(y,.052,.132))
     old=blend(blend(.174+.06*fold+.067*edge,seat,join),old+.065*step(y,-.02,.107),lap)
     lap=blend(lap,1,join)
    }
    if(part==='hut'||part==='pelvis'){
     const hem=part==='hut'?abs(h):-h
     old=blend(.426+.098*wash+.08*edge,old,step(hem,.026,.051))
    }
    if(part==='forearm')old=blend(old,.64,step(-z,.177,.224))
    if(r===960){
     const width=(clothUV.getX(i)*2048-charts.hut0[0]-.5)*409/(charts.hut0[2]-1)-12.5
     old=.382+.239*step(abs(width),6,12)+.24*wash+.085*edge
    }
    strokeAt.force=0
    strokeAt.cross=0
    strokeAt.heavy=false
    if(r===940){
     if(sleeve&&side*x>.032)stroke(paths,1000*y,1000*z,strokeAt)
     if(frontStrokes&&y>.042)stroke(frontStrokes,1000*x,1000*z,strokeAt)
     if(part==='hut'){
      if(y>.084)stroke(paths,1000*x,1000*z,strokeAt)
      if(x<-.156)stroke(flank,1000*y,1000*z,strokeAt)
     }
    }
    const force=strokeAt.force
    old=min(.66,max(.065,old)+.18*force)
    polish=.27*force
    // Reserve the upper end of the signed distance byte for the three
    // hard contacts. The cloth outside the strokes keeps its old finish.
    rub.setXY(i,part==='pelvis'?.64*lap-1:strokeAt.cross/100+(strokeAt.heavy?.7:0),.51+.49*force)
   }else if(leg&&(r===940||r===840)){
    // Continue the lateral coordinate into the zero-pressure margin.
    // Resetting it to zero there would pull the strokes together.
    if(pressure<=0)rub.setXY(i,max(-1,min(1,across/.08)),pressure)
    else{
     // Preserve a broken band of abrasion in the coarser ray material.
     const drag=field(29*x,35*y,101*z+41*x-23*y,a+917)
     old+=pressure*(.27*drag+.13*step(drag,.1,.43))
     rub.setXY(i,offset,pressure)
    }
   }
   // Keep the rolled crown of the yoke light between the load tapes.
   if(part==='hut'&&r===940)old*=1-.46*step(z,.342,.383)*(1-step(u,.093,.13))
   if(r===299)rub.setX(i,offset)
   // The worker receives the same tarnished alloy and substrate colour.
   if(r===310)surf.setX(i,metal*(1-.46*sat(old)))
   old=min(.941,max(.016,load*old))
   if(part==='helmet'&&(r===780||r===840||r===160))old=0
   if(mask)mask[i-first]=sat(fresh)
   wear.setXYZW(i,x,y,z,old)
   // Black knit picks up grey powder along raised fibres. The charcoal
   // joint canvas stays neutral. Polish on an exposed toe reveals resin.
   const black=r===910||r===430||r===990&&green<.12
   let grey=.046+.056*polish
   if(black)grey=r===990?.045+.039*polish:.136
   else if(r===570)grey=.009+.037*polish
   else if(r===840&&part==='hand')grey=.022
   else if(r===840&&leg)grey=.063
   else if(r===680)grey=.021
   const t=r===87?old*.39:old
   const b=r===299?.052:0
   color.setXYZ(i,blend(color.getX(i),grey,t)*(1-b),blend(green,grey,t),blend(color.getZ(i),grey,t)*(1+b))
  }
 }
 loose.set(root,additions)
}

// Use precisely the transforms baked by raisedArm. Exclude the tool and
// display housing from both masks. The screen is a separate draw.
export function wearArm(root,person,side,count,length,joint,sleeve,hand){
 const place=new Matrix4().makeTranslation(...joint)
 if(side>0)place.premultiply(new Matrix4().makeTranslation(-.293,-.468,0))
  .premultiply(new Matrix4().makeRotationZ(.36)).premultiply(new Matrix4().makeTranslation(.293,.468,0))
 wearSuit(root,person,[
  {name:'forearm'+side,first:0,end:count,matrix:place.clone().multiply(sleeve).multiply(new Matrix4().makeTranslation(0,0,forearmLength))},
  {name:'hand'+side,first:count,end:count+length,matrix:place.multiply(hand)}
 ])
}

// Tangent coordinates in millimetres. One small group per region of
// enamel: a few impacts near the brow, most below the pivot or seam.
const enamelDetail=`
 float pits(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){
  return min(min(length(p-a)-.84,length(p-b)-.58),
             min(length(p-c)-.97,length(p-d)-.66));
 }
 float scratches(vec2 p,float grain,float tuft){
  float d=p.y+.003*p.x*p.x+.2*tuft;
  float cut=min(abs(d),min(abs(d-2.3-.061*p.x),abs(d+3.-.03*p.x)));
  return (1.-smoothstep(.12,.91,cut+.25*grain))*(1.-smoothstep(4.,17.,abs(p.x)+3.*tuft))
   *(.68+.49*tuft+.25*grain);
 }
 float enamelMarks(vec3 mm,float grain,float tuft){
  float dots=10.,nick=10.,scar=0.;
  if(mm.y< -213.){
   vec2 p=mm.xz;
   if(p.x<0.){
    dots=pits(p,vec2(-114.,-32.),vec2(-73.,-14.),vec2(-45.,-61.),vec2(-42.,-56.));
    nick=length((p-vec2(-99.,31.))*vec2(.49,1.));
    vec2 q=p-vec2(-52.,72.);
    scar=scratches(vec2(q.x,q.y-.34*q.x),grain,tuft);
   }else{
    dots=pits(p,vec2(24.,46.),vec2(67.,-45.),vec2(73.,-47.),vec2(99.,-14.));
    nick=length((p-vec2(58.,37.))*vec2(.61,1.));
   }
   if(p.y< -53.)dots=min(dots,pits(p,vec2(-91.,-61.),vec2(44.,-70.),vec2(38.,-74.),vec2(54.,-67.)));
  }else if(abs(mm.x)>126.){
   vec2 p=mm.yz;
   if(mm.x<0.){
    dots=p.y>0.?pits(p,vec2(-148.,28.),vec2(-153.,35.),vec2(-63.,58.),vec2(-112.,97.)):
     pits(p,vec2(-110.,-47.),vec2(-82.,-88.),vec2(-27.,-71.),vec2(-31.,-79.));
    nick=length((p-vec2(-14.,-86.))*vec2(1.,.62));
    vec2 q=p-vec2(-153.,-24.);
    scar=scratches(vec2(q.x,q.y+.68*q.x),grain,tuft);
   }else{
    dots=p.y>0.?pits(p,vec2(-49.,32.),vec2(-170.,41.),vec2(-115.,67.),vec2(-68.,54.)):
     pits(p,vec2(-132.,-63.),vec2(-148.,-53.),vec2(-141.,-54.),vec2(-51.,-33.));
   }
  }else if(mm.z>96.){
   vec2 p=mm.xy;
   dots=pits(p,vec2(-68.,46.),vec2(-62.,42.),vec2(77.,18.),vec2(34.,55.));
   nick=length((p-(p.x<0.?vec2(-55.,64.):vec2(105.,40.)))*vec2(.61,1.));
   vec2 q=p-vec2(36.,24.);
   scar=scratches(vec2(q.x,q.y-.24*q.x),grain,tuft);
  }
  float chip=1.-smoothstep(.7,2.1,nick+.53*grain+.73*tuft);
  return max(.84*scar,max(.86*chip,.91*(1.-smoothstep(-.3,.51,dots))));
 }
`

// Reuse the suit's local grain function, fabric relief and physical pass.
// Keep surf.y as the material selector for the lighting and optical paths.
export function wearShader(sh,clear){
 // Ease the old foot spray pattern on the extended deposit. Its mean
 // stays near the coverage used for the rays, even at a distance.
 sh.fragmentShader=`float suitDeposit(float area,float uneven){
  return clamp(area+.42*area*(1.-area)*uneven,0.,1.);
 }\n`+sh.fragmentShader
 if(clear)return
 const vary='varying float vWear; varying vec2 vRub;\n'
 sh.vertexShader=vary+'attribute vec4 wear; attribute vec2 rub;\n'+sh.vertexShader
  .replace('vCut=position;','vCut=wear.w>0.?wear.xyz:position;vWear=wear.w;vRub=rub;')
 sh.fragmentShader=vary+enamelDetail+sh.fragmentShader
  // The shell has its own three scratches. Keep the original fine
  // coating marks on alloys, optics, resin and unworn tool housings.
  .replace('vSuit.y<.32||','(vSuit.y<.32&&(abs(vSuit.y-.299)>.001||vWear==0.))||')
  // Sample the same signed height as the weave before it is clamped
  // for occlusion. A raised thread and a filled groove wear differently.
  .replace('float facingLight=', 'float press=0.; float facingLight=')
  .replace('valley=fade*clamp','press=depth*fade; valley=fade*clamp')
  .replace('#include <lights_physical_fragment>',`
   float dustDetail=0.,rubbed=0.;
   float closeUp=1.-smoothstep(.002,.009,span);
   if(vWear>0.&&span<.009){
    float tuft=grains(vCut*vec3(185.,217.,289.));
    float grain=grains(vCut*683.);
    float speck=smoothstep(.215,.445,grain+.34*tuft);
    float fibre=grains(vCut*vec3(63.,109.,652.)+vCut.xxx*103.);
    rubbed=smoothstep(.21,.44,fibre)*closeUp;
    dustDetail=closeUp*(tuft*.42+grain*.285-.56*speck);
    bool jacket=vRub.y>.5;
    bool enamel=abs(vSuit.y-.299)<.001;
    float loosePowder=vWear*(1.-.75*coverage);
    float contrast=min(1.,.18+1.73*loosePowder);
    if(jacket||enamel){
     // No scatter on the open panels. Only a slight variation at yarn
     // scale; the spots belong to the localised contacts below.
     contrast=enamel?.41:.81;
     dustDetail=closeUp*(.35*tuft+.26*grain);
     rubbed=0.;
    }
    diffuseColor.rgb*=1.+contrast*dustDetail;
    normal=normalize(normal+normalMatrix*vec3(tuft,grain,fibre)*(.048*closeUp*contrast));
    if(jacket){
     float crest=smoothstep(.021,.089,press);
     float groove=smoothstep(.015,.077,-press);
     float contact=max(0.,(vRub.y-.51)/.49);
     float nap=grains(vec3(2048.*vFold*vec2(.26,.101),vCut.z*34.));
     float powder=(.39*groove+.107*crest)*(.94+.56*nap+.35*tuft);
     float track=0.,residue=0.;
     if(contact>.001){
      float drag=grains(vec3(vRub.x*54.,vCut.y*23.,vCut.z*18.));
      residue=contact*smoothstep(-.29,.39,nap+.58*tuft+.31*grain+.28*fibre);
      float flecks=smoothstep(.21,.43,grain+.57*tuft)*sqrt(contact);
      track=residue*(.53+.71*drag)+.52*flecks;
     }
     float dry=closeUp*(1.-coverage);
     diffuseColor.rgb*=1.-dry*min(.57,powder+track+(.054+.26*vWear)*nap);
     float load=smoothstep(.38,.59,vRub.x)*smoothstep(.04,.69,contact);
     diffuseColor.rgb*=1.-dry*load*(.39+.25*smoothstep(-.28,.27,nap+.58*tuft+.32*fibre))*(1.-.54*track);
     rubbed=dry*max(.43*crest,residue);
    }else if(vRub.y>0.){
     // A dry edge catches the crowns of several neighbouring threads.
     // Break the strokes with the grain, leaving clean cloth between.
     vec3 bias=vec3(vCut.xy,vCut.z+.41*vCut.x-.23*vCut.y)+vec3(.16,-.06,.09)*vRub.x;
     float drag=grains(bias*vec3(39.,51.,243.));
     float track=grains(bias*vec3(22.,36.,92.));
     float scuff=smoothstep(.08,.4,track+.34*tuft+.43*drag);
     float streak=smoothstep(.13,.4,drag+.32*fibre+.18*grain);
     float fleck=smoothstep(.24,.46,tuft+.37*grain+.21*drag);
     float crest=smoothstep(.017,.075,press);
     float pocket=smoothstep(.012,.059,-press);
     float contact=closeUp*vRub.y*(1.-coverage);
     float rubLine=.58*scuff+.47*streak+.73*fleck;
     float roll=(.59*crest+.61*pocket)*(.72+.74*tuft+.49*drag);
     float deposit=min(.92,min(.89,rubLine+roll)*(.95+.43*fibre+.28*grain));
     diffuseColor.rgb*=1.-contact*deposit;
     rubbed=max(rubbed,contact*max(crest,streak));
    }else if(vRub.y<0.){
     float crossMM=80.*vRub.x+4.2*tuft+1.7*grain;
     float lane=clamp(floor(crossMM/21.)+.5,-1.5,1.5);
     float finger=1.-smoothstep(3.7,10.,abs(crossMM-21.*lane)+3.1*grain);
     float nap=grains(vec3(.69*crossMM,vCut.y*16.,vCut.z*38.));
     float run=grains(vec3(7.*lane,vCut.y*11.,vCut.z*22.));
     float friction=smoothstep(-.36,.33,.85*nap+.55*tuft+.33*grain+.32*fibre+run);
     diffuseColor.rgb*=1.+vRub.y*closeUp*finger*(.12+.63*friction)*(1.-coverage);
    }
    if(abs(vSuit.y-.52)<.001){
     // A few connected chips on the rim, tiny pits off the contact line.
     float chipped=smoothstep(.235,.432,grain+.78*tuft)*smoothstep(.31,.62,vWear);
     float drag=grains(vCut*vec3(46.,132.,63.));
     float smear=smoothstep(.11,.48,drag+.39*tuft);
     float scrape=smoothstep(.17,.41,fibre+.29*grain)*smoothstep(.13,.46,drag);
     diffuseColor.rgb*=1.-(.68*smear+.45*scrape)*vWear*closeUp;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.026,.034),closeUp*chipped);
    }else if(enamel){
     vec3 mm=vCut*1000.+vec3(2.,-1.,1.)*(vRub.x-.5);
     float scar=enamelMarks(mm,grain,tuft);
     // One pass over the brow. Follow the crown around its curvature,
     // staggering the four fingertips as they come off the paint.
     float wipe=0.;
     if(mm.z>112.){
      float along=mm.y-.62*mm.z+103.;
      float across=mm.x+.07*along+.0011*along*along-33.;
      float lane=clamp(floor(across/20.)+.5,-1.5,1.5);
      float finger=abs(across-20.*lane)+3.*tuft+grain;
      wipe=(1.-smoothstep(3.,11.,finger))*(1.-smoothstep(23.,68.-8.*lane*lane,abs(along-21.+5.*lane)));
      wipe*=.4*smoothstep(-.24,.4,grains(vec3(.32*across,.029*along,lane))+.59*tuft+.37*grain);
     }else if(mm.y< -220.){
      // A single lateral scrape on the rear, 86 mm across.
      vec2 q=mm.xz-vec2(48.,90.);
      q.y+=.12*q.x;
      float drag=grains(vec3(.037*q.x,.29*q.y,4.));
      wipe=(1.-smoothstep(.54,1.1,length(q/vec2(43.,17.))+.39*tuft+.39*drag))
       *(.77+.62*drag+.46*grain);
     }
     float edge=smoothstep(.6,.92,vWear);
     float rim=grains(mm*.087)+.49*tuft+.36*grain;
     diffuseColor.rgb*=1.-closeUp*min(.92,max(scar,.73*wipe)+edge*(.16+.39*rim));
     rubbed=closeUp*max(scar,.71*wipe);
    }
    if(abs(vSuit.y-.31)<.001||abs(vSuit.y-.43)<.001){
     float scratch=smoothstep(.24,.42,fibre+.16*grain);
     diffuseColor.rgb*=1.-closeUp*(.59*speck-.52*scratch);
     roughnessFactor+=closeUp*(.18*speck-.14*scratch);
    }
    if(vSuit.y>.97){
     // Pale broken fibres on the edges of the finger bindings.
     float binding=smoothstep(.061,.12,vColor.g);
     diffuseColor.rgb+=mix(.031,.087,binding)*rubbed;
    }
    if(abs(vSuit.y-.91)<.001){
     float powder=smoothstep(-.37,.39,.31*tuft+.64*fibre+.28*grain);
     diffuseColor.rgb+=closeUp*vWear*(.014+.064*powder)*vec3(.91,.96,1.);
    }
    if(vSuit.y>.8)diffuseColor.rgb*=1.-6.2*max(0.,valley)*contrast;
   }
   // A second layer attenuates the return from already-soiled fibres.
   // Limit this to the covered area, leaving clean ridges and lamps intact.
   diffuseColor.rgb*=1.-.44*coverage;
   // The embedded layer also masks the light returning through the
   // yarn. Keep the broad part when the individual threads disappear.
   if(vRub.y>.5)diffuseColor.rgb*=1.-(.16+.51*vWear)*smoothstep(-1.,-.36,vRub.x)*(1.-coverage);
   else if(abs(vSuit.y-.94)<.001&&vWear>0.&&vCut.z>.62){
    // Continue the hip film farther down the outside, leaving room
    // for the finger marks on the front of the thigh.
    float outer=smoothstep(.053,.105,abs(vCut.x));
    float film=.412*smoothstep(.62,.798-.076*outer,vCut.z);
    // Where the seat film meets the knee deposit the loose grains
    // fill the same grooves. Don't count their extinction twice.
    float overlap=smoothstep(.624,.697,vCut.z)*(1.-smoothstep(.731,.817,vCut.z));
    float seat=smoothstep(.02,.09,-vCut.y);
    float filled=mix(.266,.56,seat)*coverage*smoothstep(.07,.8,coverage);
    diffuseColor.rgb*=1.-film*(1.-coverage)+overlap*filled;
   }
   if(abs(vSuit.y-.299)<.001&&vWear>0.)diffuseColor.rgb*=.417-.29*vWear;
   if(vSuit.y>.92&&vSuit.y<.97){
    // Darker troughs and rubbed ridges in the baked weave.
    diffuseColor.rgb*=1.-.21*vWear*(1.-coverage);
   }
   if(vSuit.x<.95)roughnessFactor=clamp(roughnessFactor+
    (1.-coverage)*vWear*(.66*(1.-roughnessFactor)-.27*rubbed),.08,1.);
   $&`)
  .replace('#include <opaque_fragment>',`
   if(vSuit.x>.95&&vWear>0.){
    // A wiped arc offset from the optical centre. Scatter a small
    // fraction of the return, preserving the probe and traced horizon.
    float radius=length(vCut.xz-vec2(-.028,-.083));
    float wipe=grains(vCut*vec3(24.,83.,47.));
    float swipe=(1.-smoothstep(.0003,.0024,abs(radius-.169)))*closeUp*smoothstep(-.16,.25,wipe);
    float edge=smoothstep(.043,.146,length(vCut.xz));
    float scratch=smoothstep(.24,.45,grains(vCut*vec3(763.,110.,73.)+vCut.zxy*171.));
    float oblique=1.-max(0.,dot(normal,normalize(vViewPosition)));
    float haze=vWear+.092*swipe+(.24+.76*edge)*(.16*scratch*closeUp+.24*max(0.,-dustDetail)
     +.32*oblique*smoothstep(-.33,.21,wipe));
    float reflection=dot(outgoingLight,vec3(.2126,.7152,.0722));
    outgoingLight=mix(outgoingLight,vec3(reflection)*1.47,min(.32,haze));
   }
   $&`)
}
