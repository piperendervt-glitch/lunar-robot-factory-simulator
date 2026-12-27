import {DataTexture,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {panelMasks,panelFinish} from './future-panel-stock.mjs'

// Reuse the sign face at the old 44 mm pitch. The black and white inks
// are pigment, so filter their area in linear light, before exposure.
export const signFont=size=>'bold '+size+'px "Helvetica Neue", Arial, sans-serif'
export const panelWords=['DC','AUX','PULL']
export const inkWidth=n=>(n-1)*.044+.0334
let inkMap
function lettering(){
 if(inkMap)return inkMap
 const canvas=document.createElement('canvas')
 canvas.width=512
 canvas.height=128*panelWords.length
 const ctx=canvas.getContext('2d')
 ctx.font=signFont(128)
 for(const [row,word] of panelWords.entries()){
  const k=canvas.width/inkWidth(word.length)
  for(let j=0;j<word.length;j++){
   const m=ctx.measureText(word[j])
   // Use the ink bounds, not the line spacing. Both D and the
   // overshooting round C occupy the original 42 mm cap height.
   const w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight
   const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
   ctx.setTransform(.0334*k/w,0,0,96/h,j*.044*k,row*128+16)
   ctx.fillText(word[j],m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
  }
 }
 // Keep the unassociated colour planes independent of the glyph alpha.
 // A canvas upload would discard the three masks at transparent pixels.
 const {data}=ctx.getImageData(0,0,canvas.width,canvas.height)
 panelMasks(data)
 inkMap=new DataTexture(new Uint8Array(data.buffer),canvas.width,canvas.height)
 inkMap.flipY=inkMap.generateMipmaps=inkMap.needsUpdate=true
 inkMap.magFilter=LinearFilter
 inkMap.minFilter=LinearMipmapLinearFilter
 inkMap.anisotropy=4
 return inkMap
}

// The flat print has no rolled edges. Reuse its three free distances
// for UV and a tag above all metric distances, without another varying.
export function printUV(attribute,i,corner,row){
 const u=[0,1,1,0,1,0][corner],v=[0,0,1,0,1,1][corner]
 attribute.setXYZ(i,1+u,1+(panelWords.length-row-1+.125+.75*v)/panelWords.length,2048)
}

// A circular 90 degree fold presents one half of the arc on either
// adjacent face. For a subpixel roll integrate the GGX slope density
// alpha² / (pi*(alpha²+s²+t²)²) along s, keeping t along the seam.
// Its marginal integrates to one for every roughness.
export const rolledRadius=.0024
export const slopeDensity=(t,a)=>a*a/(2*(a*a+t*t)**1.5)
export const rolledArea=(edge,width,r=rolledRadius)=>
 Math.max(0,Math.min(1,(r-edge)/width+.5)-Math.max(0,.5-(r+edge)/width))

const highlight=`
 #if UNROLLED_LOOP_INDEX == 0
  if(rollFraction>0.&&dot(directLight.color,vec3(1.))>0.){
   vec3 N=nonPerturbedNormal;
   vec3 R=cross(rollY,N)*rollGradient.x+cross(N,rollX)*rollGradient.y;
   float norm=dot(R,R);
   if(norm>1.e-23){
    vec3 outward=-R*inversesqrt(norm);
    vec3 H=normalize(geometryViewDir+directLight.direction);
    float across=dot(H,outward),up=dot(H,N);
    float along=dot(H,cross(N,outward));
    // A wiped lip retains a narrow lobe. Bare aluminium, oxidised
    // paint and the remaining dust use distinct slope distributions.
    float a=mix(.125,.052,polished);
    float w=a*a+along*along;
    float span=smoothstep(-a,a,across)*smoothstep(-a,a,up-across);
    float d=a*a/(2.*w*sqrt(w));
    float nv=max(.08,dot(geometryViewDir,N));
    float nl=max(0.,dot(directLight.direction,H));
    float mask=nl/(nl+a);
    float arc=span*mask*d/(4.*nv);
    vec3 fresnel=mix(material.specularColor,vec3(1.),pow(1.-saturate(dot(H,geometryViewDir)),5.));
    reflectedLight.directSpecular=mix(reflectedLight.directSpecular,directLight.color*fresnel*arc,rollFraction);
   }
  }
 #endif
`
export function polishedEdges(shader){
 let src=shader.fragmentShader
 const rolled=src.includes('nonPerturbedNormal')
 if(!shader.vertexShader.includes('vEdge')){
  shader.vertexShader='attribute vec3 edgeDist;varying vec3 vEdge;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','$&\n vEdge=edgeDist;')
  src='varying vec3 vEdge;\n'+src
 }
 shader.uniforms.cabPrint={value:lettering()}
 src='uniform sampler2D cabPrint;\n'+src
  .replace('IncidentLight directLight;',panelFinish+'$&')
  // The close shadow map can resolve the same physical fin. Bound
  // its visibility by the projected section instead of counting twice.
  .replace(/getDirectionalLightInfo\( directionalLight,[\s\S]*?RE_Direct\( directLight,/,
   code=>code.replace('RE_Direct( directLight,',`
    #if UNROLLED_LOOP_INDEX == 0
     directLight.color=min(directLight.color,directionalLight.color*(1.-fittingShadow));
    #endif
    RE_Direct( directLight,`))
 if(!rolled){shader.fragmentShader=src;return}
 src=src.replace('vec4 basePaint=vec4(diffuseColor.rgb,vSurf.y);',`$&
   if(vEdge.z>2047.&&vEdge.z<2049.){
    float ink=texture2D(cabPrint,vEdge.xy-1.).a;
    vec3 paper=mod(floor(vFinish.x+.5),32.)==7.?vec3(198.,191.,174.):vec3(36.,45.,56.);
    basePaint.rgb=mix(pow(paper/255.,vec3(2.17)),basePaint.rgb,ink);
   }`)
 // Source derivatives must be evaluated before the specular branch.
 src=src.replace('IncidentLight directLight;',`
   float rollEdge=min(vEdge.x,min(vEdge.y,vEdge.z));
   vec2 rollGradient=vec2(dFdx(rollEdge),dFdy(rollEdge));
   vec3 rollX=dFdx(-vViewPosition),rollY=dFdy(-vViewPosition);
   float footprintR=max(.00001,length(rollGradient));
   float polished=smoothstep(.01,.18,vFinish.y);
   float stockCode=mod(floor(vFinish.x+.5),32.);
   float liveMetal=stockCode==17.?polished*step(.4,vSurf.x):
    stockCode==21.?polished:step(.48,vSurf.x)*float(stockCode<=3.||stockCode==18.||stockCode==22.||stockCode==23.);
   // The mirror of the pixel across the corner accounts for the first
   // half-pixel and keeps the area integral equal to the roll radius.
   float r=${rolledRadius};
   float rollFraction=liveMetal*(1.-coating)*(saturate(.5+(r-rollEdge)/footprintR)-saturate(.5-(r+rollEdge)/footprintR));
   $&`)
 // At the crown of the formed fender use its existing rolled geometry.
 // The cover fraction is the old wear map, never a change of pigment.
 .replace('PhysicalMaterial material;',`
   if(mod(floor(vFinish.x+.5),32.)==17.&&vSurf.x>.4)
    roughnessFactor=mix(roughnessFactor,.19,(1.-coating)*smoothstep(.01,.18,vFinish.y));
   PhysicalMaterial material;`)
 .replace('if(bevelWeight>0.){','if(bevelWeight>0.&&liveMetal==0.){')
 .replace(/getDirectionalLightInfo\( directionalLight,[\s\S]*?RE_Direct\( directLight,[^;]+;/,
  '$&\n'+highlight)
 shader.fragmentShader=src
}
