// Average the pile on adjacent cut pieces in a common fitting frame.
// Leave hard creases and the back of a folded panel alone. This pass
// only edits baked normals and the darkening at the junction.
import {Vector3,Matrix4,Euler} from 'three'

function frame(x,y,z,pitch=0,roll=0,turn=0){
 const rad=Math.PI/180
 const m=new Matrix4().makeRotationFromEuler(new Euler(pitch*rad,roll*rad,turn*rad,'ZXY'))
 return m.setPosition(x,y,z)
}
function unpack(data,m){
 const buf=Buffer.from(data[2],'base64'),back=m.clone().invert()
 const points=[]
 for(let p=0;p<buf.length;p+=10){
  const v=new Vector3(buf.readInt16LE(p),buf.readInt16LE(p+2),buf.readInt16LE(p+4)).multiplyScalar(1/32).applyMatrix4(m)
  const n=new Vector3(buf.readInt8(p+6),buf.readInt8(p+7),buf.readInt8(p+8)).transformDirection(m)
  points.push({v,n,sum:new Vector3(),weight:0,shade:buf[p+9],ao:0,peak:0,contact:0})
 }
 function store(){
  let p=0
  for(const {n,sum,weight,shade,ao,peak,contact} of points){
   if(weight>0){
    const factor=.49*peak
    n.multiplyScalar(1-factor).addScaledVector(sum,factor/weight).transformDirection(back)
    for(let c=0;c<3;c++)buf.writeInt8(Math.round(n.getComponent(c)*127),p+6+c)
    buf[p+9]=Math.round((shade*(1-factor)+ao*factor/weight)*(1-.14*peak))
   }
   buf[p+9]=Math.round(buf[p+9]*(1-contact))
   p+=10
  }
  data[2]=buf.toString('base64')
 }
 return {points,store}
}
function join(A,B,radius,compressed=false){
 const cells=new Map(),r2=radius*radius
 const key=({x,y,z})=>Math.floor(x/radius)+Math.floor(y/radius)*100+Math.floor(z/radius)*10000
 for(const b of B.points){
  const k=key(b.v)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k).push(b)
 }
 for(const a of A.points){
  const cell=key(a.v)
  for(let z=-10000;z<=10000;z+=10000)for(let y=-100;y<=100;y+=100)for(let x=-1;x<=1;x++){
   const list=cells.get(cell+z+y+x)
   if(!list)continue
   for(const b of list){
    const d=a.v.distanceToSquared(b.v)
    if(d>=r2)continue
    const w=(1-d/r2)**2
    const angle=a.n.dot(b.n)
    // Facing surfaces block the return from the soil at the armpit.
    // Do not average their normals across the contact.
    if(compressed&&angle<.5){
     const dim=.72*w*Math.min(1,.5-angle)
     a.contact=Math.max(a.contact,dim)
     b.contact=Math.max(b.contact,dim)
    }
    if(angle<.18)continue
    a.sum.addScaledVector(b.n,w)
    b.sum.addScaledVector(a.n,w)
    a.ao+=w*b.shade
    b.ao+=w*a.shade
    a.weight+=w
    b.weight+=w
    a.peak=Math.max(a.peak,w)
    b.peak=Math.max(b.peak,w)
   }
  }
 }
}

export function stitch(cloth,fallen){
 const pose=Number(fallen)
 for(const s of [-1,1]){
  const layers=[]
  function cut(name,side,m){
   const blob=unpack(cloth[name+side+pose],m)
   layers.push(blob)
   return blob
  }
  // Millimetre reference frames in the fitting jig. Each pair is
  // independent of the wearer's height or position on the Moon.
  const hips=cut('hips',0,new Matrix4())
  const leg=cut('thigh',s,frame(128*s,0,0,fallen?22:s>0?1:13,0,fallen?0:s>0?-4:13))
  join(hips,leg,33)
  const hut=cut('hut',0,new Matrix4())
  const arm=frame(233.642*s,10,279.199,fallen?87.990802:s>0?15:10,fallen?-15*s:s>0?-18:20)
  const upper=cut('upper',s,arm)
  const flexion=fallen?20:s>0?24:27,bias=s*(fallen?17:s>0?22:24)
  const elbow=cut('elbow',s,arm.clone().multiply(frame(0,0,-278,flexion/2,bias/2)))
  const fore=cut('fore',s,arm.clone().multiply(frame(0,0,-278,flexion,bias)))
  join(hut,upper,35,true)
  join(upper,elbow,23)
  join(elbow,fore,23)
  for(const layer of layers)layer.store()
 }
}
