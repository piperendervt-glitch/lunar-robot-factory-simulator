// WGSL for the two-level traversal. Pasted in front of every kernel.
// Rays keep their world-space parameter t inside an instance: the direction
// is transformed but not normalised, so distances compare across objects.
export const STACK=24
export const traversal=(group=0,stats=false)=>`
struct Instance{
 // Rows of the world-to-object matrix.
 rx:vec4f,ry:vec4f,rz:vec4f,
 // From this frame's world position to that of the previous frame.
 px:vec4f,py:vec4f,pz:vec4f,
 root:u32,first:u32,flags:u32,source:u32,
}
struct Hit{t:f32,u:f32,v:f32,tri:u32,inst:u32,steps:u32}
@group(${group}) @binding(0) var<storage,read> nodes:array<vec4f>;
@group(${group}) @binding(1) var<storage,read> tris:array<vec4f>;
@group(${group}) @binding(2) var<storage,read> instances:array<Instance>;
const NONE=0xffffffffu;
const FAR=1e30;
const CASTS=1u;
const GROUND=2u;

struct Group{base:u32,hits:u32}
struct Open{node:Group,leaf:Group}
// Test all eight children of a node.
fn openNode(index:u32,o:vec3f,inv:vec3f,flip:vec3<bool>,octant:u32,tMin:f32,tMax:f32)->Open{
 let at=5u*index;
 let a=nodes[at];
 let b=bitcast<vec4u>(nodes[at+1u]);
 // Planes in the order x, y, z min in c.xy c.zw d.xy, max in d.zw e.xy e.zw.
 let c=bitcast<vec4u>(nodes[at+2u]);
 let d=bitcast<vec4u>(nodes[at+3u]);
 let e=bitcast<vec4u>(nodes[at+4u]);
 let packed=bitcast<vec3i>(vec3u(bitcast<u32>(a.w))<<vec3u(24u,16u,8u))>>vec3u(24u);
 let size=bitcast<vec3f>((packed+127)<<vec3u(23u))*inv;
 let start=(a.xyz-o)*inv;
 var hits=0u;
 {
  let info=b.z;
  let mask=((((info&(info<<1u))&0x10101010u)<<3u)>>7u)*255u;
  let bit=(info^(octant&mask))&0x1f1f1f1fu;
  let kind=(info>>5u)&0x07070707u;
  let near=max(max(vec4f(unpack4xU8(select(c.x,d.z,flip.x)))*size.x+start.x,vec4f(unpack4xU8(select(c.z,e.x,flip.y)))*size.y+start.y),
               max(vec4f(unpack4xU8(select(d.x,e.z,flip.z)))*size.z+start.z,vec4f(tMin)));
  let far=min(min(vec4f(unpack4xU8(select(d.z,c.x,flip.x)))*size.x+start.x,vec4f(unpack4xU8(select(e.x,c.z,flip.y)))*size.y+start.y),
              min(vec4f(unpack4xU8(select(e.z,d.x,flip.z)))*size.z+start.z,vec4f(tMax)));
  // The relative margin covers the rounding of the plane distances.
  let met=near<=far*1.000001+1e-7;
  if(met.x){hits|=(kind&7u)<<(bit&31u);}
  if(met.y){hits|=((kind>>8u)&7u)<<((bit>>8u)&31u);}
  if(met.z){hits|=((kind>>16u)&7u)<<((bit>>16u)&31u);}
  if(met.w){hits|=(kind>>24u)<<(bit>>24u);}
 }
 {
  let info=b.w;
  let mask=((((info&(info<<1u))&0x10101010u)<<3u)>>7u)*255u;
  let bit=(info^(octant&mask))&0x1f1f1f1fu;
  let kind=(info>>5u)&0x07070707u;
  let near=max(max(vec4f(unpack4xU8(select(c.y,d.w,flip.x)))*size.x+start.x,vec4f(unpack4xU8(select(c.w,e.y,flip.y)))*size.y+start.y),
               max(vec4f(unpack4xU8(select(d.y,e.w,flip.z)))*size.z+start.z,vec4f(tMin)));
  let far=min(min(vec4f(unpack4xU8(select(d.w,c.y,flip.x)))*size.x+start.x,vec4f(unpack4xU8(select(e.y,c.w,flip.y)))*size.y+start.y),
              min(vec4f(unpack4xU8(select(e.w,d.y,flip.z)))*size.z+start.z,vec4f(tMax)));
  // The relative margin covers the rounding of the plane distances.
  let met=near<=far*1.000001+1e-7;
  if(met.x){hits|=(kind&7u)<<(bit&31u);}
  if(met.y){hits|=((kind>>8u)&7u)<<((bit>>8u)&31u);}
  if(met.z){hits|=((kind>>16u)&7u)<<((bit>>16u)&31u);}
  if(met.w){hits|=(kind>>24u)<<(bit>>24u);}
 }
 return Open(Group(b.x,(hits&0xff000000u)|(bitcast<u32>(a.w)>>24u)),Group(b.y,hits&0xffffffu));
}
fn octantOf(d:vec3f)->u32{
 let k=select(vec3u(0u),vec3u(4u,2u,1u),d<vec3f(0.));
 return (7u-(k.x|k.y|k.z))*0x01010101u;
}
fn safeInverse(d:vec3f)->vec3f{
 let e=vec3f(1e-20);
 return 1./select(d,select(e,-e,d<vec3f(0.)),abs(d)<e);
}
// Closest hit. mask: instance flags that must be present.
fn trace(origin:vec3f,dir:vec3f,tMin:f32,tMax:f32,mask:u32)->Hit{
 var hit=Hit(tMax,0.,0.,NONE,NONE,0u);
 var stack:array<vec2u,${STACK}>;
 var sp=0u;
 var o=origin;
 var d=dir;
 let worldInv=safeInverse(dir);
 let worldOct=octantOf(dir);
 let worldFlip=dir<vec3f(0.);
 var inv=worldInv;
 var octant=worldOct;
 var flip=worldFlip;
 var node=Group(0u,0x80000000u);
 var leaf=Group(0u,0u);
 var root=0u;
 var first=0u;
 var inst=NONE;
 var outside=0u;
 loop{
  if(node.hits>0xffffffu){
   let bit=firstLeadingBit(node.hits);
   let mask=node.hits;
   node.hits&=~(1u<<bit);
   if(node.hits>0xffffffu){stack[sp]=vec2u(node.base,node.hits);sp++;}
   let slot=(bit-24u)^(octant&255u);
   let skip=countOneBits(mask&~(0xffffffffu<<slot)&255u);
   ${stats?'hit.steps++;':''}
   let open=openNode(root+node.base+skip,o,inv,flip,octant,tMin,hit.t);
   node=open.node;
   leaf=open.leaf;
  }else{
   leaf=node;
   node=Group(0u,0u);
  }
  while(leaf.hits!=0u){
   let bit=firstLeadingBit(leaf.hits);
   leaf.hits&=~(1u<<bit);
   if(inst!=NONE){
    let index=first+leaf.base+bit;
    let q=4u*index;
    let ab=tris[q+1u].xyz;
    let ac=tris[q+2u].xyz;
    let p=cross(d,ac);
    let det=dot(ab,p);
    if(det==0.){continue;}
    let k=1./det;
    let s=o-tris[q].xyz;
    let bu=dot(s,p)*k;
    let r=cross(s,ab);
    let bv=dot(d,r)*k;
    let t=dot(ac,r)*k;
    if(bu>=0.&&bv>=0.&&bu+bv<=1.&&t>tMin&&t<hit.t){hit.t=t;hit.u=bu;hit.v=bv;hit.tri=index;hit.inst=inst;}
    continue;
   }
   // Enter an instance. What is left of this level waits on the stack.
   let id=leaf.base+bit;
   if((instances[id].flags&mask)!=mask){continue;}
   if(leaf.hits!=0u){stack[sp]=vec2u(leaf.base,leaf.hits);sp++;}
   if(node.hits>0xffffffu){stack[sp]=vec2u(node.base,node.hits);sp++;}
   outside=sp;
   inst=id;
   ${stats?'hit.steps+=65536u;':''}
   root=instances[id].root;first=instances[id].first;
   let w=vec4f(origin,1.);
   let rx=instances[id].rx;let ry=instances[id].ry;let rz=instances[id].rz;
   o=vec3f(dot(rx,w),dot(ry,w),dot(rz,w));
   d=vec3f(dot(rx.xyz,dir),dot(ry.xyz,dir),dot(rz.xyz,dir));
   inv=safeInverse(d);
   octant=octantOf(d);
   flip=d<vec3f(0.);
   node=Group(0u,0x80000000u);
   leaf=Group(0u,0u);
   break;
  }
  if(node.hits<=0xffffffu){
   if(inst!=NONE&&sp==outside){
    inst=NONE;root=0u;o=origin;d=dir;inv=worldInv;octant=worldOct;flip=worldFlip;
   }
   if(sp==0u){return hit;}
   sp--;
   node=Group(stack[sp].x,stack[sp].y);
  }
 }
}
// Visibility only: true as soon as anything that casts a shadow is met.
// mask, want: only instances whose flags match are considered.
// Returns the distance of the blocker found first, or a negative number.
fn blockedBy(origin:vec3f,dir:vec3f,mask:u32,want:u32)->f32{return blockedWithin(origin,dir,mask,want,0.,1e6);}
// The same for blockers between two distances from the origin.
fn blockedWithin(origin:vec3f,dir:vec3f,mask:u32,want:u32,tMin:f32,tMax:f32)->f32{
 var stack:array<vec2u,${STACK}>;
 var sp=0u;
 var o=origin;
 var d=dir;
 let worldInv=safeInverse(dir);
 let worldOct=octantOf(dir);
 let worldFlip=dir<vec3f(0.);
 var inv=worldInv;
 var octant=worldOct;
 var flip=worldFlip;
 var node=Group(0u,0x80000000u);
 var leaf=Group(0u,0u);
 var root=0u;
 var first=0u;
 var inst=NONE;
 var outside=0u;
 loop{
  if(node.hits>0xffffffu){
   let bit=firstLeadingBit(node.hits);
   let mask=node.hits;
   node.hits&=~(1u<<bit);
   if(node.hits>0xffffffu){stack[sp]=vec2u(node.base,node.hits);sp++;}
   let slot=(bit-24u)^(octant&255u);
   let skip=countOneBits(mask&~(0xffffffffu<<slot)&255u);
   
   let open=openNode(root+node.base+skip,o,inv,flip,octant,tMin,tMax);
   node=open.node;
   leaf=open.leaf;
  }else{
   leaf=node;
   node=Group(0u,0u);
  }
  while(leaf.hits!=0u){
   let bit=firstLeadingBit(leaf.hits);
   leaf.hits&=~(1u<<bit);
   if(inst!=NONE){
    let index=first+leaf.base+bit;
    let q=4u*index;
    let ab=tris[q+1u].xyz;
    let ac=tris[q+2u].xyz;
    let p=cross(d,ac);
    let det=dot(ab,p);
    if(det==0.){continue;}
    let k=1./det;
    let s=o-tris[q].xyz;
    let bu=dot(s,p)*k;
    let r=cross(s,ab);
    let bv=dot(d,r)*k;
    let t=dot(ac,r)*k;
    if(bu>=0.&&bv>=0.&&bu+bv<=1.&&t>tMin&&t<=tMax){return t;}
    continue;
   }
   // Enter an instance. What is left of this level waits on the stack.
   let id=leaf.base+bit;
   if((instances[id].flags&mask)!=want){continue;}
   if(leaf.hits!=0u){stack[sp]=vec2u(leaf.base,leaf.hits);sp++;}
   if(node.hits>0xffffffu){stack[sp]=vec2u(node.base,node.hits);sp++;}
   outside=sp;
   inst=id;
   
   root=instances[id].root;first=instances[id].first;
   let w=vec4f(origin,1.);
   let rx=instances[id].rx;let ry=instances[id].ry;let rz=instances[id].rz;
   o=vec3f(dot(rx,w),dot(ry,w),dot(rz,w));
   d=vec3f(dot(rx.xyz,dir),dot(ry.xyz,dir),dot(rz.xyz,dir));
   inv=safeInverse(d);
   octant=octantOf(d);
   flip=d<vec3f(0.);
   node=Group(0u,0x80000000u);
   leaf=Group(0u,0u);
   break;
  }
  if(node.hits<=0xffffffu){
   if(inst!=NONE&&sp==outside){
    inst=NONE;root=0u;o=origin;d=dir;inv=worldInv;octant=worldOct;flip=worldFlip;
   }
   if(sp==0u){return -1.;}
   sp--;
   node=Group(stack[sp].x,stack[sp].y);
  }
 }
}
fn blocked(origin:vec3f,dir:vec3f)->bool{return blockedBy(origin,dir,CASTS,CASTS)>=0.;}
fn corner(k:u32)->vec3f{
 let p=unpack2x16snorm(k);
 var n=vec3f(p,1.-abs(p.x)-abs(p.y));
 let t=max(-n.z,0.);
 return vec3f(n.xy-select(vec2f(-t),vec2f(t),n.xy>=vec2f(0.)),n.z);
}
struct Surface{normal:vec3f,face:vec3f,lift:vec3f,colour:vec3f,metal:f32,rough:f32,glow:f32}
fn surfaceAt(hit:Hit,dir:vec3f)->Surface{
 let q=4u*hit.tri;
 let a=tris[q];
 let b=tris[q+1u];
 let c=tris[q+2u];
 let flat=cross(b.xyz,c.xyz);
 // Corner normals as the renderer interpolates them.
 let k3=bitcast<vec3u>(tris[q+3u].xyz);
 let n=corner(k3.x)*(1.-hit.u-hit.v)+corner(k3.y)*hit.u+corner(k3.z)*hit.v;
 // A normal transforms with the transpose of the inverse.
 let i=hit.inst;
 var face=normalize(instances[i].rx.xyz*flat.x+instances[i].ry.xyz*flat.y+instances[i].rz.xyz*flat.z);
 if(dot(face,dir)>0.){face=-face;}
 var w=normalize(instances[i].rx.xyz*n.x+instances[i].ry.xyz*n.y+instances[i].rz.xyz*n.z);
 if(dot(w,face)<0.){w=-w;}
 // Never return a normal that faces away from the viewer.
 let away=dot(w,dir);
 if(away>-.01){w=normalize(w-dir*(away+.01));}
 // Shadows of flat facets show on a surface that is shaded as if it were
 // smooth. Start instead from the smooth surface: each corner's tangent
 // plane, blended across the triangle (Hanika 2021).
 let mid=b.xyz*hit.u+c.xyz*hit.v;
 let n0=normalize(corner(k3.x));
 let n1=normalize(corner(k3.y));
 let n2=normalize(corner(k3.z));
 let rise=-min(0.,dot(mid,n0))*n0*(1.-hit.u-hit.v)-min(0.,dot(mid-b.xyz,n1))*n1*hit.u-min(0.,dot(mid-c.xyz,n2))*n2*hit.v;
 let grow=1./max(1e-12,dot(instances[i].rx.xyz,instances[i].rx.xyz));
 let lift=grow*(instances[i].rx.xyz*rise.x+instances[i].ry.xyz*rise.y+instances[i].rz.xyz*rise.z);
 let k=bitcast<u32>(a.w);
 let e=vec3f(f32(k&1023u),f32((k>>10u)&1023u),f32((k>>20u)&1023u))/1023.;
 let m=bitcast<u32>(b.w);
 return Surface(w,face,lift,e*e,f32(m&255u)/255.,f32((m>>8u)&255u)/255.,f32((m>>16u)&255u)/255.);
}
`
