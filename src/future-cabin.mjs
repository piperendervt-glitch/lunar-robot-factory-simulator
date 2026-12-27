// All fittings are in the frame mesh, with the same depth and shadow
// passes as their supports. The observer looks along +X, screen right -Y.
import {box as B,cyl as C,along,sheet,lathe} from './mesh.mjs'
import {both,cable,steel,alloy,dark,seal,white} from './heavy-geometry.mjs'

// These are exporter keys. The mill's original colours are restored in
// the packed vertex buffer before any shading or weathering.
export const fascia='8a949b',headrest='737678'

// Captive socket screw and cup washer. The socket is dark oxidised steel.
function screw(x,y,z){
 along([x,y,z],[x-.01,y,z],()=>{
  C(0,0,.0008,.012,.002,seal,10)
  C(0,0,.0025,.010,.002,alloy,10)
  lathe([[.003,.0075],[.006,.0075],[.007,.0065],[.007,.0035],[.005,.0035]],steel,6)
  C(0,0,.004,.0036,.002,seal,6)
 })
}

// The lettering is cut into short strips on the same stock as the
// substrate. Cap height 42 mm, stroke 7.6 mm, tracking 10 mm.
const glyph={
 P:[[0,0,0,4,2,4,3,3,2,2,0,2]],
 L:[[0,4,0,0,3,0]],
 D:[[0,0,2,0,3,1,3,3,2,4,0,4,0,0]],
 C:[[3,0,1,0,0,1,0,3,1,4,3,4]],
 A:[[0,0,0,3,1,4,2,4,3,3,3,0],[0,2,3,2]],
 U:[[0,4,0,1,1,0,2,0,3,1,3,4]],
 X:[[0,4,3,0],[0,0,3,4]]
}
export const coverCentres=[[.306,'DC'],[-.379,'AUX']]
function legend(x,y,z,word,scale=1,ground='242d38',ink=white){
 const step=.0086*scale,half=.0038*scale,pitch=.044*scale
 B(x-.001,y,z,.0025,word.length*pitch+.02*scale,.059*scale,ground)
 for(let k=0;k<word.length;k++)for(const path of glyph[word[k]]){
  const a=y+(word.length*.5-k-.5)*pitch
  for(let j=2;j<path.length;j+=2){
   const dx=path[j]-path[j-2],dy=path[j+1]-path[j-1],r=half/Math.hypot(dx,dy)
   sheet(both.map(s=>both.map(t=>[
    x-.003,a-(path[s<0?j-2:j]-1.5)*step-r*(s*dx-t*dy),
    z+(path[s<0?j-1:j+1]-2)*step+r*(s*dy+t*dx)
   ])),ink)
  }
 }
}

export function switchgear(){
 for(const [y,word] of coverCentres){
  // 3 mm gasket visible around each removable access cover.
  B(1.137,y,1.023,.004,.338,.28,seal,.018)
  B(1.132,y,1.023,.007,.332,.274,fascia,.015,.002)
  for(const u of both)for(const v of both)screw(1.1285,y+.145*u,1.023+.117*v)
  legend(1.1285,y,1.102,word)
  // Two knuckles with a continuous hinge pin under the folded lip.
  for(const d of both){
   const a=y+.092*d
   B(1.128,a,.886,.008,.053,.032,dark,.002)
   along([1.125,a-.034,.884],[1.125,a+.034,.884],h=>{
    C(0,0,h/2,.005,h,steel,8)
    C(0,0,h/2,.008,.051,alloy,8)
   })
  }
 }
 // Three sheathed leads run from the underside of the brow to a gland
 // between the covers. Keep out of the steering-column bearing.
 for(let k=-1;k<=1;k++){
  const y=.018*k
  cable([[1.106,.143+y,1.239],[1.106,.143+y,1.193],
   [1.098,.108+y,1.148],[1.095,.045+y,1.118],[1.096,.013+y,1.076],
   [1.097,.013+y,.981],[1.107,.013+y,.937],[1.134,.013+y,.926]],.007,k===0?dark:seal)
 }
 B(1.129,.013,.926,.022,.086,.054,dark,.005,.004)
 for(const [x,y,z] of [[1.106,.143,1.208],[1.096,.013,1.038],[1.097,.013,.985]]){
  B(x-.009,y,z,.006,.075,.014,alloy,.002)
  for(const d of both)B((1.14+x)/2,.034*d+y,z,1.14-x+.014,.008,.014,steel)
 }
 for(const d of both){
  for(const y of [.21,.54])for(const t of both)screw(1.008,y*d,1.297+t*.033)
  for(let i=0;i<6;i++){
   const y=(.256+.047*i)*d
   along([1.008,y,1.297],[.993,y,1.297],()=>{
    C(0,0,.002,.019,.005,steel,8)
    C(0,0,.006,.016,.004,alloy,6)
   })
  }
 }
}

export function upholstery(){
 // Two rows of lockstitch on the rear facing and keeper plates on
 // the shoulder tube. Stitches sit in the shadow of a folded binding.
 for(const d of both){
  const z=1.097+.026*d
  B(-.592,0,z,.002,.382,.007,'565754')
  for(let j=-19;j<=19;j++){
   const y=.0095*j
   sheet([[[-.5935,y-.003,z-.0016],[-.5935,y-.003,z+.0016]],
    [[-.594,y+.003,z-.0012],[-.594,y+.003,z+.002]]],'c6bfae')
  }
  const y=.288*d
  B(-.577,y,1.063,.006,.052,.034,steel,.004,.002)
  screw(-.58,y,1.063)
 }
 // A removable pad. Both ends of the pull tape turn around small pins
 // inside the two stitched borders, leaving a shallow loop for a glove.
 const y=.103,z=1.097
 for(const side of both){
  const v=y+.053*side
  B(-.594,v,z,.007,.012,.034,dark,.002)
  C(-.598,v,z,.004,.038,alloy,8)
 }
 const fold=[[-.592,-.048],[-.600,-.056],[-.606,-.041],
  [-.606,.041],[-.600,.056],[-.592,.048]]
 sheet(fold.map(([x,u])=>both.map(d=>[x,y+u,z+.014*d])),'565754')
 legend(-.606,y,z,'PULL',.37,'c6bfae',seal)
}

// Only the ensemble of instrument covers and the upholstered head rests
// bypass the large, oxidised foundry scan. Use the existing tangent frame
// and explicit gradients so all four effects stay fixed to the car.
export const cabinFinish=layer=>`
 if(id==25.||id==26.){
  float dustC=vExposure.z*uEnable.y;
  float roughC=vSurf.y;
  float scuffC=0.;
  vec3 paintC=basePaint.rgb;
  vec2 slopeC=vec2(0.);
  if(id==25.){
   // The clear finish over the spun aluminium is fine orange peel.
   // Sample only the random micrograin, not the coarse cell network.
   vec2 peel=vec2(textureGrad(uMicro,metres*2.,mx*2.,my*2.).b,
                  textureGrad(uMicro,metres*2.+.37,mx*2.,my*2.).b)-.5;
   slopeC=.09*peel;
   roughC+=.08*peel.y;
   if(faceS.x<-.65){
    vec2 p=stockPoint.yz-vec2(stockPoint.y>-.0365?${coverCentres[0][0]}:${coverCentres[1][0]},1.023);
    vec2 gap=abs(p)-vec2(.166,.137);
    float sealC=abs(max(gap.x,gap.y));
    float headC=length(abs(p)-vec2(.145,.117));
    float lip=1.-smoothstep(.003,.024,min(sealC,abs(headC-.012)));
    float corner=1.-smoothstep(.015,.07,headC);
    float rub=0.;
    if(stockReady){
     // The hand lifts the cover by its top margin. A small angular
     // offset gives the fingers unequal paths down the surface.
     vec2 q=p-vec2(.082,.068);
     vec2 tip=vec2(q.x-.18*q.y,q.y+.18*q.x);
     float knuckle=clamp(floor(tip.x/.028+.5),-1.,2.);
     vec2 pad=tip-vec2(.028*knuckle,-.008*knuckle*knuckle);
     float glove=1.-smoothstep(.62,1.23,length(pad/vec2(.014,.056)));
     vec2 decal=clamp(q*4.+.5,.001,.999);
     float smear=stockTap(${layer('Smear001')},decal,mx*4.,my*4.).g;
     rub=glove*(.4+.6*smear);
     float cuts=stockTap(${layer('Scratches005')},metres*2.5,mx*2.5,my*2.5).g;
     scuffC=cuts*max(lip,corner);
    }
    roughC-=.085*rub+.17*scuffC;
    slopeC+=vec2(.06,-.08)*scuffC;
    // A little dust settles in the rebate, reaching farther on the
    // lower edge and around the washers. A glove clears loose grains.
    float bank=lip*(.091+.14*corner+.12*smoothstep(.08,.14,-p.y));
    dustC=(dustC*.31+bank*uEnable.y)*(1.-.87*rub);
   }
  }else{
   // Paired yarns gathered into a 4 mm tape rib, with the fine weave
   // from the existing 60 mm textile swatch, at its original scale.
   vec2 rib=vec2(6.2831853/.004)*metres;
   vec2 phase=1.-smoothstep(vec2(.0008),vec2(.002),sqrt(mx*mx+my*my));
   slopeC=vec2(.095,.16)*sin(rib)*phase;
   if(stockReady&&strapReady){
    vec4 sampleC=stockSpec[19];
    vec2 uvC=metres*sampleC.yz,dxC=mx*sampleC.yz,dyC=my*sampleC.yz;
    vec3 yarn=stockTap(sampleC.x,uvC,dxC,dyC);
    vec3 fibre=stockTap(sampleC.x+1.,uvC,dxC,dyC);
    slopeC+=.54*(2.*yarn.rg-1.);
    roughC+=.55*(yarn.b-stockMean[19]);
    paintC*=clamp(fibre.r*sampleC.w,.66,1.34);
   }
  }
  vec3 fines=vec3(.1375,.1345,.1295);
  coating=saturate(dustC);
  diffuseColor.rgb=mix(paintC,fines,coating);
  roughnessFactor=mix(clamp(roughC,.18,.96),.94,coating);
  metalnessFactor=vSurf.x*(1.-coating);
  normal=normalize(nonPerturbedNormal+(tu*slopeC.x+tv*slopeC.y)*(1.-coating));
  #ifdef WEATHERED
   mixedDiffuse=mix(paintC*(1.-vSurf.x),fines,coating);
   lunarCover=coating;
   wearMask=vec3(0.,0.,scuffC);
  #endif
 }
`
