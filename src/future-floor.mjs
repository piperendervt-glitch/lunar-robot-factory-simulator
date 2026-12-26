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
    B((l+r)/2,y,-.071,r-l-.013,pitchY-.014,.166,
     ['878682','82817e','858581','838281','898884'][(i*11+j*31+i*j)%5],.043,.014)
   }
  }
 },false)
 const contacts=contactField(),s=15/length
 contacts.plate(0,0,samples.map(([x,y,r,k])=>[x*s,y*s,0,r*s,k]))
 const m=o.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.045,roughness:.876})
 m.userData.hardware=true
 m.userData.room=true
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
  `)
  solarShader(sh)
  localLight(sh,m)
  contacts.bind(sh)
  bindScans(sh,kit.scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,kit.scans)
 }
 o.name='firedFloor'
 return o
}
