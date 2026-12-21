// The right bay of the existing dynamometer. Each drawer is carried by
// crossrails on the two test-stand uprights. All coordinates in metres.
import {box as B,rod as R,cyl as C,detailed} from './mesh.mjs'
import {tag} from './selection.mjs'
const steel='8b9eae',alloy='ced6d8',graphite='202933',iron='505b68',ceramic='d2bd9c'
const wire='e59a51',blue='438491',red='cd542c'
function tray(h){
 B(0,.035,0,.595,.044,h,iron,.005)
 B(0,.009,0,.54,.014,h-.025,graphite)
 for(const s of [-1,1]){
  B(s*.278,0,0,.025,.03,h,steel,.002)
  B(0,-.002,s*(h/2-.008),.535,.025,.014,alloy)
  for(const t of [-1,1])R([s*.278,-.015,t*(h/2-.022)],[s*.278,-.024,t*(h/2-.022)],.007,ceramic,6)
 }
}
function bobbin(x,y,z,r,w,color){
 R([x-w/2,y,z],[x+w/2,y,z],r,color,24)
 for(const s of [-1,1])R([x+s*w/2,y,z],[x+s*(w/2+.004),y,z],r+.006,ceramic,24)
 const count=detailed?24:9
 for(let i=0;i<count;i++){
  const a=x-w/2+i*w/count
  R([a,y,z],[a+w/count*.35,y,z],r+.0008,alloy,20)
 }
}
function terminals(x,z,count,dx=.031){
 for(let i=0;i<count;i++){
  const a=x+i*dx
  B(a,-.01,z,.025,.024,.032,ceramic,.002)
  R([a,-.022,z],[a,-.03,z],.008,i%2?wire:steel,6)
  B(a,-.031,z,.009,.003,.002,graphite)
 }
}
function toroid(x,z,r,thickness){
 const pt=(i,b=0,y=0)=>[x+Math.cos(i)*(r+b),-.056+y,z+Math.sin(i)*(r+b)]
 const N=detailed?48:24,step=2*Math.PI/N
 for(let i=0;i<N;i++){
  const a=i*step,b=a+step
  R(pt(a),pt(b),thickness,iron,12)
  const col=i<N/2?wire:alloy,t=thickness*1.02
  if(i%Math.round(N/24)===0){
   R(pt(a,-t,-t),pt(a,t,-t),t*.21,col,8)
   for(const s of [-1,1])R(pt(a,t*s,-t),pt(a,t*s,t),t*.21,col,8)
  }
 }
 for(const s of [-1,1])B(x+s*r,-.024,z,.024,.051,.025,blue,.003)
}
export function pickup(){
 tray(.204)
 R([-.258,-.064,.01],[.09,-.064,.01],.011,alloy,20)
 for(const s of [-1,1]){
  B(-.084+s*.136,-.03,.01,.021,.071,.055,steel,.003)
  B(-.084+s*.136,-.065,.01,.017,.039,.042,iron,.003)
 }
 for(let i=-1;i<=1;i++)bobbin(-.084+i*.084,-.064,.01,.029,.071,i?blue:wire)
 for(let i=0;i<=30;i++)B(-.233+i*.01,-.01,.074,.002,.013,i%5?.006:.015,ceramic)
 const x=.17
 R([x,.006,0],[x,-.042,0],.084,steel,32)
 R([x,-.042,0],[x,-.049,0],.072,graphite,32)
 toroid(x,0,.051,.012)
 R([x,-.05,0],[x,-.098,0],.019,alloy,20)
 B(x+.009,-.099,.008,.012,.004,.018,red)
 terminals(-.19,-.061,8)
}
export function relay(){
 tray(.197)
 for(const s of [-1,1]){
  const x=.106*s
  R([x-.067,-.06,-.025],[x+.067,-.06,-.025],.017,steel)
  bobbin(x,-.06,-.025,.033,.094,s>0?blue:wire)
  for(const t of [-1,1])B(x+t*.062,-.034,-.025,.016,.073,.068,iron,.003)
 }
 R([-.171,0,.047],[-.171,-.079,.047],.013,alloy)
 B(.164,-.041,.018,.037,.088,.012,ceramic)
 B(.164,-.062,.028,.026,.026,.009,wire)
 for(const x of [-.228,.228])for(const z of [-.045,.0,.045])terminals(x,z,1)
}
export function relayArm(){
 B(.166,0,0,.36,.029,.01,alloy,.002)
 B(.335,0,-.009,.027,.024,.009,wire)
 B(.202,0,.011,.039,.024,.014,red)
}
export function memory(){
 tray(.38)
 for(const s of [-1,1]){
  B(s*.25,-.021,0,.013,.04,.31,ceramic)
  B(s*.25,-.043,0,.006,.005,.31,wire)
 }
 for(let i=0;i<3;i++){
  const x=(i-1)*.156
  toroid(x,.05,.052,.013)
  for(const s of [-1,1]){
   const a=x+.019*s
   R([a,-.062,.046],[a,-.032,-.10],.004,s>0?wire:red)
   R([a,-.062,.046],[a,-.028,.147],.004,s>0?wire:red)
  }
  B(x,-.01,-.105,.105,.026,.05,blue,.003)
  B(x,-.028,-.104,.068,.018,.033,iron,.003)
  terminals(x-.046,.146,4)
  for(let j=0;j<6;j++)B(x-.035+.014*j,-.027,-.127,.005,.005,.012,alloy)
 }
 for(const z of [-.158,-.15])B(0,-.034,z,.498,.009,.004,wire)
}
export function regulator(){
 tray(.246)
 for(const x of [-.164,.0]){
  toroid(x,.018,.054,.022)
  terminals(x-.047,-.083,4)
 }
 B(.167,-.041,0,.144,.091,.188,steel,.007)
 for(let i=0;i<14;i++)B(.104+i*.0096,-.104,.024,.005,.046,.118,alloy)
 B(.165,-.088,-.063,.118,.008,.023,red)
}
const slots=[
 [.84,pickup,['lvdtChip','lvdtTube','lvdtMag']],
 [.622,relay,['relayFe','relayEarth'],'interlock'],
 [1.61,memory,['rackCore','rackCoreFe','rackCoreTube','rackCoreFeTube']],
 [.39,regulator,['inverter','rotary'],'regulator']
]
export function benchElements(root,{make,group3}){
 const drawers=[]
 return m=>{
  for(const [index,[z,model,ids,fitted]] of slots.entries()){
   const id=m[fitted]?.part||ids.find(k=>m.stock[k]||m.job?.id===k&&['warm','service','control'].includes(m.job.stage))
   let node=drawers[index]
   if(!id){if(node)node.visible=false;continue}
   if(!node){
    node=drawers[index]=group3(root,-8.91,-1.056,z)
    make(node,model)
    if(model===relay)node.arm=make(node,relayArm,-.171,-.064,.047)
    if(model===memory)make(node,()=>{
     B(-.287,.083,-.166,.027,.028,.692,iron)
     R([-.287,.086,-.381],[.16,.084,-.181],.013,steel)
    })
   }
   tag(node,'equipment',id)
   node.visible=true
   if(node.arm)node.arm.rotation.y=m.interlock?.closed?0:-.088
  }
 }
}
