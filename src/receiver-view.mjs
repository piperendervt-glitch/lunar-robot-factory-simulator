// The receiving site of the mass driver, drawn from the simulated state.
// The robot, its masts and every parcel stand where the model has them.
import * as T from 'three'
import {tag} from './selection.mjs'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,withDetail} from './mesh.mjs'
import {receivers,storePoint,task,deployPose,fetchPose,RADIUS,MASTS,STORE} from './driver-receiver.mjs'
import {capsule,cargoScale,cargoGirth} from './driver-view.mjs'
import {bore} from './driver-profile.mjs'

const white='f2f0e6',orange='de511b',iron='586574',black='17202c',steel='c3c5c1',gold='e8aa42',cell='1c3f7a'
const HIGH=6.2,sides=[-1,1]

// A telescopic mast on a screw anchor, with its cable brake at the foot.
function mast(){
 C(0,0,.09,.31,.18,iron,12)
 C(0,0,.8,.075,1.5,white,12)
 C(0,0,2.8,.058,2.6,steel,12)
 C(0,0,5,.042,2.4,white,12)
 C(0,0,HIGH-.06,.09,.16,orange,12)
 B(.2,0,.45,.24,.3,.34,orange,.03)
 for(let i=0;i<3;i++){
  const a=2*Math.PI*i/3+Math.PI/3
  R([0,0,3.6],[1.9*Math.cos(a),1.9*Math.sin(a),.05],.011,steel,6)
  C(1.9*Math.cos(a),1.9*Math.sin(a),.05,.05,.12,iron,8)
 }
}
// Four wheels, an arm to lace the net and a panel over the battery.
function robot(){
 B(0,0,.36,.86,.5,.2,white,.05)
 B(-.1,0,.52,.42,.4,.14,gold,.03)
 for(const s of sides)for(const x of [-.32,.32]){
  R([x,.2*s,.3],[x,.38*s,.19],.024,iron,8)
  R([x,.34*s,.18],[x,.45*s,.18],.18,black,14)
  R([x,.335*s,.18],[x,.455*s,.18],.07,steel,10)
 }
 R([-.3,0,.58],[-.3,0,1.02],.022,steel,8)
 B(-.3,0,1.04,.72,1.36,.025,cell,.006)
 for(let i=-2;i<=2;i++)B(-.3,.27*i,1.055,.7,.012,.006,steel)
 C(.28,0,.5,.075,.1,iron,12)
 R([.28,0,.54],[.42,0,.93],.03,white,10)
 R([.42,0,.93],[.76,0,.66],.026,white,10)
 B(.79,0,.63,.09,.12,.06,orange,.01)
 R([.28,.17,.46],[.28,.17,.98],.014,steel,6)
 B(.3,.17,1.0,.1,.15,.08,black,.012)
}
// The winch behind the mat hauls each parcel onto it. Both came with the net.
function winch(){
 for(const s of sides)for(const x of [-.34,.34]){
  R([x*.55,.3*s,.34],[x,.46*s,.02],.028,steel,8)
  C(x,.46*s,.0,.07,.1,iron,10)
 }
 B(0,0,.36,.5,.74,.1,iron,.03)
 R([0,-.27,.56],[0,.27,.56],.14,gold,18)
 for(const s of sides)R([0,.27*s,.56],[0,.31*s,.56],.2,steel,18)
 for(const s of sides)B(0,.35*s,.52,.12,.05,.3,iron,.01)
 B(0,.47,.56,.26,.18,.26,orange,.03)
}
// A flexible mat lies on the ground as it is. Its long side follows the pull.
const MAT=[5.2,3.2]
function matting(s,turn,road){
 const g=new T.PlaneGeometry(...MAT,26,16),p=g.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
  const u=p.getX(i),v=p.getY(i),x=u*Math.cos(turn)-v*Math.sin(turn),y=u*Math.sin(turn)+v*Math.cos(turn)
  p.setXYZ(i,s.x+x,s.y+y,road(s.x+x,s.y+y)+.035)
  const edge=Math.abs(u)>MAT[0]/2-.11||Math.abs(v)>MAT[1]/2-.11
  colors.push(...edge?[.62,.2,.05]:[.3,.32,.33])
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 return g
}
const add=(parent,geometry,material)=>{
 const m=new T.Mesh(geometry,material)
 parent.add(m);m.castShadow=m.receiveShadow=true
 return m
}
const smooth=f=>{f=Math.max(0,Math.min(1,f));return f*f*(3-2*f)}

export function receiverView(scene,metal){
 const sites=[]
 const thread=new T.LineBasicMaterial({color:0xe9e4d2,transparent:true,opacity:.62})
 const film=new T.MeshLambertMaterial({color:0xdcd6c2,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false})
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,side:T.DoubleSide})
 const parts={}
 const shape=(k,fn)=>parts[k]??=withDetail(()=>pack(fn))
 function build(n,d,road){
  const root=tag(new T.Group(),'driver')
  scene.add(root)
  const top=[],posts=[]
  for(let i=0;i<MASTS;i++){
   const a=2*Math.PI*i/MASTS,x=n.x+RADIUS*Math.cos(a),y=n.y+RADIUS*Math.sin(a),z=road(x,y)
   const m=add(root,shape('mast',mast),metal)
   m.position.set(x,y,z-.02);m.rotation.z=a
   top.push(z+HIGH);posts.push(m)
  }
  const low=road(n.x,n.y)+.75
  // A shallow bowl from the mast tops to the centre, clear of the ground.
  const height=(r,a)=>{
   const f=a/(2*Math.PI)*MASTS,i=Math.floor(f)%MASTS,g=f-Math.floor(f)
   const rim=top[i]+(top[(i+1)%MASTS]-top[i])*g-1.1*4*g*(1-g)
   const q=r/RADIUS,z=low+(rim-low)*q*q
   return Math.max(z,road(n.x+r*Math.cos(a),n.y+r*Math.sin(a))+.3)
  }
  const point=(r,a)=>[n.x+r*Math.cos(a),n.y+r*Math.sin(a),height(r,(a%(2*Math.PI)+2*Math.PI)%(2*Math.PI))]
  const rings=20,spokes=64,lines=[],faces=[],part=2*Math.PI/spokes
  for(let j=1;j<=rings;j++)for(let i=0;i<spokes;i++){
   const r=RADIUS*j/rings,p=point(r,i*part),q=point(r,(i+1)*part),c=point(RADIUS*(j-1)/rings,i*part),e=point(RADIUS*(j-1)/rings,(i+1)*part)
   lines.push([p,q],[c,p]);faces.push([c,p,q],[c,q,e])
  }
  // Order the threads along the pull, so that the net crosses the ring.
  const along=l=>l.reduce((s,p)=>s+p[0]-n.x,0)/l.length
  const geometry=list=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(list.sort((a,b)=>along(a)-along(b)).flat(2),3))
   return g
  }
  const net=new T.LineSegments(geometry(lines),thread),skin=new T.Mesh(geometry(faces),film)
  skin.geometry.computeVertexNormals()
  root.add(net,skin)
  // Beside the net: mat, winch at its far end, and the robot's parking place.
  const s=storePoint(n,d.az),turn=-d.az*Math.PI/180
  const beside=(u,v)=>({x:s.x+u*Math.cos(turn)-v*Math.sin(turn),y:s.y+u*Math.sin(turn)+v*Math.cos(turn)})
  const mat=add(root,matting(s,turn,road),fabric),drum=beside(3.3,0)
  mat.castShadow=false
  const reel=add(root,shape('winch',winch),metal)
  reel.position.set(drum.x,drum.y,road(drum.x,drum.y));reel.rotation.z=turn
  const rover=add(root,shape('robot',robot),metal)
  const rope=new T.Line(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(6,3)),new T.LineBasicMaterial({color:0xe8aa42}))
  rope.frustumCulled=false
  root.add(rope)
  return {root,posts,net,skin,mat,rover,rope,point,s,turn,beside,drum,shells:[],key:[n.x,n.y,d.az].join()}
 }
 function drop(site){
  site.root.traverse(o=>{if(o===site.net||o===site.skin||o===site.mat||o===site.rope)o.geometry.dispose()})
  site.root.removeFromParent()
 }
 return (w,eye,road)=>{
  const d=w?.driver
  receivers(d).forEach((n,i)=>{
   const near=Math.hypot(n.x-eye.x,n.y-eye.y)<1500
   let site=sites[i]
   if(site&&(!near||site.key!==[n.x,n.y,d.az].join())){drop(site);site=sites[i]=null}
   if(!near)return
   site??=sites[i]=build(n,d,road)
   const up=n.units??1,t=task(n),done=n.robot?.done||0
   const pose=t?.kind==='deploy'&&!up?deployPose(done):{masts:up?MASTS:0,net:up?1:0}
   site.posts.forEach((m,j)=>{
    const f=smooth(pose.masts-j)
    m.visible=f>0;m.scale.z=Math.max(.05,f)
   })
   for(const o of [site.net,site.skin]){
    o.visible=pose.net>0
    const c=o.geometry.attributes.position.count,k=o===site.net?2:3
    o.geometry.setDrawRange(0,Math.floor(c/k*pose.net)*k)
   }
   // Where the robot is, and which way it faces.
   const {s,rover,turn,beside,drum}=site
   let at=beside(1.4,2.7),face=turn+Math.PI,sled=null
   if(t?.kind==='deploy'){
    const q=deployPose(done)
    const a=q.net?Math.PI*(1-q.net):2*Math.PI*q.masts/MASTS,r=RADIUS+(q.net?1.2:-.9)
    at={x:n.x+r*Math.cos(a),y:n.y+r*Math.sin(a)};face=q.net?a-Math.PI/2:a+Math.PI/2
   }else if(t){
    const p=t.parcel,q=fetchPose(p.metres,done),line=f=>({x:s.x+(p.x-s.x)*f,y:s.y+(p.y-s.y)*f})
    sled=line(q.cargo)
    at=line(q.robot*(1-1.1/p.metres))
    face=Math.atan2(p.y-s.y,p.x-s.x)+(done>t.seconds/2&&q.robot<1?Math.PI:0)
   }
   rover.position.set(at.x,at.y,road(at.x,at.y));rover.rotation.z=face
   let used=0
   const shell=(x,y,z,kg,turn)=>{
    const m=site.shells[used]??=add(site.root,shape('shell',capsule),metal);used++
    m.visible=true;m.rotation.z=turn
    // A shell from a wide line is as thick here as it was on the rail.
    const thick=cargoGirth(kg,bore(w.driver))
    m.position.set(x,y,z+.144*(thick-1));m.scale.set(Math.max(thick,cargoScale(kg)),thick,thick)
   }
   ;(n.waiting||[]).forEach((p,j)=>{
    const c=!j&&sled||p,r=Math.hypot(c.x-n.x,c.y-n.y)
    // At rest a parcel lies in the net. On the sled it follows the ground.
    const lying=c.x===p.x&&c.y===p.y&&r<RADIUS
    shell(c.x,c.y,(lying?site.point(r,Math.atan2(c.y-n.y,c.x-n.x))[2]:road(c.x,c.y))+.2,p.kg,face)
   })
   ;(n.pile||[]).forEach((kg,j)=>{
    const q=beside(-1.95+(j%6)*.78,[1.05,-1.05,0][Math.floor(j/6)])
    shell(q.x,q.y,road(q.x,q.y)+.2,kg,turn+Math.PI/2)
   })
   for(let j=used;j<site.shells.length;j++)site.shells[j].visible=false
   site.rope.visible=!!sled&&(sled.x!==t.parcel.x||sled.y!==t.parcel.y)
   if(site.rope.visible){
    const p=site.rope.geometry.attributes.position
    p.setXYZ(0,drum.x,drum.y,road(drum.x,drum.y)+.68);p.setXYZ(1,sled.x,sled.y,road(sled.x,sled.y)+.25);p.needsUpdate=true
   }
  })
  const count=receivers(d).length
  for(let i=count;i<sites.length;i++)if(sites[i])drop(sites[i])
  sites.length=count
 }
}
// The lander that brought a site stands beyond its store.
export const landerSites=(d,t)=>[...receivers(d).filter(n=>n.robot),...d?.delivery&&d.delivery.arrival-t<=7?[d.delivery]:[]].map(n=>{
 const a=d.az*Math.PI/180,r=STORE+9
 return {x:n.x+r*Math.cos(a),y:n.y-r*Math.sin(a),tier:'small',items:{},left:n===d.delivery?n.arrival-t:0,receiver:true}
})
