import * as T from 'three'

// One RG8 volume, 28.125 MiB before mipmaps. Red stores the estimated
// projected coverage. Green carries the same coverage multiplied by
// direct solar return. Both channels share the very same filter kernel.
// One CPU bake during assembly, using this visit's actual Sun vector.
export function deckGrid(scene,plan,direction,power,survey,shaded){
 // When the global shadow projection is provided, it complements the
 // local fine depth with the remaining site beyond its limits.
 const rows=plan.terraces
 const hangar=rows.find(q=>q.hangar&&q.width>30)
 if(!hangar)return null
 const root=scene.getObjectByName('terraces')
 if(!root)return null
 const nx=384,ny=160,nz=240,scale=3
 const x0=hangar.x-52,y0=hangar.y-hangar.length/2-17,z0=hangar.z-8
 const data=new Uint8Array(2*nx*ny*nz)
 // Preserve fractional contributions from very long narrow triangles.
 // Only the RG8 result survives the bake.
 const flux=new Uint16Array(nx*ny*nz)
 const {data:elevation,width,height}=survey.image
 // Same 2 m projected posts and alpha horizon as future-sun-grid.
 function sunlight(x,y,z){
  const i=Math.round((x-120)*.5),j=Math.round((y+2480)*.5)
  return i>=0&&j>=0&&i<width&&j<height&&z>=elevation[4*(i+width*j)+3]&&(!shaded||!shaded(x,y,z))
 }
 // Supplement the coarse projector with a local, Sun-aligned projection
 // of the real fixed triangles, including neighbours outside this grid.
 // Its window encloses the entire local volume for any Sun direction.
 const middle=new T.Vector3(nx/2,ny/2,nz/2)
 const across=new T.Vector3(-direction.y,direction.x,0)
 if(across.lengthSq()<1e-8)across.set(1,0,0)
 across.normalize()
 const up=new T.Vector3().crossVectors(direction,across).normalize()
 const size=1536,depth=new Float32Array(size*size).fill(-Infinity)
 const axisU=across.clone().multiplyScalar(3),axisV=up.clone().multiplyScalar(3)
 const left=size*.5-axisU.dot(middle),bottom=size*.5-axisV.dot(middle)
 function project(a,b,c){
  const u=left+axisU.dot(a),v=bottom+axisV.dot(a)
  const ux=axisU.dot(b),vx=axisV.dot(b),uy=axisU.dot(c),vy=axisV.dot(c)
  const area=ux*vy-uy*vx
  if(area<1e-7)return
  const x1=Math.max(0,Math.ceil(u+Math.min(0,ux,uy)))
  const x2=Math.min(size-1,Math.floor(u+Math.max(0,ux,uy)))
  const y1=Math.max(0,Math.ceil(v+Math.min(0,vx,vy)))
  const y2=Math.min(size-1,Math.floor(v+Math.max(0,vx,vy)))
  if(x1>x2||y1>y2)return
  const z=direction.dot(a),zx=direction.dot(b)/area,zy=direction.dot(c)/area
  for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
   const s=(x-u)*vy-(y-v)*uy,t=(y-v)*ux-(x-u)*vx
   if(s<0||t<0||s+t>area)continue
   const key=x+size*y
   depth[key]=Math.max(depth[key],z+s*zx+t*zy)
  }
 }
 function clear(x,y,z,bias){
  const u=left+x*axisU.x+y*axisU.y
  const v=bottom+x*axisV.x+y*axisV.y+z*axisV.z
  const key=Math.round(u)+size*Math.round(v)
  return depth[key]<=x*direction.x+y*direction.y+z*direction.z+bias
 }
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),d=a.clone()
 let owner
 function cover(mesh,bake){
  if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.castShadow||!mesh.material?.defines?.SERVICE_COURTS)return
  owner??=mesh.material
  const g=mesh.geometry,p=g.attributes.position,idx=g.index?.array
  const {color,surf,course,jacket}=g.attributes
  // Approximate the diffuse lobe of the same stock used by sunPatches.
  // Use the material IDs from the thermal jackets when present.
  // A mirror glint from the source is intentionally excluded.
  function albedo(vertex){
   const k=idx?idx[vertex]:vertex
   if(course){
    const kind=course.getY(k),lot=Math.min(1,Math.max(0,course.getX(k)))
    return !course.getW(k)?.23:course.getW(k)>1.5?.005:kind>1.5?.0392:
      kind>.5?.064+.116*(.79*lot+.105):.035
   }
   if(!color)return 0
   const Y=.2126*color.getX(k)+.7152*color.getY(k)+.0722*color.getZ(k)
   const metal=surf?.getX(k)??mesh.material.metalness??0
   switch(jacket?.getX(k)){
    case 1:return Math.min(.66,Y*1.12)*(1-.15*metal)
    case 2:return .018
    case 3:return .075
    case 4:return .052
    case 5:return .027
    case 6:return .084*Math.min(1.18,Math.max(.26,Y/.29))
    case 7:return .020*Math.min(1.18,Math.max(.26,Y/.055))
    default:return Y*(1-metal)
   }
  }
  function read(v,i){
   v.fromBufferAttribute(p,idx?idx[i]:i).applyMatrix4(mesh.matrixWorld)
   v.set((v.x-x0)*scale,(v.y-y0)*scale,(v.z-z0)*scale)
  }
  // Equal-area triangular quadrature. Each subtriangle contributes its
  // dominant-axis projected area, retaining partial coverage of narrow
  // pipes, ledges and braces. Empty apertures receive no occluders.
  for(let j=0,end=idx?idx.length:p.count;j<end;j+=3){
   read(a,j); read(b,j+1); read(c,j+2)
   if(bake){project(a,b.sub(a),c.sub(a));continue}
   if(Math.max(a.x,b.x,c.x)<0||Math.min(a.x,b.x,c.x)>=nx||
      Math.max(a.y,b.y,c.y)<0||Math.min(a.y,b.y,c.y)>=ny||
      Math.max(a.z,b.z,c.z)<0||Math.min(a.z,b.z,c.z)>=nz)continue
   b.sub(a); c.sub(a); d.crossVectors(b,c)
   const area=.5*Math.max(Math.abs(d.x),Math.abs(d.y),Math.abs(d.z))
   if(area<.004)continue
   const n=Math.max(1,Math.ceil(1.35*Math.sqrt(Math.max(b.lengthSq(),c.lengthSq(),b.distanceToSquared(c)))))
   const weight=Math.max(1,Math.round(255*area/(n*n)))
   const cosine=d.dot(direction)/d.length()
   const diffuse=cosine>0?Math.min(1,Math.max(0,albedo(j)*cosine)):0
   // A half-texel in either projected direction, translated to depth
   // on this triangle. Use the exact subtriangle point, not the voxel
   // centre, so a wall seen edge-on does not darken itself.
   const bias=.04+.242/Math.max(.02,cosine)
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const f=x+y<n?1/3:2/3
    const u=(f<.5?x+f:n-1-x+f)/n,v=(f<.5?y+f:n-1-y+f)/n
    const U=a.x+b.x*u+c.x*v,V=a.y+b.y*u+c.y*v,W=a.z+b.z*u+c.z*v
    const i=Math.floor(U),k=Math.floor(V),l=Math.floor(W)
    if(i<0||i>=nx||k<0||k>=ny||l<0||l>=nz)continue
    const slot=i+nx*(k+ny*l)
    const added=Math.min(weight,255-data[slot*2])
    if(!added)continue
    data[slot*2]+=added
    if(diffuse>0&&clear(U,V,W,bias))flux[slot]+=Math.round(added*255*diffuse)
   }
  }
 }
 root.traverse(m=>cover(m,true))
 root.traverse(m=>cover(m,false))
 if(!owner)return null
 // Project occupied voxels only, once per sun-facing sample. The same
 // terrace/roof shadow and ground horizon feed the original light survey.
 for(let slot=0;slot<flux.length;slot++){
  if(!flux[slot])continue
  const i=slot%nx,j=Math.floor(slot/nx)%ny,k=Math.floor(slot/(nx*ny))
  if(sunlight(x0+(i+.5)/scale,y0+(j+.5)/scale,z0+(k+.5)/scale))
   data[2*slot+1]=Math.min(data[2*slot],Math.round(flux[slot]/255))
 }
 const volume=new T.Data3DTexture(data,nx,ny,nz)
 volume.name='lunarDeckReturn'
 volume.format=T.RGFormat
 volume.generateMipmaps=true
 volume.minFilter=T.LinearMipmapLinearFilter
 volume.magFilter=T.LinearFilter
 volume.needsUpdate=true
 owner.addEventListener('dispose',()=>volume.dispose())
 return {lunarBeamPower:{value:power},lunarDeckMap:{value:volume},lunarDeckMin:{value:new T.Vector3(x0,y0,z0)},
         lunarDeckScale:{value:new T.Vector3(scale/nx,scale/ny,scale/nz)}}
}

export const deckLookup=`
 uniform highp sampler3D lunarDeckMap;
 uniform vec3 lunarDeckMin,lunarDeckScale;
 uniform float lunarBeamPower;

 // R is area coverage. G is the fraction of the normal solar
 // irradiance diffusely returned by that area, premultiplied by R.
 // A mip averages over volume; multiply by its thickness in cells
 // to approximate the projected area of one sheet.
 vec2 lunarBeam(vec3 origin,vec3 ray,float range,float cone){
  vec3 uv=origin+ray*range*lunarDeckScale;
  if(any(greaterThanEqual(abs(uv-.5),vec3(.5))))return vec2(0.);
  float cells=max(1.,range*3.*cone);
  vec2 area=textureLod(lunarDeckMap,uv,log2(cells)).rg;
  return min(cells,1./max(.0001,area.r))*vec2(area.r,min(area.r,area.g));
 }
 float lunarCone(vec3 origin,vec3 ray){
  float a=max(lunarBeam(origin,ray,.31,.38).r,lunarBeam(origin,ray,.68,.38).r);
  float b=max(lunarBeam(origin,ray,1.12,.38).r,max(lunarBeam(origin,ray,1.76,.38).r,lunarBeam(origin,ray,2.79,.38).r));
  float c=max(lunarBeam(origin,ray,4.34,.38).r,max(lunarBeam(origin,ray,6.79,.38).r,lunarBeam(origin,ray,10.55,.38).r));
  return 1.-(1.-a)*(1.-.93*b)*(1.-.79*c);
 }
 // Travel front to back along the reflected ray. The march receives
 // both a possible occluder and its exitance in one trilinear tap.
 // Also trace when the older survey sees black sky. A nearby beam
 // can cross this ray before the sky. An empty interval adds nothing.
 float lunarTrussReturn(vec3 start,vec3 mirror,float cosine,float rough,float farValue){
  if(cosine<=0.)return 0.;
  float width=min(clamp(2.*rough*rough,.245,.50),max(.135,.55*cosine));
  float dist=.27,throughput=1.,exitance=0.;
  for(int j=0;j<12;j++){
   vec2 hit=lunarBeam(start,mirror,dist,width);
   // Weight by the fraction of the cone depth traversed in this
   // step; several overlapping samples need not represent new sheets.
   float advance=.17+.34*dist;
   float portion=min(1.,advance/max(.333333,dist*width));
   exitance+=throughput*portion*hit.y;
   throughput*=1.-portion*hit.x;
   if(throughput<.012)break;
   dist+=advance;
  }
  // The downstream skyReturn path divides by pi and applies the
  // receiver's own Fresnel term. Do not count either of them twice.
  return throughput*farValue+exitance*lunarBeamPower;
 }
 void lunarDeckVisibility(vec3 p,vec3 flatN,vec3 mirror,float rough,float metal,inout vec4 incoming){
  vec3 uv=(p-lunarDeckMin)*lunarDeckScale;
  vec3 clearance=(.5-abs(uv-.5))/lunarDeckScale;
  float weight=smoothstep(.22,6.,min(clearance.x,min(clearance.y,clearance.z)));
  // At long range retain the terrace-wide return, without marching
  // rays through individual struts that fall below a screen pixel.
  weight*=1.-smoothstep(360.,520.,distance(p,cameraPosition));
  if(weight<=0.)return;
  // A true geometric normal keeps detail on the reflector from
  // dragging the origin into the very surface it is sampling.
  vec3 axis=abs(flatN.z)<.88?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 t=normalize(cross(axis,flatN)),b=cross(flatN,t);
  vec3 start=uv+.36*flatN*lunarDeckScale;
  float covered=.2*lunarCone(start,flatN);
  vec3 axial=.68*flatN;
  covered+=.2*(lunarCone(start,axial+.73321*b)+lunarCone(start,axial-.73321*b)
              +lunarCone(start,axial+.73321*t)+lunarCone(start,axial-.73321*t));
  // Wall irradiance already has long paths. Adjust for the local
  // solid angle only. Keep actual fixtures and the Sun unmodified.
  incoming.rgb*=1.-weight*.78*covered;
  float base=incoming.a*(1.-.78*covered);
  float polish=(1.-smoothstep(.32,.58,rough))*smoothstep(.16,.58,metal);
  if(polish>.001){
   float reflection=lunarTrussReturn(start,mirror,dot(flatN,mirror),rough,incoming.a);
   base=mix(base,reflection,polish);
  }
  incoming.a=mix(incoming.a,base,weight);
 }
`
