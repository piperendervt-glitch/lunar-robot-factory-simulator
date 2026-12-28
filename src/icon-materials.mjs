// Catalogue specimens. All coordinates are local to a drawing, never a
// simulation entity. Start with the very same shop tools and components
// used when work is visible on the deck, then add unmounted loose stock.
import * as T from 'three'
import {box as B,cyl as C,rod as R,lathe,group,tilt,loft,withDetail} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {controllers} from './drives.mjs'
import {rackIds} from './machines.mjs'
import {cargo,loadHeap,maintenanceCartridge} from './hardware.mjs'
import {navPair,bucketTeeth} from './mobility.mjs'
import {pipe} from './plant-detail.mjs'
import {wirePedestal} from './bare-wire-view.mjs'
import {tins} from './town-hardware.mjs'
import {pressureWindow} from './habitat-hardware.mjs'
import {surveyOven,rockClaw} from './ryugu-view.mjs'
import {railSection} from './line-view.mjs'
import {bottleNeck,winterPanel} from './winter-view.mjs'
import {blank,die,ingotSize,ingotColor,tankShell,radiatorLeaf} from './metal-view.mjs'
import {reel,roller,platinumNozzle,vapourCrucible} from './glass-view.mjs'
import {pickup,relay,relayArm,memory,regulator} from './element-view.mjs'
import {tray,valve,socketAt,populateSockets} from './machine-view.mjs'
import {stator,winding,rotor,gearBlank} from './machine-hardware.mjs'

const pi=Math.PI,tau=2*pi,both=[-1,1],origin=[0,0,0]
const alloy='989491',steel='c3c5c1',alu='bdc4c8',iron='586574',dark='242d38',white='f2f0e6',
 orange='de511b',blue='377c94',copper='b77943',gold='e8aa42',ceramic='b4a79a',fiber='efce94',
 glass='9cbbad',basalt='413022'

function ring(x,y,z,outer,inner,h,col,n=24){
 group([x,y,z],0,()=>lathe([[0,inner],[0,outer],[h,outer],[h,inner],[0,inner]],col,n))
}
function bolt(){
 C(0,0,.046,.012,.092,alloy,16,.002)
 C(0,0,.106,.021,.028,steel,6,.002)
 for(let i=0;i<7;i++)C(0,0,.006+i*.007,.013,.004,steel,16)
}
function bearing(){
 ring(0,0,0,.044,.036,.018,steel)
 ring(0,0,0,.023,.015,.018,steel)
 ring(0,0,.002,.036,.023,.006,iron)
 for(let j=0;j<12;j++)group(origin,tau*j/12,()=>C(.0295,0,.011,.0066,.013,alu,12,.005))
}
function motor(slide){
 stator()
 winding()
 rotor()
 // Section through the upper shaft support. Show the bearing itself.
 group([0,0,.06],0,()=>{
  if(slide)ring(0,0,0,.031,.009,.022,alloy)
  else group(origin,0,bearing,.63)
 })
}
function reducer(){
 // The same 32:16 mesh and angular offset as on the dynamometer.
 gearBlank(32,.069,.023)
 group([.099,0,0],pi/16,()=>gearBlank(16,.036,.023))
}
function cylinder(col,height){
 bottleNeck(col)
 C(0,0,-height/2,.134,height,white,24,.021)
 C(0,0,-.039,.135,.044,col,24)
 C(0,0,-height+.04,.136,.024,iron,24)
}
function ampoule(col){
 lathe([[0,0],[0,.034],[.006,.04],[.094,.04],[.111,.024],[.129,.024],[.129,0]],white)
 C(0,0,.056,.0404,.038,col,24)
 C(0,0,.126,.032,.024,iron,16,.002)
}
function jug(){
 B(0,0,.121,.244,.151,.242,white,.036,.016)
 B(0,0,.118,.248,.156,.068,'269d9a',.033)
 C(-.069,0,.257,.034,.044,blue,16,.005)
 pipe([[-.014,0,.235],[-.014,0,.282],[.092,0,.282],[.092,0,.235]],.015,alu)
}
function furnaceLead(){
 C(0,0,.136,.034,.272,iron)
 C(0,0,.251,.046,.042,steel,16,.006)
 for(const z of [.187,.218,.249])C(0,0,z,.052,.014,white)
 C(0,0,.29,.021,.036,copper)
}
function heatSink(col,n){
 B(0,0,.022,.23,.16,.044,col,.012,.004)
 for(let j=0;j<n;j++)B((j-(n-1)/2)*.196/n,0,.074,.087/n,.136,.06,alu)
 for(let i=-2;i<=2;i++){
  B(.033*i,-.088,.026,.028,.03,.024,ceramic,.003)
  C(.033*i,-.09,.042,.006,.008,copper,6)
 }
}
function chip(){
 B(0,0,.009,.095,.072,.018,blue,.006,.002)
 B(0,0,.021,.052,.052,.012,dark,.003)
 B(0,0,.028,.036,.031,.002,steel,.002)
 for(const s of both){
  for(let j=-5;j<=5;j++)B(.0078*j,s*.037,.007,.004,.014,.006,gold)
  for(let i=-2;i<=2;i++)B(.036*s,.011*i,.021,.01,.006,.008,ceramic)
 }
}
function contacts(){
 for(const s of both){
  B(.015*s,0,.002,.019,.075,.004,copper,.004)
  C(.015*s,.026,.006,.009,.006,steel)
  C(.015*s,-.027,.006,.005,.006,iron,6)
 }
}
function cord(x,y,z,r,col,turns){
 group([x,y,z],0,()=>{
  for(let i=0;i<turns;i++){
   const h=.012*i
   lathe([[h,r],[h+.002,r+.005],[h+.009,r+.005],[h+.012,r],
    [h+.012,r-.018],[h+.008,r-.021],[h+.002,r-.021],[h,r]],col,32)
  }
 })
}
function harness(){
 cord(0,0,0,.066,dark,3)
 for(const s of both){
  pipe([[s*.057,0,.02],[s*.082,-.04,.02],[s*.082,-.087,.02]],.007,s===1?blue:orange)
  B(s*.082,-.09,.021,.047,.045,.042,alu,.004)
  for(const j of both)R([s*.082+.009*j,-.111,.02],[s*.082+.009*j,-.13,.02],.005,gold)
 }
}
function magnetTester(){
 B(0,0,.035,.38,.26,.07,iron,.023,.008)
 B(0,-.132,.039,.16,.009,.044,dark)
 for(const s of both){
  B(.13*s,-.134,.039,.043,.016,.028,s>0?blue:orange)
  B(.117*s,.011,.165,.055,.094,.19,alloy)
  C(.117*s,.011,.16,.055,.13,copper)
  for(let i=-2;i<=2;i++)C(.117*s,.011,.16+.022*i,.056,.003,steel)
  B(0,.011,.162+.08*s,.31,.106,.025,alu)
 }
}
function condenser(){
 // Unpacked kit. The electrolysis end uses the site's bipolar stack.
 winterPanel('rfc')
 for(const s of both){
  group([s*.173,.035,.589],0,()=>cylinder(s===1?blue:gold,.35))
  R([s*.173,-.105,.24],[s*.173,-.105,.55],.014,copper)
 }
}
function compactPack(){
 B(0,0,.083,.349,.274,.166,iron,.016,.011)
 for(const s of both){
  B(s*.164,0,.086,.026,.286,.17,steel,.004)
  B(s*.099,-.14,.089,.042,.021,.041,s===1?orange:dark)
 }
 for(let i=-2;i<=2;i++)B(i*.058,0,.17,.055,.251,.012,'223b60',.004)
}
function launchBrace(){
 for(const s of both){
  B(0,s*.179,.019,.58,.045,.038,steel)
  B(.269*s,0,.019,.042,.357,.038,iron)
  for(const d of both){
   R([0,s*.179,.018],[.249*d,s*.179,.182],.016,iron)
   B(.249*d,.179*s,.101,.027,.041,.177,steel)
   C(.249*d,.179*s,.191,.034,.028,gold,8)
  }
 }
}
function swatch(col){
 B(0,0,.012,.18,.151,.024,col,.016,.006)
 for(let j=-6;j<=6;j++){
  B(.012*j,0,.025,.003,.127,.002,ceramic)
  B(0,.009*j,.025,.154,.003,.002,'f9e7c5')
 }
}
function electronicTin(processor){
 tins(-.61,-.42,0,1)
 // Remove one part from the tin, set it on the closed lid for inspection.
 if(processor)group([0,0,.161],0,chip,2.7)
 else group([0,0,.320],0,maintenanceCartridge)
}

// An open multi-crate kit is pictured by its identifiable piece, e.g. the
// survey oven or the dust pickup. Connecting work belongs to the player.
function hangingPanel(earth){
 B(0,0,0,.6,.4,.012,earth?alu:fiber)
 for(let i=-3;i<3;i++)for(let j=-2;j<2;j++)B(.1*i+.05,.1*j+.05,.009,.095,.095,.006,earth?'132643':'0e1a30')
 for(const s of both){
  B(0,.201*s,.003,.61,.011,.02,steel)
  R([s*.29,.201,.01],[s*.2,.241,.01],.006,copper)
 }
}
const cargoDraw={
 earthLiner:()=>{
  ring(0,0,0,.18,.136,.18,ceramic)
  for(const s of both)group([s*.06,0,.02],0,furnaceLead)
 },
 earthRectifier:()=>{
  for(const s of both)group([.12*s,0,0],0,()=>heatSink(iron,11))
  for(const y of [.08,.103])B(0,y,.064,.43,.012,.024,copper)
 },
 earthRoll:()=>{roller();group([.14,0,0],0,reducer)},
 earthWelder:()=>{reel();group([.15,0,0],0,furnaceLead)},
 earthPumps:()=>{for(const s of both)group([s*.12,0,0],0,valve)},
 heavyControl:()=>{heatSink(alu,9);group([0,.105,0],0,harness)},
 heavySeals:()=>{
  for(let j=0;j<3;j++)ring(0,0,j*.018,.12,.098,.018,j===1?ceramic:dark)
  group([.18,0,0],0,()=>ampoule(iron))
 },
 hubDrive:()=>{motor(false);group([0,0,.09],0,reducer)},
 drumDrive:()=>{for(const s of both)group([s*.094,0,0],0,()=>motor(false))},
 heavyActuator:()=>{
  C(0,0,.14,.054,.28,iron)
  C(0,0,.36,.027,.16,alu)
  for(let j=0;j<7;j++)ring(0,0,.28+j*.017,.032,.027,.006,steel)
  ring(0,0,.438,.045,.022,.038,steel)
 },
 drumBits:()=>{
  B(0,0,0,.37,.08,.03,iron)
  for(let j=-2;j<=2;j++)B(j*.075,-.062,.022,.048,.12,.026,alu,.005)
 },
 heavyWinch:()=>{
  group([0,0,.02],0,()=>{
   for(const s of both)B(s*.19,0,.11,.025,.24,.24,steel,.006)
   motor(false)
   for(let j=0;j<8;j++)ring(-.12+j*.034,0,.12,.092,.05,.028,j%2?steel:iron)
  })
 },
 slewRing:()=>{
  ring(0,0,.03,.23,.17,.05,iron);ring(0,0,.085,.21,.15,.045,steel)
  for(let j=0;j<16;j++){const a=j*Math.PI/8;C(.19*Math.cos(a),.19*Math.sin(a),.115,.011,.02,dark)}
 },
 legDrive:()=>{motor(false);ring(0,0,.15,.13,.09,.03,steel)},
 legActuator:()=>{
  C(0,0,.13,.042,.26,iron);C(0,0,.36,.021,.22,alu)
  ring(0,0,.46,.036,.018,.03,steel);ring(0,0,.01,.05,.03,.03,steel)
 },
 magnetron:()=>{
  B(0,0,.13,.34,.26,.24,steel,.012);B(0,-.15,.13,.24,.05,.15,alu,.005)
  for(let j=0;j<6;j++)B(-.1+j*.04,0,.27,.012,.2,.05,alu)
  C(.12,.05,.3,.03,.08,ceramic)
 },
 cableReel:()=>{
  for(const s of both)ring(0,0,.05+s*.045+.04,.23,.05,.014,steel)
  for(let j=0;j<4;j++)ring(0,0,.055+j*.017,.18,.07,.016,dark)
 },
 cryoStack:()=>{
  // Plates of the electrolyser between two bolted end frames.
  for(let j=0;j<13;j++)B((j-6)*.026,0,.15,.02,.22,.22,j%2?steel:ceramic)
  for(const s of both)B(s*.185,0,.15,.03,.28,.28,iron,.012)
  for(const a of both)for(const b of both)R([-.22,a*.118,.15+b*.118],[.22,a*.118,.15+b*.118],.01,alu)
 },
 cryoCold:()=>{
  C(0,0,.17,.12,.3,steel,20);ring(0,0,.06,.135,.12,.02,iron);ring(0,0,.29,.135,.12,.02,iron)
  C(.03,0,.35,.026,.08,alu);C(-.05,.03,.35,.018,.1,copper)
  group([.19,0,0],0,()=>motor(false))
 },
 cryoTank:()=>{
  ring(0,0,.02,.17,.155,.3,ceramic);ring(0,0,.05,.178,.17,.02,steel);ring(0,0,.27,.178,.17,.02,steel)
  group([.25,0,0],0,valve)
 },
 cryoLine:()=>{
  for(const s of both)for(const z of [.04,.12]){R([-.24,s*.045,z],[.24,s*.045,z],.034,ceramic);R([-.26,s*.045,z],[.26,s*.045,z],.014,steel)}
  for(const x of [-.14,.14])B(x,0,.08,.02,.2,.19,dark,.006)
 },
 padLamp:()=>{
  B(0,0,.01,.18,.16,.02,steel,.01);B(0,0,.13,.035,.05,.24,alu)
  B(0,0,.29,.1,.2,.11,dark,.014);B(.052,0,.29,.006,.17,.08,'f2f2ea',.004)
  B(.01,0,.352,.15,.22,.014,iron)
 },
 homeAir:()=>{
  // Rack with two sorbent beds, a water still and its fan.
  B(0,0,.015,.44,.3,.03,iron);for(const s of both)B(s*.205,0,.21,.025,.28,.38,alu,.004)
  B(0,0,.4,.44,.3,.02,iron)
  for(const s of both)C(s*.09,.02,.13,.065,.18,ceramic,18);C(0,.02,.31,.075,.12,steel,18)
  R([-.09,.02,.22],[0,.02,.27],.012,copper);R([.09,.02,.22],[0,.02,.27],.012,copper)
  ring(.13,-.1,.31,.05,.03,.04,dark)
 },
 homeFit:()=>{
  // Flat-packed bunk, table leaf and drawers.
  B(0,0,.03,.5,.28,.05,'dcdcd8',.012);B(0,0,.085,.5,.28,.04,alu,.006)
  for(let j=0;j<3;j++){B(-.12,0,.16+j*.085,.22,.27,.075,'dcdddb',.006);B(-.12,-.138,.16+j*.085,.08,.008,.012,dark)}
  B(.14,0,.24,.18,.26,.25,'dcdcd8',.02);for(const z of [.18,.3])B(.14,0,z,.186,.266,.016,dark)
 },
 homePort:()=>{
  // Oval hatch in its frame, with the bayonet ring of the suit.
  B(0,.03,.25,.4,.05,.5,iron,.02);ring(0,0,.05,.12,.09,.03,steel)
  B(0,-.005,.28,.27,.03,.38,'dcdddb',.09)
  for(const s of both)for(const z of [.16,.4])B(s*.155,-.012,z,.05,.03,.04,steel,.006)
  R([-.06,-.04,.27],[.06,-.04,.27],.01,dark)
 },
 homeCool:()=>{
  for(let j=0;j<4;j++)B(0,(j-1.5)*.045,.22,.46,.012,.36,'dcdddb',.004)
  for(const s of both)R([s*.2,-.1,.06],[s*.2,.1,.06],.016,steel)
  B(0,0,.02,.5,.24,.04,iron,.006);group([.14,-.16,0],0,valve)
 },
 cabGlass:()=>{
  // Tapered pane of the cab in its frame, packed upright.
  group([0,0,0],0,()=>{
   B(0,.03,.02,.5,.16,.04,iron,.006)
   for(const s of both)B(s*.215,0,.26,.035,.05,.46,steel,.008)
   for(const z of [.055,.475])B(0,0,z,.46,.05,.035,steel,.008)
   B(0,.012,.265,.4,.012,.39,'1d3b46',.004);B(0,-.012,.265,.4,.008,.39,'2b5561',.004)
   for(let i=0;i<5;i++)for(const z of [.055,.475])C((i-2)*.09,-.027,z,.006,.006,dark,8)
  })
 },
 nukeCore:()=>{
  // Fuel block with its heat pipes, inside a third of the reflector.
  C(0,0,.17,.12,.3,dark,24,.01)
  for(let j=0;j<6;j++)group(origin,j*pi/3,()=>C(.075,0,.36,.014,.1,copper,10))
  C(0,0,.35,.014,.1,copper,10)
  lathe([[.03,.135],[.03,.21],[.31,.21],[.31,.135],[.03,.135]],alu,20,.5,pi*1.25)
  for(const z of [.05,.29])ring(0,0,z,.218,.205,.02,iron,32)
  B(0,0,.01,.46,.46,.02,steel,.05)
 },
 nukeShield:()=>{
  // Three rings of the cone: tungsten faces, lithium hydride in steel cans.
  for(let j=0;j<3;j++){
   lathe([[.02+j*.12,0],[.02+j*.12,.235-j*.035],[.1+j*.12,.212-j*.035],[.1+j*.12,0]],white,32)
   C(0,0,.11+j*.12,.215-j*.035,.018,iron,32)
  }
  for(const s of both)R([s*.05,0,.36],[s*.05,0,.41],.01,steel);R([-.05,0,.41],[.05,0,.41],.01,steel)
 },
 nukeConvert:()=>{
  // Two opposed pistons share one hot end.
  for(const s of both)group([s*.13,0,.14],0,()=>tilt(origin,0,()=>{
   R([-.11,0,0],[.11,0,0],.095,alu,24);R([s*.11,0,0],[s*.15,0,0],.07,iron,24)
   for(const x of [-.07,0,.07])R([x-.006,0,0],[x+.006,0,0],.105,steel,24)
  }))
  R([-.03,0,.14],[.03,0,.14],.115,copper,24);C(0,0,.28,.03,.1,copper,14)
  for(const s of both)B(s*.15,0,.025,.05,.2,.05,iron,.006)
 },
 nukePanel:()=>{
  // The scissor of three leaves, nearly shut.
  for(let j=0;j<3;j++)tilt([0,(j-1)*.09,.25],(j%2?-1:1)*.1,()=>{
   B(0,0,0,.56,.012,.44,white,.004)
   for(let i=-3;i<=3;i++)B(i*.075,-.008,0,.012,.008,.42,alu)
   for(const z of both)R([-.29,0,z*.215],[.29,0,z*.215],.012,steel,10)
  })
 },
 nukeControl:()=>{heatSink(iron,11);group([0,.12,0],0,harness);for(const s of both)C(s*.07,-.11,.12,.022,.07,ceramic,14)},
 nukeCable:()=>{
  for(const s of both)ring(0,0,.05+s*.045+.04,.27,.06,.014,alu,36)
  for(let j=0;j<4;j++)ring(0,0,.055+j*.017,.24,.1,.016,orange,36)
  C(0,0,.09,.06,.14,steel,20)
 },
 nukeBox:()=>{
  B(0,0,.2,.5,.3,.34,white,.02);B(0,-.153,.2,.42,.008,.27,alu,.01)
  for(let j=-2;j<=2;j++)B(j*.07,0,.385,.02,.27,.05,iron)
  for(const s of both)C(s*.17,-.19,.1,.028,.05,ceramic,14)
  for(const s of both)B(s*.19,0,.015,.05,.34,.03,steel)
 },
 fusionCoil:()=>{
  // One pancake of tape in its steel case, on edge in a cradle.
  tilt([0,0,.31],pi/2,()=>{ring(0,0,-.05,.28,.15,.1,steel,48);for(const s of both)ring(0,0,s*.056-.004,.26,.17,.008,copper,48)
   for(let j=0;j<12;j++){const a=j*pi/6;C(.27*Math.cos(a),.27*Math.sin(a),0,.012,.13,iron,8)}})
  for(const s of both){B(s*.2,0,.025,.08,.24,.05,iron,.006);C(s*.06,-.09,.61,.016,.06,copper,12)}
 },
 fusionVessel:()=>{
  // Quartz-lined tube with flanges and side ports.
  R([-.26,0,.22],[.26,0,.22],.15,ceramic,40)
  for(const x of [-.27,-.09,.09,.27])R([x-.012,0,.22],[x+.012,0,.22],.19,steel,40)
  for(const s of both){R([s*.18,0,.22],[s*.18,-.22,.22],.04,steel,20);R([s*.18,-.22,.22],[s*.18,-.235,.22],.06,iron,20);B(s*.2,0,.03,.05,.26,.06,iron,.006)}
 },
 fusionRadio:()=>{
  B(0,0,.24,.54,.3,.44,white,.02)
  for(const s of both){B(s*.13,-.156,.24,.22,.01,.36,alu,.008);for(let j=0;j<6;j++)B(s*.13,-.163,.12+j*.03,.17,.006,.012,dark)}
  R([-.12,.02,.47],[-.12,.02,.53],.05,copper,24);R([.12,.02,.47],[.12,.02,.53],.05,copper,24)
  for(const s of both)B(s*.2,0,.012,.05,.32,.024,steel)
 },
 fusionBank:()=>{
  B(0,0,.03,.56,.34,.05,iron,.01)
  for(let i=0;i<4;i++)for(const s of both){B((i-1.5)*.13,s*.08,.2,.115,.145,.28,alu,.008);C((i-1.5)*.13,s*.08,.355,.012,.03,copper,10)}
  for(const s of both)B(0,s*.08,.372,.44,.018,.008,copper)
 },
 millOven:()=>{
  // Insulated tube with a hopper mouth and heat pipes through it.
  R([-.25,0,.25],[.25,0,.25],.18,alu,36);for(const s of both)R([s*.24,0,.25],[s*.27,0,.25],.2,iron,36)
  for(let j=0;j<7;j++){const a=j?j*pi/3:0,r=j?.09:0;R([.26,r*Math.cos(a),.25+r*Math.sin(a)],[.32,r*Math.cos(a),.25+r*Math.sin(a)],.018,copper,12)}
  lathe([[.4,.06],[.52,.13],[.52,.12],[.4,.05]],steel,28)
  for(const s of both)B(s*.17,0,.04,.05,.3,.08,iron,.006)
 },
 heliumBottle:()=>{
  for(const s of both){C(s*.12,0,.24,.085,.36,s<0?alu:steel,28,.03);C(s*.12,0,.45,.03,.07,iron,16);ring(s*.12,0,.4,.088,.078,.02,s<0?orange:copper,28)}
  B(0,0,.03,.46,.22,.05,iron,.01);B(0,.09,.3,.42,.012,.04,steel)
 },
 nukeFrame:()=>{
  for(const s of both)for(const z of [.05,.3])R([-.28,s*.1,z],[.28,s*.1,z],.014,alu,10)
  for(const s of both)for(let j=-2;j<2;j++)R([j*.14,s*.1,j%2?.05:.3],[j*.14+.14,s*.1,j%2?.3:.05],.009,steel,8)
  for(const x of [-.28,0,.28])for(const s of both)R([x,s*.1,.05],[x,s*.1,.3],.012,alu,10)
  for(const x of [-.28,.28])for(const z of [.05,.3])R([x,-.1,z],[x,.1,z],.012,alu,10)
 },
 portRadar:()=>{
  C(0,0,.06,.07,.12,alu,18);C(0,0,.13,.09,.03,dark,18)
  B(0,0,.22,.5,.02,.13,'dcdddb');for(const z of [.155,.285])B(0,-.012,z,.52,.03,.014,iron)
  R([0,-.14,.2],[0,0,.15],.01,steel);B(0,-.15,.21,.08,.03,.03,dark)
 },
 earthArray:()=>hangingPanel(true),
 earthFeet:()=>{
  B(0,0,.01,.42,.42,.02,steel)
  for(let i=0;i<4;i++)group(origin,pi*i/2,()=>B(0,.21,.13,.42,.012,.24,iron))
  for(const s of both)B(0,s*.175,.26,.53,.039,.034,alu)
 },
 earthMast:()=>{
  for(let i=0;i<3;i++)ring(0,0,i*.13,.12-.016*i,.108-.016*i,.225,i%2?steel:iron)
 },
 earthWing:()=>{
  for(const s of both)B(0,0,.054*s,.66,.036,.026,steel)
  for(let i=-3;i<3;i++)R([.1*i,0,.05*(-1)**i],[.1*(i+1),0,-.05*(-1)**i],.009,iron)
 },
 earthHub:()=>{
  ring(0,0,.03,.14,.1,.04,steel)
  ring(0,0,0,.15,.12,.03,iron)
  group([.16,0,.046],0,()=>gearBlank(16,.036,.023))
  C(.16,0,0,.032,.09,orange)
 },
 parts:cargo,
 core:()=>{
  B(0,0,.14,.42,.345,.28,steel,.026,.012)
  B(0,0,.192,.425,.35,.084,blue,.026)
  for(const s of both){
   B(s*.14,0,.151,.039,.358,.302,iron,.008)
   C(s*.067,0,.302,.047,.044,alloy)
   C(s*.067,0,.331,.028,.025,s===1?gold:dark,8)
  }
 },
 spares:maintenanceCartridge,
 anode:furnaceLead,
 nozzle:()=>tilt(origin,pi,platinumNozzle),
 crucible:vapourCrucible,
 dopant:()=>{for(let i=-1;i<=1;i++)group([.092*i,0,0],0,()=>ampoule(blue))},
 controller:()=>{
  heatSink(blue,5)
  for(const s of both)group([.166*s,0,0],0,()=>gearBlank(16,.047,.052))
 },
 harness,bearing,chip,
 sensor:()=>{
  C(0,0,.041,.065,.082,iron,24,.007)
  C(0,0,.085,.072,.013,steel,24)
  ring(0,0,.091,.061,.045,.008,gold)
  for(let i=0;i<16;i++)group(origin,pi*i/8,()=>B(.053,0,.1,.013,.006,.003,dark))
  C(0,0,.11,.021,.04,steel)
  B(0,-.07,.039,.071,.039,.039,orange,.006)
 },
 cameraKit:()=>group(origin,-1.21,navPair),
 cathode:()=>ampoule(copper),
 lubricant:()=>{
  C(0,0,.037,.051,.074,steel,20,.006)
  ring(0,0,.071,.051,.043,.024,alu)
  C(0,0,.087,.043,.013,'34373b',24)
  group([.096,.042,0],0,()=>C(0,0,.012,.052,.024,iron,20,.002))
 },
 seal:()=>{
  for(let i=0;i<3;i++)ring(0,.018*i,.012*i,.087,.069,.012,i===1?ceramic:dark)
 },
 lining:()=>{
  lathe([[0,0],[0,.093],[.018,.114],[.18,.127],[.18,.098],[.025,.085],[.025,0]],ceramic,24)
  ring(0,0,.136,.132,.123,.018,white)
 },
 electrode:()=>{
  for(const s of both)group([.072*s,0,0],0,furnaceLead)
  B(0,0,.141,.248,.108,.07,steel,.009)
 },
 finishKit:()=>{
  group([-.055,0,0],0,()=>ampoule(orange))
  group([.055,0,0],0,()=>ampoule(white))
  B(0,0,.015,.207,.105,.03,iron,.014)
 },
 pack:compactPack,
 driver:()=>heatSink(copper,9),
 tester:magnetTester,
 ferrite:()=>{
  for(const [x,y] of [[-.042,0],[.042,0],[0,.073]])ring(x,y,0,.04,.022,.024,iron)
 },
 contactKit:contacts,
 inverterKit:()=>{
  heatSink(iron,15)
  B(0,.111,.063,.227,.073,.126,white,.006)
  for(let j=-2;j<=2;j++)C(.042*j,.111,.14,.018,.04,blue,12,.003)
 },
 surveyPack:surveyOven,rockClaw,launchBrace,
 earthCooler:condenser,
 earthSeam:()=>{
  B(0,0,.04,.322,.114,.08,steel,.012,.004)
  B(0,-.014,.012,.337,.143,.023,iron,.008)
  C(0,0,.137,.046,.124,blue)
  C(0,0,.214,.036,.057,ceramic)
  pipe([[.104,0,.07],[.104,0,.154],[.044,0,.154]],.021,copper)
 },
 earthWindow:()=>group(origin,-1.85,()=>{pressureWindow(false);pressureWindow(true)}),
 earthN2:()=>cylinder(iron,.821),
 earthPatch:()=>{
  B(0,0,.005,.207,.19,.01,white,.015)
  B(0,0,.012,.183,.158,.01,'cab790',.031)
  for(const i of both)B(i*.081,0,.018,.012,.116,.003,'7b6651')
 },
 processor:()=>electronicTin(true),
 precision:()=>electronicTin(false)
}

// Broken slag, ice, returns and screened grains have no separate meshes.
// Deterministic facets keep their appearance independent of the world seed.
function fragments(palette,radius,n){
 for(let j=0;j<n;j++){
  const a=j*2.4,d=.19*Math.sqrt(j/n),r=radius*(.84+.16*Math.cos(j*3))
  const p=[d*Math.cos(a),d*Math.sin(a),0]
  group(p,a,()=>{
   const ring=(z,k,x)=>Array.from({length:6},(_,i)=>
    [x+r*k*Math.cos(i*pi/3),r*.84*k*Math.sin(i*pi/3),z])
   const h=r*(1.2+.4*Math.sin(j*7))
   loft([ring(0,.83,0),ring(h*.52,1,0),ring(h,.58,.31*r)],palette[j%palette.length])
  })
 }
}
function sinterFeed(){
 const sand='9c8c7b'
 ring(0,0,0,.22,.208,.105,alloy)
 C(0,0,.019,.217,.038,iron,24)
 lathe([[.036,.208],[.104,.208],[.16,.123],[.184,.053],[.19,0]],sand,28)
 for(let i=0;i<31;i++){
  const a=2.4*i,d=Math.sqrt(i/31)*.196
  C(d*Math.cos(a),d*Math.sin(a),.186-d*d*2,.012,.015,i%2?ceramic:sand,6)
 }
}
function sheetStack(col,n){
 for(let i=0;i<n;i++)group([0,i*.019,i*.007],i*.085,()=>{
  B(0,0,.0035,.406,.272,.007,col,.004)
  B(0,-.135,.003,.398,.003,.006,col===glass?'417aaa':iron)
 })
}
function wirePair(){
 for(const s of both){
  cord(s*.099,0,0,.091,alu,7)
  for(let i=-1;i<=1;i++)group([s*.096+.037*i,-.117,0],0,wirePedestal,1.72)
 }
}
function returns(){
 for(let j=0;j<11;j++){
  const a=2.4*j,d=.074*Math.sqrt(j/11)
  group([d*Math.cos(a),d*Math.sin(a),.008],a,()=>tilt(origin,pi/2,()=>{
   lathe([[-.005,.011],[-.005,.015],[.005,.015],[.005,.011],[-.005,.011]],steel,14,0,1.65*pi)
   R([.006,-.012,0],[.034,-.016,0],.002,alloy)
  }))
 }
}
function tieBundle(){
 for(const y of [-.047,0,.047])R([-.231,y,.021],[.231,y,.021],.021,steel,16)
 for(const s of both){
  B(.131*s,0,.021,.023,.146,.048,iron,.004)
  B(.131*s,0,.047,.023,.061,.005,alloy)
 }
}
function molten(){
 // Melt in its bath before casting. The exposed charge is the Fe–Si
 // material used for the pour, without a powered emitter in the catalogue.
 ring(0,0,0,.194,.184,.218,'958676')
 C(0,0,.091,.184,.182,ingotColor.toString(16),32)
 for(const z of [.03,.171])ring(0,0,z,.205,.194,.028,alloy)
}
function rackFace(type){
 tray(type)
 // C uses the same number of sockets as B. Include the actual additional
 // BaO kit in front, since the cathode layer is too thin to see at scale.
 if(type==='C')group([.296,-.176,-controllers.C.height/2],0,cargoDraw.cathode,1.5)
}
function rack(type){
 rackFace(type)
 for(let i=0;i<controllers[type].units;i++)group(socketAt(type,i),0,valve)
}
const racks=Object.fromEntries(Object.entries(rackIds).map(([type,key])=>['metal:'+key,type]))
// Keep all valves instanced in the renderer, just as on the world rack.
export function materialGroup(key,material){
 const type=racks[key]
 if(!type)return null
 const o=new T.Group(),parts=new T.InstancedMesh(pack(valve),material,controllers[type].units)
 populateSockets(parts,type)
 o.add(new T.Mesh(pack(()=>rackFace(type)),material),parts)
 return o
}

// Where the bench hides different internals in the same tray, lay the
// distinguishing subassembly in front at the foot of its corresponding tray.
function cores(local,tubes){
 memory()
 if(local)group([-.186,-.189,-.19],pi/2,coreStrip,.65)
 else group([-.187,-.188,-.19],0,cargoDraw.ferrite)
 for(const x of [.027,.14,.253])group([x,-.19,-.19],0,
  tubes?()=>group([0,0,.046],0,valve,3.5):chip)
}
function coreStrip(){
 for(let i=0;i<3;i++)B(0,.004*i,.003+i*.006,.193,.054,.006,i===1?iron:steel)
}
function installedRelay(){
 relay()
 group([-.171,-.064,.047],0,relayArm)
}
function blade(){
 // View the replaceable cutter and its seat from the toothed side.
 group(origin,-.31,()=>tilt(origin,.52,()=>{
  blank('blade')
  group([0,.075,.149],-pi/2,()=>bucketTeeth(.58))
 }))
}
function spentMold(){
 die()
 // Scorched fragments remaining in the cavity after knocking the bar out.
 B(.232,-.146,.15,.186,.101,.006,'574439')
 for(let j=-2;j<=2;j++){
  const h=.045+.026*Math.cos(6*j)
  group([.232+j*.034,-.147,.153],j*.35,()=>{
   C(0,0,h/2,.021,h,j%2?'b4a79a':'71523b',5,.006)
   C(0,0,h,.014,.007,'574439',5)
  })
 }
}
function darkPanes(){
 // Basalt glass has a dark face. Spread the sheets to reveal the separate
 // ground edges under the same lighting as the clear stock.
 group(origin,-.35,()=>tilt(origin,.5,()=>{
  for(let i=0;i<3;i++)group([.032*i,.048*i,.011*i],0,()=>{
   B(0,0,0,.35,.228,.011,basalt,.008,.003)
   for(const s of both){
    B(0,.112*s,0,.339,.005,.011,'bf9b76')
    B(.173*s,0,0,.005,.213,.011,'9c8c7b')
   }
  })
 }))
}
const stockDraw={
 sailPV:()=>hangingPanel(false),
 lvdtChip:()=>{pickup();group([0,-.164,-.102],0,chip,1.5)},
 lvdtTube:()=>{
  pickup()
  for(let i=-3;i<=3;i++)group([.065*i,-.15,-.076],0,valve,2)
 },
 lvdtMag:()=>{
  pickup()
  group([-.116,-.166,-.102],0,chip,1.5)
  group([.08,-.15,-.102],0,()=>{stator();winding()},.53)
 },
 relayFe:installedRelay,
 relayEarth:()=>{
  installedRelay()
  group([0,-.22,-.098],pi/2,contacts,2.6)
 },
 inverter:()=>{
  regulator()
  group([0,-.25,-.123],0,cargoDraw.inverterKit)
 },
 rotary:()=>{
  regulator()
  for(const s of both)group([s*.126,-.25,-.025],0,()=>motor(false))
 },
 rackCore:()=>cores(false,false),rackCoreTube:()=>cores(false,true),
 rackCoreFe:()=>cores(true,false),rackCoreFeTube:()=>cores(true,true),
 laminations:()=>withDetail(stator),
 winding,motor:()=>motor(false),motorSlide:()=>motor(true),
 hardware:()=>{
  blank('link')
  for(const s of both)group([s*.157,-.092,0],0,bolt,.82)
  const spring=i=>[-.091+i*.002,.034*Math.cos(i*pi/6)-.09,.034*Math.sin(i*pi/6)+.038]
  for(let i=0;i<90;i++)R(spring(i),spring(i+1),.004,alloy,6)
 },
 insulators:()=>{
  for(let i=-1;i<=1;i++)group([.071*i,0,0],0,()=>{
   ring(0,0,0,.015,.007,.094,basalt)
   for(const z of [.019,.04,.061,.082])ring(0,0,z,.033,.012,.009,'8c6c4b')
  })
 },
 triode:valve,gears:reducer,
 rackStandard:()=>rack('standard'),rackB:()=>rack('B'),rackC:()=>rack('C'),
 lowSi:()=>{
  for(const s of both)B(0,s*.043,.036,.256,.082,.072,steel,.008,.004)
 },
 coreStrip,
 iron:molten,
 aluminium:()=>{
  for(const s of both)B(0,s*.059,.033,.232,.115,.066,alu,.016,.009)
  B(0,0,.099,.232,.115,.066,alu,.016,.009)
 },
 titanium:()=>{
  for(const [x,y] of [[-.056,0],[.056,0],[0,.099]])C(x,y,.056,.054,.112,alloy,18,.008)
 },
 ingot:()=>B(0,0,0,...ingotSize,ingotColor.toString(16)),
 rod:tieBundle,
 wire:()=>cord(0,0,0,.115,alloy,9),
 plate:()=>sheetStack(steel,4),
 chips:returns,
 mold:die,
 cable:wirePair,
 link:()=>{for(const s of both)group([0,s*.072,0],0,()=>blank('link'))},
 frame:()=>blank('frame'),gear:()=>blank('gear'),
 rail:()=>railSection((z,w,h,c)=>B(0,0,z,.48,w,h,c),true),
 bolt,wedge:()=>blank('wedge'),
 radiator:()=>{
  for(let i=0;i<10;i++)group([0,-.05-i*.1,.004+i*.009],0,()=>radiatorLeaf(1))
 },
 shell:tankShell,tool:()=>blank('tool'),blade,
 glass:()=>sheetStack(glass,2),
 darkGlass:darkPanes,
 glassBlock:()=>B(0,0,0,.312,.186,.059,'578e9e',.016,.012),
 lens:()=>{
  lathe([[0,0],[0,.153],[.004,.157],[.024,.157],[.027,.153],[.033,.136],[.041,.083],[.044,0]],glass,40)
  ring(0,0,.01,.1571,.153,.012,'578e9e',40)
 },
 blank:()=>{
  B(0,0,0,.328,.328,.014,'31595d',.02,.003)
  for(const s of both)B(0,.159*s,0,.286,.011,.016,basalt)
 },
 residue:()=>fragments([basalt,glass,iron,'578e9e'],.062,18),
 fiber:()=>{reel();roller()},
 cloth:()=>swatch(fiber),
 shellWrap:()=>{
  lathe([[0,.163],[0,.168],[.266,.168],[.266,.163],[0,.163]],steel,28,0,pi*1.65)
  for(let i=0;i<14;i++)lathe([[i*.019,.168],[i*.019,.181],[i*.019+.018,.181],[i*.019+.018,.168]],
   i%3?fiber:ceramic,28,0,pi*1.65)
 },
 silicon:()=>fragments(['899797','5c687c','8a949d'],.098,6),
 dose:()=>{
  C(0,0,.036,.034,.072,blue,16,.005)
  C(0,0,.089,.022,.036,white,16)
  C(0,0,.032,.037,.017,gold,16)
 },
 raw:()=>withDetail(loadHeap),feed:sinterFeed,
 tailings:()=>fragments(['8d8277','736b66',ceramic],.034,65),
 slag:()=>fragments(['574439','736358',alloy],.09,9),
 spent:spentMold,
 ice:()=>fragments(['9dc6d8','bbced2','dae4df'],.095,8),
 oxygen:()=>cylinder(blue,.37),
 hydrogen:()=>cylinder(gold,.56),
 water:jug
}

export const materialLabels={
 'metal:raw':['Regolith','レゴリス'],
 'metal:ice':['Ice','氷'],
 'metal:water':['Water','水'],
 'metal:hydrogen':['Hydrogen','水素'],
 'metal:silicon':['Refined silicon','精製シリコン'],
 'metal:dose':['Loaded dopant','装填済みドーパント']
}
// Only externally indistinguishable parts share a picture. Changing the
// tooth contact or treatment never changes the visible dynamometer mesh.
export const materialAliases={
 'metal:gearsMixed':'metal:gears','metal:gearsCoated':'metal:gears','metal:gearsSolid':'metal:gears',
 'cargo:feed':'metal:feed','cargo:earthWater':'metal:water'
}
const drawings={}
for(const [prefix,group] of [['cargo:',cargoDraw],['metal:',stockDraw]]){
 for(const [key,fn] of Object.entries(group))drawings[prefix+key]=fn
}
export const materialKeys=[...Object.keys(drawings),...Object.keys(materialAliases)]
export function drawMaterial(key){
 drawings[materialAliases[key]||key]()
}
