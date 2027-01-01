// All fittings live in the existing barrel/door frames. In particular the
// split down the nose is a pair of returns, never a bridge between doors.
import {box as B,cyl as C,tilt,along,lathe,rod as R} from './mesh.mjs'
import {RADIUS,LINER,PANELS,facets,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'

const al='bdc4c8',ti='989491',steel='c3c5c1',seal='292622',brass='e8aa42'
const sides=[-1,1],origin=[0,0,0]
const enamel='e4e7e9',handle='ffc12c',graphite='242d38'

// All dimensions here are visual assumptions in metres. The handhold
// stands off the skin on two insulated feet. A single grip never spans
// two panels, so a folded door can move with its own tie-downs.
function grip(x,length){
 for(const k of sides){
  const u=x+k*length/2
  B(u,0,1.49,.105,.102,.061,graphite,.017)
  R([u,0,1.514],[u-k*.046,0,1.59],.025,steel,8)
 }
 R([x-length/2+.033,0,1.59],[x+length/2-.033,0,1.59],.022,handle,10)
}

// The coolant service fitting seats between the longitudinal stiffeners.
// A dark gasket separates the machined flange from the cover.
function serviceCap(){
 C(0,0,1.478,.251,.059,seal,20)
 C(0,0,1.512,.235,.024,al,20)
 C(0,0,1.524,.173,.013,graphite,20)
 C(0,0,1.533,.148,.015,enamel,20)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  C(.201*Math.cos(a),.201*Math.sin(a),1.527,.019,.013,seal,6)
 }
 B(0,0,1.541,.204,.082,.012,graphite,.023)
 C(-.061,0,1.554,.031,.03,steel,8)
 B(.008,0,1.569,.175,.032,.028,handle,.009)
}

function accessLid(){
 B(0,0,1.479,.657,.36,.044,seal,.053)
 B(0,0,1.505,.621,.328,.021,al,.045)
 B(0,0,1.517,.576,.283,.013,enamel,.04)
 for(const k of sides){
  for(const j of sides)C(k*.251,j*.097,1.527,.014,.014,graphite,6)
  B(.206*k,0,1.529,.053,.109,.015,seal,.01)
  B(.206*k,0,1.54,.024,.074,.012,steel)
 }
 B(0,-.042,1.526,.23,.037,.006,'de511b')
}

export function radiatorFrame(s){
 tilt([-.97,0,0],-s*1.064,serviceCap)
 tilt([.30,0,0],-s*.989,accessLid)
 tilt(origin,-s*.352,()=>grip(-2.71,.834))
 tilt(origin,-s*2.086,()=>grip(-.979,.96))
 for(const [lo,hi,arc] of PANELS){
  const n=facets(arc),step=arc/n,x=(lo+hi)/2,w=hi-lo
  // Fold the rim over both skins. Keep the same facet count and angular
  // origin as the underlying radiator. The short notch clears the trunnion.
  along(origin,[1,0,0],()=>{
   const hoop=(profile,c)=>lathe(profile,c,n,-Math.PI/2,-s*arc)
   const a=lo+.024,b=hi-.023
   hoop([[a-.022,1.483],[a-.017,1.495],[a+.011,1.495],[a+.018,1.484]],al)
   hoop([[b-.019,1.477],[b-.014,1.487],[b+.014,1.487],[b+.019,1.477]],ti)
   for(const t of [lo+.045,hi-.045]){
    const r=LINER-.031
    hoop([[t+.019,r+.003],[t+.013,r-.008],[t-.014,r-.008],[t-.019,r+.003]],steel)
   }
  })
  for(const k of sides){
   tilt(origin,-s*(k<0?0:arc),()=>{
    const y=-k*s
    B(x,y*.018,1.455,w-.009,.035,.074,ti,.004)
    B(x,y*.031,1.489,w-.014,.048,.012,al)
    B(x,y*.043,1.417,w-.014,.037,.016,al)
    B(x,y*.067,1.476,w-.16,.013,.011,seal)
    for(const dx of [-1,1])C(x+dx*(w/2-.108),y*.03,1.498,.012,.009,steel,6)
   })
  }
  // The tubes on the inside sit on every third chord, starting at j=1.
  // Clamp each to the sheet. Stand the external battens on the next chord.
  for(let j=1;j<n;j+=3){
   tilt(origin,-s*j*step,()=>{
    B(x,0,LINER-.01,.04,.097,.013,ti)
    B(x,0,LINER-.023,.028,.052,.027,al,.007)
    for(const k of sides)C(x,k*.037,LINER-.019,.008,.009,steel,6)
   })
   if((j-1)%6||j+1>=n)continue
   tilt(origin,-s*(j+1)*step,()=>{
    B(x+.024,0,RADIUS-.006,w-.134,.044,.008,seal)
    B(x+.024,0,RADIUS+.001,w-.128,.026,.012,al,.003)
    for(const dx of [lo+.123,hi-.075])C(dx,0,RADIUS+.009,.008,.007,steel,6)
   })
  }
 }
 // Return the formed edge into the shell and bridge the inner hoop ribs
 // with bolted longitudinal flanges at either side of the tapered nose.
 for(const k of sides){
  const edge=(j,y,d)=>{
   const x=j*NOSE_LENGTH/12
   return [NOSE_BASE+x,s*y,k*(noseRadius(x)-d)]
  }
  for(let j=0;j<11;j++){
   R(edge(j,.032,.051),edge(j+1,.032,.051),.034,ti,6)
   R(edge(j,.078,.029),edge(j+1,.078,.029),.014,steel,6)
   R(edge(j,.025,-.004),edge(j+1,.025,-.004),.017,al,6)
   if(j%3===1)R(edge(j,.019,.05),edge(j,.002,.05),.015,brass,6)
  }
 }
}

// Clamp bands seat in the compressed seams of the insulated tank. Split
// the tensioners across the two sides, outside the paint and service lid.
export function barrelBands(){
 for(const s of sides){
  // Keep the two service latches below the hull number on the fixed
  // tank. Leave the coolant trunk at 1.29 rad unobstructed.
  tilt([-4.83,0,1.61],s*1.939,accessLid)
  tilt([0,0,1.61],s*1.062,()=>grip(-4.827,.69))
  // Stiffened skid edges flank the two belly access plates. Shoe contact
  // and the lower thrusters remain outside the .628 rad fixed keel.
  tilt([0,0,1.61],s*(Math.PI-.417),()=>{
   B(-1.83,0,1.479,2.92,.138,.037,seal,.022)
   B(-1.83,0,1.507,2.875,.093,.03,al,.013,.007)
   for(let j=0;j<=7;j++){
    const x=-3.157+.38*j
    B(x,0,1.522,.091,.141,.024,ti)
    C(x,0,1.536,.02,.022,steel,6)
   }
  })
 }
 tilt([0,0,1.61],Math.PI,()=>{
  for(const x of [-2.583,-1.073]){
   B(x,0,1.471,1.286,.893,.033,seal,.093)
   B(x,0,1.492,1.246,.849,.037,ti,.072,.01)
   B(x,0,1.511,1.156,.771,.016,graphite,.061)
   for(const k of sides){
    B(x+k*.279,0,1.521,.538,.732,.013,enamel,.035)
    for(const j of sides)C(x+k*.485,j*.308,1.53,.017,.013,steel,6)
    B(x+k*.406,0,1.531,.059,.136,.019,graphite,.011)
    B(x+k*.406,0,1.541,.027,.109,.016,handle)
   }
  }
 })
 along([0,0,1.61],[1,0,1.61],()=>{
  for(const x of [-7.123,-6.111,-5.215,-4.436]){
   lathe([[x-.021,1.47],[x-.019,1.49],[x+.019,1.49],[x+.021,1.47]],seal,40)
   lathe([[x-.015,1.487],[x-.009,1.498],[x+.009,1.498],[x+.015,1.487]],steel,40)
  }
 })
 for(const s of sides)tilt([0,0,1.61],s*3*Math.PI/10,()=>{
  for(const x of [-7.123,-6.111,-5.215,-4.436]){
   for(const k of sides){
    B(x,.077*k,1.506,.087,.069,.047,ti,.009)
    C(x,.077*k,1.534,.017,.015,steel,6)
   }
   R([x,-.084,1.515],[x,.084,1.515],.012,brass,8)
  }
 })
}

// Sheet UVs are arc length and axial distance in metres. A real hardware
// batten repeats every six chords. Place the narrower lap halfway between
// battens and filter the recessed seat and twelve-millimetre heads separately.
const skin=`
  bool radiator=valid&&kind==4.&&wh.x>2.65&&wh.y>.25&&(cloth>.5||white);
  if(radiator){
   float chord=wh.x/(wh.x>4.?${facets(PANELS[3][2])}.:wh.x>3.?${facets(PANELS[0][2])}.:${facets(PANELS[1][2])}.);
   float bay=6.*chord;
   float lap=(fract((uv.x+chord)/bay+.5)-.5)*bay;
   float span=1.-smoothstep(.08,.28,footprint.x);
   float jointMask=lineArea(lap,.009,footprint.x)*span;
   float tapeMask=lineArea(lap,.043,footprint.x)*span;
   float turned=lineArea(abs(lap)-.018,.007,footprint.x)*span;
   float headMask=diskArea(length(vec2(lap,endDist.y-(white?.099:.046))),.009,pixel);
   vec3 stockTone=panelSample(vec2(floor((uv.x+chord)/bay),0.),seed);
   // On the inner liner the copper pipe runs on chord 1, then every
   // third chord. On the outside the steel strips start on chord 2.
   // Reflect the blocked solid angle along the respective contact line.
   float stepLength=white?3.*chord:bay;
   float rib=(fract((uv.x-(white?chord:2.*chord))/stepLength+.5)-.5)*stepLength;
   float bed=lineArea(rib,.068,footprint.x)*span;
   float edgeSeal=lineArea(endDist.y-(white?.084:.022),.058,footprint.y);
   float seat=max(bed,edgeSeal);
   // The repeating washers sit just inboard of the two curved rails.
   vec2 seatUV=vec2((fract(uv.x/chord)-.5)*chord,endDist.y-(white?.127:.037));
   float washer=diskArea(length(seatUV),.015,pixel);
   float bolt=diskArea(length(seatUV),.009,pixel);
   float bareSkin=1.-coating,trim=max(headMask,.59*tapeMask);
   vec3 enamel=white?vec3(.72,.75,.775):vec3(.736,.736,.704);
   vec3 face=mix(enamel*(1.+span*.132*stockTone.r),vec3(.51,.55,.57),trim);
   face*=1.-.86*washer+.61*bolt;
   diffuseColor.rgb=mix(diffuseColor.rgb,face*(1.-.84*jointMask)*(1.-.24*seat),bareSkin);
   metalnessFactor=mix(metalnessFactor,.91*max(trim,bolt),bareSkin);
   roughnessFactor=mix(roughnessFactor,mix(.344+.06*stockTone.g,.215,max(trim,bolt)),bareSkin);
   vec3 slope=axisU*(.20*turned*sign(lap)+.009*stockTone.y*span)+axisV*.006*stockTone.z*span;
   normal=normalize(mix(normal,nonPerturbedNormal,.93*bareSkin)+bareSkin*slope);
   access*=(1.-.51*jointMask)*(1.-.43*seat);
  }
  // Framed gores have a folded titanium return. Keep the separation
  // narrow at inspection range and integrate it as the camera recedes.
  if(white&&valid&&kind==0.&&shortSide>.22&&vFinish.x==6.){
   float marginBand=lineArea(edge,.044,pixel);
   float turnedEdge=lineArea(edge,.017,pixel);
   float support=(1.-coating)*marginBand;
   diffuseColor.rgb*=1.-.26*support-.35*turnedEdge*(1.-coating);
   roughnessFactor=mix(roughnessFactor,.29,.56*support);
   metalnessFactor=mix(metalnessFactor,.47,.45*support);
   access*=1.-.38*support;
  }
`

export function landerFinish(sh){
 const source=sh.fragmentShader
 // The hull pass is emitted only for desktop cinematic hardware.
 if(!source.includes('lunarStockFinish('))return
 // The baked visibility and projection coordinates belong to the real
 // chords. Smooth only the lighting normals on the two curved skins.
 sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>',`$&
  if((finish.x==42.||finish.x==38.)&&abs(normal.x)<.001){
   float r=length(position.yz);
   float face=sign(dot(position.yz,normal.yz));
   if(abs(r-(finish.x==42.?${RADIUS-.008}:${LINER}))<.0001&&abs(face)>.5)
    objectNormal=vec3(0.,position.yz*(face/r));
  }`)
 sh.fragmentShader=source
  .replace('float photoMask=step(31.5,vFinish.x)*.76;','float photoMask=step(42.5,vFinish.x)*.38;')
  .replace('bool panelFace=(plate||blast||rigid)&&!loop','bool panelFace=(plate||blast||rigid)&&!loop&&kind!=4.&&!(white&&kind==0.)')
  .replace('bool neutral=white||',skin+'bool neutral=(!radiator&&white)||')
  .replace('cloth>.5?.48:.102','cloth>.5?.134:.102')
  .replace('1.14*level-1.42*length(crease),-.54','.33*level-.62*length(crease),-.115')
  .replace('.53*level-.216*dent,-.30','.18*level-.038*dent,-.07')
  .replace('(valid?.199:.025)*cushion','(valid?.049:.025)*cushion')
  .replace('.18*wash-.113*dot(cushion,cushion)','.052*wash-.028*dot(cushion,cushion)')
  .replace('slopes*=foil>.5?.58:woven?.73:.35;', 'slopes*=foil>.5?.58:woven?.19:.26;')
  .replace('clean*(a.z-mean)*.81','clean*(a.z-mean)*(woven?.19:.49)')
  .replace('pigment*=mix(1.,detailS,clean);','pigment*=mix(1.,detailS,clean*(woven||id==6.?.16:.67));')
}
