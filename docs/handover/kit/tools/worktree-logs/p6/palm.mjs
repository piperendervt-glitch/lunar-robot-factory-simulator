import {Vector3,Box3,Matrix3} from 'three'
import {suitModel} from '../../src/suit-model.mjs'
const suit=suitModel({far:true,farForearms:false,holding:true,firstPerson:true,head:true})
const pos=suit.children[0].geometry.attributes.position
for(const hand of suit.userData.links.filter(l=>l.name.startsWith('hand'))){
 const toLocal=hand.matrix.clone().invert(),box=new Box3()
 const points=[]
 for(let i=hand.first;i<hand.end;i++){
  const v=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(toLocal)
  box.expandByPoint(v);points.push(v.toArray())
 }
 for(const axis of [0,1,2]){
  const a=points.map(p=>p[axis]).sort((x,y)=>x-y)
  console.log(hand.name,axis,[0,.01,.05,.15,.5,.85,.95,.99,1].map(k=>Math.round(1e3*a[Math.floor((a.length-1)*k)])))
 }
 // Average silhouette over uniformly distributed incoming directions.
 // Rasterize the triangles on the normal plane at 1 mm spacing.
 let sum=0
 const count=64
 const center=new Vector3(),fit=new Matrix3().set(0,0,0,0,0,0,0,0,0)
 for(let k=0;k<count;k++){
  const a=k*2.3999632297,b=Math.asin((k+.5)/count)
  const u=new Vector3(-Math.sin(a),Math.cos(a),0)
  const v=new Vector3(-Math.sin(b)*Math.cos(a),-Math.sin(b)*Math.sin(a),Math.cos(b))
  const p=new Vector3(),area=new Uint8Array(400*400)
  let cells=0,mu=0,mv=0
  const vertices=points.map(t=>{p.fromArray(t);return [200+1000*p.dot(u),200+1000*p.dot(v)]})
  for(let i=0;i<vertices.length;i+=3){
   const [x,y]=vertices[i],[l,h]=vertices[i+1],[w,r]=vertices[i+2]
   const den=(l-x)*(r-y)-(w-x)*(h-y)
   if(Math.abs(den)<1e-8)continue
   const right=Math.max(x,l,w),top=Math.max(y,h,r)
   for(let j=Math.ceil(Math.min(y,h,r));j<=top;j++)for(let t=Math.ceil(Math.min(x,l,w));t<=right;t++){
    const index=j*400+t
    if(area[index])continue
    const m=((t-x)*(r-y)-(j-y)*(w-x))/den,n=((j-y)*(l-x)-(t-x)*(h-y))/den
    if(m>=0&&n>=0&&m+n<=1){area[index]=1;cells++;mu+=t-200;mv+=j-200}
   }
  }
  sum+=cells
  center.addScaledVector(u,mu).addScaledVector(v,mv)
  for(const ax of [u.toArray(),v.toArray()])for(let i=0;i<3;i++)for(let j=0;j<3;j++)
   fit.elements[3*i+j]+=cells*ax[i]*ax[j]
 }
 console.log(hand.name,'centre mm',center.applyMatrix3(fit.invert()).toArray().map(x=>+x.toFixed(2)),'mean projected area mm^2',sum/count,'cube half-edge mm',Math.sqrt(sum/count/6))
}
