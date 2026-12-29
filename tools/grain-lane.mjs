// One contact survey for both cars. Regenerate when the route changes.
// node tools/grain-lane.mjs
import {writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {contactHeight,suspension} from '../src/future-suspension.mjs'
import {plan} from '../src/future-plan.mjs'

const n=8192,rows=81
// Beyond the soil the tyres run on fired paving and throw nothing up.
if(plan.track.at(-1).s+18>=(n-1)/8)throw Error('extend contact strip')
const bytes=new Uint8Array(n*(4*4*4+rows*2))
const pose=new Float32Array(bytes.buffer,0,n*16)
const relief=new Int16Array(bytes.buffer,pose.byteLength)
for(let i=0;i<n;i++){
 const p=suspension(i/8),c=Math.cos(p.yaw),s=Math.sin(p.yaw)
 pose.set([p.x,p.y,c,s],4*i)
 pose.set([p.z,p.steer,p.accel,p.pitch],4*(n+i))
 for(let j=0;j<4;j++){
  const w=p.wheels[j]
  pose.set([w.x-p.x,w.y-p.y],4*(n*(2+(j>>1))+i)+2*(j&1))
 }
 for(let j=0;j<rows;j++){
  const side=(j-40)/8
  const height=Math.round(1000*(contactHeight(p.x-s*side,p.y+c*side)-p.z))
  if(Math.abs(height)>32767)throw Error('height outside strip')
  relief[j*n+i]=height
 }
}
// Horizontal deltas, in mm, preserve shallow grades in each lane.
for(let i=relief.length-1;i>0;i--)if(i%n)relief[i]-=relief[i-1]
const packed=deflateSync(bytes,{level:9})
writeFileSync(new URL('../src/tex/grain-lane.bin',import.meta.url),packed)
console.log('tyre contact survey',bytes.length,'->',packed.length)
