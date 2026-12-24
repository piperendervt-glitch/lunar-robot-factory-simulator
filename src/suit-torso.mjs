import {box as B,cyl as C,tilt,group,rod as R} from './mesh.mjs'
import {patch,section,rigid,bearing,round,chalk,piping,ivory,alloy,seal,red} from './suit-cut.mjs'

const {sin,cos,PI}=Math
export function pelvis(far,lean){
 // Load from the waist divides at the two bias-cut leg openings.
 const n=far?12:36
 const pieces=[section('cloth',chalk,n,[
  [-.127,.007,.041],[-.113,.055,.082],[-.062,.113,.116],[-.005,.185,.14],
  [.046,.22,.154],[.084,.219,.161],[.124,.2,.15]],.83),
  ...bearing(far,.128,.2,.049,n).map(([kind,g])=>[kind,g.scale(1,.77,1)])]
 // Pressure restraint around the lumbar flexure. The rear pleats spread
 // as the wearer bows and stay covered by the PLSS lower flange.
 if(lean>30)pieces.push(section('cloth',chalk,n,[
  [.108,.19,.146],[.151,.199,.15],[.187,.191,.139],[.22,.183,.125],[.242,.171,.117],
  [.273,.142,.105],[.291,.092,.084],[.295,.012,.025]],.8))
 return pieces
}

export function hut(far){
 const n=far?12:36
 const profile=[
  [.004,.19,.151],[.022,.218,.162],[.072,.222,.172],[.131,.22,.175],
  [.205,.216,.175],[.3,.215,.174],[.364,.211,.173,.005],
  [.398,.194,.16,.01],[.412,.165,.147,.015],[.416,.13,.12,.015]]
 const parts=[section('shell',chalk,n,profile,.8),
  section('cloth',ivory,n,[[.011,.211,.16],[.015,.224,.17],[.064,.226,.175],[.069,.22,.171]],.8)]
 // A raised rear yoke runs from the entry flange to the hood.
 // Open on the inside, so no white wall crosses the helmet liner.
 const yoke=[[.232,.19,.12,-.048],[.39,.201,.121,-.047],[.52,.183,.113,-.053],
  [.654,.174,.107,-.062],[.698,.156,.093,-.074],[.719,.108,.078,-.08],[.728,.02,.042,-.092]]
 const gore=(u,j)=>{
  const [z,r,s,y]=yoke[j],a=PI*(.80+u*1.4)
  return [r*round(cos(a),.79),y+s*round(sin(a),.8),z]
 }
 parts.push(patch('cloth',chalk,n,yoke.length-1,(u,v,j)=>gore(u,j)))
 if(far)return parts
 for(const side of [-1,1]){
  parts.push(patch('cloth',piping,3,5,(u,v,j)=>{
   const [x,y,z]=gore(.5+side*(.28+.039*v)+.006*(u-.5),j+1)
   return [x+side*.002,y,z,.73+.27*sin(PI*u)]
  }))
  // Front princess seams run from the skirt to the neck, around the
  // shoulder ports. A small standing welt covers the joined panels.
  parts.push(patch('cloth',piping,3,7,(u,v,j)=>{
   const [z,r,s,y=0]=profile[j+1],a=PI/2+side*(.44+.17*sin(v*PI))+.022*(u-.5)
   return [(r+.002)*round(cos(a),.8),y+(s+.002)*round(sin(a),.8),z,.59+.41*sin(u*PI)]
  }))
 }
 parts.push(section('cloth',piping,n,[[.062,.224,.175],[.065,.226,.176],[.068,.223,.173]],.8))
 // Overlaid identification strip, with a turned edge around the hem.
 parts.push(patch('cloth',red,12,1,(u,v)=>{
  const a=1.62+u*.8
  return [.228*round(cos(a),.8),(.174+v*.002)*round(sin(a),.8),.032+.021*v]
 }))
 for(const s of [-1,1]){
  // Capped service couplings on either side of the front console.
  parts.push(rigid('metal',()=>group([s*.151,.137,.113],-s*.52,()=>{
   B(0,0,0,.04,.027,.04,alloy,.007,.003)
   R([0,.013,0],[0,.02,0],.015,seal,16)
   R([0,.019,0],[0,.021,0],.011,'22272b',16)
  })))
 }
 return parts
}

export function consoleParts(far){
 const parts=[]
 // The deck is wider at the lower edge to admit a pressurised glove.
 const panel=(kind,tint,d,scale)=>section(kind,tint,far?10:32,[
  [-.078,.098*scale,d*.88],[-.072,.106*scale,d],
  [.067,.061*scale,d],[.075,.055*scale,.9*d]],.4)
 parts.push(panel('shell',piping,.049,1),
  rigid('shell',()=>{
   B(0,0,-.074,.197,.087,.011,piping,.008,.003)
   B(0,0,.072,.111,.087,.011,piping,.008,.003)
   B(0,.05,-.012,.089,.016,.085,seal,.007,.003)
   B(0,.061,-.012,.076,.008,.068,'172631',.004,.002)
   for(const s of [-1,1])B(s*.066,.048,-.028,.024,.012,.078,alloy,.003)
  }))
 if(!far){
  parts.push(rigid('metal',()=>{
   for(const s of [-1,1]){
    for(let i=0;i<4;i++){
     const z=-.058+i*.02
     B(s*.066,.057,z,.021,.008,.016,seal,.002)
     B(s*.066,.065,z,.015,.014,.009,i===3&&s===1?red:ivory,.003,.002)
     B(s*.066,.06,z-.009,.024,.019,.002,alloy,.001)
    }
   }
   // Recessed regulator selector and its crossbar.
   tilt([0,.05,.043],-PI/2,()=>{
    C(0,0,0,.026,.011,alloy,24,.002)
    C(0,0,.009,.022,.013,seal,24,.002)
    group([0,0,.017],.72,()=>B(0,0,0,.009,.044,.012,alloy,.003,.002))
   })
   C(.041,0,.08,.015,.024,alloy,16,.002)
   C(.041,0,.095,.013,.012,seal,16,.002)
   for(const s of [-1,1])B(s*.045,.051,.039,.022,.016,.036,ivory,.004,.002)
  }),rigid('lamp',()=>{
   // Three resource strips under the sealed display window.
   for(let i=0;i<3;i++){
    B(.005,.0654,.004-i*.016,.049,.001,.004,'45535c')
    B(.019,.066,.004-i*.016,.019,.001,.004,'8ed4cc')
   }
  }))
 }
 return parts
}

// PLSS is attached to the hinged pressure door, not the neck ring.
// In the flange frame, -Y is outboard, +Z points along the hinge.
export function hatch(far){
 const pieces=[rigid('rubber',()=>B(0,.006,0,.401,.04,.682,seal,.014,.009))]
 if(!far)pieces.push(rigid('metal',()=>{
  B(0,.025,0,.414,.022,.687,alloy,.01,.006)
  for(const s of [-1,1]){
   // Two hinge barrels and two opposing over-centre catches. Each
   // bridges both halves of the gasket between HUT and pack.
   const z=s*.209
   B(-.205,.014,z,.036,.055,.088,piping,.007,.004)
   C(-.219,.022,z,.012,.099,alloy,14,.002)
   B(.21,.009,z,.026,.071,.053,alloy,.006,.003)
   B(.222,.01,z,.012,.061,.033,seal,.005,.002)
   B(.228,.018,z,.011,.056,.017,alloy,.005,.002)
  }
 }))
 return pieces
}

export function backpack(far){
 const n=far?12:40
 const pieces=[
  section('shell',ivory,n,[
   [-.344,.157,.05,-.082],[-.341,.203,.078,-.087],[-.324,.22,.086,-.092],
   [-.29,.226,.091,-.094],[.287,.226,.091,-.094],[.327,.219,.085,-.09],
   [.35,.203,.077,-.087],[.356,.16,.055,-.082]],.35),
  rigid('shell',()=>{
   B(0,-.082,.349,.386,.143,.014,ivory,.036,.005)
   B(0,-.083,-.337,.391,.142,.014,piping,.028,.004)
   B(0,-.185,0,.386,.014,.589,piping,.006,.004)
   B(0,-.193,0,.376,.013,.578,chalk,.006,.004)
   B(0,-.2,.061,.026,.002,.449,red)
  })]
 if(far)return pieces
 // Tensioned outer blanket. The edge binding is held by the corner
 // fasteners. Leave clearance for the removable lower battery cover.
 for(const s of [-1,1]){
  pieces.push(patch('cloth',chalk,18,24,(u,v)=>{
   const x=s*.088+(u-.5)*.147,z=-.158+.419*v
   const tight=sin(PI*u)*sin(PI*v)
   const folds=.0012*cos(24*u+3*v)*cos(4*v)*(1-tight)
   return [x,-.201-.005*tight-folds,z,.85+.13*tight+folds*60]
  }))
  pieces.push(rigid('cloth',()=>{
   B(s*.162,-.201,.052,.005,.004,.422,piping,.001)
   B(s*.015,-.201,.054,.003,.004,.461,piping,.001)
   B(s*.087,-.201,.263,.152,.004,.005,piping,.001)
  }))
 }
 pieces.push(rigid('metal',()=>{
  B(0,-.201,-.219,.306,.008,.101,alloy,.003,.002)
  B(0,-.207,-.219,.299,.01,.095,ivory,.004,.003)
  // Captive D handle between its two bosses, flanked by quarter-turn locks.
  R([-.056,-.226,-.218],[.056,-.226,-.218],.006,alloy,12)
  for(const s of [-1,1]){
   R([s*.052,-.211,-.218],[s*.052,-.227,-.218],.008,alloy,12)
   R([s*.126,-.211,-.218],[s*.126,-.215,-.218],.011,seal,16)
   B(s*.126,-.217,-.218,.016,.006,.004,alloy,.002,.001)
  }
  for(const s of [-1,1]){
   for(const k of [-1,1]){
    tilt([s*.172,-.199,k*.267],PI/2,()=>{
     C(0,0,0,.007,.004,alloy,12,.001)
     C(0,0,.002,.003,.001,seal,6)
    })
   }
  }
 }),rigid('cloth',()=>{
  // Retaining tapes over the side access covers, folded into the rim.
  for(const s of [-1,1]){
   B(.226*s,-.088,.25,.003,.101,.021,red,.001)
   B(.226*s,-.088,-.011,.003,.101,.005,piping,.001)
  }
 }))
 return pieces
}
