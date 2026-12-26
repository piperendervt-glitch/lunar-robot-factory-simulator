// Reproduce the chain of survey stations in future-plan without running
// a direction-sensitive path search while entering a headset view.
import assert from 'node:assert/strict'
import {trailStations} from '../src/future-plan.mjs'
import {cubicElevation as h} from '../src/lola.mjs'
const {abs,hypot,max}=Math
// 5 m grid with sixteen possible headings. Each state includes the
// incoming heading. The Euclidean lower bound is admissible since the
// gradient penalties and turn penalties are all non-negative.
const dir=[[2,0],[2,1],[2,2],[1,2],[0,2],[-1,2],[-2,2],[-2,1],[-2,0],[-2,-1],[-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],[2,-1]]
const edges=new Map()
function roadCost(x,y,d){
 const id=(x-y*2048)*16+d
 if(edges.has(id))return edges.get(id)
 const a=dir[d][0]*5,b=dir[d][1]*5,u=x+a,v=y+b,r=hypot(a,b)
 const c=a/r,s=b/r
 let cost=r
 for(let j=1;j<4;j++){
  const q=x+j*.25*a,w=y+j*.25*b
  const l=abs(h(q+c*3,w+s*3)-h(q-c*3,w-s*3))/6
  const t=abs(h(q-s*2,w+c*2)-h(q+s*2,w-c*2))/4
  cost+=r*(l*l*3+t*t*3+max(0,l-.139)**2*3200+max(0,t-.159)**2*330)
 }
 const o={u,v,cost,d}
 edges.set(id,o);return o
}
function walk(A,B){
 const [x0,y0,d0]=A,[X,Y,d1]=B,start=(x0-y0*2048)*16+d0
 const q=[{x:x0,y:y0,d:d0,id:start,score:0,cost:0}],best=new Map([[start,0]])
 let done
 while(q.length){
  const a=q[0],b=q.pop()
  if(q.length){
   let j=0
   while(2*j+1<q.length){
    let i=j*2+1
    if(i+1<q.length&&q[i+1].score<q[i].score)i++
    if(q[i].score>=b.score)break
    q[j]=q[i];j=i
   }
   q[j]=b
  }
  if(a.x===X&&a.y===Y&&a.d===d1){done=a;break}
  if(best.get(a.id)<a.cost)continue
  for(let i=-2;i<=2;i++){
   const d=(a.d+i+16)%16,{u:x,v:y,cost:r}=roadCost(a.x,a.y,d)
   // On the last leg face west or south toward the works. A northwest
   // turn here would reveal the shell row before the passenger looks back.
   if(y< -2100&&x<=920&&d<8)continue
   if(x<620||x>1115||y> -1580||y< -2170)continue
   const id=(x-y*2048)*16+d,cost=a.cost+r+5*i*i
   if(best.get(id)<=cost)continue
   best.set(id,cost)
   const b={id,cost,score:cost+hypot(X-x,Y-y),x,y,d,parent:a}
   let j=q.length
   while(j>0&&q[(j-1)>>1].score>b.score){q[j]=q[(j-1)>>1];j=(j-1)>>1}
   q[j]=b
  }
 }
 if(!done)throw Error('no path '+[A,B])
 const arr=[]
 while(done.parent){arr.unshift([done.x,done.y]);done=done.parent}
 return arr
}

const anchors=[[835,-1930,0],[880,-1830,4],[945,-1790,0],[960,-1805,13]]
const nodes=[[805,-1930],[815,-1930],[825,-1930],[835,-1930]]
for(let i=1;i<anchors.length;i++)nodes.push(...walk(anchors[i-1],anchors[i]))
// Off the search grid, the east loop and final tangent use surveyed
// controls. The site test checks each forward sight line on the spline.
for(let y=-1815;y>=-1855;y-=10)nodes.push([965,y])
nodes.push([975,-1865],[985,-1865],[995,-1860],[1005,-1854],[1015,-1843],[1025,-1836],[1035,-1830],
 [1042,-1830],[1052,-1838],[1052,-1850],[1052,-1860],[1052,-1870],[1052,-1880])
for(let i=1;i<=13;i++)nodes.push([1052-57*i/13,-1880-10*i])
for(let x=980;x>=940;x-=10)nodes.push([x,x-3010])
nodes.push([920,-2085],[900,-2098],[880,-2111],[860,-2121],[840,-2131],[820,-2139],[800,-2146],
 [780,-2152],[760,-2157],[740,-2161],[720,-2165],[700,-2168],[680,-2170],[663,-2171],[653,-2172],
 [645,-2176],[640,-2183],[640,-2190],[640,-2200],[640,-2210],[640,-2220])
assert.deepEqual(nodes,trailStations)
console.log('PASS route survey',nodes.length,'controls')
