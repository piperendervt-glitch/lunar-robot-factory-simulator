// Project the actual shell and garment into the upper hemisphere.
import {Vector3,Triangle} from 'three'
import {suitModel} from '../../src/suit-model.mjs'
const V=(...v)=>new Vector3(...v)
const root=suitModel({firstPerson:true,far:true,head:true})
const {links}=root.userData
const {position,normal,color,surf}=root.children[0].geometry.attributes
const head=links.find(l=>l.name==='helmet').matrix
const eye=V().setFromMatrixPosition(head)
console.log('eye',eye.toArray())
for(const {name,first,end} of links){
 if(!['helmet','hut','shoulder1','shoulder-1'].includes(name))continue
 const groups={}
 for(let i=first;i<end;i+=3){
  const [a,b,c]=[0,1,2].map(j=>V().fromBufferAttribute(position,i+j).sub(eye))
  const tri=new Triangle(a,b,c)
  const p=tri.getMidpoint(V()),q=tri.getNormal(V())
  if(q.dot(V().fromBufferAttribute(normal,i))<0)q.negate()
  const key=name
  if(name==='helmet'&&(p.y<-.094||p.z>0)||name==='hut'&&(p.y<-.094||p.z<-.305))continue
  const g=groups[key]??={area:0,weighted:0,albedo:0,point:V(),axis:V(),plain:V(),test:0,test2:0}
  const area=tri.getArea()
  const rho=[0,1,2].reduce((sum,j)=>sum+color.getY(i+j)*(1-surf.getX(i+j))/3,0)
  const weight=area*rho*.5*(1-q.z)
  const factor=at=>{
   const d=at.clone().sub(p),r=d.lengthSq()
   return weight*Math.max(0,-d.z)*Math.max(0,d.dot(q))/(Math.PI*r*r)
  }
  g.area+=area;g.weighted+=weight;g.albedo+=rho*area;g.point.addScaledVector(p,weight);g.axis.addScaledVector(q,weight)
  g.plain.addScaledVector(q,area)
  g.test+=factor(V(0,.118,-.305));g.test2+=factor(V(0,.12,-.24))
 }
 const f=x=>+x.toFixed(5)
 for(const [key,g] of Object.entries(groups)){
  console.log(key,'area',f(g.area),'albedo',f(g.albedo/g.area),
    'centre',g.point.multiplyScalar(1/g.weighted).toArray().map(f),'flux',g.axis.toArray().map(f),
    'projection',f(g.plain.length()),'two samples',f(g.test),f(g.test2))
 }
}
