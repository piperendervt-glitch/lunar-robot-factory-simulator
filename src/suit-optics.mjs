import * as T from 'three'
import {group,tilt} from './mesh.mjs'
import {ship,garage,roverBody,tire} from './hardware.mjs'
import {pack} from './assemblies.mjs'
import {drawHabitat} from './habitat-hardware.mjs'
import {drawMember} from './town-hardware.mjs'

// Parabolic, looking down. Store normals and albedo rather than light so
// the reflected objects follow the real Sun. The eye sees the near field
// in suit space and the distant installation in world space. No render
// pass, renderer recursion, or additional VR draw.
function map(size){
 const data=new Uint8Array(4*size*size)
 const texture=new T.DataTexture(data,size,size)
 texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true
 texture.needsUpdate=true
 return texture
}
function* raster(texture,g,origin,links,depth=new Float32Array(texture.image.data.length/4),angle){
 const {width:n,data}=texture.image
 const cs=Math.cos(angle||0),sn=Math.sin(angle||0)
 if(angle==null){depth.fill(Infinity);data.fill(0)}
 const {position:p,color:c,normal:v,clothLight}=g.attributes
 const px=[0,0,0],py=[0,0,0],d=[0,0,0]
 for(const {name,first,end} of links){
  if(name&&!/^(hut|console|shoulder|arm|forearm|elbow|hand)/.test(name))continue
  for(let i=first;i<end;i+=3){
   if(i>first&&(i-first)%1536===0)yield
   for(let j=0;j<3;j++){
    const x=p.getX(i+j)-origin.x,y=p.getY(i+j)-origin.y,z=p.getZ(i+j)-origin.z
    const r=Math.sqrt(x*x+y*y+z*z),k=n*.29/Math.max(.001,r-z)
    px[j]=n*.5+(cs*x-sn*y)*k
    py[j]=n*.5+(sn*x+cs*y)*k
    d[j]=r
   }
   const x0=Math.max(0,Math.ceil(Math.min(px[0],px[1],px[2]))),x1=Math.min(n-1,Math.floor(Math.max(px[0],px[1],px[2])))
   const y0=Math.max(0,Math.ceil(Math.min(py[0],py[1],py[2]))),y1=Math.min(n-1,Math.floor(Math.max(py[0],py[1],py[2])))
   if(x0>x1||y0>y1)continue
   const ax=px[1]-px[0],ay=py[1]-py[0],bx=px[2]-px[0],by=py[2]-py[0]
   const det=ax*by-ay*bx
   if(Math.abs(det)<1e-7)continue
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const l=((x-px[0])*by-(y-py[0])*bx)/det
    const m=((y-py[0])*ax-(x-px[0])*ay)/det,h=1-l-m
    if(Math.min(l,m,h)<-1e-5)continue
    const z=h*d[0]+l*d[1]+m*d[2],id=y*n+x
    if(z>=depth[id])continue
    depth[id]=z
    // Octahedral normal, luminance, coverage. Separate coverage keeps
    // bilinear samples at the edge of each silhouette free of black rims.
    const a=v.array,k=i*3
    const nx=h*a[k]+l*a[k+3]+m*a[k+6],ny=h*a[k+1]+l*a[k+4]+m*a[k+7]
    const X=cs*nx-sn*ny,Y=sn*nx+cs*ny
    const Z=h*a[k+2]+l*a[k+5]+m*a[k+8],scale=127/(Math.abs(X)+Math.abs(Y)+Math.abs(Z)||1)
    data[4*id]=Math.round(128+(Z>=0?X*scale:(X<0?-1:1)*(127-Math.abs(Y)*scale)))
    data[4*id+1]=Math.round(128+(Z>=0?Y*scale:(Y<0?-1:1)*(127-Math.abs(X)*scale)))
    const light=clothLight?.getX(i)??1
    const tint=Math.fround(c.getX(i)*light)+2*Math.fround(c.getY(i)*light)+Math.fround(c.getZ(i)*light)
    data[4*id+2]=Math.min(255,Math.round(9+246*tint*.25))
    data[4*id+3]=255
   }
  }
 }
 texture.needsUpdate=true
}

// The lower part of the visor sees the wearer's bent arms at much
// shorter range. Put that probe just in front of the chin, not at the
// centre of the head. Rasterize only once per pose.
export function wearer(root){
 const helmet=root.userData.links.find(l=>l.name==='helmet')
 const origin=new T.Vector3(0,.207,-.196).applyMatrix4(helmet.matrix)
 const texture=map(512)
 const scan=raster(texture,root.children[0].geometry,origin,root.userData.links)
 while(!scan.next().done){}
 return texture
}

// Re-use the installation until its structure changes or the wearer
// leaves the local patch. Reproject into a spare buffer while walking.
// Only publish a complete survey. Never pause the render loop for I/O.
export function survey(){
 const base=map(384),spare=map(384),relief=map(32)
 const depth=new Float32Array(384*384)
 let x=Infinity,y=Infinity,z=Infinity,revision,buildings,staticSite,anchorX,anchorY,scan
 let pods,structures,terrain,car
 const traffic=[]
 function moved(rovers){
  if(traffic.length!==(rovers?.length||0))return true
  for(let i=0;i<traffic.length;i++){
   const r=rovers[i],t=traffic[i]
   if(Math.abs(r.x-x)+Math.abs(r.y-y)>28&&!t.visible)continue
   if(Math.abs(r.x-t.x)+Math.abs(r.y-t.y)>.24||Math.abs((r.a||0)-t.a)>.18)return true
  }
  return false
 }
 function* sample(w,e,ground,height){
  x=e.x;y=e.y;z=height
  revision=w.terrain?.rev
  if(!staticSite||buildings!==w.rev||Math.hypot(x-anchorX,y-anchorY)>8){
   anchorX=x;anchorY=y;buildings=w.rev
   pods=w.habitats;structures=w.buildings;terrain=w.terrain
   staticSite?.dispose()
   const near=b=>Number.isFinite(b.z)&&Math.abs(b.x-x)+Math.abs(b.y-y)<44
   staticSite=pack(()=>{
    // Use the lightweight base geometry. Small deployable appendages
    // and wheel travel remain the responsibility of the full ray path.
    if(Math.abs(x)+Math.abs(y)<48&&w.equipment&&!w.tip){
     group([0,0,-(w.sink||0)],0,()=>{ship();garage()})
    }
    for(const b of (w.habitats||[]))if(!b.home&&near(b))drawHabitat(b,[],false)
    for(const b of (w.buildings||[]))if(near(b))drawMember(b,false)
   })
   yield
  }
  yield* raster(spare,staticSite,{x,y,z},[{first:0,end:staticSite.attributes.position.count}],depth)
  // The wheels and body move independently of the static site. Rotate
  // the eye into vehicle space and share the same world depth buffer.
  traffic.length=0
  for(const r of w.rovers||[]){
   const a=r.a||0,dx=x-r.x,dy=y-r.y,visible=Math.abs(dx)+Math.abs(dy)<=28
   traffic.push({x:r.x,y:r.y,a,visible})
   if(!visible)continue
   car??=pack(()=>{
    roverBody()
    for(const t of [-.418,0,.418])for(const s of [-1,1])tilt([t,s*.457,.18],Math.PI/2,tire)
   })
   const cs=Math.cos(a),sn=Math.sin(a)
   const eye={x:dx*cs+dy*sn,y:dy*cs-dx*sn,z:z-ground(r.x,r.y)}
   yield* raster(spare,car,eye,[{first:0,end:car.attributes.position.count}],depth,a)
  }
  // Radial survey of local relief and visible skyline.
  const data=new Uint8Array(32*32*4)
  for(let i=0;i<32;i++){
   const a=2*Math.PI*i/32,dx=Math.cos(a),dy=Math.sin(a)
   let horizon=-1
   for(let j=0;j<32;j++){
    const r=.5*Math.pow(2,j/4),h=ground(x+r*dx,y+r*dy)-z,k=4*(j*32+i)
    horizon=Math.max(horizon,h/r)
    data[k]=T.MathUtils.clamp(128+24*h,0,255)
    data[k+1]=T.MathUtils.clamp(128+400*horizon,0,255)
   }
   yield
  }
  const old=base.image.data
  base.image.data=spare.image.data
  spare.image.data=old
  relief.image.data=data
  relief.wrapS=T.RepeatWrapping
  base.needsUpdate=relief.needsUpdate=true
 }
 return (root,w,e,ground)=>{
  if(!ground)return
  const height=e.z+(e.fallen?.65:1.57)
  if(pods!==w.habitats||structures!==w.buildings||terrain!==w.terrain){
   staticSite?.dispose()
   staticSite=null
  }
  const jump=!staticSite||Math.abs(height-z)>.6||Math.hypot(x-e.x,y-e.y)>3
  if(jump||(!scan&&(Math.abs(x-e.x)+Math.abs(y-e.y)+Math.abs(z-height)>.33||
   revision!==w.terrain?.rev||buildings!==w.rev||moved(w.rovers))))scan=sample(w,e,ground,height)
  if(scan){
   const until=performance.now()+.15
   do{
    if(scan.next().done){scan=null;break}
   }while(jump||performance.now()<until)
  }
  for(const mesh of root.children){
   const optical=mesh.material.userData.optical
   optical.base.value=base
   optical.relief.value=relief
   optical.origin.value.set(e.x,e.y,height)
  }
 }
}
