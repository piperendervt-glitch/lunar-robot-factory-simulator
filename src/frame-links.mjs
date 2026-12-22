const abs=Math.abs,eq=(a,b)=>abs(a-b)<.001
export const touch=(a,b)=>{const d=abs(a.x-b.x)+abs(a.y-b.y)
 return d===0?(eq(a.z,b.z-b.h)||eq(b.z,a.z-a.h)):d===1&&Math.min(a.z,b.z)-Math.max(a.z-a.h,b.z-b.h)>.01}
export const jointId=(a,b)=>Math.min(a.id,b.id)+'/'+Math.max(a.id,b.id)
// A touching face only carries load after the arm has keyed it.
export const joined=(w,a,b)=>touch(a,b)&&!w.broken?.includes(jointId(a,b))&&
 (!w.realism?.structure||a.links?.includes(b.id)||b.links?.includes(a.id))
