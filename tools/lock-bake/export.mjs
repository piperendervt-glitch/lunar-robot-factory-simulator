// node tools/lock-bake/export.mjs <file>
// Local metres, little-endian float32. Each record is the three corners,
// linear diffuse reflectance, and Y travel of the leaf at full opening.
import {writeFileSync} from 'node:fs'
import {endianness} from 'node:os'
import {Mesh} from 'three'
import {pack} from '../../src/assemblies.mjs'
import {withDetail} from '../../src/mesh.mjs'
import {airlock} from '../../src/future-airlock.mjs'
import {axis} from '../../src/future-airlock-spec.mjs'
import {plan} from '../../src/future-plan.mjs'

if(endianness()!=='LE'||!process.argv[2])throw Error('Specify a binary output file on a little-endian host')
const room=airlock(plan.airlock,{
 mesh(fn,fine=true){return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn))}
})
// No exterior terrain, parked vehicle or crew. The emissive faces are
// sampled separately and have no shadow geometry in the renderer.
room.open(1)
const parts=room.root.children.slice(0,4)
if(!(parts[2].position.y<0&&parts[3].position.y>0))throw Error('Missing door travel')
const blocks=parts.map(({geometry:g,position,material},part)=>{
 const {position:p,color,surf}=g.attributes
 if(g.index||p.count%3)throw Error('Expected packed triangle soup')
 const data=new Float32Array(13*p.count/3)
 for(let i=0,j=0;i<p.count;i+=3,j+=13){
  data.set(p.array.subarray(i*3,i*3+9),j)
  // Dielectric Fresnel loss at normal incidence. For rough conductors
  // approximate the broad return by the GGX width times its tinted F0.
  // The narrow specular peak belongs to the live material.
  const metal=material.metalness??surf.getX(i),rough=material.roughness??surf.getY(i)
  // The worn lining is already a linear diffuse albedo. The plate
  // shader reserves its metal fraction for the reflected lobe.
  const liner=part===0&&metal<.01&&Math.abs(Math.hypot(p.getY(i),p.getZ(i)-axis)-3.882)<=.002
  const diffuse=part===1?1-metal:liner?1:.96*(1-metal)+rough*rough*metal
  for(let k=0;k<3;k++){
   const c=color.array,h=3*i+k
   data[j+9+k]=diffuse*(c[h]+c[h+3]+c[h+6])/3
  }
  data[j+12]=position.y
 }
 if(!data.every(Number.isFinite))throw Error('Invalid geometry')
 return Buffer.from(data.buffer)
})
writeFileSync(process.argv[2],Buffer.concat(blocks))
console.log('Triangles (hull, deck, leaves)',blocks.map(b=>b.length/52))
