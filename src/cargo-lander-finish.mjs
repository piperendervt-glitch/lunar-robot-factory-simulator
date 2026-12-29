import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {cargoLighting} from './future-lighting.mjs'
import {blanket,laminate,apron,panels,meridian} from './cargo-lander-weave.mjs'

export const LABELS=['L27','LIFT','LOX','CH4','CAUTION','KEEP CLEAR','01','02']
// The crew shuttle has a sheet of its own.
export const CREW_LABELS=['S04','CREW','CAUTION']
function stencil(hydrogen,labels=LABELS){
 const c=document.createElement('canvas')
 c.width=512;c.height=128*labels.length
 const ctx=c.getContext('2d')
 ctx.textAlign='center'
 ctx.fillStyle='#fff'
 labels.forEach((label,i)=>{
  // The ships of the base refuel with lunar hydrogen instead of methane.
  const y=128*i,text=hydrogen&&label==='CH4'?'LH2':label
  ctx.font='900 124px Arial'
  const width=Math.min(476,ctx.measureText(text).width)
  ctx.save()
  ctx.translate(256,y+106)
  // The bridges hold the counters in the reusable mask. Use a few
  // deliberate cuts, then dry-brush the paint along the pull direction.
  ctx.scale(476/width,1)
  ctx.fillText(text,0,0,width)
  ctx.restore()
  const cuts=[[.50,.844],[.41],[.51,.87],[.26],[.18,.78],[.37,.69,.94],[.25],[.25,.75]][i]
  for(const f of cuts)ctx.clearRect(18+476*f-3,y+9,5,105)
  ctx.save()
  ctx.globalCompositeOperation='destination-out'
  ctx.lineCap='round'
  let seed=37255+1559*i
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let k=0;k<380;k++){
   const x=512*rnd(),h=14+96*rnd(),l=2+46*rnd()**4
   ctx.strokeStyle='rgba(0,0,0,'+(.1+.57*rnd()**2)+')'
   ctx.lineWidth=.4+1.4*rnd()
   ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x+l,y+h-l*.11+2*rnd());ctx.stroke()
  }
  // Feather the two exposed rims of each pass with a tapered brush.
  const gradient=ctx.createLinearGradient(0,y+12,0,y+109)
  gradient.addColorStop(0,'rgba(0,0,0,.29)')
  gradient.addColorStop(.16,'rgba(0,0,0,0)')
  gradient.addColorStop(.84,'rgba(0,0,0,0)')
  gradient.addColorStop(1,'rgba(0,0,0,.33)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,y,512,128)
  ctx.restore()
 })
 const texture=new T.CanvasTexture(c)
 texture.anisotropy=8
 return texture
}
const cache=new WeakMap()
export function finish(kit,load=''){
 // Separate uniform state for each moving load. All three materials
 // share the same program, ink, relief and lunar irradiance survey.
 if(!cache.has(kit))cache.set(kit,{stock:new Map()})
 const entry=cache.get(kit)
 if(entry.stock.has(load))return entry.stock.get(load)
 const m=new T.MeshStandardMaterial({vertexColors:true})
 m.defines.SUIT_CONTACT_SHADOW=1
 entry.stock.set(load,m)
 const base={value:new T.Vector3()}
 if(load)m.onBeforeRender=(_renderer,_scene,_camera,_geometry,object)=>base.value.copy(object.position)
 if(typeof document==='undefined')return m
 const loader=new T.TextureLoader()
 function sheet(data){
  const t=loader.load(data)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  return {value:t}
 }
 entry.maps??={fabric:sheet(blanket),ink:{value:stencil(kit.hydrogen)},foil:sheet(laminate),pleats:sheet(apron),
  courses:sheet(panels),closure:sheet(meridian)}
 m.customProgramCacheKey=()=>kit.landingPad?'L27-apron':'L27'
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  // At close range the blocker search can miss the lit half of an
  // edge. Run the same continuous contact filter on both sides of it.
  sh.fragmentShader=sh.fragmentShader.replace('if(d<=.004)return 1.;',
   'if(d<=.004 && sunDisk.w<1.5)return 1.;')
   .replace('vec2 radius=max(.72/size,sunDisk.z*d/span);',
    'vec2 radius=max(mix(2.12,.72,smoothstep(3.,7.,length(vViewPosition)))/size,sunDisk.z*d/span);')
  Object.assign(sh.uniforms,entry.maps,{podBase:base},load==='crew'&&{ink:entry.crew??={value:stencil(false,CREW_LABELS)}})
  const shared='varying vec4 vCoat; varying vec3 vLocal; varying vec2 vSheet;\n'
  sh.vertexShader='attribute vec4 coat;'+shared+sh.vertexShader.replace('#include <begin_vertex>',
   '$&\nvCoat=coat; vLocal=position; vSheet=uv;')
   // At full-ship distance the paint and its panel can share a depth
   // sample. Bias only the ink by four steps in the 24-bit depth buffer.
   .replace('#include <project_vertex>',`$&
    if(coat.z==3.)gl_Position.z-=gl_Position.w*(4./8388608.);`)
  sh.fragmentShader=shared+'uniform sampler2D fabric,foil,ink,pleats,courses,closure; uniform vec3 podBase;\n'+sh.fragmentShader
   .replace('#include <normal_fragment_maps>',`$&
    roughnessFactor=vCoat.x;
    metalnessFactor=vCoat.y;
    float finishId=floor(vCoat.z+.5);
    vec3 p=vLocal;
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 a=abs(n);
    vec2 sheet=a.z>max(a.x,a.y)?p.xy:a.x>a.y?p.yz:p.xz;
    bool textile=finishId==1.||finishId==5.||finishId==6.||finishId==13.;
    bool skirt=finishId==11.;
    bool wrap=finishId==5.||finishId==1.;
    bool gore=finishId==15.;
    bool metalFilm=finishId==2.||skirt||gore;
    vec2 pt=(textile&&finishId!=13.)||skirt||gore?vSheet:sheet;
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
    vec2 dx=dFdx(pt),dy=dFdy(pt);
    vec3 fineGrit=texture(foil,sheet*vec2(4.8,13.)).rgb;
    float grit=fineGrit.g-.5;
    vec2 lobe=vec2(0.);
    float spread=0.;
    float fibreLoss=0.,flank=0.;
    vec2 slope=vec2(grit,fineGrit.r-.5)*.075;
    if(finishId==3.){
     float alpha=texture(ink,vSheet).a;
     if(alpha<.36)discard;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68),.66*pow(1.-alpha,1.8));
    }else if(finishId==7.||finishId==9.){
     vec2 mill=dot(fwidth(vSheet),vec2(1.))>0.?vSheet:sheet;
     float hair=texture(foil,mill*vec2(14.,.83)).r-.5;
     slope=vec2(hair*.049,grit*.008);
     roughnessFactor+=hair*(finishId==7.?.035:.115);
     diffuseColor.rgb*=1.+hair*.18;
    }else if(finishId==8.){
     vec2 braid=vec2(vSheet.x+vSheet.y,vSheet.x-vSheet.y)*381.;
     vec2 twill=sin(braid)*(1.-smoothstep(vec2(1.),vec2(5.),fwidth(braid)));
     diffuseColor.rgb*=1.+.28*twill.x*twill.y;
     slope+=.032*twill;
    }else if(finishId==14.){
     // Chipped enamel on the turned rim. Dust caught in the two
     // hinge pins leaves a thin, irregular streak down the door.
     vec2 aL=abs(p.xz-vec2(.264,6.822));
     float rim=min(1.341-aL.x,.529-aL.y);
     float chip=texture(foil,p.xz*vec2(.68,1.35)).r;
     float flake=1.-smoothstep(.004,.017,rim-.087*max(0.,chip+grit-.26));
     float streak=texture(foil,vec2(p.x*.82,p.z*.102)).r;
     float trail=exp(-9.*abs(aL.x-.99))*smoothstep(6.37,7.16,p.z);
     float runL=.5*smoothstep(.47,.74,streak)*(.095+.58*trail);
     float haze=exp(-14.*max(0.,rim))*(.11+chip*.3);
     diffuseColor.rgb*=1.-runL-haze;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.096,.088,.079)+.15*chip,flake);
     roughnessFactor+=.2*runL;
     metalnessFactor=mix(metalnessFactor,.74,flake);
    }else if(finishId==12.){
     // Staggered countersunk perforations. Integrate the hole area
     // when a footprint spans the pitch, avoiding a moving moire.
     vec2 cells=p.xy/.056;
     float sub=smoothstep(.24,.87,max(fwidth(cells).x,fwidth(cells).y));
     cells.x+=.5*mod(floor(cells.y),2.);
     vec2 q=fract(cells)-.5;
     float r=length(q),hole=1.-smoothstep(.204,.27,r);
     float lip=smoothstep(.21,.26,r)*(1.-smoothstep(.27,.342,r));
     float traffic=smoothstep(.58,.84,texture(foil,p.xy*vec2(1.8,.24)).b);
     diffuseColor.rgb*=mix(1.-.976*hole+.66*lip,.88,sub)*(.82+.72*traffic);
     roughnessFactor+=mix(.21*hole-.17*lip,.02,sub)-traffic*.14;
     slope-=q*lip*(1.-sub);
    }else if(finishId==13.){
     vec3 canvas=texture(fabric,sheet*vec2(.082,.114)).rgb;
     if(p.z>3.5){
      slope=.08*slope+.016*(canvas.xy-.502);
      diffuseColor.rgb*=vec3(.96,.968,1.)*(.945+.055*canvas.z);
     }else{
      slope+=.27*(canvas.xy-.5);
      diffuseColor.rgb*=.68+.31*canvas.z;
     }
    }else if(finishId==10.){
     vec3 crease=texture(fabric,vSheet*vec2(.09,.154)).rgb;
     slope+=1.22*(crease.xy-.5);
     diffuseColor.rgb*=crease.z;
    }else if(finishId==6.){
     // One continuous cut. Only the lap and the two port collars
     // gather material. The barrel between them is under tension.
     float seam=pt.x-.014;
     vec2 uv=vec2((pt.y+2.16)/4.32,.5+seam/6.6);
     if(p.x+p.y<0.)uv.x=1.-uv.x;
     vec3 dart=texture(closure,uv,-.45).grb-.502;
     slope=dart.rg*1.72+vec2(grit,fineGrit.x-.5)*.04;
     if(p.x+p.y<0.)slope.y=-slope.y;
     flank=dart.b*inversesqrt(.002+dart.b*dart.b);
     float aa=min(.024,.5*fwidth(seam));
     float seamEdge=1.-smoothstep(.002,.007+aa,abs(seam-.017));
     slope.x+=.096*(1.-smoothstep(.002,.01,abs(seam+.007)));
     diffuseColor.rgb*=1.-.31*seamEdge*.007/(.007+aa);
    }else if(wrap){
     // Atlas rows are separate cuts for the two pods. The deck walls
     // use the same cloth stock, with a shorter, offset warp interval.
     bool cargo=finishId==5.;
     vec2 tile=pt*vec2(4.,8.);
     float row=mod(floor(tile.y),4.);
     float height=cargo?(row==0.?.72:row==1.?.84:row==2.?.74:.82):1.049;
     float v=cargo?fract(tile.y):pt.y;
     float h=v*height;
     float along=cargo?tile.x*mix(4.257,2.457,mod(floor(tile.x),2.)):pt.x;
     vec2 uv=cargo?pt:vec2(.5+(pt.x+.53)/17.028,(v+(p.y>0.?2.:6.))/8.);
     // Integrate both sides of the raised yarn across the fold.
     // Use the same response on each side before differencing, so a
     // bright lip and its shadow cancel in the coarse mip levels.
     const float bias=-.87;
     vec2 fold=texture(courses,uv,bias).rg-.502;
     // Sample across 2.6 texels on each 96-texel course. On the wall
     // the cloth is stretched over a taller bay.
     vec2 span=vec2(-.003/17.028,1.3/768.);
     vec2 lips=vec2(texture(courses,uv+span,bias).b,texture(courses,uv-span,bias).b)-.502;
     lips*=inversesqrt(.0025+lips*lips);
     float pitch=length(vec2(dx.y,dy.y))*(cargo?8.:1.)*height;
     float resolved=1.-smoothstep(.021,.037,pitch);
     float stretch=cargo?1.+.63*(height/.74-1.):1.;
     flank=(lips.x-lips.y)*stretch*resolved*mix(.25,1.,smoothstep(.009,.0165,pitch));
     float edge=min(h,height-h);
     float pull=1.-smoothstep(.045,.33,edge);
     slope=fold*.92*(1.326+.221*pull)+vec2(grit,fineGrit.r-.5)*.054;
     // Integrate the narrow return, its rolled edges and the lockstitch
     // over a pixel. The recessed shadow is 10 mm across, half per side.
     float aa=clamp((abs(dx.y)+abs(dy.y))*(cargo?4.:.5)*height,.0004,.045);
     float shadow=.5*(clamp((edge+.005)/aa,-1.,1.)-clamp((edge-.005)/aa,-1.,1.));
     float tape=1.-smoothstep(.050-aa,.050+aa,edge);
     float turned=1.-smoothstep(.004,.008+aa,abs(edge-.014));
     float rowD=abs(abs(edge-.026)-.009);
     float thread=(1.-smoothstep(.0008,.0018+aa,rowD))*.002/(.002+aa);
     float stitch=cos(along*363.)*(1.-smoothstep(.002,.018,aa));
     diffuseColor.rgb*=1.-.215*tape+.53*turned*.009/(.009+aa);
     diffuseColor.rgb*=1.-.65*shadow-thread*(.18+.12*stitch);
     fibreLoss=tape;
     flank*=1.-.87*tape;
     slope.y+=sign(.5-v)*(.22*turned+.065*thread*stitch);
     if(!cargo){
      float dust=(1.-smoothstep(.01,.117,h))*(.064+.048*grit);
      diffuseColor.rgb*=1.-dust;
     }
    }else if(metalFilm){
     vec2 metres=skirt?vec2(3.254,.475):vec2(1.);
     float footprint=max(length(dx*metres),length(dy*metres));
     float unresolved=smoothstep(.002,.031,footprint);
     vec2 at=pt*metres;
     vec2 roll=(at+.0013*sin(47.*at.yx+1.4*sin(26.*at)))/1.73;
     vec3 facets=texture(foil,roll,-.48).rgb;
     vec2 fine=texture(foil,mat2(3.2,1.8,-1.8,3.2)*at,-.43).xy-.5;
     if(skirt){
      // The two sides of an edge share vertices but have independent
      // planar gradients. The third channel integrates their second moment.
      vec3 tile=texture(pleats,pt,-.36).rgb;
      vec2 crease=(tile.rg*255.-128.)/127.;
      float scatter=sqrt(max(0.,tile.b-dot(crease,crease)));
      lobe=1.31*crease+1.04*(facets.xy-.5)+.26*fine;
      slope=lobe+fine*.14;
      roughnessFactor=.14;
      spread=.18+.25*unresolved+.26*scatter;
     }else{
      lobe=(facets.xy-.5)*1.78+fine*.52;
      slope+=lobe+fine*.28;
      roughnessFactor=clamp(roughnessFactor+.24*(.65-facets.z),.06,.20);
      // A pixel that straddles a crease sees a cone, not the environment
      // at a single filtered normal. Include variance lost in the mip tail.
      spread=.049+roughnessFactor*.95+.29*unresolved+.33*min(1.,length(fwidth(lobe)));
      diffuseColor.rgb*=.62+.55*facets.z;
     }
    }
    float clumps=texture(foil,sheet*vec2(.43,1.3)).z;
    float radiusL=length(p.xy);
    float soil=0.;
    if(finishId==0.){
     if(vCoat.w<.5&&p.z>3.55&&abs(podBase.x)>1.)slope*=.06;
     float rub=0.;
     if(vCoat.w>.5&&p.x>3.95&&p.z<2.12){
      float r=length(vec2(abs(p.y)-.312,p.z-1.735));
      rub=1.-smoothstep(.024,.114,abs(r-.208));
     }else if(abs(podBase.x)>1.&&abs(p.y)>2.245){
      float r=length(vec2(p.x+.37*sign(p.y),1.53-p.z));
      rub=(1.-smoothstep(.026,.158,r))*(1.-smoothstep(1.5,1.61,p.z));
     }
     float wear=saturate(.23*rub*(.54+grit*1.43+.79*(.67-clumps)));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.101,.115),wear);
     metalnessFactor+=wear*(.72-metalnessFactor);
     roughnessFactor=mix(roughnessFactor,.28,wear);
    }
    if(vCoat.w>.5&&radiusL>4.77&&p.z<2.03){
     // The piston wipes clean above the dust line. A collar traps
     // grains on the lower barrel and the pads bury the outer lip.
     float grains=clamp(.52+grit*.56+2.01*(.65-clumps),.08,1.);
     float depth=1.-smoothstep(.11,1.91+.23*grit,p.z);
     float coat=mix(.78,1.25,1.-smoothstep(.10,.25,p.z));
     if(finishId==7.)coat=.21+.85*(1.-smoothstep(.64,.93,p.z));
     if(radiusL<5.8)depth=1.-smoothstep(.89,1.4,p.z);
     soil=min(.96,coat*depth*grains);
     if(p.z<.25){
      vec2 sole=abs(p.xy)-vec2(5.51543);
      float ring=length(sole);
      float drag=sin(119.*ring+2.1*clumps+1.7*sin(14.*sole.y));
      soil=saturate(soil+.26*drag+.26*smoothstep(.5,.82,ring));
      diffuseColor.rgb*=1.-.41*smoothstep(.5,.79,ring);
     }
    }
    if(vCoat.w>.5&&metalFilm){
     // Exhaust staining is strongest on the inboard skirt of each
     // bell and just over the attitude jets at the four corners.
     vec2 jet=abs(p.xy)-vec2(2.94);
     float plume=exp(-dot(jet,jet)*1.74-abs(p.z-6.38)*2.);
     float bake=(1.-smoothstep(2.,3.06,radiusL))*(1.-smoothstep(2.13,2.86,p.z));
     float soot=(.48+grit*.24+.27*(.7-clumps))*max(plume,bake);
     diffuseColor.rgb*=1.-soot;
     roughnessFactor+=soot*.13;
    }
    // Matte oxide coats the inside of the regeneratively cooled bell.
    // The opening faces down, so most of the flux here comes from soil.
    bool bellWall=!metalFilm&&vCoat.w>.5&&p.z<2.18&&radiusL<2.21;
    if(bellWall){
     float soot=(.36+grit*.22)*smoothstep(1.6,2.09,p.z);
     metalnessFactor*=.44;
     roughnessFactor=max(.48,roughnessFactor);
     diffuseColor.rgb*=1.-soot;
    }
    // A thin layer of powder scatters most strongly at grazing views,
    // particularly along the rolled edge of each foot.
    float graze=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 powder=vec3(.198,.194,.191)*(.83+1.42*graze*graze+.65*grit);
    diffuseColor.rgb=mix(diffuseColor.rgb,powder,soil);
    metalnessFactor*=1.-soil;
    roughnessFactor+=.21*soil;
    if(wrap||finishId==6.){
     // Strengthen only the steep flanks. Limit the pitch to 45 degrees.
     float pitch2=dot(slope,slope);
     slope*=1.+.58*smoothstep(.063,.23,pitch2);
     slope*=inversesqrt(1.+dot(slope,slope));
    }
    vec3 tx=dy.y*px-dx.y*py,ty=dx.x*py-dy.x*px;
    float side=sign(dx.x*dy.y-dx.y*dy.x);
    normal=normalize(normal+side*(slope.x*tx*inversesqrt(max(1.e-25,dot(tx,tx)))
      +slope.y*ty*inversesqrt(max(1.e-25,dot(ty,ty)))));
   `)
  // Average the solar image over the unresolved folds of a pixel.
  // The sheet remains specular between folds. The second, broader
  // distribution is integrated around the coarse facet's half vector.
  sh.fragmentShader=sh.fragmentShader.replaceAll('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',`
   {vec3 prior=reflectedLight.directSpecular;
   vec3 priorDiffuse=reflectedLight.directDiffuse;
   $&
   if(textile){
    // Retroreflection from the woven cover at grazing incidence.
    float nDotL=saturate(dot(geometryNormal,directLight.direction));
    float nDotV=saturate(dot(geometryNormal,geometryViewDir));
    float phase=saturate(dot(geometryViewDir,directLight.direction));
    float fibre=(wrap?1.20-.85*nDotL:.56)*(1.-nDotL)*(.36+phase)*(1.-.42*nDotV);
    reflectedLight.directDiffuse+=material.diffuseColor*directLight.color*(RECIPROCAL_PI*nDotL*fibre);
    // The compressed tapes scatter little of their return along
    // the normal. At a grazing angle their rolled edges stay bright.
    float mu=nDotL*nDotV;
    float facing=smoothstep(.10,.65,mu)*smoothstep(.36,.77,phase);
    float nap=fibreLoss*(wrap?.14+.615*facing:.16+.69*nDotL*nDotV);
    if(wrap||finishId==6.){
     // Masking by the yarns across a folded pocket. Light along the
     // warp can reach the trough. A transverse beam skims its lip.
     // Blend longitudinal tension with the local tangent on a rounded
     // head. Let the folds die out over the shoulder, not at its rim.
     vec3 axisL=viewMatrix[2].xyz;
     float bendL=dot(axisL,nonPerturbedNormal);
     vec3 warpL=axisL-(wrap?1.:.36)*bendL*nonPerturbedNormal;
     float along=dot(warpL,directLight.direction)*inversesqrt(max(dot(warpL,warpL),.01));
     float across=exp(-36.*along*along);
     // The weft follows the changing circumference at a tank head.
     // As the gores converge the projected yarn directions fan out.
     if(finishId==6.)across*=1.-smoothstep(.16,.68,abs(bendL));
     // The two projected flanks trade visible area as the cloth
     // tilts. The rolled tape stays compressed. Only the current
     // direct beam participates in this directional response.
     float loss=.92*flank;
     if(wrap){
      across=smoothstep(.03,.96,across);
      float tilt=clamp(.54*flank,-.88,.88);
      float returnL=min(3.2,.38*(1.-tilt)/(1.+tilt)+.008*tilt*tilt);
      loss=(1.-returnL)*(1.-.82*fibreLoss);
     }
     float maskL=(.012+.988*across)*smoothstep(.18,.55,dot(nonPerturbedNormal,directLight.direction));
     // At higher incidence the upper lip catches light. Keep the
     // signed response on the sunward face as its normal flattens
     // under minification. Do not darken the lee side of the jacket.
     float rake=smoothstep(.14,.35,abs(along))*smoothstep(.24,.79,dot(nonPerturbedNormal,directLight.direction));
     float lip=wrap?.14*flank*sign(along):.085*flank;
     nap+=(maskL*loss-rake*lip)*(1.-nap);
    }
    reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,priorDiffuse,nap);
   }
   if(metalFilm){
    vec3 H=normalize(geometryViewDir+directLight.direction);
    vec3 mac=normalize(nonPerturbedNormal+side*(
     lobe.x*tx*inversesqrt(max(1.e-25,dot(tx,tx)))+
     lobe.y*ty*inversesqrt(max(1.e-25,dot(ty,ty)))));
    float nh=max(0.,dot(mac,H)),nv=max(.18,dot(mac,geometryViewDir));
    float nl=smoothstep(0.,.22,dot(mac,directLight.direction));
    float variance=.029+.022*spread;
    float dist=exp((nh*nh-1.)/variance)*RECIPROCAL_PI/variance;
    // A finite solar disc and subpixel folds limit the peak of the
    // broad term. Leave sharp, resolved GGX glints in the narrow term.
    float core=.25*nl*dist/nv;
    float tail=(skirt?.019:.06)*nl*exp((nh*nh-1.)/.22);
    if(skirt)tail+=.061*nl*pow(1.-saturate(dot(mac,directLight.direction)),1.3);
    vec3 wide=directLight.color*(core/(1.+(skirt?.766:1.1)*core)+tail)*material.specularColor;
    reflectedLight.directSpecular=mix(reflectedLight.directSpecular,prior+wide,.61);
   }}`)
  // Average the terrain and nearby hardware over the reflected cone.
  // Use the survey for resolved ground shadows and the projected hull
  // for the large footprint near grazing incidence.
  sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   // Modulate only the existing terrain survey. Its highest sample is
   // at 5.5 m. Above this, the deck masks soil from the upper courses.
   vec3 worldN=geometryNormal*mat3(viewMatrix);
   vec3 local=p+podBase;
   float heightL=max(0.,local.z);
   float openL=smoothstep(1.7,4.,length(local.xy));
   float downL=saturate(.5-.5*worldN.z);
   float lowL=1.-smoothstep(.5,6.1,heightL);
   float upperL=1.-smoothstep(7.62,11.52,heightL);
   float deckL=mix(.62,1.53,upperL)*mix(.83,1.29,openL);
   float bodyL=mix(.43,1.52,openL)+lowL*(.61+.93*openL);
   float returnL=mix(bodyL,deckL,smoothstep(6.3,7.7,heightL));
   // Moving crane members use their own rotating frames. The survey
   // already samples them in world space. Keep direct floodlight separate.
   if(vCoat.w>.5||abs(podBase.x)>1.)irradiance*=returnL*(.54+1.29*downL);
   ${kit.landingPad?`{
    vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 N=worldN;
    vec4 skyReturn=vec4(0.);
    ${cargoLighting(kit.landingPad)}
    irradiance+=skyReturn.rgb;
   }`:''}
   // Spill on the fixed hardware only, from the two adjacent lamp
   // pairs. 135 lm/W, cosine lobes normalised over one hemisphere.
   if(vCoat.w>.5){
    vec3 nl=geometryNormal*mat3(viewMatrix);
    if(p.z<5.98&&length(p.xy)>3.92){
     vec2 signL=sign(p.xy);
     vec3 deltaL=vec3(signL*vec2(4.21,.235),6.01)-p;
      vec3 axisL=normalize(vec3(signL*vec2(-.041,-.124),.143));
     float fluxL=0.,specL=0.;
     vec3 mirrorL=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
     for(int j=0;j<2;j++){
      vec3 dirL=normalize(deltaL);
       // Two concentric lobes per lens. Direct 75% into a 14 degree
       // half-power cone and retain broad spill on the access steps.
       float xL=max(0.,dot(dirL,axisL));
       float beamL=18.*pow(xL,23.)+1.5*pow(xL,5.);
       float hitL=max(0.,dot(dirL,nl))*beamL/max(.12,dot(deltaL,deltaL));
      fluxL+=hitL;
      float coneL=1./max(.001,.006/max(.01,dot(deltaL,deltaL))+pow(material.roughness,4.));
      specL+=hitL*coneL*exp((dot(mirrorL,dirL)-1.)*coneL);
      deltaL=vec3(signL*vec2(.235,4.21),6.01)-p;
       axisL=normalize(vec3(signL*vec2(-.124,-.041),.143));
     }
      vec3 lampL=vec3(1.,.972,.924)*${(135*540*SENSOR/(136000*2*Math.PI)).toFixed(4)};
     irradiance+=lampL*fluxL;
     radiance+=lampL*specL*(.5*RECIPROCAL_PI);
    }
   }
   // Elliptical beam, broad along the service lane. The cutoff baffle
   // hides the top of the lamp from the upper courses of the cargo.
   if((vCoat.w>.5||abs(podBase.x)>1.)&&heightL>7.64&&heightL<9.31&&abs(local.x)>2.21){
    float s=sign(local.x);
    vec3 toLamp=vec3(3.51*s,-2.145,9.35)-local;
    vec3 d=normalize(toLamp);
    float incidence=max(0.,dot(d,worldN));
    float aim=max(0.,dot(d,normalize(vec3(.31*s,-1.18,1.65))));
    float across=dot(d,normalize(vec3(1.,0.,-.188*s)));
    float fan=pow(aim,2.)*exp(-5.*across*across)*smoothstep(.19,1.06,toLamp.z);
    float power=incidence*fan/max(.36,dot(toLamp,toLamp));
    irradiance+=vec3(1.,.972,.924)*power*${(18*135*185*SENSOR/(136000*2*Math.PI)).toFixed(4)};
   }
   #if NUM_DIR_LIGHTS > 0
    if(finishId==4.){
     float angle=1.-saturate(dot(geometryNormal,geometryViewDir));
     vec3 glint=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
     vec3 tint=mix(vec3(.085,.19,.52),vec3(.46,.17,.47),smoothstep(.08,.65,angle));
     float beam=saturate(dot(directionalLights[0].direction,geometryNormal));
     radiance+=directionalLights[0].color*(RECIPROCAL_PI*beam)*tint*
      (.18+.82*exp(-82.*pow(abs(glint.z+.35),2.))+.48*angle);
     radiance*=vec3(.46,.73,1.);
     radiance+=irradiance*RECIPROCAL_PI*tint*(1.+1.4*angle);
    }
    if(metalFilm||(vCoat.w>.5&&(finishId==7.||finishId==9.||p.z<2.19)&&p.z<7.7)){
     vec3 rayL=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
     vec3 sunL=directionalLights[0].direction*mat3(viewMatrix);
     // Correct the Lambert estimate of the survey for the illuminated
     // soil's disk function at grazing exit angles (see regolith.mjs).
     float mu=max(0.,-rayL.z),inc=max(0.,sunL.z);
     float phaseL=clamp(dot(-rayL,sunL),-.999,.999);
     float surgeL=1.+.7/(1.+sqrt((1.-phaseL)/(1.+phaseL))/.06);
     float diskL=2.*surgeL/(max(.04,inc+mu)*(1.+.28*(2.-inc-mu)));
     vec3 atL=p+podBase;
     vec3 solar=directionalLights[0].color*RECIPROCAL_PI;
     if(metalFilm){
      float width=spread*spread;
      float horizon=.5-.5*rayL.z*inversesqrt(rayL.z*rayL.z+width);
      horizon*=smoothstep(-.26,1.12,horizon);
      float reach=min(55.,heightL/max(.08,mu+.32*spread));
      vec2 patchL=atL.xy+reach*rayL.xy;
      float r=length(patchL);
      vec2 axis=normalize(sunL.xy+vec2(.00001));
      float along=clamp(-dot(axis,patchL),0.,min(46.,10./max(inc,.01)));
      float blurL=.3+spread*reach;
      float freeL=smoothstep(3.85-blurL,4.6+blurL,length(patchL+along*axis));
      freeL*=smoothstep(2.,5.7,r);
      float disk=min(4.1,diskL)*(.74+.58*phaseL*phaseL);
      float terrain=.12*inc*horizon*mix(.03,1.,freeL)*disk;
      vec3 resolved=radiance*min(3.6,diskL)*smoothstep(2.,5.,r);
      radiance=mix(solar*terrain,resolved,.32/(1.+5.*spread));
     }else radiance*=mix(1.,min(4.,diskL),smoothstep(0.,.1,inc));
     // At the open bell, the bright horizon is reflected over a
     // wide angle by the hot wall. Use the measured diffuse ground flux.
     if(bellWall){
      float wall=smoothstep(.24,.85,1.-abs(rayL.z));
      radiance+=irradiance*RECIPROCAL_PI*wall*min(2.,diskL);
     }
     // Convolve the silhouettes of the deck, white oxygen tanks and
     // sloping legs. A hit replaces the part of the ground it obscures.
     if(metalFilm&&atL.z<5.94){
      float t=(5.96-atL.z)/max(.04,rayL.z);
      float d=length(atL.xy+t*rayL.xy);
      float w=.035+t*spread;
      float lid=smoothstep(0.,spread,rayL.z)*(1.-smoothstep(3.98-w,4.06+w,d));
      radiance=mix(radiance,solar*(.021*inc*smoothstep(1.3,4.,d)),lid);
     }
     float gain=0.,cover=0.;
     vec2 originL=vec2(2.94,0.);
     for(int j=0;j<4;j++){
      vec3 delta=vec3(originL,4.2)-atL;
      float along=dot(delta,rayL);
      delta.z+=clamp(rayL.z*max(0.,along)-delta.z,-.68,.68);
      along=dot(delta,rayL);
      if(along>0.&&along<6.){
       vec3 edge=along*rayL-delta;
       float d=length(edge),w=.045+spread*along*.73;
       float fill=(1.-smoothstep(1.04-w,1.04+w,d))/(1.+w*w*.47);
       vec3 surface=normalize(edge-rayL*sqrt(max(.04,1.0816-d*d)));
       float top=smoothstep(0.,.6,6.-delta.z-atL.z-surface.z);
       float lit=smoothstep(-1.3,.36,dot(originL,sunL.xy));
       float flux=.78*lit*top*max(0.,dot(sunL,surface))+.041*inc*(1.-surface.z);
       cover=max(cover,fill);
       gain=max(gain,fill*flux);
      }
      vec2 diagonal=vec2(originL.x-originL.y,originL.y+originL.x);
      vec3 strut=vec3(diagonal*(1.95-.156*clamp(atL.z,0.,6.)),atL.z)-atL;
      vec3 tangent=normalize(vec3(-.156*diagonal,1.));
      float t=dot(strut,rayL);
      if(t>.32&&t<4.){
       strut+=tangent*clamp(t*dot(rayL,tangent),.4-atL.z,6.-atL.z);
       float w=.17+spread*t;
       float occ=.17/w*exp(-dot(strut-rayL*t,strut-rayL*t)/(w*w));
       float rim=saturate(dot(-rayL,sunL)*.5+.5);
       gain=max(gain,occ*(.027*inc+.47*rim));
      }
      originL=vec2(-originL.y,originL.x);
     }
     radiance=radiance*(1.-cover)+solar*gain;
     // Overlapping shield petals see the soil through the gaps
     // between bells. The broad lobe samples the directional survey,
     // with the resolved reflection retained on each folded facet.
     if(metalFilm&&vCoat.w>.5&&p.z<2.3){
      float aperture=smoothstep(.24,3.,radiusL);
      float scatter=(.22+.34*spread)*downL;
      radiance=mix(radiance,irradiance*RECIPROCAL_PI*(.32+.36*aperture),scatter);
     }
     if(metalFilm&&vCoat.y<.969){
      float pale=smoothstep(.0,.16,dot(radiance,vec3(.333))/max(1.,solar.g));
      radiance*=mix(vec3(1.13,.88,.81),vec3(1.12,1.16,1.32),pale);
      // The bent skirt has a second return along the upturned hem.
      if(skirt)radiance*=1.+2.8*pow(1.-saturate(dot(nonPerturbedNormal,geometryViewDir)),1.25);
     }
    }
   #endif
  `)
 }
 return m
}
