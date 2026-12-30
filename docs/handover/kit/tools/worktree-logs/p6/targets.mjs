import {Mesh,DoubleSide,Raycaster,Vector3} from 'three'
import {airlock} from '../../src/future-airlock.mjs'
import {pack} from '../../src/assemblies.mjs'
import {withDetail} from '../../src/mesh.mjs'
import {plan} from '../../src/future-plan.mjs'
const room=airlock(plan.airlock,{mesh(fn,fine=true){return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn))}})
const hull=room.root.children[0]
hull.material.side=DoubleSide
function identify(cx,cy,yaw,pitch,right,x,y){
 const h=2.22*(x+.5)/1651-(right?.84:1.38),v=1-2.43*(y+.5)/1766
 const dx=Math.cos(yaw),dy=Math.sin(yaw),d=right?.032:-.032,f=Math.cos(pitch)-v*Math.sin(pitch)
 const ray=new Raycaster(new Vector3(cx+d*dy,cy-d*dx,1.57),
   new Vector3(f*dx+h*dy,f*dy-h*dx,Math.sin(pitch)+v*Math.cos(pitch)).normalize())
 const q=ray.intersectObject(hull,false)[0]
 if(!q)return console.log('miss')
 const g=hull.geometry.attributes,i=q.face.a
 const p=q.point,r=Math.hypot(p.y,p.z-2.24)
 console.log([x,y],q.faceIndex,'chart',g.lockChart.getX(i),'finish',g.finish.getX(i),
  'point',p.toArray().map(n=>+n.toFixed(4)),'radius',r.toFixed(4),'normal',q.normal.toArray().map(n=>+n.toFixed(4)))
}
identify(-5,1.65,0,-.03,true,1423,389)
identify(-.75,1.72,-1.52,-.2,false,968,239)
identify(-.75,1.72,-1.52,-.2,true,557,254)
identify(-7,1.3,-2.67,.04,false,100,245)
identify(13,1.45,3.03,-.05,false,35,705)
identify(7.1,1.45,-.44,-.05,false,577,1423)
identify(7.1,1.45,-.44,-.05,false,307,1285)
