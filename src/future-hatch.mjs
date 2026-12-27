// Pedestrian pressure lock. Distances along its axis are positive
// out from the pole of the shield. The 210 mm grate continues the
// inner floor all the way to the outer step.
import {box as B,rod as R,sheet,tilt,cyl as C} from './mesh.mjs'
import {both,ring,tau} from './heavy-geometry.mjs'
import {lockTopLm,lockSideLm} from './future-hatch-spec.mjs'
import {coneBeam} from './future-emitters.mjs'

const skirt='776f63',bare='9c9b95',shade='515450',rubber='20221f'
const light='cccac2',trim='914222',hinge='abaea9'
export function pressureLock(close){
 const n=close?48:16
 tilt([0,0,1.98],tau/4,()=>{
  C(0,0,.47,1.67,2.32,bare,n)
  ring(.43,.68,2.084,.48,shade,n)
  ring(.61,.72,2.031,.32,bare,n)
  C(0,0,3.42,1.9,3.86,light,n,.125)
  ring(1.38,1.6,1.922,.26,bare,n)
  ring(5.23,5.403,1.922,.17,bare,n)
  ring(5.398,5.44,1.823,.061,trim,n)
  ring(5.35,5.48,1.751,.102,rubber,n)
  C(0,0,5.46,1.65,.20,'b2b1aa',n,.068)
  // A narrow viewport, with a recessed pane and double seal.
  C(0,.19,5.57,.416,.135,shade,n)
  C(0,.19,5.673,.332,.029,'0c1417',n)
  B(.103,.16,5.697,.044,.583,.022,rubber)
  B(0,.28,5.694,.613,.034,.018,shade)
  ring(5.61,5.69,.425,.06,hinge,n)
  if(close){
   // Subdivide only the paint facing the footway. A thin area of
   // exposed primer follows the path swept by the operator's glove.
   const rows=[]
   for(let k=0;k<=24;k++){
    const r=1.566-k*.062
    rows.push(Array.from({length:73},(_,i)=>[r*Math.cos(i*tau/72),r*Math.sin(i*tau/72),5.563]))
   }
   sheet(rows,'b2b1aa')
   for(const s of both)for(let j=-4;j<=4;j++)
    C(s*.901,.294*j,5.574,.021,.026,bare,6)
   for(const u of [2.113,4.57])ring(u,u+.039,1.91,.03,skirt,n)
   for(const [r,h,num] of [[1.93,.725,36],[1.877,5.42,36],[.401,5.69,12]]){
    for(let i=0;i<num;i++){
     const a=tau*(i+.5)/num
     C(r*Math.cos(a),r*Math.sin(a)+(r<1?.19:0),h,r<1?.014:.038,.048,shade,6)
    }
   }
  }
  // Three dogs and a handwheel on the same spindle.
  C(0,-.665,5.693,.102,.291,shade,10)
  tilt([0,-.665,5.806],0,()=>{
   ring(-.031,.031,.311,.045,trim,close?28:10)
   for(let j=0;j<3;j++)
    R([0,0,0],[.298*Math.cos(tau*j/3),.298*Math.sin(tau*j/3),0],.022,bare,6)
  })
 })
 B(0,-8.92,3.859,1.73,.68,.212,shade,.066)
 B(0,-5.49,4.16,1.53,.268,.163,shade)
 for(const s of both){
  R([s*.54,-5.41,4.17],[s*.54,-9.15,3.938],.027,bare,8)
  R([s*.54,-5.409,3.727],[s*.54,-8.361,3.984],.017,bare,8)
 }
 for(const s of both){
  C(.54*s,-5.42,3.834,.03,.602,bare,8)
  B(.87*s,-5.568,1.88,.013,.021,2.55,skirt)
  B(.64*s,-5.577,.711,.49,.04,.226,skirt,.033)
  B(2.53*s,-3.313,2.778,1.85,.22,.146,bare)
  B(3.397*s,-3.313,2.28,.128,.49,1.119,shade)
  B(s*1.28,-5.534,1.966,.34,.18,1.26,shade,.047)
  for(const z of [1.48,2.43]){
   B(s*1.39,-5.651,z,.579,.158,.17,hinge,.039)
   C(s*1.63,-5.716,z,.085,.38,s>0?bare:shade,8)
  }
  B(s*1.87,-3.71,1.94,.15,1.14,.942,shade,.041)
  B(s*1.932,-3.71,1.94,.07,1.06,.863,hinge)
  B(s*1.91,-4.71,1.951,.14,.346,1.029,shade,.022)
  if(close){
   for(const y of [-4.14,-3.28])for(const z of [1.65,2.19])
    R([s*1.96,y,z],[s*1.991,y,z],.04,rubber,6)
   for(const z of [1.63,1.92,2.21])B(s*1.971,-4.71,z,.045,.272,.2,rubber)
  }
  B(s*.866,-6.34,.121,.103,1.782,.151,shade)
  for(const y of [-5.87,-7.09])C(s*.86,y,.713,.035,1.112,bare,7)
  for(const z of [.651,1.25])R([s*.86,-5.825,z],[s*.86,-7.116,z],.039,z>1?trim:bare,7)
 }
 B(0,-6.34,.114,1.73,1.72,.081,rubber)
 if(close){
  for(let i=-11;i<=11;i++)B(i*.074,-6.34,.18,.019,1.72,.061,bare)
  for(let i=-8;i<=8;i++)B(0,-6.34+i*.1,.179,1.72,.017,.05,bare)
 }else B(0,-6.34,.185,1.73,1.72,.05,skirt)
 B(0,-7.342,.042,1.827,.347,.126,shade,.031)
 B(0,-7.491,.089,1.81,.06,.047,trim)
}
export function lockLights(pane=true){
 B(0,-8.92,3.732,1.48,.46,.057,'ffffff')
 if(pane)tilt([0,0,1.98],tau/4,()=>C(0,.19,5.688,.331,.005,'ffffff',48))
 for(const s of both)for(const z of [1.97,2.28,2.59])
  B(s*3.303,-3.313,z,.092,.43,.225,'ffffff')
}

export function handling(g){
 const {position:p,color:c,dust}=g.attributes
 const sq=x=>x*x
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getY(i)+5.563)>.0003)continue
  const x=p.getX(i),z=p.getZ(i)
  const contact=Math.hypot(x,z-1.315)
  const hand=Math.exp(-sq((contact-.31)/.14))
  const joint=Math.exp(-sq((Math.abs(x)-.87)/.045))
  const grit=Math.max(0,1-z/1.36)
  const rub=.58+.24*Math.sin(33*z-17*x)+.15*Math.sin(82*x+115*z)
  const k=1-rub*(.37*hand+.38*joint+.49*grit)
  c.setXYZ(i,k*c.getX(i),k*c.getY(i),k*c.getZ(i))
  dust.setX(i,.038+rub*(.48*grit+.21*joint))
 }
}

// These are the housing doors, separate from the departure airlock.
// Each group of three side optics shares one live spot at its centroid.
const spot=(axis,lm,angle)=>({...coneBeam(axis,lm,angle,.65),angle})
export const entrySpots={
 top:spot([0,1.71,-2.51],lockTopLm,.78),
 side:spot([-1.44,.273,-.32],lockSideLm,1.13)
}
// The same basic draw carries the two rows of diffusers and the
// inspection pane. Trace through the glass to a low wall lamp in
// the vestibule, then mirror the outside head in the rolled rim.
export function entryPane(material,scale){
 const {top,side}=entrySpots
 const cone=({outer,inner,peak},count)=>`vec3(${outer},${inner},${scale*peak/count})`
 material.onBeforeCompile=sh=>{
  const vary='varying vec3 localPoint,incident;\n'
  sh.vertexShader=vary+sh.vertexShader
   .replace('#include <project_vertex>','$&\nlocalPoint=position;incident=mvPosition.xyz*mat3(viewMatrix);')
  sh.fragmentShader=vary+`
   float entryLens(vec3 d,bool roof,float s){
    vec3 axis=roof?vec3(0.,1.71,-2.51):vec3(-1.44*s,.273,-.32);
    vec3 areas=roof?vec3(.46*.057,1.48*.057,1.48*.46):vec3(.43*.225,.092*.225,.092*.43);
    vec3 cone=roof?${cone(top,1)}:${cone(side,3)};
    float mu=dot(d,normalize(axis));
    return cone.z*smoothstep(cone.x,cone.y,mu)/dot(abs(d),areas);
   }
  `+sh.fragmentShader
   .replace('#include <opaque_fragment>',`
   vec3 tint=outgoingLight/dot(outgoingLight,vec3(.2126,.7152,.0722));
   if(abs(localPoint.y+5.688)<.004){
    vec3 p=localPoint-vec3(0.,-5.688,2.17),ray=normalize(incident);
    vec3 axis=vec3(p.x,0.,p.z);
    float rr=length(axis);
    vec3 n=normalize(vec3(0.,-1.,0.)+axis*(3.8*smoothstep(.291,.339,rr)));
    float F=.04+.96*pow(1.-clamp(-dot(n,ray),0.,1.),5.);
    vec3 r=reflect(ray,n);
    float t=(3.732-localPoint.z)/max(.0001,r.z);
    vec2 hit=abs(localPoint.xy+vec2(0.,8.92)+r.xy*t);
    vec2 blur=min(fwidth(hit)*.47,vec2(.28,.15))+.02;
    vec2 panel=vec2(.74,.23);
    vec2 cover=1.-smoothstep(panel-blur,panel+blur,hit);
    float mirror=cover.x*cover.y*F;
    vec3 inner=p+.04*refract(ray,n,1./1.52);
    vec3 wall=inner+ray*((1.58-sign(ray.x)*inner.x)/max(.001,abs(ray.x)));
    vec2 off=abs(wall.yz-vec2(1.17,.137));
    vec2 lit=1.-smoothstep(vec2(.139,.074),vec2(.157,.091),off);
    // Interior opal diffuser, 240 lm spread over a 296 x 165 mm area.
    float radiance=240./(.296*.165*3.14159265);
    outgoingLight=tint*mirror*entryLens(-r,true,0.)+vec3(1.,.76,.54)*${scale}*
     (1.-F)/(1.+F)*(radiance*lit.x*lit.y+18./(1.+12.*dot(off,off)));
   }else{
    bool roof=localPoint.y<-7.;
    float s=sign(localPoint.x);
    float z=2.28+.31*floor(.5+(localPoint.z-2.28)/.31);
    vec3 centre=roof?vec3(0.,-8.92,3.732):vec3(s*3.303,-3.313,z);
    outgoingLight=tint*entryLens(normalize(localPoint-centre-incident),roof,s);
   }
   $&`)
 }
}
