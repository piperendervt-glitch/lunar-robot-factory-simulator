import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,PerspectiveCamera,Vector3} from 'three'
import {wheelWindow} from '../src/future-wheel-light.mjs'

const eye=new PerspectiveCamera(60,16/9,.055,13000)
const tyre=new Mesh(new BoxGeometry(1.1,1.1,.49))
const origin=new Vector3()
const visible=wheelWindow(new Vector3(1,0,0))
const query=(x,y,z)=>{
 tyre.position.set(x,y,z)
 tyre.updateMatrixWorld()
 return visible(eye,[tyre],origin).length
}
// The view starts along -Z. A wheel to the right outside the frame
// still casts left onto the road. The opposite wheel cannot cast right.
assert.equal(query(0,0,-2),1)
assert.equal(query(5,0,-2),1)
assert.equal(query(-5,0,-2),0)
assert.equal(query(0,0,4),0)
eye.lookAt(0,0,1)
assert.equal(query(0,0,4),1)
assert.equal(query(0,0,-4),0)
console.log('PASS tyre extrusion intersects the road view even when the tyre is off screen')
