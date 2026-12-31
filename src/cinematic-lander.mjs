// All fittings live in the existing barrel/door frames. In particular the
// split down the nose is a pair of returns, never a bridge between doors.
import {box as B,cyl as C,tilt,along,lathe,rod as R} from './mesh.mjs'
import {RADIUS,LINER,PANELS,facets,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'

const al='bdc4c8',ti='989491',steel='c3c5c1',seal='292622',brass='e8aa42'
const sides=[-1,1],origin=[0,0,0]

export function radiatorFrame(s){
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
   float jointMask=lineArea(lap,.004,footprint.x)*span;
   float tapeMask=lineArea(lap,.043,footprint.x)*span;
   float turned=lineArea(abs(lap)-.018,.007,footprint.x)*span;
   float headMask=diskArea(length(vec2(abs(lap)-.011,endDist.y-(white?.099:.046))),.006,pixel);
   vec3 stockTone=panelSample(vec2(floor((uv.x+chord)/bay),0.),seed);
   float bareSkin=1.-coating,trim=max(headMask,.59*tapeMask);
   vec3 enamel=white?vec3(.72,.75,.775):vec3(.736,.736,.704);
   vec3 face=mix(enamel*(1.+span*.083*stockTone.r),vec3(.51,.55,.57),trim);
   diffuseColor.rgb=mix(diffuseColor.rgb,face*(1.-.78*jointMask),bareSkin);
   metalnessFactor=mix(metalnessFactor,.91*trim,bareSkin);
   roughnessFactor=mix(roughnessFactor,mix(.344+.06*stockTone.g,.215,trim),bareSkin);
   vec3 slope=axisU*(.20*turned*sign(lap)+.009*stockTone.y*span)+axisV*.006*stockTone.z*span;
   normal=normalize(mix(normal,nonPerturbedNormal,.93*bareSkin)+bareSkin*slope);
   access*=1.-.51*jointMask;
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
