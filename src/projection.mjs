// Body coordinates are right handed. +X is forward, +Y is port and +Z is up.
export const models=['lander-closed','lander-open','rover','builder','frame','supply']
const basis={
 front:[[0,1,0],[0,0,1],[1,0,0]],
 back:[[0,-1,0],[0,0,1],[-1,0,0]],
 left:[[-1,0,0],[0,0,1],[0,1,0]],
 right:[[1,0,0],[0,0,1],[0,-1,0]],
 top:[[1,0,0],[0,1,0],[0,0,1]]
}
export const directions=Object.keys(basis)

// Same orthographic framing for the reference PNGs and the material.
// Each projection has 4% of its longest dimension as a margin on each side.
export function cameras(bounds){
 const min=bounds.min.toArray(),max=bounds.max.toArray()
 const center=min.map((v,i)=>(v+max[i])/2)
 const extent=a=>a.reduce((s,v,i)=>s+Math.abs(v)*(max[i]-min[i]),0)
 return Object.fromEntries(directions.map(dir=>{
  const [right,up,normal]=basis[dir]
  const span=Math.max(extent(right),extent(up))*1.08
  const near=span/2,far=near+(extent(normal)||span)
  const position=center.map((v,i)=>v+normal[i]*(near+far)/2)
  return [dir,{right,up,normal,center,position,span,near,far}]
 }))
}

// Two-sided orthographic z-buffer. Sample pixel centres, starting at top left.
// Depth is linear (near=0, far=1, clear=Infinity). The optional paint pass
// reads the game's unlit sRGB^2.17 vertex colours and lights a clay duplicate.
export function rasterize(root,camera,size,paint=false){
 const {right,up,normal,center,span,near,far}=camera
 const depth=new Float32Array(size*size).fill(Infinity)
 const white=paint?new Uint8Array(size*size):null,color=paint?new Uint8Array(size*size*3):null
 const scale=size/span,range=far-near
 root.updateWorldMatrix(true,true)
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const g=mesh.geometry,p=g.attributes.position.array,c=g.attributes.color?.array,index=g.index?.array
  const m=mesh.matrixWorld.elements
  // Fold object-to-world and world-to-raster into three rows once per mesh.
  function row([x,y,z],factor,bias){
   const coeff=i=>factor*(x*m[i]+y*m[i+1]+z*m[i+2])
   return [coeff(0),coeff(4),coeff(8),bias+factor*(x*(m[12]-center[0])+y*(m[13]-center[1])+z*(m[14]-center[2]))]
  }
  const u=row(right,scale,(size-1)/2),v=row(up,-scale,(size-1)/2),w=row(normal,-1/range,.5)
  const read=(a,i)=>a[0]*p[i]+a[1]*p[i+1]+a[2]*p[i+2]+a[3]
  const count=index?index.length:p.length/3
  for(let i=0;i<count;i+=3){
   const a=index?3*index[i]:3*i,b=index?3*index[i+1]:a+3,d=index?3*index[i+2]:a+6
   const x=read(u,a),y=read(v,a),bx=read(u,b),by=read(v,b),cx=read(u,d),cy=read(v,d)
   const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),top=Math.max(0,Math.ceil(Math.min(y,by,cy)))
   const last=Math.min(size-1,Math.floor(Math.max(x,bx,cx))),bottom=Math.min(size-1,Math.floor(Math.max(y,by,cy)))
   if(last<left||bottom<top)continue
   const area=(bx-x)*(cy-y)-(cx-x)*(by-y)
   if(Math.abs(area)<1e-10)continue
   const z=read(w,a),db=read(w,b)-z,dc=read(w,d)-z
   const ux=(cy-y)/area,uy=(x-cx)/area,vx=(y-by)/area,vy=(bx-x)/area
   let shade,r,gc,blue
   if(paint){
    // The visible face normal in the camera basis is (dz/dx, -dz/dy, 1).
    const nx=(db*ux+dc*vx)*range*scale,ny=-(db*uy+dc*vy)*range*scale
    const len=Math.sqrt(nx*nx+ny*ny+1)
    const key=Math.max(0,(-.48*nx+.64*ny+.6)/len),fill=Math.max(0,(.8*nx+.6)/len)
    shade=Math.round(255*Math.sqrt(.15+.7*key+.15*fill))
    r=Math.round(255*c[a]**(1/2.17));gc=Math.round(255*c[a+1]**(1/2.17));blue=Math.round(255*c[a+2]**(1/2.17))
   }
   for(let j=top;j<=bottom;j++){
    let t=(left-x)*ux+(j-y)*uy,s=(left-x)*vx+(j-y)*vy
    for(let k=j*size+left,end=j*size+last;k<=end;k++,t+=ux,s+=vx){
     if(t< -1e-7||s< -1e-7||t+s>1.0000001)continue
     const value=z+db*t+dc*s
     if(value>=depth[k])continue
     depth[k]=value
     if(paint){
      white[k]=shade
      color[3*k]=r;color[3*k+1]=gc;color[3*k+2]=blue
     }
    }
   }
  }
 })
 return {depth,white,color}
}
