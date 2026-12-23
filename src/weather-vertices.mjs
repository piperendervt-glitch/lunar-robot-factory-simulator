// Presentation only. Read the original stain/settledDust buffer and
// leave it intact for other presets and a live weathering toggle.
import {BufferAttribute} from 'three'
import {clamp} from './physics.mjs'
import {coverage,DESCENT_JETS,stain} from './deposition.mjs'
import {LINER,NOSE_BASE} from './hatch.mjs'
import {opticalClear} from './solar.mjs'
import {positions} from './surface-chart.mjs'

const cached=new WeakMap()
// Separately drawn items of the same assembly still lie in its receiver
// volume. Keep a private sampling buffer: the legacy dust buffer must stay
// empty on these parts when the user switches back.
const attachments=new WeakMap()
export function attachedDeposit(g,kind,owner,x=0,y=0,z=0,height=1){
 let probe=attachments.get(g)
 if(!probe||probe.height!==height){
  let {position}=g.attributes
  if(kind!=='ship'){
   position=position.clone()
   for(let i=0;i<position.count;i++)position.setXYZ(i,position.getX(i)+x,position.getY(i)+y,position.getZ(i)*height+z)
  }
  probe={height,attributes:{position,dust:new BufferAttribute(new Float32Array(position.count),1)}}
  attachments.set(g,probe)
 }
 // The hardware in the deployed sockets was stowed during descent.
 stain(probe,kind,owner,{x,y,z,intro:0})
 weatherVertices(g,kind,owner,{sample:probe.attributes.dust})
}
// The bearing, springs and hub never touch the ground. The open mesh,
// rolled rim and solid replacement drum start making contact before the
// folded grousers reach the .16 m rolling envelope.
function tread(x,y){
 const r=Math.sqrt(x*x+y*y)
 return .35*clamp((r-.142)/.005)+.65*clamp((r-.148)/.012)
}
// In scoopAt's home pose the cutting bar spans x=.094 to .144 from
// the wrist at (.67,-.11,.55). Exclude the torque tube and arm.
const cuttingEdge=(x,z)=>z>.424&&z<.446?clamp((x-.764)/.05):0
function contact(kind,r){
 if(kind==='wheel')return clamp(Math.abs(r?.wheel||0)*.16/100)
 if(kind==='scoop'&&r?.spec?.width!==0)
  return clamp((r?.cutKg??1000*(r?.dust?.scoop||0))/200)
 return 0
}

// No instantaneous sun vector, world up or joint transform. Only use
// a directional bias where the model identifies a source.
function arrival(kind,owner,opt){
 if(kind==='rover'){
  const {rear=0,front=0,scoop=0}=owner?.dust||{}
  return [(rear-front)/(rear+front+scoop||1),0]
 }
 if(kind==='leg'||kind==='foot'){
  const {x=0,y=0}=opt||{}
  const [a,b]=DESCENT_JETS[(x<-3.525?0:2)+(y<0?0:1)]
  const span=Math.hypot(x-a,y-b)||1
  return [(x-a)/span,(y-b)/span]
 }
 return [0,0]
}
export function weatherVertices(g,kind,owner,opt){
 const {finish,normal,facing0}=g.attributes
 const dust=opt?.sample||g.attributes.dust
 // These receivers have their own records, separate from the adjacent
 // hull or machinery. No record means an uncoated surface.
 const fixed=kind==='mirror'?1-opticalClear(owner?.plantDust):
  kind==='radiator'||kind==='rack'||kind==='furnace'?coverage(owner?.coating||0):null
 const polish=contact(kind,owner),previous=cached.get(g)
 if(previous?.dust===dust&&previous.version===dust.version&&previous.kind===kind&&previous.fixed===fixed&&
  // Wear grows with every turn. Repaint when it could show in 8 bits.
  (previous.polish===polish||polish>0&&polish<1&&previous.polish>0&&Math.abs(previous.polish-polish)<1/1024))return
 cached.set(g,{dust,version:dust.version,kind,fixed,polish})
 const p=positions(g),n=(kind==='builder'&&facing0||normal).array
 const [dx,dy]=arrival(kind,owner,opt)
 let weather=g.attributes.weather
 if(!weather){
  weather=new BufferAttribute(new Uint16Array(4*dust.count),4,true)
  g.setAttribute('weather',weather)
 }
 for(let i=0,j=0;i<dust.count;i++,j+=3){
  const id=finish.array[j]&31,x=p[j],y=p[j+1],z=p[j+2],up=n[j+2]
  // The radiating face is the white inner trough of each hatch.
  // The ogive, drive, outside blankets and hinge are separate parts.
  const liner=kind==='radiator'&&id===6&&x<NOSE_BASE+.0001&&Math.abs(y*y+z*z-LINER*LINER)<.0001
  const mirror=kind==='mirror'&&id===16&&up>.99&&Math.abs(z)<.0001
  const active=id===8||id===9||kind==='rover'&&id===14||liner||mirror
  const cap=kind==='wheel'||kind==='scoop'?.55:
   (.26+(up>0?.70:.18)*up)*(1-.22*clamp(n[j]*dx+n[j+1]*dy))
  const raw=kind==='radiator'&&!liner||kind==='mirror'&&!mirror?0:fixed??dust.array[i]
  // One functional-face bit, five slat bits and ten bits of uncapped
  // exposure for the reflection off powder banks. Preserve the fold in w.
  const bank=((opt?.index||0)<<10)+Math.round(raw*1023)
  weather.setXYZ(i,active?raw:Math.min(cap,raw),active?1:bank/65535,
   polish&&(kind==='wheel'?tread(x,y):cuttingEdge(x,z))*polish)
 }
 weather.needsUpdate=true
}
