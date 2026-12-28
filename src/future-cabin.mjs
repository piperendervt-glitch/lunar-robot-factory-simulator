// All fittings are in the frame mesh, with the same depth and shadow
// passes as their supports. The observer looks along +X, screen right -Y.
import {box as B,cyl as C,along,sheet,lathe} from './mesh.mjs'
import {both,cable,steel,alloy,dark,seal} from './heavy-geometry.mjs'
import {inkWidth,panelWords,pullScale} from './future-polish.mjs'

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

// Export each printed face as one quad. Its key selects an atlas row.
export const printKeys=['dcddda','dcddd9','292542']
export const coverCentres=[[.306,'DC'],[-.379,'AUX']]
function legend(x,y,z,word,scale=1,ground='242d38'){
 const pitch=.044*scale
 B(x-.001,y,z,.0025,word.length*pitch+.02*scale,.059*scale,ground)
 const halfWidth=inkWidth(word.length)*scale/2
 sheet(both.map(s=>both.map(t=>[x-.003,y-t*halfWidth,z+s*.021*scale])),printKeys[panelWords.indexOf(word)])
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
 legend(-.606,y,z,'PULL',pullScale,'c6bfae')
}

// Only the ensemble of instrument covers and the upholstered head rests
// bypass the large, oxidised foundry scan. Use the existing tangent frame
// and explicit gradients so all four effects stay fixed to the car.
export const cabinFinish=layer=>`
 #if !defined(USE_INSTANCING) && !defined(SIGN_BACK)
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
   if(vFinish.w>.5&&faceS.x<-.65){
    // Indents under the actual stitches in upholstery(). The seam
    // tucks the cloth in at each end of a 6 mm stitch on 9.5 mm centres.
    float centreY=stockPoint.x<-.8?.485:stockPoint.y<0.?-.485:.548;
    vec2 q=stockPoint.yz-vec2(centreY,stockPoint.x<-.8?2.017:1.817);
    float tuck=abs(q.y)-.026;
    float thread=abs(mod(q.x+.00475,.0095)-.00475)-.003;
    float row=(1.-smoothstep(.179,.185,abs(q.x)))*(1.-smoothstep(.002,.007,pitchS));
    float gather=1.-smoothstep(.002,.009,abs(tuck));
    float pin=1.-smoothstep(.0005,.003,abs(thread));
    float foldC=row*gather*(.44+.56*pin);
    slopeC.y-=.18*foldC*sign(q.y)*clamp(tuck/.003,-1.,1.);
    roughC-=.17*foldC;
   }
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
 // Only the close frame has these raised ribs, screw cups and split
 // cuffs. Distances are measured on the unposed part, never in pixels.
 if(vFinish.w>.5&&pitchS<.020){
  vec3 p=vec3(stockPoint.x,abs(stockPoint.y),stockPoint.z);
  bool lidC=(id==6.||id==3.||id==2.)&&p.x>1.29&&p.x<2.02&&p.z>1.21&&p.z<1.27;
  bool hoodC=(id==6.||id==7.)&&p.x>1.007&&p.x<1.17&&abs(p.z-1.297)<.059;
  bool railC=(id==19.||id==21.)&&p.y>.87&&p.z>1.15;
  bool leadsC=(id==7.||id==14.)&&p.x>1.086&&p.x<1.136&&p.y<.182&&p.z>.9&&p.z<1.24&&
              (p.x<1.116||p.y<.060);
  if(lidC||hoodC||railC||leadsC||id==25.){
   // The blue plane is independent random grain. Keep one texel
   // at 2 mm for the enamel and 8 mm for discontinuous rub marks
   // across texture quality settings. Their mips have mean 1/2.
   float mm=.001*float(textureSize(uMicro,0).x);
   float fleck=textureGrad(uMicro,metres/(2.*mm),mx/(2.*mm),my/(2.*mm)).b-.5;
   float rub=textureGrad(uMicro,metres/(8.*mm),mx/(8.*mm),my/(8.*mm)).b;
   float wiped=smoothstep(.26,.75,rub+.18*fleck);
   float closeC=1.-smoothstep(.008,.020,pitchS);
   float wear=0.,pocket=0.;
   if(lidC){
    // The flat between a raised rib and the lip holds fines. The
    // outer edges of the rib and the lid itself are wiped instead.
    float x=abs(p.x-1.656-.242*round((p.x-1.656)/.242));
    float y=abs(p.y-.374);
    float rim=min(.1175-x,.3635-y);
    float rib=abs(x-.091)-.0105;
    float nut=abs(length(vec2(x-.09,abs(p.y-.372)-.313))-.011);
    float toe=1.-smoothstep(.001,.010,abs(rib));
    float corner=1.-smoothstep(.006,.018,nut);
    if(id==6.){
     pocket=max(.28*toe,.94*corner);
     wear=1.-smoothstep(.014,.020,rim);
     // A broken 0.6 mm bevel over the inner 6 mm of the paint lip.
     // Keep the outside shape, including the existing metal return.
     float lip=smoothstep(.008,.014,rim)*wear*wiped*closeC;
     vec3 across=.1175-x<.3635-y?tu*sign(p.x-1.656-.242*round((p.x-1.656)/.242))
                                :tv*sign(stockPoint.y)*sign(p.y-.374);
     normal=normalize(normal+.10*lip*across);
    }else wear=(1.-corner)*mix(.35,.93,toe);
   }else if(hoodC){
    // The 374 x 112 mm switch plate has four 12 mm cup washers.
    vec2 q=abs(p.yz-vec2(.375,1.297));
    float rim=max(q.x-.187,q.y-.056);
    float nut=abs(length(q-vec2(.165,.033))-.012);
    pocket=.37*(1.-smoothstep(.001,.011,min(nut,abs(rim))));
    wear=1.-smoothstep(.002,.013,min(abs(p.x-1.0175),abs(q.y-.0585)));
   }else if(id==25.){
    vec2 q=stockPoint.yz-vec2(stockPoint.y>-.0365?${coverCentres[0][0]}:${coverCentres[1][0]},1.023);
    float rim=max(abs(q.x)-.166,abs(q.y)-.137);
    float nut=abs(length(abs(q)-vec2(.145,.117))-.012);
    wear=(1.-smoothstep(.002,.010,abs(rim)))*step(0.,q.y);
    pocket=.33*(1.-smoothstep(.002,.012,nut));
   }else if(railC){
    float h=p.x<-.42?1.813:p.x<.42?1.632:1.589;
    float band=abs(abs(h-p.z-.205)-.115);
    pocket=.25*(1.-smoothstep(.004,.012,band))*step(.98,p.y);
    wear=id==21.?vFinish.y:.46;
   }else{
    // Bands on the sheaths leave compressed rings in the jacket.
    float tie=min(min(abs(p.z-1.038),abs(p.z-.985)),abs(p.z-1.208));
    wear=1.-smoothstep(.007,.014,tie);
   }
   float bare=wiped*wear*(1.-coating);
   float clean=lidC&&id==6.?mix(.78,.21,smoothstep(.28,.62,pocket)):.78;
   float grit=closeC*pocket*(1.-clean*wiped)*uEnable.y;
   // A shallower finish on the engraved plates keeps the grazing
   // solar reflection from breaking up the printing underneath.
   float peel=(id==6.?.038:id==25.?.012:.018)*closeC*(1.-coating);
   normal=normalize(normal+peel*(tu*fleck+tv*(rub-.5)));
   float textureC=(id==25.?.35:1.)*(.15*fleck+.19*(rub-.5));
   float roughC=clamp(roughnessFactor+textureC-.24*bare,.18,.96);
   roughnessFactor=mix(mix(roughnessFactor,roughC,closeC),.94,grit);
   vec3 fines=vec3(.1375,.1345,.1295);
   diffuseColor.rgb=mix(diffuseColor.rgb,fines,grit);
   metalnessFactor*=1.-grit;
   coating=mix(coating,1.,grit);
   #ifdef WEATHERED
    mixedDiffuse=mix(mixedDiffuse,fines,grit);
    lunarCover=coating;
   #endif
  }
 }
 #endif
`
