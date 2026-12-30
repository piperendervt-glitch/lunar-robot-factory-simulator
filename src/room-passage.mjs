// A sealed passage has no view of the Sun. Its diffusers, the finish
// below them and the light on the visitor share one indoor exposure.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {board,sleeves,sleeve} from './trial-doors.mjs'
import {passages,destinations,wall,rearRails,domeRail} from './trial-passages.mjs'

const lux=SENSOR/136000,roof=2.47
const label=id=>id==='B1'?'整備事務所 / HALL 1':id==='B2'?'格納庫 / HANGAR 2':id.startsWith('H')?'住まい / HOME '+id.slice(1):id.startsWith('G')?'温室 / GREENHOUSE '+id.slice(1):'発着場 / PAD 3'
function plaque(parent,x,y,z,dx,dy,text,w=1.54,h=.24){
 if(typeof document==='undefined')return
 const q=board(x,y,z,text,w,h)
 q.rotation.order='ZXY'
 q.rotation.z=Math.atan2(-dx,dy)
 q.material.color.setScalar(128*lux)
 parent.add(q)
 return q
}
export function roomRails(root,kind){
 if(kind==='home'){
  plaque(root,0,11.635,2.16,0,1,'連絡通路   /   HOMES + GROW',1.39,.19)
  root.userData.evaSign=plaque(root,0,-13.51,2.35,0,-1,'月面   /   EVA',1.14,.18)
  return rearRails
 }
 // The west selector in the entrance vestibule goes to the lift.
 // Only the east rail cycles the exterior airlock.
 plaque(root,-1.63,-11.62,1.95,0,-1,'連絡通路 / HOMES',1.01,.18)
 plaque(root,1.58,-11.62,1.95,0,-1,'月面 / EVA',.8,.18)
 const mount=new T.Mesh(new T.BoxGeometry(.14,.28,.64),new T.MeshBasicMaterial({color:new T.Color(.25,.27,.29)}))
 mount.position.set(domeRail[0],-11.74,1.2);root.add(mount)
 return [domeRail]
}

// One indexed surface per straight run or landing. Individual frusta
// cut the long aisles, and closed rooms never submit this scene.
// Baked diffuse levels below the luminaires. Reconstruct the view-
// dependent response to the same strip in the local frame of each bay.
// Keep grit mipmapped and gate seams by the eye's pixel footprint.
function material(){
 const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
 const bytes=new Uint8Array(256*256)
 let seed=391
 for(let i=0;i<bytes.length;i++)bytes[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24
 const rough=new T.DataTexture(bytes,256,256,T.RedFormat)
 rough.generateMipmaps=true;rough.minFilter=T.LinearMipmapLinearFilter
 rough.magFilter=T.LinearFilter;rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.needsUpdate=true
 m.addEventListener('dispose',()=>rough.dispose())
 m.customProgramCacheKey=()=>'tube-finish'
 m.onBeforeCompile=sh=>{
  sh.uniforms.grainBed={value:rough}
  sh.vertexShader=`
   attribute vec4 bay;
   attribute vec3 across;
   varying vec4 finishAt;
   varying vec3 toEye;
  `+sh.vertexShader.replace('#include <project_vertex>',`$&
   vec3 ray=cameraPosition-position;
   #ifdef USE_INSTANCING
    ray=(cameraPosition-instanceMatrix[3].xyz)*mat3(instanceMatrix)-position;
   #endif
   vec2 axis=across.xy;
   float along=dot(ray.xy,vec2(-axis.y,axis.x));
   toEye=vec3(dot(ray.xy,axis),along,ray.z-across.z*along);
   finishAt=bay;
  `)
  sh.fragmentShader=`
   varying vec4 finishAt;
   varying vec3 toEye;
   uniform sampler2D grainBed;
   float joint(float x,float h,float px){
    float d=abs(fract(x+.5)-.5);
    return (1.-smoothstep(h,h+px,d))*min(1.,h/px);
   }
  `+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec3 p=finishAt.xyz,eye=normalize(toEye);
   float style=finishAt.w;
   vec3 fw=max(fwidth(p),vec3(.0001));
   vec2 plane=style<1.5?p.xy:style<2.5?p.yz:style<4.5?p.xz:p.yz;
   float fine=texture2D(grainBed,plane*.94).r-.5;
   float grain=texture2D(grainBed,plane*.126).r-.5;
   float brush=texture2D(grainBed,plane*vec2(.064,1.17)).r-.5;
   vec3 ink=diffuseColor.rgb;
   float edge=abs(p.x);
   if(style>.5&&style<1.5){
    // Resilient tiles, inset access joints and anti-slip ribs. The
    // strip moves across the scuffed finish as the viewer walks.
    float y=p.y*3.,a=joint(y,.003,3.*fw.y);
    float x=p.x/.52+.5,b=joint(x,.004,fw.x/.52);
    float rib=joint(y*21.,.1,63.*fw.y);
    float wall=smoothstep(.62,1.05,edge);
    float foot=dot(toEye.xy,toEye.xy);
    float light=.86+.16*cos(6.2831853*(p.y-.5));
    float scuff=texture2D(grainBed,p.xy*vec2(.077,.033)).r-.5;
    float run=max(.09,eye.z);
    float lane=p.x-2.47*eye.x/run+.06*grain;
    float alongLamp=p.y-.71*eye.y/run;
    float gap=abs(fract(alongLamp)-.5);
    float shine=exp(-lane*lane*(1.65+.91*scuff))*(.96-.38*smoothstep(.27,.52,gap));
    ink*=light*(1.+.16*fine+.13*grain+.09*scuff-.08*rib);
    ink+=vec3(1.,.966,.91)*shine*(.052+.21*pow(1.-run,3.))*(1.+.25*brush);
    ink*=(1.-.7*wall)*(1.-.59*max(a,b))*(1.-.58*exp(-foot*3.7));
   }else if(style>1.5&&style<2.5){
    float bayLight=.87+.15*cos(6.2831853*(p.y-.5));
    float lip=joint(p.y,.003,fw.y);
    float shadow=exp(-abs(p.z-.83)*13.);
    ink*=bayLight*(1.-.38*shadow-.49*lip)*(1.+.083*grain+.08*fine);
    ink+=vec3(.052,.05,.045)*pow(max(0.,1.-abs(eye.x)),4.)*(1.+brush*.38);
   }else if(style>2.5&&style<4.5){
    vec2 d=vec2(edge-.57,max(0.,abs(p.z-1.06)-.25));
    float grip=exp(-dot(d,d)*102.);
    float seam=1.-.45*exp(-abs(edge-.74)*32.)-.36*exp(-edge*48.);
    float gloss=exp(-6.*pow(abs(eye.x+.26*p.x),2.)-12.*pow(abs(eye.z+.45),2.));
    ink*=seam*(.45+.55*smoothstep(0.,.37,p.z))*(1.+.1*grain+.08*brush+.057*fine);
    ink+=vec3(.096,.09,.079)*gloss*(1.+brush*.4);
    ink=ink*(1.-.68*grip)+vec3(.011,.087,.077)*grip;
    if(style>3.5){
     float r=abs(eye.z-.36+grain*.012);
     ink+=vec3(.22,.25,.26)*(1.-smoothstep(.01,.075,r))+.016*vec3(1.,1.5,2.)*abs(eye.z);
    }
   }else if(style>4.5&&style<5.5){
    ink*=(1.+.15*brush+.11*fine)*(1.-.48*exp(-10.*abs(p.z)));
    ink+=.04*vec3(1.,.91,.85)*pow(1.-abs(eye.x),3.);
   }else if(style>5.5){
    // p.xy runs from midrib to margin and from stem to tip.
    float rib=1.-smoothstep(.018,.053+fw.x,edge);
    float veins=joint(7.*p.y-1.54*edge,.025,7.*fw.y+1.54*fw.x);
    ink*=1.+.115*fine+.09*grain+.14*veins+.35*rib*(1.-p.y);
    ink+=vec3(.029,.043,.01)*smoothstep(.68,1.,edge)*p.y;
   }
   diffuseColor.rgb=ink;`)
 }
 return m
}
function panels(root,mat,a,dx,dy){
 const xyz=[],rgb=[],indices=[],bay=[],axes=[]
 const point=([u,v,z])=>[a.x+dy*u+dx*v,a.y-dx*u+dy*v,a.z+z]
 let origin=0,step=1,slope=0,zero=0
 function spanAt(start,length,rise){
  origin=start;step=length;slope=rise;zero=wall
 }
 function quad(A,B,C,D,hex,l=1,end=l,style=0){
  const k=xyz.length/3,c=new T.Color(hex)
  for(const [i,p] of [A,B,C,D].entries()){
   xyz.push(...point(p))
   axes.push(dy,-dx,slope)
   if(style===6)bay.push(p[3],p[4],p[2],style)
   else bay.push(p[0],(p[1]-origin)/step,p[2]-(p[1]-zero)*slope,style)
   const f=(i<2?l:end)*lux
   rgb.push(c.r*f,c.g*f,c.b*f)
  }
  indices.push(k,k+1,k+2,k,k+2,k+3)
 }
 function finish(){
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',xyz,3],['color',rgb,3],['bay',bay,4],['across',axes,3]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(indices)
  root.add(new T.Mesh(g,mat))
 }
 return {quad,finish,spanAt}
}
const steel=0x63737b,linen=0xe3e6df,coal=0x29333a,teal=0x05716e
// Stepped pressure lip, machined reveals and recessed inspection lights.
// y is measured from the backplate toward the observer.
function pressureDoor(q,back,dir){
 const face=(a,b,z,h,d,c,l,t=l,style=3)=>{
  const y=back+d*dir
  q([a,y,z],[b,y,z],[b,y,h],[a,y,h],c,l,t,style)
 }
 const edge=(x,z,h,d,dx,depth,c,l)=>q([x,back+dir*d,z],[x,back+dir*d,h],
  [dx,back+dir*depth,h],[dx,back+dir*depth,z],c,l,1.5*l)
 const sill=(a,b,z,d,h,t,c,l)=>q([a,back+dir*d,z],[b,back+dir*d,z],
  [b,back+dir*t,h],[a,back+dir*t,h],c,l,l*1.3)
 face(-.9,.9,.004,2.109,.014,coal,16)
 face(-.82,.82,.035,2.055,.024,0x101617,19)
 sill(-.875,.875,2.02,.033,2.077,.11,steel,7)
 sill(-.86,.86,.04,.047,.012,.133,steel,19)
 for(const s of [-1,1]){
  const x=s*.34
  face(s*.91,s*.822,.005,2.1,.116,steel,16,32)
  edge(s*.91,.005,2.1,.116,s*.927,.018,ironGrey,13)
  edge(s*.822,.009,2.05,.116,s*.78,.029,steel,15)
  face(s*.755,s*.011,.04,2.011,.045,0xcabfa9,17,37)
  edge(.011*s,.04,2.01,.045,.006*s,.022,steel,12)
  face(s*.699,s*.058,.135,.47,.052,0x9c9586,17,26)
  face(s*.675,s*.082,.16,.445,.057,0xb3ab9a,20,24)
  sill(s*.676,s*.08,.444,.056,.455,.069,steel,20)
  // Recessed windows with rounded corners. The dark glazing is inside
  // the double gasket, with the rim standing proud of the door skin.
  function outline(i,w,h,r,d){
   const a=i*Math.PI/12,c=Math.cos(a),v=Math.sin(a)
   return [x+Math.sign(c)*(w-r)+c*r,back+dir*d,1.575+Math.sign(v)*(h-r)+v*r]
  }
  const layers=[[.207,.229,.081,.045],[.191,.213,.065,.081],[.174,.196,.053,.089],
   [.15,.172,.044,.09],[.141,.163,.042,.079],[.135,.157,.04,.061]]
  for(let i=0;i<24;i++){
   const at=(j,l)=>outline((j+.5)%24,...layers[l])
   for(let k=0;k<5;k++){
    const light=[12,38,24,7,16][k]*(1+.58*Math.sin((i+1)*Math.PI/12))
    q(at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1),[coal,linen,steel,coal,steel][k],light,light*.81)
   }
   const centre=[x,back+dir*.056,1.575]
   q(at(i,5),at(i+1,5),centre,centre,0x304047,8,15,4)
  }
  for(const z of [.16,.52,1.14,1.93]){
   face(s*.884,s*.851,z,z+.035,.119,coal,14)
   face(s*.879,s*.856,z+.005,z+.027,.121,0xb2b6b3,29)
  }
  face(s*.638,s*.503,.778,1.438,.061,steel,13,24)
  face(s*.625,s*.514,.807,1.41,.068,teal,14,31)
  for(const z of [.867,1.333]){
   face(s*.607,s*.533,z-.042,z+.042,.169,ironGrey,22,31)
   for(const a of [.533,.607])edge(s*a,z-.042,z+.042,.069,s*a,.169,steel,19)
   sill(s*.607,s*.533,z+.042,.07,z+.042,.169,linen,28)
  }
  face(s*.4,s*.074,.929,.954,.051,0xac8557,19)
 }
}
const ironGrey=0x889496
function tunnel(root,mat,{a,b,dx,dy,length}){
 const {quad,finish,spanAt}=panels(root,mat,a,dx,dy)
 const n=Math.ceil((length-2*wall)/3.6),step=(length-2*wall)/n,rise=(b.z-a.z)/(length-2*wall)
 for(let i=0;i<n;i++){
  const start=wall+i*step,end=start+step
  spanAt(start,step,rise)
  function span(u,z,v,h,c,l,t=l,p=start,q=end,style=0){
   const A=(p-wall)*rise,B=(q-wall)*rise
   quad([u,p,A+z],[u,q,B+z],[v,q,B+h],[v,p,A+h],c,l,t,style)
  }
  span(-wall,0,wall,0,0x88857c,40,40,start,end,1)
  span(-wall,.003,wall,.003,coal,24,24,start,start+.018)
  span(-wall,roof,wall,roof,linen,15)
  span(-.35,roof-.014,.35,roof-.014,steel,16)
  span(-.28,roof-.02,.28,roof-.02,0xfff9ea,460,460,start+.28,end-.28)
  for(const s of [-1,1]){
   const x=wall*s
   span(x,0,x,.37,steel,10,19)
   span(x,.37,x,2.15,0xd8d3c4,18,38,start,end,2)
   span(x*.975,.366,x*.975,.396,steel,30)
   span(x*.975,.396,x,.403,linen,29)
   span(x*.993,1.96,x*.994,1.978,steel,21)
   span(x*.993,1.979,x*.993,1.991,linen,36)
   span(x*.988,.097,x*.988,.151,coal,14)
   span(x*.99,.281,x*.99,.303,ironGrey,31)
   span(x*.976,.006,x,.068,steel,9,25)
   span(s*.68,roof-.012,s*.697,roof-.012,steel,18)
   span(s*.28,roof-.018,s*.303,roof-.036,steel,28)
   span(s*.303,roof-.036,s*.332,roof-.036,ironGrey,18)
   span(s*.332,roof-.036,s*.342,roof-.004,coal,17)
   for(let j=0;j<11;j++){
    const y=start+.127+j*.082
    span(x*.997,1.862,x*.997,1.937,coal,12,20,y,y+.024)
   }
   span(x,2.15,s*.78,roof,linen,29,12)
   span(s*.75,.005,s*.8,.005,0x80f3df,75)
   span(x*.997,1.34,x*.997,1.46,teal,27)
   span(x*.983,.02,x*.983,2.15,steel,16,24,start,start+.052)
   span(x*.98,.02,x*.98,2.15,ironGrey,24,36,start+.011,start+.028)
   for(const z of [.47,1.09,1.76,2.04]){
    span(x*.975,z,x*.975,z+.021,coal,12,25,start+.013,start+.036)
    span(x*.973,z+.004,x*.973,z+.017,linen,14,25,start+.018,start+.031)
   }
   for(let j=0;j<8;j++){
    const u=j*Math.PI/4,v=u+Math.PI/4
    span(s*(.94+.032*Math.cos(u)),.98+.032*Math.sin(u),s*(.94+.032*Math.cos(v)),.98+.032*Math.sin(v),0xd09c48,20+14*Math.sin(u))
   }
   for(const t of [.18,.82]){
    const y=start+step*t
    span(s*.94,.97,x,.97,steel,16,16,y-.034,y+.034)
    span(x*.99,.879,x*.99,1.062,steel,10,26,y-.06,y+.06)
    span(x*.987,.891,x*.987,1.05,ironGrey,15,25,y-.041,y+.041)
   }
  }
 }
 finish()
}
// Consecutive addresses share a line. State the distance to the
// first door in each group, then show exact numbers again at the fork.
export function guide(node,way){
 const all=destinations(node,way)
 const lines=[]
 for(const [key,title] of [['H','住まい HOME'],['G','温室 G']]){
  const group=all.filter(([id])=>id.startsWith(key))
  if(!group.length)continue
  const sorted=group.map(([id])=>Number(id.slice(1))).sort((a,b)=>a-b)
  const ranges=[]
  for(let i=0;i<sorted.length;i++){
   const start=sorted[i]
   while(sorted[i+1]===sorted[i]+1)i++
   ranges.push(start===sorted[i]?start:start+'–'+sorted[i])
  }
  lines.push(title+' '+ranges.join(', ')+'   '+group[0][1]+' m'+(group.length>1?'+':''))
 }
 const pad=all.find(([id])=>id==='PAD 3')
 if(pad)lines.push('PAD 3   '+pad[1]+' m')
 for(const [id,d] of all)if(id.startsWith('B'))lines.push((id==='B1'?'事務所 HALL 1':'格納庫 2')+'  '+d+' m')
 if(lines.length>2){
  const rows=['','']
  for(const line of lines){
   const i=rows[0].length<=rows[1].length?0:1
   rows[i]+=(rows[i]?'   ':'')+line
  }
  return rows
 }
 return lines
}
function landing(root,mat,node){
 const {quad,finish}=panels(root,mat,node,0,1),w=wall
 for(const z of [0,roof])quad([-w,-w,z],[w,-w,z],[w,w,z],[-w,w,z],z?linen:0x88857c,z?14:40,z?14:40,z?0:1)
 quad([-.48,-.48,roof-.01],[.48,-.48,roof-.01],[.48,.48,roof-.01],[-.48,.48,roof-.01],linen,380)
 finish()
 for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const way=node.ways.find(d=>d.dx===dx&&d.dy===dy)
  const {quad,finish}=panels(root,mat,node,dx,dy)
  function panel(left,right,bottom,top,setback,c,l=21){
   const y=w-setback
   quad([left,y,bottom],[right,y,bottom],[right,y,top],[left,y,top],c,l*.72,l*1.2)
  }
  function sign(z,text,h=.22){
   plaque(root,node.x+dx*(w-.103),node.y+dy*(w-.103),node.z+z,dx,dy,text,1.84,h)
  }
  if(!way?.to){
   panel(-w,w,0,roof,0,linen)
   panel(-w,w,0,.37,.005,steel)
   if(way){
    pressureDoor(quad,w,-1)
    sign(2.26,label(way.exit.id),.3)
   }else{
    let z=1.86
    for(const side of [-1,1]){
     const turn=node.ways.find(w=>w.to&&w.dx===side*dy&&w.dy===-side*dx)
     if(turn)for(const line of guide(node,turn)){
      sign(z,(side<0?'←  ':'→  ')+line,.2)
      z-=.21
     }
    }
   }
  }else{
   panel(-w,w,2.08,roof,.025,coal)
   if(node.ways.length>2||node.ways.some(w=>w.exit)||node.ways.some(w=>w.to&&w.dx!==-dx&&w.dy!==-dy)){
    const lines=guide(node,way)
    if(lines.length===1)sign(2.27,'↑  '+lines[0],.25)
    else for(let i=0;i<lines.length;i++)sign(2.36-.18*i,'↑  '+lines[i],.17)
   }
  }
  for(const s of [-1,1])panel(s*w,s*.965,0,roof,.065,steel)
  finish()
 }
}
export function passageModel(terminal){
 const network=passages(terminal),root=new T.Group(),mat=material()
 // A sightline along a straight aisle can also see a few metres
 // around a bend. Cull only beyond both extended perpendicular axes.
 const cuts=[]
 function section(a,b,build){
  const start=root.children.length
  build()
  cuts.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,rx:Math.abs(b.x-a.x)/2+6,
   ry:Math.abs(b.y-a.y)/2+6,parts:root.children.slice(start)})
 }
 for(const run of network.runs)section(run.a,run.b,()=>tunnel(root,mat,run))
 for(const node of network.nodes)section(node,node,()=>landing(root,mat,node))
 const grip=sleeves(network.exits.flatMap(d=>d.rails),.46,.03)
 root.add(grip)
 return {network,root,room:{key:32,air:56},mesh:{name:'passage'},
  update(t){grip.material.color.copy(sleeve(t,390))},
  lightAt(p,sh){
   for(const cut of cuts){
    const visible=Math.abs(p[0]-cut.x)<cut.rx||Math.abs(p[1]-cut.y)<cut.ry
    for(const part of cut.parts)part.visible=visible
   }
   // The ceiling strips light the suit from above.
   for(let j=0;j<3;j++){sh[j]=32;sh[6+j]=17}
  }}
}

// Inside the opaque cylindrical houses. Their end windows are not
// airlocks. A common 40 m pressure vessel has a continuous service
// aisle down the middle of two banks of illuminated growing trays.
export function cropModel(){
 const root=new T.Group(),mat=material(),room={key:140,air:56,
  grip:[.59,-19.81,1.12],door:{x:0,y:-18.5,z:0,yaw:Math.PI/2}}
 const {quad,finish,spanAt}=panels(root,mat,{x:0,y:0,z:0},0,1)
 const skin=(i,y,r=4)=>[r*Math.sin(i*Math.PI/24),y,2.6-r*Math.cos(i*Math.PI/24)]
 for(let i=0;i<48;i++){
  quad(skin(i,-20),skin(i,20),skin(i+1,20),skin(i+1,-20),linen,20-12*Math.cos(i*Math.PI/24))
  for(const y of [-20,20])quad(skin(i,y),skin(i+1,y),[0,y,2.6],[0,y,2.6],steel,34)
  for(let y=-18;y<=18;y+=4)quad(skin(i,y,3.96),skin(i,y+.1,3.96),skin(i+1,y+.1,3.96),skin(i+1,y,3.96),steel,20)
 }
 pressureDoor(quad,-20,1)
 for(let i=0;i<12;i++){
  const a=-20+i*40/12,b=a+40/12
  spanAt(a,b-a,0)
  quad([-3.1,a,0],[3.1,a,0],[3.1,b,0],[-3.1,b,0],0x928e80,127,127,1)
 }
 for(const s of [-1,1]){
  for(const end of [-1,1]){
   const y=18*end,t=19.98*end
   quad([s,y,0],[s,t,0],[s,t,2.52],[s,y,2.52],linen,48,72)
   quad([s*.995,y,.9],[s*.995,t,.9],[s*.995,t,1.08],[s*.995,y,1.08],teal,76)
  }
  const x=.88*s
  quad([x,-20,.003],[x+s*.05,-20,.003],[x+s*.05,20,.003],[x,20,.003],0x94ffdc,165)

 }
 plaque(root,0,-19.91,2.35,0,-1,'連絡通路   /   HOMES + GROW',1.86,.27)
 const grip=sleeves([[...room.grip,2]],.48,.032)
 root.add(grip)
 for(let i=0;i<6;i++){
  const y=-19+i*6.5
  for(const end of [y+.26,y+5.44])
   quad([-.018,end,4.8],[.018,end,4.8],[.018,end,6.6],[-.018,end,6.6],steel,36)
  quad([-.18,y,4.8],[.18,y,4.8],[.18,y+5.7,4.8],[-.18,y+5.7,4.8],0xfff4de,810)
 }
 finish()
 // Form one six-metre rack, then instance it in the other bays.
 const rack=new T.Group(),{quad:q,finish:done}=panels(rack,mat,{x:0,y:0,z:0},0,1)
 // Individual upright profiles are hollow sections. The folded lip
 // shadows the tray below it. The grow strips face the leaf canopy.
 for(let i=0;i<3;i++){
  const y=i*2
  q([1,y,0],[2.93,y,0],[2.93,y,4.2],[1,y,4.2],0x697b74,24,47,5)
  q([.969,y,0],[.969,y+.077,0],[.969,y+.077,4.2],[.969,y,4.2],linen,69,114,5)
  q([.969,y+.077,0],[1.085,y+.077,0],[1.085,y+.077,4.2],[.969,y+.077,4.2],steel,47,83,5)
  q([.963,y+.025,0],[.963,y+.05,0],[.963,y+.05,4.2],[.963,y+.025,4.2],steel,31,66)
  q([.942,y-.024,.015],[.942,y+.092,.015],[.942,y+.092,.168],[.942,y-.024,.168],steel,24,118)
 }
 q([1,0,.01],[1,6,.01],[1,6,.44],[1,0,.44],0x465852,14,54,5)
 let seed=83
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let j=0;j<4;j++){
  const z=.58+j*.94
  q([1,0,z],[1,6,z],[2.9,6,z],[2.9,0,z],0x3a3029,71)
  q([.99,0,z-.17],[.99,6,z-.17],[.99,6,z],[.99,0,z],0xd4d4c7,49,118,5)
  q([.985,0,z-.138],[.985,6,z-.138],[.985,6,z-.117],[.985,0,z-.117],steel,36,85,5)
  q([.973,0,z-.016],[.973,6,z-.016],[.973,6,z+.028],[.973,0,z+.028],0xc4d1ce,64,148,5)
  q([.973,0,z+.028],[.973,6,z+.028],[1.097,6,z+.028],[1.097,0,z+.028],linen,182,109)
  q([1,0,z+.69],[1,6,z+.69],[2.95,6,z+.69],[2.95,0,z+.69],linen,156,106,5)
  q([.997,0,z+.69],[.997,6,z+.69],[.997,6,z+.754],[.997,0,z+.754],steel,63,98,5)
  q([.976,0,z+.704],[.976,6,z+.704],[.976,6,z+.721],[.976,0,z+.721],0xffe5be,296)
  for(const x of [1.25,1.96,2.67])
   q([x,0,z+.68],[x,6,z+.68],[x+.1,6,z+.68],[x+.1,0,z+.68],0xffedd7,1230)
  for(let i=0;i<16;i++)for(let row=0;row<4;row++){
   const x=1.165+.463*row+.055*rand(),y=.18+.37*i+.052*rand()
   const growth=.72+.43*rand(),phase=6.28*rand(),n=row===0?8:5
   for(let k=0;k<n;k++){
    const a=k*2.4+phase,u=Math.cos(a),v=Math.sin(a)
    const rank=k/n,r=(.347-.209*rank)*growth,h=(.19+.22*rank+.13*rand())*growth
    const w=(.062+.071*rand())*growth
    const tint=[0x99bc54,0x67ae54,0x86b757,0x729f57,0xb9ca73][Math.floor(rand()*5)]
    const levels=row===0?5:2
    const bend=.11*rand()-.055
    const roll=.073*(rand()-.5)
    // Midrib reaches toward the lamp then droops under its own
    // weight. Alternate the rolled leaf margins around the rib.
    function leaf(t,side){
     const arch=Math.sin(Math.PI*t)
     const spread=w*arch*(.66+.54*t),cross=bend*t*t+side*spread
     const reach=r*t-.019*arch
     const sag=(1-rank)*.112*t*t*t
     const edge=side*roll+Math.abs(side)*(.026+.011*Math.sin(12*t+a))
     return [x+u*reach-v*cross,y+v*reach+u*cross,z+h*t+.061*arch-sag+edge*arch,side,t]
    }
    const gain=(.74+.46*rand())*(row===0?1:.84)
    for(let part=0;part<levels;part++){
     const t=part/levels,b=(part+1)/levels
     for(const side of [-1,1]){
      const f=gain*(1+side*.14*Math.cos(a))
      q(leaf(t,0),leaf(t,side),leaf(b,side),leaf(b,0),tint,(24+218*t)*f,(24+218*b)*f,6)
     }
    }
   }
  }
 }
 done()
 const racks=new T.InstancedMesh(rack.children[0].geometry,mat,12)
 let id=0
 for(const s of [-1,1])for(let i=0;i<6;i++)
  racks.setMatrixAt(id++,new T.Matrix4().makeRotationZ(s<0?Math.PI:0).setPosition(0,s*(-18+6*i),0))
 root.add(racks)
 const ground={support(x,y){return Math.abs(x)<1&&Math.abs(y)<19.94?0:null},
  solid(x,y,z,r){return Math.abs(x)+r>=1||Math.abs(y)+r>=19.94}}
 return {room,root,mesh:{name:'crop'},network:{ground},update(t){grip.material.color.copy(sleeve(t,620))},
  lightAt(p,sh){for(let i=0;i<3;i++){sh[i]=140;sh[6+i]=53}}}
}
