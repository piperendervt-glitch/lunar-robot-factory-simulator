// Reference depth is linear, 0 (near) ... 1 (far). Leave one code for
// background. Differencing along the scan makes planes and clear areas
// compress well even when they are sloped. Deltas wrap modulo 65536.
export const photoSize=1024
export const farCode=65534
export function encodeDepth(depth){
 const words=new Uint16Array(depth.length)
 let last=0
 for(let i=0;i<depth.length;i++){
  const value=Number.isFinite(depth[i])?Math.round(Math.min(1,Math.max(0,depth[i]))*farCode):farCode+1
  words[i]=value-last
  last=value
 }
 return words
}

export function decodeDepth(words){
 for(let i=1;i<words.length;i++)words[i]+=words[i-1]
 return words
}
