// The cargo lock and the visor's local reflection use the same spacings.
export const axis=2.24,halfDoor=2.35,travel=2.43
// Rear pressure ring. The flat inner face is 5.5 mm inside this joint.
export const dryJoint=length=>-length/2+.269
export const diffusers={stations:[-8,0,8],angles:[.981,1.16],inset:.439,length:1.381}
// The soft-shadow proxies and the visible geometry share the same runs.
export const lockPipes=[.127,.103,.061,.061,.061].map((radius,i)=>({
 angle:.105+i*.084,radius,distance:3.568
}))
export const lockLoads=[[-5.32,1,2],[5.71,1,1],[-7.59,-1,1],[6.28,-1,1]]
