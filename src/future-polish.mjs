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
 if(!src.includes('nonPerturbedNormal'))return
 if(!shader.vertexShader.includes('vEdge')){
  shader.vertexShader='attribute vec3 edgeDist;varying vec3 vEdge;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','$&\n vEdge=edgeDist;')
  src='varying vec3 vEdge;\n'+src
 }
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
