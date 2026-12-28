// The stand-in rover: every part is there to do something. A plate carries
// four geared motors, the battery lies low, the computer sits on top.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {shape} from './earth-rover.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z)
function canvas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 return new T.CanvasTexture(c)
}
const wrap=(t,x,y)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=8;return t}
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export function partMaterials(){
 // Layer lines of a printed part, brushed lines of a cut sheet, dust in rubber.
 const layer=wrap(canvas(64,256,(q,w,h)=>{const r=random(5);for(let y=0;y<h;y++){const v=128+70*Math.sin(y*Math.PI/4)+(r()-.5)*36;q.fillStyle=`rgb(${v},${v},${v})`;q.fillRect(0,y,w,1)}}),1,6)
 const brushed=wrap(canvas(256,256,(q,w,h)=>{const r=random(9);for(let y=0;y<h;y++){const v=150+(r()-.5)*90;q.fillStyle=`rgb(${v},${v},${v})`;q.fillRect(0,y,w,1)}}),3,3)
 const worn=wrap(canvas(256,256,(q,w,h)=>{const r=random(3),d=q.createImageData(w,h);for(let i=0;i<w*h;i++){const v=165+(r()-.5)*70+(r()>.985?60:0);d.data.set([v,v,v,255],i*4)}q.putImageData(d,0,0)}),2,2)
 const board=colour=>{const t=canvas(512,340,(q,w,h)=>{
  const r=random(colour.length*7+colour.charCodeAt(2));q.fillStyle=colour;q.fillRect(0,0,w,h);q.lineWidth=2
  q.strokeStyle='#ffffff16'
  for(let i=0;i<90;i++){let x=r()*w,y=r()*h;q.beginPath();q.moveTo(x,y);for(let k=0;k<3;k++){const l=(r()-.5)*150;if(k%2)y+=l;else x+=l;q.lineTo(x,y)}q.stroke()}
  for(let i=0;i<150;i++){q.fillStyle=r()>.5?'#c9b26a':'#dfe4e2';q.fillRect(r()*w,r()*h,4+r()*5,3+r()*4)}
  for(let i=0;i<40;i++){q.fillStyle=r()>.4?'#17181a':'#9b8b70';q.fillRect(r()*w,r()*h,7+r()*9,5+r()*6)}
  q.fillStyle='#e9eeec';q.font='13px Arial';for(let i=0;i<14;i++)q.fillText('CRJU'[i%4]+(i+3),r()*w,r()*h)
 });t.colorSpace=T.SRGBColorSpace;return t}
 const std=o=>new T.MeshStandardMaterial(o),phys=o=>new T.MeshPhysicalMaterial(o)
 return {
  shell:std({color:0xd5d3cc,roughness:.62,bumpMap:layer,bumpScale:.35}),
  orange:std({color:0xe1500f,roughness:.55,bumpMap:layer,bumpScale:.35}),
  dark:std({color:0x1b1d20,roughness:.6,bumpMap:layer,bumpScale:.25}),
  alloy:std({color:0xb9bdc1,metalness:1,roughness:.38,roughnessMap:brushed}),
  steel:std({color:0x8f9296,metalness:1,roughness:.28}),
  brass:std({color:0xc49a49,metalness:1,roughness:.35}),
  rubber:std({color:0x242424,roughness:.95,roughnessMap:worn,bumpMap:worn,bumpScale:.4}),
  carbon:phys({color:0x141518,roughness:.35,clearcoat:.7,clearcoatRoughness:.15}),
  chip:std({color:0x131416,roughness:.45}),
  green:std({map:board('#0d5a35'),roughness:.42}),red:std({map:board('#8c1a1d'),roughness:.42}),
  battery:phys({color:0x1c3f9e,roughness:.3,clearcoat:.6,clearcoatRoughness:.2}),
  label:std({color:0xeeeeea,roughness:.6}),
  wireRed:std({color:0xb81a14,roughness:.45}),wireBlack:std({color:0x121212,roughness:.5}),wireYellow:std({color:0xe0a800,roughness:.45}),
  glass:phys({color:0x05070a,roughness:.05,clearcoat:1,clearcoatRoughness:.02}),
  lamp:std({color:0x103015,emissive:0x35ff5a,emissiveIntensity:2.2,roughness:.4})
 }
}
function kit(mats){
 const bins=new Map
 const add=(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
  g=g.index?g.toNonIndexed():g
  for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k)
  g.applyMatrix4(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'ZYX')),V(1,1,1)))
  if(!bins.has(m))bins.set(m,[]);bins.get(m).push(g)
 }
 return {add,
  box:(m,l,w,h,x,y,z,r=.0015,...a)=>add(m,new RoundedBoxGeometry(l,w,h,2,Math.min(r,l/2.1,w/2.1,h/2.1)),x,y,z,...a),
  rod:(m,r,l,x,y,z,axis='y',n=24)=>add(m,new T.CylinderGeometry(r,r,l,n),x,y,z,axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0),
  wire:(m,r,...points)=>add(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),22,r,7)),
  finish(){const g=new T.Group();for(const [m,list] of bins){const o=new T.Mesh(mergeGeometries(list),mats[m]);o.castShadow=o.receiveShadow=true;g.add(o);list.forEach(q=>q.dispose())}return g}}
}
// One wheel turning about y, its hub towards −y when `side` is −1.
function wheel(p,mats){
 const k=kit(mats),r=p.wheel/2,w=p.width,h=Math.min(.12*r+.002,.008),rim=r*.7
 const across=(m,profile,n=64)=>k.add(m,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),n))
 const t=r-h
 across('rubber',[[rim,-w*.46],[rim+.3*(t-rim),-w*.5],[t-.2*(t-rim),-w*.49],[t,-w*.42],[t+h*.12,-w*.2],[t+h*.12,w*.2],[t,w*.42],[t-.2*(t-rim),w*.49],[rim+.3*(t-rim),w*.5],[rim,w*.46]])
 const n=Math.max(12,Math.round(2*Math.PI*r/.021))
 for(let i=0;i<n;i++)for(const s of [-1,1]){
  const a=(i+(s>0?.5:0))/n*2*Math.PI,l=w*.44
  const g=new RoundedBoxGeometry(2*Math.PI*r/n*.44,l,h*1.5,1,h*.25)
  g.rotateZ(s*.42);g.translate(0,s*w*.255,t+h*.25);g.rotateY(a);k.add('rubber',g)
  const e=new RoundedBoxGeometry(2*Math.PI*r/n*.42,h*.9,h*2.4,1,h*.2)
  e.translate(0,s*w*.485,t-h*.75);e.rotateY(a+.05);k.add('rubber',e)
 }
 across('orange',[[rim*.9,-w*.44],[rim+.001,-w*.46],[rim+.001,-w*.4],[rim*.93,-w*.3],[rim*.93,w*.3],[rim+.001,w*.4],[rim+.001,w*.46],[rim*.9,w*.44],[rim*.87,w*.3],[rim*.87,-w*.3],[rim*.9,-w*.44]])
 for(let i=0;i<6;i++){
  const a=i/6*2*Math.PI
  for(const s of [-1,1]){const g=new RoundedBoxGeometry(r*.13,w*.07,rim*.78,2,r*.02);g.translate(0,s*w*.31,rim*.52);g.rotateY(a);k.add('orange',g)
   const b=new T.CylinderGeometry(.0016,.0016,.002,6);b.translate(0,s*w*.352,0);b.translate(0,0,rim*.8);b.rotateY(a);k.add('steel',b)}
 }
 k.rod('orange',r*.24,w*.72,0,0,0);k.rod('brass',Math.min(.008,r*.18),w*.86,0,0,0,'y',6);k.rod('steel',.0025,w*.93,0,0,0,'y',16)
 return k.finish()
}
export function buildRover(p,mats){
 const s=shape(p),g=new T.Group(),k=kit(mats),{r,floor,long:L,wide:W}=s,H=.1,deck=floor+.052
 // Tub: base plate, two cheeks and a nose and tail that tie them.
 k.box('alloy',L,W,.003,0,0,floor+.0015,.001)
 for(const q of [-1,1]){
  k.box('shell',L*.98,.0035,.046,0,q*(W/2-.002),floor+.026,.0015)
  k.box('orange',L*.5,.002,.007,0,q*(W/2+.0004),floor+.036,.0008)
  for(let i=-3;i<=3;i++)k.box('dark',L*.05,.0012,.013,i*L*.075,q*(W/2+.0002),floor+.02,.0004)
  k.box('shell',.0035,W*.96,.04,q*(L/2-.004),0,floor+.024,.0015)
 }
 k.box('orange',.012,W*.8,.014,L/2+.004,0,floor+.018,.004);k.box('dark',.01,W*.7,.012,-L/2-.003,0,floor+.018,.003)
 k.box('dark',L*.99,W*.99,.003,0,0,deck,.0012)
 for(const x of [-1,1])for(const y of [-1,1]){
  k.rod('steel',.0028,.0022,x*(L/2-.012),y*(W/2-.01),deck+.0022,'z',12)
  // Geared motor: can, gearbox, shaft through the cheek to the wheel.
  const in_=W/2,m=Math.min(.0125,r*.3),z=r,mx=x*p.base/2,out=p.track/2-p.width*.3
  const l=Math.min(.05,in_-.004)
  k.rod('alloy',m,l*.42,mx,y*(in_-l*.21),z);k.rod('steel',m*.96,l*.58,mx,y*(in_-l*.71),z)
  k.rod('steel',.003,Math.max(.004,out-in_+.012),mx,y*(in_+(out-in_)/2),z)
  k.box('shell',m*2.7,.004,m*2.6,mx,y*(in_-.001),z,.002)
  for(const q of [-1,1])k.rod('steel',.0016,.0012,mx+q*m*.95,y*(in_+.0016),z+m*.9,'y',10)
 }
 const lamp=[L/2-.012,-W*.36,deck+.004]
 k.rod('lamp',.0022,.005,...lamp,'z',14)
 // Battery between the motors, held by a strap.
 const bl=Math.min(.105,L*.6),bw=Math.min(.036,W*.4)
 k.box('battery',bl,bw,.026,-.01,0,floor+.018,.004);k.box('label',bl*.55,bw*.8,.0006,-.01,0,floor+.0313,.0002)
 k.box('dark',.014,bw+.004,.028,-.01+bl*.3,0,floor+.018,.002)
 // Computer on four brass posts.
 const room=Math.min(1,L/.24,W/.14),cx=-L*.12,cz=deck+.013,at=(m,l,w,h,x,y,z)=>k.box(m,l*room,w*room,h,cx+x*room,y*room+.004,z,.0006)
 at('green',.085,.056,.0016,0,0,cz)
 for(const x of [-1,1])for(const y of [-1,1])k.rod('brass',.0024,.011,cx+x*.038*room,.004+y*.0245*room,deck+.007,'z',6)
 at('chip',.015,.015,.002,-.012,.002,cz+.0018);at('chip',.012,.012,.0016,.012,-.004,cz+.0016);at('chip',.009,.009,.0014,.012,.014,cz+.0015)
 for(let i=-3;i<=3;i++)at('alloy',.0012,.015,.007,-.012+i*.0022,.002,cz+.006)
 at('steel',.017,.0145,.0155,-.036,.018,cz+.0086);at('steel',.017,.0145,.0155,-.036,0,cz+.0086);at('steel',.021,.016,.0135,-.034,-.018,cz+.0076)
 for(const y of [.018,0])for(const z of [-.0035,.0035])at('chip',.0006,.0115,.0045,-.0446,y,cz+.0086+z)
 at('chip',.051,.005,.0025,.008,.0245,cz+.002)
 for(let i=0;i<20;i++)for(const y of [-.00127,.00127])at('brass',.0007,.0007,.0075,-.0161+i*.00254,.0245+y,cz+.006)
 at('steel',.008,.0075,.003,.03,-.0265,cz+.0023);at('steel',.0145,.0115,.005,.012,-.0245,cz+.0034)
 // Motor drivers with their cooler and buffer capacitors.
 const dx=L*.3,dw=Math.min(.044,W*.5)
 k.box('red',.044*room,dw,.0016,dx,-W*.16,deck+.008,.0004)
 k.box('chip',.004,dw*.5,.018,dx-.008*room,-W*.16,deck+.018,.0005)
 for(let i=0;i<7;i++)k.box('chip',.012*room,.0012,.022,dx+.0005,-W*.16+(i-3)*dw*.075,deck+.02,.0003)
 for(const q of [-1,1]){k.rod('dark',.004,.011,dx+.014*room,-W*.16+q*dw*.28,deck+.0145,'z',20);k.rod('alloy',.0037,.0004,dx+.014*room,-W*.16+q*dw*.28,deck+.0202,'z',20)}
 k.box('wireYellow',.009,.016,.008,-L*.38,-W*.3,deck+.006,.001)
 // Leads: from the battery up, and from the drivers to each motor.
 for(const [m,o] of [['wireRed',0],['wireBlack',.0032]])k.wire(m,.0014,[-L*.38,-W*.3+o,deck+.008],[-L*.3,-W*.36+o,deck+.017],[-L*.05,-W*.38+o,deck+.01],[dx-.025,-W*.3+o,deck+.017],[dx-.016,-W*.2+o,deck+.01])
 for(const y of [-1,1])for(const x of [-1,1])for(const [i,m] of ['wireRed','wireBlack'].entries())
  k.wire(m,.00095,[dx+.012,-W*.16+(i-.5)*.004+y*.006,deck+.01],[dx*.6+x*L*.05,y*W*.2+i*.002,deck+.018],[x*p.base*.34,y*W*.42+i*.0025,deck+.011],[x*p.base*.46+i*.003,y*W*.47,deck+.003],[x*p.base*.5+i*.003,y*W*.44,floor+.04])
 k.wire('wireYellow',.0011,[cx+.02*room,.03*room,cz+.011],[L*.12,W*.26,deck+.03],[L*.26,W*.12,deck+.03],[s.long*.35-.004,.004,deck+.035])
 // Mast with the camera the remote driver sees through.
 const mx=s.long*.35,top=floor+H+.16
 k.rod('carbon',.0055,top-deck-.012,mx,0,(top+deck)/2,'z',24);k.box('orange',.026,.026,.012,mx,0,deck+.007,.003)
 for(const q of [-1,1])k.rod('steel',.0016,.002,mx+q*.009,.009,deck+.0135,'z',10)
 k.box('orange',.018,.02,.012,mx,0,top-.008,.003)
 k.box('dark',.024,.05,.03,mx+.006,0,top+.012,.005);k.box('shell',.004,.044,.024,mx-.0068,0,top+.012,.0015);for(let i=-2;i<=2;i++)k.box('dark',.0006,.03,.0016,mx-.009,0,top+.012+i*.004,.0002)
 for(const y of [-.013,.013]){k.rod('steel',.0078,.006,mx+.02,y,top+.013,'x',28);k.rod('glass',.0064,.0072,mx+.02,y,top+.013,'x',28)}
 // Radio aerial at the back.
 k.rod('dark',.004,.02,-L*.42,W*.36,deck+.012,'z',18);k.rod('dark',.0026,.1,-L*.42,W*.36,deck+.07,'z',14);k.rod('dark',.0034,.004,-L*.42,W*.36,deck+.121,'z',14)
 // A higher centre of mass is a crate stacked on the deck.
 if(s.tall>.105){
  const z0=deck+.045,h=floor+s.tall-z0
  if(h>.02){k.box('orange',L*.72,W*.9,h,-L*.1,0,z0+h/2,.004);k.box('dark',.014,W*.92,h+.004,-L*.1,0,z0+h/2,.003)
   for(const x of [-1,1])for(const y of [-1,1])k.rod('alloy',.003,z0-deck,-L*.1+x*L*.3,y*W*.36,(z0+deck)/2,'z',12)}
 }
 const body=k.finish();body.position.z=-p.cg;g.add(body)
 const one=wheel(p,mats),wheels=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,y])=>{
  const o=one.clone();o.position.set(x*p.base/2,y*p.track/2,r-p.cg);if(y<0)o.scale.y=-1;g.add(o);return o})
 g.userData={wheels,eye:V(mx+.03,0,top+.013-p.cg),top}
 return g
}
