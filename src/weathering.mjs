// The sparse half-edge list records each inward crease at its opposite
// vertex. Interpolate the three altitudes independently, just like edgeDist.
import {BufferAttribute} from 'three'

// Keep the convex interpolants intact: completeFan may need all three
// across a diagonal. The fourth component carries three inward flags
// and one opposite altitude, compressed as h/(1+h) for mm precision.
export function attachRecess(g){
 const r=g.userData.recess
 if(!r||g.userData.packedRecess)return
 g.userData.packedRecess=true
 if(!r.length)return
 if(!g.attributes.weather){
  g.setAttribute('weather',new BufferAttribute(new Uint16Array(g.attributes.position.count*4),4,true))
 }
 const a=g.attributes.weather.array
 for(let i=0;i<r.length;i+=2){
  const j=r[i],h=r[i+1],k=4*(j-j%3)+3,flag=1<<(j%3)
  a[k]|=flag;a[k+4]|=flag;a[k+8]|=flag
  a[4*j+3]|=Math.round(8191*h/(1+h))<<3
 }
 g.attributes.weather.needsUpdate=true
}

// The two nested masks occupy 10 and 50 percent of the same patch.
// Their linear interpolation commutes with the hardware mip filter.
// CPU references for the area and layer tests below the shader scale.
export function depositArea(c,b,a){
 return b*Math.min(1,c*10)+(a-b)*Math.max(0,Math.min(1,(c-.1)*2.5))+(1-a)*Math.max(0,2*c-1)
}
const clamp=x=>Math.min(1,Math.max(0,x))
export function wornLayers(use,distance,tooth,inside,pixel){
 const band=use*(.009+.005*tooth)
 const coverage=x=>clamp(.5+(x-distance)/pixel)*clamp(x/pixel)*(1-inside)
 return [coverage(band),coverage(.58*band)]
}
export const ridgeClearance=(edge,pixel,tooth)=>clamp(.5+(.006+.003*tooth-edge)/pixel)*clamp(.006/pixel)

const abrasion=`
  if((usage>0.||contact>0.)&&foil+cloth+cell+glass==0.&&!poly){
   // A growing band, clipped by the same teeth on every step. Keep
   // high spots and sockets separate even within a single bolt head.
   float band=usage*(.009+.005*tooth);
   float rim=max(0.,glint-.68*shade);
   float start=1.-inside;
   float under=saturate(.5+(band-edge)/px)*saturate(band/px);
   float through=saturate(.5+(.58*band-edge)/px)*saturate(.58*band/px);
   float head=diskArea(length(bolt),.005,pixel)*(1.-shade);
   float rubbing=saturate(usage*(.8+.55*tooth))*max(head,rim);
   float enamel=float(white||colour||anod);
   float nearEdge=1.-smoothstep(.003,.032,edge);
   vec2 scoreUV=uv*vec2(.076,1.23);
   float cutLine=textureGrad(uMicro,scoreUV,ux*vec2(.076,1.23),uy*vec2(.076,1.23)).b;
   float score=start*smoothstep(.65,.91,cutLine+.07*tooth)*max(usage*max(nearEdge,head),contact);
   burnish=start*saturate(contact*(.86+.18*tooth)+.35*score);
   float primer=start*enamel*max(under,rubbing);
   float metal=max(max(burnish,score),start*max(through,rubbing*.78));
   wearMask=vec3(primer*(1.-metal),metal,score);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.245,.205,.156),primer);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.61,.64)*(1.-.26*score),metal);
   metalnessFactor=mix(metalnessFactor,0.,primer);
   metalnessFactor=mix(metalnessFactor,.94,metal);
   roughnessFactor=mix(mix(roughnessFactor,.68,primer),.235-.08*burnish,metal);
   normal=normalize(normal+outward*.18*wearMask.r+axisV*(.12*score)+.072*metal*(axisU*grains.x+axisV*grains.y));
  }
`

export function deposits(formed,wear){
 const qa=typeof __QA__!=='undefined'&&__QA__
 return `
 ${formed?'':'float shade=0.,glint=0.,pressLine=0.;vec2 bolt=vec2(10.);'}
 float usage=${wear?(qa?'uTrialWear>=0.?uTrialWear:vFinish.y':'vFinish.y'):'0.'};
 float contact=${wear?'vContact.y':'0.'};
 float burnish=0.;
 vec3 wearMask=vec3(0.);
 vec3 mixedDiffuse=vec3(0.);
 float load=vExposure.z*uEnable.y;
 // Close the seams using a circumference that is flat per triangle.
 vec2 frequency=vec2(1.08,.317);
 if(loop&&wh.x>.0001)frequency=max(vec2(1.),floor(wh.x*frequency+.5001))/wh.x;
 vec2 sandScale=vec2(frequency.x,1.08),fieldScale=vec2(frequency.y,.317);
 vec2 sandUV=uv*sandScale;
 vec2 fieldUV=uv*fieldScale;
 vec2 gx=ux*sandScale,gy=uy*sandScale;
 vec2 fx=ux*fieldScale,fy=uy*fieldScale;
 float px=max(.0002,pixel);
 vec3 insideDist=vec3(vSheet.zw,vSheetInfo.x);
 float innerDistance=min(insideDist.x,min(insideDist.y,insideDist.z));
 vec3 inward=surfaceGradient(du,dv,innerDistance);
 if(load+usage+contact>0.){
  float inside=1.-smoothstep(.001,.016,innerDistance);
  float key=floor((seed+vStock.w)*4096.+.5)/4096.;
  vec2 phase=vec2(key,fract(7.23*key));
  vec4 fineDust=textureGrad(uFinish,vec3(sandUV+phase,3.),gx,gy);
  vec4 patchDust=textureGrad(uFinish,vec3(fieldUV.yx-phase,3.),fx.yx,fy.yx);
  vec2 masks=mix(fineDust.ba,patchDust.ba,.27);
  vec2 grains=(fineDust.rg-.5)*2.;
  float tooth=clamp(1.28*(fineDust.a-.5)+.65*(patchDust.a-.5)+.33*grains.x,-1.,1.);
  ${wear?abrasion:''}
  if(load>0.){
   float slope=0.;
   if(vContact.x<.5){
    float crest=saturate(.5+(.006+.003*tooth-edge)/px)*saturate(.006/px);
    float shelter=saturate(.61*shade+inside+.55*(1.-vExposure.y));
    float ridge=max(crest,saturate(.67*glint+.26*pressLine));
    float swept=saturate(max(burnish,.94*ridge*(1.-inside)));
    // Only collect in shelter where there is already a deposit.
    load=(load+load*(1.-load)*shelter*smoothstep(.018,.15,load))*(1.-swept);
    slope=inside*(1.-inside);
   }
   // Unlike exponentiating a noisy depth this retains the area mean
   // at every concentration and mip level, including the dilute limit.
   coating=dot(vec3(masks.x,masks.y-masks.x,1.-masks.y),
        saturate(vec3(10.*load,2.5*load-.25,2.*load-1.)));
   float brightness=clamp(.68*tooth+.69*(masks.y-.5)+.36*(masks.x-.1),-1.,1.);
   vec3 sand=vec3(.1375,.1345,.1295)*(1.+.1*brightness);
   // Average the two diffuse returns. Multiplying average colour
   // by average dielectric fraction would paint aluminium grey.
   mixedDiffuse=mix(diffuseColor.rgb*(1.-metalnessFactor),sand,coating);
   diffuseColor.rgb=mix(diffuseColor.rgb,sand,coating);
   // Residual relief of a pressing or weld survives burial, the
   // small-scale machining and the colour of a stencil do not.
   vec2 gritSlope=.34*grains+.22*(patchDust.gr-.5);
   vec3 bank=axisU*gritSlope.x+axisV*gritSlope.y;
   bank+=1.1*slope*inward;
   vec3 reliefN=normal-nonPerturbedNormal;
   normal=normalize(normal+coating*(bank-(.78-.57*pressLine)*reliefN));
   access*=1.-coating*min(.7,.35*shade+.21*inside+.12*slope);
   exposed=1.-coating;
   roughnessFactor=mix(roughnessFactor,1.,coating);
   metalnessFactor*=exposed;
  }
 }
 lunarCover=coating;
 `
}

// Sintered members already have a material-local pore field and a single
// sampler. Use the same filtered grains for the top layer on this stock.
export function stoneDeposit(sh){
 sh.fragmentShader=sh.fragmentShader
  .replace('diffuseColor.rgb=mix(basePaint',`
   vec3 dustColor=vec3(.1375,.1345,.1295);
   if(coating>0.){
    float cover=clamp(1.8*(mottling-.5)+1.4*(a.b-.5)+.86*(b.b-.5),-1.,1.);
    coating+=min(coating,1.-coating)*cover;
    dustColor*=1.+.1*cover;
    relief+=.00072*coating*cover;
   }
   lunarCover=coating;
   diffuseColor.rgb=mix(basePaint`)
  .replace('vec3(.1375,.1345,.1295),coating','dustColor,coating')
  .replace('#include <aomap_fragment>','$&\nreflectedLight.indirectSpecular*=1.-coating;')
 if(typeof __QA__!=='undefined'&&__QA__)sh.fragmentShader='uniform float uSurfaceView;\n'+sh.fragmentShader
  .replace('#include <opaque_fragment>',`
   if(uSurfaceView==6.)outgoingLight=vec3(lunarCover);
   if(uSurfaceView==7.)outgoingLight=vec3(0.);
   $&`)
}
