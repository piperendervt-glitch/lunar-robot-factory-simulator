// Coordinates, collision surface and rock IDs are shared with the solver.
// Only the sampling density changes as the camera approaches a rock.
import * as T from 'three'
import {bodyVector,rocks,nearby,radius,height,normal} from './ryugu-world.mjs'

const {sin,cos,PI}=Math,rad=PI/180,V=(...a)=>new T.Vector3(...a)
export const unit=({lat,lon})=>V(cos(lat*rad)*cos(lon*rad),cos(lat*rad)*sin(lon*rad),sin(lat*rad))
export const groundPoint=p=>unit(p).multiplyScalar(radius(p.lat)+height(p)+(p.z||0))
export const latLon=v=>({lat:Math.atan2(v.z,Math.hypot(v.x,v.y))/rad,lon:Math.atan2(v.y,v.x)/rad})
export const bodyFrame=t=>new T.Matrix3().fromArray([[1,0,0],[0,1,0],[0,0,1]].flatMap(v=>bodyVector(v,t)))
export function tangent(p,feet=false){
 const up=unit(p),east=V(-sin(p.lon*rad),cos(p.lon*rad),0),north=up.clone().cross(east)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(east,north,up))
 if(feet){
  const n=normal(p)
  q.multiply(new T.Quaternion().setFromUnitVectors(V(0,0,1),V(n.east,n.north,n.up).normalize()))
 }
 return q
}

// Sample the same curved envelope at both resolutions. The additional
// bands near the observer are part of the mesh, not separate decal planes.
function angles(from,to,origin){
 const values=new Set()
 for(let i=from;i<=to;i+=2)values.add(i)
 if(origin!=null)for(let i=-64;i<=64;i++){
  const v=origin+i/32
  if(v>from&&v<to)values.add(v)
 }
 return [...values].sort((a,b)=>a-b)
}
export function rubble(near=false,p={lat:0,lon:0}){
 const long=near?Math.round(p.lon):0
 const lats=angles(-90,90,near?Math.round(p.lat):null)
 const lons=angles(long-180,long+180,near?long:null)
 const geometry=new T.BufferGeometry(),pos=[],color=[],idx=[]
 for(const lat of lats){
  const r=radius(lat)
  for(const lon of lons){
   const i=pos.length/3,n=lons.length
   pos.push(...unit({lat,lon}).multiplyScalar(r).toArray())
   color.push(.046,.045,.044)
   if(i>=n&&i%n){
    if(i>=2*n)idx.push(i-n-1,i-n,i-1)
    if(lat!==90)idx.push(i-1,i-n,i)
   }
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geometry.setAttribute('blockId',new T.Float32BufferAttribute(new Float32Array(pos.length/3),1))
 geometry.setIndex(idx)
 geometry.computeVertexNormals()
 return geometry
}

// At radius d from the centre, the cap is a-d²/a above the envelope.
// Render the exact footprint and embed its final edge a few centimetres
// to seal minor differences between curved and triangulated surfaces.
export function boulders(focus){
 const positions=[],colours=[],indices=[],ids=[]
 const list=focus?nearby(focus,160):rocks()
 for(const rock of list){
  if(!focus&&rock.diameter<5)break
  const close=focus&&rock.gap<18,mid=focus&&rock.gap<64||rock.a>9
  const slices=close?24:mid?10:6,rings=close?10:mid?4:2
  const tilt=tangent(rock),u=V(...rock.u)
  const base=positions.length/3
  const add=(v,k)=>{
   positions.push(v.x,v.y,v.z);colours.push(.048*k,.047*k,.046*k)
   ids.push(rock.id)
  }
  const shade=.88+.22*sin(rock.id*93.5)
  add(u.clone().multiplyScalar(rock.r+rock.a),shade)
  for(let j=1;j<=rings;j++){
   const d=j*rock.a/rings,start=positions.length/3
   for(let i=0;i<slices;i++){
    const theta=2*PI*i/slices+rock.id
    const axis=V(-sin(theta),cos(theta),0).applyQuaternion(tilt)
    let r=rock.r,v
    for(let k=0;k<3;k++){
     v=u.clone().applyAxisAngle(axis,2*Math.asin(d/(r+rock.r)))
     r=radius(Math.asin(v.z)/rad)
    }
    const h=j===rings?-.06:rock.a-d*d/rock.a
    add(v.multiplyScalar(r+h),shade*(1+.065*sin(rock.id*33+i*5+j*3)))
    const a=start+i,b=start+(i+1)%slices
    if(j===1)indices.push(base,a,b)
    else indices.push(a-slices,a,b,b-slices,a-slices,b)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.setAttribute('blockId',new T.Float32BufferAttribute(ids,1))
 g.setIndex(indices)
 g.computeVertexNormals()
 g.userData.rocks=ids
 return g
}

function stone(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true})
 m.userData.over={value:-1}
 m.userData.pit={value:new T.Vector4(0,0,0,0)}
 // Object coordinates make the material stable at the date line and poles.
 m.onBeforeCompile=sh=>{
  const varying='varying vec3 rock;\n'
  sh.uniforms.hoverId=m.userData.over
  sh.uniforms.cut=m.userData.pit
  sh.vertexShader=varying+'attribute float blockId;uniform float hoverId;varying float litBlock;\n'+
   sh.vertexShader.replace('#include <begin_vertex>','$&\nrock=position;litBlock=blockId==hoverId?1.:0.;')
  sh.fragmentShader=varying+`
   varying float litBlock;
   uniform vec4 cut;
   float facet(vec3 v){
    vec3 p=fract(floor(v)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return (fract((p.x+p.y)*p.z)-.5)*(1.-smoothstep(.22,2.,length(fwidth(v))));
   }
  `+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec3 p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*rock;
   vec3 q=p+vec3(sin(p.y+p.z),cos(p.x+p.z),sin(p.x+p.y))*.46;
   vec3 r=q+sin(12.3*p.zxy+5.7*p.yzx)*.047+sin(26.1*p.yzx-9.3*p.zxy)*.019;
   float grain=facet(9.*r)+.87*facet(21.*r)+.58*facet(76.*r);
   diffuseColor.rgb*=max(.32,1.+.25*facet(.09*q)+.38*facet(q)+.54*grain);
   float band=length(rock-cut.xyz)+.055*grain;
   diffuseColor.rgb*=1.-.61*cut.w*(1.-smoothstep(.27,.42,band));
   diffuseColor.rgb*=mix(vec3(1.),vec3(2.3,1.7,.8),litBlock);
  `).replace('#include <normal_fragment_maps>',`$&
   // Fractured faces below the collision resolution affect reflectance only.
   vec3 flake=vec3(facet(11.1*r),facet(15.6*r),facet(26.3*r));
   normal=normalize(normal+mat3(viewMatrix)*flake*.16);
  `)
 }
 return m
}

export function landscape(scene){
 const mat=stone(),object=new T.Group()
 const ground=new T.Mesh(rubble(),mat),blocks=new T.Mesh(boulders(),mat)
 const distant=[ground.geometry,blocks.geometry]
 object.add(ground,blocks);scene.add(object)
 for(const mesh of object.children)mesh.castShadow=mesh.receiveShadow=true
 let key=''
 function refresh(focus){
  const tag=focus?[Math.round(focus.lon),Math.round(focus.lat)].join():''
  if(tag===key)return
  if(key)for(const mesh of object.children)mesh.geometry.dispose()
  key=tag
  ground.geometry=focus?rubble(true,focus):distant[0]
  blocks.geometry=focus?boulders(focus):distant[1]
 }
 function hit(ray,robot){
  const hits=ray.intersectObject(object)
  if(robot){
   const parts=[]
   robot.traverseVisible(o=>{if(o.isMesh)parts.push(o)})
   const first=ray.intersectObjects(parts,false)[0]
   if(first&&(!hits.length||first.distance<hits[0].distance))return {kind:'robot',...latLon(robot.position)}
  }
  const a=hits[0]
  if(!a)return null
  const id=a.object.geometry.userData.rocks?.[a.face.a]
  return id?{kind:'rock',...rocks()[id-1]}:{kind:'ground',...latLon(a.point)}
 }
 function detail(hover,s){
  mat.userData.over.value=hover?.kind==='rock'?hover.id:-1
  const pit=mat.userData.pit.value
  pit.w=0
  let nearest=Infinity
  if(s)for(const [key,p] of Object.entries(s.pitPoints||{})){
   const v=groundPoint(p),dist=v.distanceToSquared(groundPoint(s))
   if(dist<nearest){
    nearest=dist
    pit.set(v.x,v.y,v.z,Math.min(1,s.pits[key]/20))
   }
  }
 }
 return {object,refresh,hit,detail}
}
