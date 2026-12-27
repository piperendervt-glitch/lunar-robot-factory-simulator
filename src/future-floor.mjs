// Sintered aprons inside the hall and the assembly works. The surveyed
// height is the top datum. Shoes, wheels and baseplates occupy its last
// 12 mm of dusty wearing course. Contacts are in the same local frame.
import * as T from 'three'
import {box as B} from './mesh.mjs'
import {contactField,solarShader} from './shadows.mjs'
import {localLight} from './photo-light.mjs'
import {grouserCut} from './track-surface.mjs'
import {EXCAVATOR} from './heavy.mjs'

let tread
const pitch=Math.PI*EXCAVATOR.D/32
function prints(){
 if(tread)return tread
 const n=96,data=new Uint8Array(n*n)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const x=pitch*((i+.5)/n-.5),y=EXCAVATOR.b*Math.abs((j+.5)/n-.5)
  data[i+j*n]=Math.round(255*Math.max(grouserCut(x,y),grouserCut(x+pitch,y),grouserCut(x-pitch,y)))
 }
 const t=tread=new T.DataTexture(data,n,n,T.RedFormat)
 t.magFilter=T.LinearFilter
 t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true
 t.wrapS=T.RepeatWrapping
 t.needsUpdate=true
 return t
}
import {bindScans,scanCeramic} from './scan-finish.mjs'
export function firedFloor(kit,p,samples){
 const radius=p.radius&&p.radius-p.thickness,straight=p.length/2-(p.radius||0)
 const end=radius?straight+radius:p.length/2
 const length=2*end,rows=Math.round(length/4),pitchY=length/rows
 const width=radius?2*radius:p.width,columns=Math.round(width/3.65),pitchX=width/columns
 // Assembly aisles have a grey abrasion-resistant wearing coat.
 // The chips range from 0.33 to 0.45 in linear diffuse reflectance
 // before powder and tread wear. The firing bed remains exposed at cuts.
 // The hall carries a lighter ceramic grit for inspection work.
 const stock=radius?['c1c0bc','bdbcb9','b9b8b5','c6c5bf','c2c1bd']:['a6a5a2','a1a09c','9f9d9b','b4b3ad','acabaa']
 const o=kit.mesh(()=>{
  for(let i=0;i<rows;i++){
   const y=(i+.5)*pitchY-end
   const a=Math.max(0,Math.abs(y)-straight+pitchY/2)
   const limit=radius?Math.sqrt(Math.max(0,radius*radius-a*a))+.18:width/2
   const edge=radius?Math.max(limit,y<0?p.opening.width/2:0):limit
   if(edge<.5)continue
   for(let j=0;j<columns;j++){
    const l=Math.max(-edge,j*pitchX-width/2),r=Math.min(edge,(j+1)*pitchX-width/2)
    if(r-l<.045)continue
    B((l+r)/2,y,-.071,r-l-.013,pitchY-.014,.166,stock[(i*11+j*31+i*j)%5],.043,.014)
   }
  }
 },false)
 const contacts=contactField(),s=15/length
 contacts.plate(0,0,samples.map(([x,y,r,k])=>[x*s,y*s,0,r*s,k]))
 const m=o.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.045,roughness:.876})
 m.userData.hardware=true
 m.userData.room='workshop'
 kit.slabs?.push(m)
 m.customProgramCacheKey=()=>'fired-apron-'+length
 m.onBeforeCompile=sh=>{
  sh.uniforms.bedDust={value:kit.terrain.map}
  sh.uniforms.heel={value:prints()}
  sh.vertexShader='varying vec3 deckP;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\ndeckP=position;')
  sh.fragmentShader='varying vec3 deckP;uniform sampler2D bedDust,heel;\n'+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec3 vWorld=deckP*${s};
   vec2 pos=deckP.xy;
   float grain=texture2D(bedDust,pos*.49).g-.58;
   float dust=texture2D(bedDust,pos*.038).g-.58;
   float soil=texture2D(bedDust,pos*.119-.49).g-.58;
   float across=abs(pos.x+.081*sin(pos.y*.241))-${EXCAVATOR.track};
   float run=1.-smoothstep(.335,.471,abs(across)+.046*grain);
   float teeth=texture2D(heel,vec2(pos.y/${pitch},.5+across/${EXCAVATOR.b})).r;
   float lip=1.-smoothstep(.023,.12,abs(.433-abs(across))+.042*grain);
   float lane=abs(abs(pos.x)-7.43);
   float px=min(.19,length(fwidth(pos)));
   float line=1.-smoothstep(.036,.057+px,lane);
   float pad=1.-smoothstep(.41,.52+px,abs(fract(pos.y/4.)-.5));
   float mark=smoothstep(.08,.28,abs(fract(pos.y/3.937)-.5));
   float seam=abs(fract(pos.x/${pitchX}+${(columns*.5%1).toFixed(1)})-.5);
   float tint=clamp(.94+.44*soil+.59*dust+.48*grain,.47,1.416);
   tint*=1.-(.174+.39*teeth)*run*(.73+.17*sin(pos.y*1.42)+soil)+.139*lip;
   tint*=.945+.055*pad+.033*seam;
   diffuseColor.rgb*=mix(vec3(tint),vec3(1.73,1.176,.472)*tint,line*(.62+.33*mark));
   ${radius?'':`
   // Sintered soil, polished by repeated departures. Grime collects
   // in the 32 grouser impressions and beneath the shaft bearings.
   float rut=abs(across+.073*soil);
   float wheel=1.-smoothstep(.29,.433+px*.5,rut);
   float older=1.-smoothstep(.264,.48,abs(across-.47-.26*sin(pos.y*.097)));
   float stepWear=clamp(.37+.52*teeth-.19*soil,.08,.93);
   float wax=clamp(wheel*stepWear+older*.23,0.,1.);
   float foot=texture2D(uFeet,.5+vWorld.xy/16.).r;
   float leak=smoothstep(.058,.22,grain*.42+soil+.34*dust+.28*foot);
   float oil=leak*clamp(foot+wax+.31*older,0.,1.);
   // Drips under the loading cylinders and at the hopper skids.
   vec2 dripBay=vec2(abs(pos.x)-20.,mod(pos.y,28.)-14.);
   vec2 jack=vec2(abs(dripBay.x)-4.3,abs(dripBay.y)-6.17);
   float pool=min(length(jack*vec2(.83,1.29)),length(vec2(abs(pos.x)-30.7,abs(dripBay.y)-6.534)));
   pool=min(pool,length(vec2(across*.78,pos.y-77.4)));
   float broken=pool+.81*soil+.55*grain+.87*dust;
   // Oil thrown off a wheel seal at the outgoing axle check. Small
   // satellites lie along the next half-turn towards the door.
   vec2 sealDrip=vec2(across,pos.y-81.3);
   float drops=min(length(sealDrip*vec2(1.23,.83)),
    length((sealDrip-vec2(.17,.73))*vec2(2.7,2.1)));
   oil=max(oil,1.-smoothstep(.12,.39,drops+.38*grain+.46*soil));
   oil=max(oil,1.-smoothstep(.49,1.13,broken));
   oil=max(oil,.72*smoothstep(.03,.35,foot+.24*soil));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.028,.026),wax);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.011,.009),oil);`}
  `)
  if(!radius)sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',
   '$&\nroughnessFactor=mix(roughnessFactor-.18*wax,.27,oil);')
  solarShader(sh)
  localLight(sh,m)
  contacts.bind(sh,!radius)
  bindScans(sh,kit.scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,kit.scans)
 }
 o.name='firedFloor'
 return o
}
