import {clamp} from './physics.mjs'
import {deckGround} from './building-space.mjs'

// The folding mast has to clear the bay and the supply lander.
export const mastStowed=r=>!!(r.hold||r.ramp||Math.abs(r.x+1)<.615&&r.y> -3.5&&r.y< -1.35)

// The ramp ends at the far edge of the physical garage floor.
export function hubGround(x,y,height){
 if(Math.abs(x+1)>=.615||y<=-3.15||y>=-1.35)return height
 const q=clamp((-y-2.87)/.28)
 return Math.max(height,-.002-.14*q*q*(3-2*q))
}

// Six wheel contact patches and Euler order agree with the displayed
// suspension. Ground in an Earth report is measured at the vehicle only.
export function chassisPlane(w,r){
 const hx=Math.cos(r.a),hy=Math.sin(r.a)
 let z=0,forward=0,side=0
 for(const u of [-.418,0,.418])for(const v of [-.457,.457]){
  const X=r.x+hx*u-hy*v,Y=r.y+hy*u+hx*v
  const h=hubGround(X,Y,w.terrain?.estimated?r.z??0:deckGround(X,Y,w))
  z+=h;forward+=u*h;side+=v*h
 }
 return {z:z/6-.02-(r.sink||0),pitch:-Math.atan(forward/(4*.418**2)),roll:Math.atan(side/(6*.457**2))}
}

