// The play log of a visit in the headset, one JSON value a line:
//   {v:1,...}                              what was chosen before entering
//   ["f",now,dt,head,left,right,world]     one picture: what the headset gave
//   ["e",now,name,data]                    something that happened. Those above
//                                          a picture belong to that picture
//   ["a",sample,now]                       this sample of voice.wav was heard then
// Times are milliseconds of the page's clock, dt is seconds. A pose is
// [x,y,z, qx,qy,qz,qw] in the headset's local space, metres, y up. No renderer,
// device or network in here: the page writes with it, the tools read with it.
export const VERSION=1
export const voice={rate:48000,bytes:3}
// Tracking comes as 32-bit floats. Nine digits bring back the very same ones.
const f=x=>+x.toPrecision(9)
export const poseOf=t=>[t.position.x,t.position.y,t.position.z,t.orientation.x,t.orientation.y,t.orientation.z,t.orientation.w].map(f)
const bits=(buttons,key)=>buttons.reduce((n,b,i)=>b[key]?n|1<<i:n,0)
// [pose or 0, position guessed, pressed, touched, values, axes]
export function handOf(source,transform,guessed=false){
 if(!source)return 0
 const pad=source.gamepad,buttons=Array.from(pad?.buttons||[])
 return [transform?poseOf(transform):0,guessed?1:0,bits(buttons,'pressed'),bits(buttons,'touched'),
  buttons.map(b=>b.value==null?null:f(b.value)),pad?Array.from(pad.axes,f):0]
}
// The same back again, as the headset code expects it.
export function padOf(hand){
 if(!hand||!hand[5])return undefined
 const [,,pressed,touched,values,axes]=hand
 return {axes,buttons:values.map((v,i)=>({pressed:!!(pressed>>i&1),touched:!!(touched>>i&1),...(v===null?{}:{value:v})}))}
}
// The wearer's two eyes from the head: they change only with the lens dial.
export function eyesOf(viewer){
 const {position:p,orientation:q}=viewer.transform
 return viewer.views.map(v=>{
  const o=v.transform.position,x=o.x-p.x,y=o.y-p.y,z=o.z-p.z
  // Turned back by the head's own rotation.
  const tx=2*(z*q.y-y*q.z),ty=2*(x*q.z-z*q.x),tz=2*(y*q.x-x*q.y)
  return {eye:v.eye,at:[x-q.w*tx+q.y*tz-q.z*ty,y-q.w*ty+q.z*tx-q.x*tz,z-q.w*tz+q.x*ty-q.y*tx].map(n=>+n.toFixed(4)),
   lens:Array.from(v.projectionMatrix,n=>+n.toFixed(5))}
 })
}
// Pictures with what happened in each. A torn last line, left by a crash,
// ends the log without spoiling it.
export function readLog(text){
 const log={head:null,frames:[],events:[],anchors:[],torn:0}
 let above=[]
 for(const line of text.split('\n')){
  if(!line)continue
  let v
  try{v=JSON.parse(line)}catch{log.torn++;continue}
  if(!Array.isArray(v)){log.head??=v;continue}
  if(v[0]==='a')log.anchors.push({sample:v[1],now:v[2]})
  else if(v[0]==='e'){const e={now:v[1],name:v[2],data:v[3]};log.events.push(e);above.push(e)}
  else if(v[0]==='f'){log.frames.push({now:v[1],dt:v[2],head:v[3],left:v[4],right:v[5],world:v[6],events:above});above=[]}
 }
 return log
}
// When was a sample heard? A busy computer reports late, and may lose some
// sound for good: the file is then behind the page's clock from there on. A
// late report is followed by punctual ones, a loss is not. So believe the most
// punctual report of the next three seconds.
export function clockOf(anchors,rate=voice.rate){
 if(!anchors.length)return null
 const ms=1000/rate,late=anchors.map(a=>a.now-ms*a.sample),n=anchors.length
 const punctual=late.map((v,i)=>{for(let j=i+1;j<n&&anchors[j].sample-anchors[i].sample<=3*rate;j++)v=Math.min(v,late[j]);return v})
 const at=sample=>{
  let a=0,b=n-1
  while(b-a>1){const m=a+b>>1;if(anchors[m].sample<=sample)a=m;else b=m}
  const span=anchors[b].sample-anchors[a].sample,k=span?Math.max(0,Math.min(1,(sample-anchors[a].sample)/span)):0
  return ms*sample+punctual[a]+k*(punctual[b]-punctual[a])
 }
 return {at,
  sample(now){
   let a=(now-punctual[0])/ms-10*rate,b=(now-punctual[0])/ms+10*rate
   a-=Math.max(0,punctual[n-1]-punctual[0])/ms
   for(let i=0;i<60;i++){const m=(a+b)/2;if(at(m)<now)a=m;else b=m}
   return a
  },
  // Milliseconds of sound that never reached the file, and the latest report.
  lost:punctual[n-1]-punctual[0],latest:late.reduce((peak,v,i)=>Math.max(peak,v-punctual[i]),0)}
}
