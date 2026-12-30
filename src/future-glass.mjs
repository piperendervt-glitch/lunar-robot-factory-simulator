import * as T from 'three'
import {reflectedBeds,housePalette,deckLux} from './future-spill.mjs'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {lampLines,cropRows,lampReadings} from './future-crops.mjs'
import {domeSpec as spec,vestibuleShell} from './future-dome-spec.mjs'

// Clip the finite segment from a pane to a reflected diffuser. The
// entrance and its roof are chamfered boxes: three axial slabs and
// two diagonal ones. Use the same dimensions as the opaque mesh.
const entryTest=vestibuleShell.map(({centre,size,cut})=>
 `behindEntry(inHouse-vec3(${centre}),ray*t,vec3(${size.map(v=>v/2)}),${cut})`).join('||')
const entryClip=`
 vec2 entrySlab(float p,float d,float radius){
  if(d==0.)return abs(p)<=radius?vec2(0.,1.):vec2(1.,0.);
  vec2 pair=(vec2(-radius,radius)-p)/d;
  return d>0.?pair:pair.yx;
 }
 bool behindEntry(vec3 p,vec3 delta,vec3 h,float cut){
  vec2 x=entrySlab(p.x,delta.x,h.x);
  vec2 y=entrySlab(p.y,delta.y,h.y);
  vec2 z=entrySlab(p.z,delta.z,h.z);
  float limit=h.x+h.y-cut;
  vec2 a=entrySlab(p.x+p.y,delta.x+delta.y,limit);
  vec2 b=entrySlab(p.x-p.y,delta.x-delta.y,limit);
  float enter=max(max(max(x.x,y.x),z.x),max(a.x,b.x));
  float leave=min(min(min(x.y,y.y),z.y),min(a.y,b.y));
  return max(0.,enter)<min(1.,leave);
 }`

// Six uncoated vacuum/glass interfaces, index 1.5. Multiple incoherent
// reflections give R6 = 6R/(1+5R). The remaining flux traverses the
// glass with 95% survival at normal incidence, giving T = .76.
const layers=6,survival=spec.glassTransmission/(1-layers/(25+layers-1))
const fresnel=`
 vec2 glazeRT(float c){
  float t=sqrt(1.-(1.-c*c)/2.25);
  vec2 a=vec2(c,1.5*c),b=vec2(1.5*t,t);
  vec2 ratio=(a-b)/(a+b);
  float r=.5*dot(ratio,ratio);
  float R=${layers}.0*r/(1.+${layers-1}.0*r);
  return vec2(R,(1.-R)*pow(${survival.toFixed(6)},1./t));
 }`

// Inner faces are depth-tested against actual plants and fittings. A
// reflected ray may see either inclined emitting face of the strip.
function inner(g){
 const lines=lampLines().map(line=>new T.Vector4(...line))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,
  uniforms:{lines:{value:lines},level:{value:lampReadings().map(q=>new T.Vector2(...q))},tops:{value:cropRows().map(q=>new T.Vector4(...q))}},
  vertexShader:`
   attribute vec3 chamberP;
   varying vec3 panel,look;
   void main(){
    panel=chamberP;
    look=cameraPosition-position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 panel,look;
   uniform vec2 level[${lines.length}];
   uniform vec4 lines[${lines.length}],tops[${lines.length}];
   ${fresnel}
   ${housePalette}
   void main(){
    vec3 n=normalize(cross(dFdx(panel),dFdy(panel))),v=normalize(look);
    vec3 ray=reflect(-v,n);
    vec2 rt=glazeRT(abs(dot(v,n)));
    // Same specular half-width as the outer .12 roughness coating.
    float spread=max(2.*.12*.12,length(fwidth(v)));
    vec2 u=ray.yz;
    float q=max(.000001,dot(u,u)),hit=0.;
    // 30 degree emitters. Project their apparent combined width on
    // the plane perpendicular to the reflected sightline.
    float width=${(.5*spec.lampWidth).toFixed(4)}*
      (max(0.,.8660254*ray.z+.5*ray.y)+max(0.,.8660254*ray.z-.5*ray.y));
    float bed=0.,cd=0.,openRack=0.;
    for(int i=0;i<${lines.length};i++){
     // A downward reflection can see the illuminated canopy. Test
     // the footprint and height of each tread, leaving the aisles dark.
     vec4 row=tops[i];
     float reach=(panel.z-row.w)/max(.0001,-ray.z);
     if(ray.z<0.&&reach>0.){
      vec2 qBed=abs(panel.xy+reach*ray.xy);
      float boundary=min(min(qBed.x-row.x,row.y-qBed.x),1.05-abs(qBed.y-row.z));
      // Reflected rows have the same openings between trays. Integrate
      // the leaves into the footprint of the specular ray at distance.
      vec2 pitch=qBed/vec2(.39,.31);
      vec2 f=abs(fract(pitch)-.5);
      float fill=1.-smoothstep(.31,.49,max(f.x,f.y));
      float cover=mix(fill,.64,smoothstep(.08,.31,reach*spread));
      float visible=smoothstep(-.16,.16,boundary);
      float foliage=level[i].y*cover*visible;
      // The rest of this footprint sees the grey tray or aisle.
      // Pick a single row, never sum overlapping projected beds.
      if(foliage>bed){
       bed=foliage;
       openRack=level[i].y*(1.-cover)*visible+${deckLux.toFixed(3)}*(1.-visible);
      }
     }
     vec4 light=lines[i];
     for(int k=-1;k<=1;k+=2){
      vec2 d=vec2(float(k)*light.z,light.w)-panel.yz;
      float t=dot(d,u)/q,x=abs(panel.x+t*ray.x);
      if(t<=0.)continue;
      float crossTrack=abs(d.y*u.x-d.x*u.y);
      float footprint=max(.001,t*spread);
      float end=smoothstep(-footprint,footprint,min(x-light.x,light.y-x));
      float cover=smoothstep(-footprint,footprint,crossTrack+.5*width)
                 -smoothstep(-footprint,footprint,crossTrack-.5*width);
      if(end*cover>hit){hit=end*cover;cd=level[i].x;}
     }
    }
    vec3 lamp=vec3(${spec.tint.join(',')})*${(SENSOR/136000).toFixed(6)};
    vec3 leaves=bedColour(bed,openRack)*${(SENSOR*spec.reflectedLeafShare/(Math.PI*136000)).toFixed(9)};
    gl_FragColor=vec4(mix(leaves*bed,lamp*cd,hit)*(rt.x/(1.-rt.y)),1.-rt.y);
   }`})
 const back=new T.Mesh(g,m)
 back.name='inner-glazing'
 back.renderOrder=-1
 return back
}

export function glass(grid,plan,ground){
 const {domes}=plan,points=[],dist=[],local=[],wedge=[]
 const panel=grid.points.map(p=>new T.Vector3(...p))
 // Three interpolated distances in metres to the retaining bars.
 for(const {x,y,z} of domes)for(const face of grid.faces){
  // Surveyed panel normals vary by 0.2 to 0.5 degrees at the seals.
  const k=points.length/9,angle=k*2.39996323
  const slope=Math.tan((.35+.15*Math.sin(k*41.7))*Math.PI/180)
  for(let i=0;i<3;i++){
   wedge.push(slope*Math.cos(angle),slope*Math.sin(angle),0)
   const a=panel[face[i]],b=panel[face[(i+1)%3]],c=panel[face[(i+2)%3]]
   const h=new T.Line3(b,c).closestPointToPoint(a,false,new T.Vector3()).distanceTo(a)
   dist.push(i===0?h:0,i===1?h:0,i===2?h:0)
   local.push(a.x,a.y,a.z)
   points.push(x+a.x,y+a.y,z+a.z)
  }
 }
 const g=new T.BufferGeometry()
 for(const [key,list] of Object.entries({position:points,edgeM:dist,chamberP:local,wedge}))
  g.setAttribute(key,new T.Float32BufferAttribute(list,3))
 g.computeVertexNormals()
 const poles=plan.lamps.filter(p=>domes.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<70))
  .map(p=>new T.Vector3(p.x,p.y,p.z+p.height-.563))
 // A ring sampled at 65 m misses the sunward hills behind it. Survey
 // the skyline from mid-cap, retaining the range for parallax and
 // the actual east and north slopes for direct solar incidence.
 const horizon=[]
 for(const q of domes)for(let i=0;i<32;i++){
  const a=i*Math.PI/16,u=Math.cos(a),v=Math.sin(a),mid=.5*spec.height
  let rise=-Infinity,d=65
  for(let j=65;j<=1420;j*=1.072){
   const slope=(ground(q.x+u*j,q.y+v*j)-q.z-mid)/j
   if(slope>rise){rise=slope;d=j}
  }
  const x=q.x+d*u,y=q.y+d*v
  horizon.push(new T.Vector4((ground(x-2,y)-ground(x+2,y))/4,
   (ground(x,y-2)-ground(x,y+2))/4,1/d,rise+mid/d))
 }
 const m=new T.MeshStandardMaterial({transparent:true,depthWrite:false,flatShading:true,roughness:.12,color:0x605f5b})
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  Object.assign(sh.uniforms,{poles:{value:poles},rimHeight:{value:horizon}})
  const vary='varying vec3 paneP,rims,errorXY,inHouse;varying float localZ;\n'
  sh.vertexShader='attribute vec3 edgeM,chamberP,wedge;\n'+vary+sh.vertexShader
   .replace('#include <begin_vertex>','$&\npaneP=position;inHouse=chamberP;rims=edgeM;errorXY=wedge;localZ=chamberP.z;')
  sh.fragmentShader=vary+fresnel+reflectedBeds+entryClip+`
    uniform vec3 poles[${poles.length}];
    uniform vec4 rimHeight[64];
   `+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>',`$&
    float d=min(rims.x,min(rims.y,rims.z));
    float pixel=max(.0001,fwidth(d));
    float skirt=1.-smoothstep(.45,1.76,localZ);
    vec3 cells=fract(floor(paneP*66.)*vec3(.143,.411,.715));
    float grit=fract(dot(cells,cells.yzx+13.));
    #ifdef TOUR_SOFT_SUN
     // Once a pixel spans a 15 mm dust cell, sample its mean
     // instead of modulating the GGX peak by a random cell.
     float distant=smoothstep(21.,45.,length(vViewPosition));
     vec3 span=fwidth(paneP);
     grit=mix(grit,.5,distant*smoothstep(.5,1.,66.*max(max(span.x,span.y),span.z)));
    #endif
    float rim=1.-smoothstep(.062,.122+pixel,d);
    // A projected fraction of the fallout remains on the upper facets.
    float upward=max(0.,normalize(cross(dFdx(paneP),dFdy(paneP))).z);
    float dust=clamp((.68*skirt+.41*rim+.115*upward)*(.62+.38*grit),0.,.9);
    roughnessFactor+=.22*dust;`)
   .replace('#include <normal_fragment_maps>',`$&
    vec3 axis=normalize(cross(normal,mat3(viewMatrix)*vec3(0.,1.,.014)));
    normal=normalize(normal+axis*errorXY.x+cross(normal,axis)*errorXY.y);
    // Polished radius outside the 57 mm frame. Roll toward the edge,
    // integrating the unresolved part into a wider specular lobe.
    vec3 along=dFdx(vViewPosition)*dFdy(d)-dFdy(vViewPosition)*dFdx(d);
    vec3 tilt=cross(normal,along);
    vec3 flatN=normal;
    vec3 edgeN=tilt*inversesqrt(max(1.e-18,dot(tilt,tilt)));
    float bevel=1.-smoothstep(.057,.105+pixel*.5,d);
    #ifdef TOUR_SOFT_SUN
     // The retaining bar hides the first 57 mm. Integrate only the
     // visible 48 mm arc when the footprint is wider than the roll.
     float cover=clamp((.105-d)/pixel+.5,0.,1.)-clamp((.057-d)/pixel+.5,0.,1.);
     float unresolved=distant*smoothstep(.024,.096,pixel);
     bevel=mix(bevel,.5*cover,unresolved);
    #endif
    float roll=1.22*bevel;
    normal=normalize(normal*cos(roll)+tilt*inversesqrt(max(1.e-18,dot(tilt,tilt)))*sin(roll));
    roughnessFactor+=bevel*min(.28,4.*pixel);
    #ifdef TOUR_SOFT_SUN
     // The slope varies across the arc. Bound its variance on
     // grazing faces where a linear slope approximation fails.
     float arcVariance=.04*unresolved*cover;
     roughnessFactor=sqrt(sqrt(pow2(pow2(roughnessFactor))+arcVariance));
    #endif`)
   .replace('#include <opaque_fragment>',`
    vec2 rt=glazeRT(abs(dot(geometryNormal,geometryViewDir)));
    vec3 ray=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
    vec3 sun=directionalLights[0].direction*mat3(viewMatrix);
    float sector=mod(atan(ray.y,ray.x)*5.09295818,32.);
    int first=paneP.x>${(.5*(domes[0].x+domes[1].x)).toFixed(4)}?0:32;
    vec4 slope=mix(rimHeight[first+int(sector)],rimHeight[first+(int(sector)+1)%32],fract(sector));
    float elevation=ray.z/max(.001,length(ray.xy))+localZ*slope.z;
    float width=max(.006,2.*roughnessFactor*roughnessFactor);
    float land=1.-smoothstep(slope.w-width,slope.w+width,elevation);
    vec3 outside=directionalLights[0].color*vec3(.12,.115,.108)*RECIPROCAL_PI*
     max(0.,dot(sun,normalize(vec3(slope.xy,1.))))*land;
    // Resolve nearby reflected soil against the same sun and work-light
    // survey as the walls. The rim takes over beyond the 65 m probe.
    float reach=localZ/max(.0001,-ray.z);
    vec2 groundHit=paneP.xy+ray.xy*min(65.,reach);
    float soilExit=textureLod(tourFlux,soilUV(groundHit,0.,soilLevel(groundHit)),0.).y;
    outside=mix(vec3(soilExit*${SENSOR.toFixed(1)}*RECIPROCAL_PI),outside,smoothstep(48.,65.,reach));
    for(int k=0;k<${poles.length};k++){
     vec3 lightN=vec3(.28054,-.64545,-.71035);
     vec3 rel=poles[k]+.264*lightN-paneP;
     float toward=-dot(ray,lightN);
     float t=-dot(rel,lightN)/max(.0001,toward);
     if(t<=0.||toward<=0.)continue;
     vec3 offset=rel-ray*t;
     float a=abs(dot(offset.xy,vec2(.91712,.39861)));
     float b=abs(dot(offset,vec3(.28315,-.65146,.70385)));
     // Integrate each reflected diffuser over the width of the
     // rough specular lobe. Preserve flux for sub-lobe fixtures.
     float blur=.04+2.*roughnessFactor*roughnessFactor*t;
     vec2 halfSize=vec2(.9185,.4125),dXY=vec2(abs(a-1.25),b);
     vec2 cover=smoothstep(-blur,blur,dXY+halfSize)-smoothstep(-blur,blur,dXY-halfSize);
     float bank=cover.x*cover.y;
     if(bank>0.&&(${entryTest}))continue;
     outside+=bank*${(6.4*SENSOR).toFixed(2)}*vec3(1.,.956,.90);
    }
    float single=.04+.96*pow(1.-abs(dot(geometryNormal,geometryViewDir)),5.);
    vec3 coat=rt.x*(outside+reflectedLight.directSpecular/single);
    // Resolve the rolled perimeter at wide angles. Average four equal
    // strips of the 48 mm radius across the pixel. A strip only reflects
    // the soil when its mirror direction crosses the surface.
    float arc=clamp((.105-d)/pixel+.5,0.,1.)-clamp((.057-d)/pixel+.5,0.,1.);
    if(arc>0.&&pixel>.012){
     vec3 gloss=vec3(0.);
     for(int j=0;j<4;j++){
      float turn=1.22*(float(j)+.5)/4.;
      vec3 curved=flatN*cos(turn)+edgeN*sin(turn);
      vec3 back=reflect(-geometryViewDir,curved)*mat3(viewMatrix);
      if(back.z>=0.)continue;
      vec2 hit=paneP.xy+back.xy*min(65.,localZ/max(.001,-back.z));
      float flux=textureLod(tourFlux,soilUV(hit,0.,soilLevel(hit)),0.).y;
      gloss+=vec3(flux*${SENSOR.toFixed(1)}*RECIPROCAL_PI*glazeRT(abs(dot(curved,geometryViewDir))).x);
     }
     coat=mix(coat,.25*gloss+rt.x*reflectedLight.directSpecular/single,arc);
    }
    diffuseColor.a=1.-rt.y*(1.-dust);
    // Fines on the pane scatter light transmitted from the canopy.
    vec3 foliage=fromBeds(inHouse,-geometryNormal*mat3(viewMatrix))*rt.y;
    vec3 scatter=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+foliage*diffuseColor.rgb*RECIPROCAL_PI;
    outgoingLight=mix(coat,scatter,dust)/diffuseColor.a;
    $&`)
 }
 const mesh=new T.Mesh(g,m)
 mesh.receiveShadow=true
 mesh.name='laminated-glazing'
 mesh.add(inner(g))
 return mesh
}
