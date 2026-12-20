// Compare a 16-bit depth reference with a candidate at the same resolution.
// The exporter leaves over four pixels of transparent margin on every edge.
export function measure({size,span,near,far},white,depth,image){
 const n=size*size
 let intersection=0,union=0,edges=0,hits=0,controls=0,chanceHits=0
 // A depth jump exceeding four reference pixels in object space. Ignore
 // background edges, already measured via silhouette intersection-over-union.
 const jump=65535*4*span/(size*(far-near))
 function depthStep(i,j,step,z){
  const next=depth.readUInt16BE(j),diff=next-z
  if(Math.abs(diff)<=jump)return false
  // On a grazing cylinder the depth gradient can be very large without
  // any discontinuity. Require a peak over both neighbouring gradients.
  const before=i-step,after=j+step
  return !(white[before+3]&&(z-depth.readUInt16BE(before))/diff>.5||
           white[after+3]&&(depth.readUInt16BE(after)-next)/diff>.5)
 }
 function contrast(i,j){
  if(image[i+3]<128||image[j+3]<128)return false
  return Math.max(Math.abs(image[i]-image[j]),Math.abs(image[i+1]-image[j+1]),Math.abs(image[i+2]-image[j+2]))>=14
 }
 function aligned(i,step){
  // Seek a corresponding colour step across the same axis within 3 px.
  for(let offset=-3;offset<=3;offset++){
   const a=i+offset*step
   if(contrast(a,a+step)||contrast(a-step,a+step))return true
  }
  return false
 }
 for(let i=0;i<4*n;i+=4){
  const a=white[i+3]>=128,b=image[i+3]>=128
  if(a||b)union++
  if(a&&b)intersection++
  if(!a)continue
  const z=depth.readUInt16BE(i)
  for(const step of [4,4*size]){
   const j=i+step
   if(white[j+3]<128)continue
   if(depthStep(i,j,step,z)){
    edges++
    if(aligned(i,step))hits++
   }else if(i%257===0){
    // Estimate how often extra paint or noise alone would give a match.
    controls++
    if(aligned(i,step))chanceHits++
   }
  }
 }
 const iou=intersection/union,match=edges?hits/edges:0,chance=controls?chanceHits/controls:0
 const adjusted=chance<1?(match-chance)/(1-chance):0
 const pass=iou>=.94&&match>=.6&&adjusted>=.35
 return {iou,depthEdgeRecall:match,hits,edges,chance,adjusted,pass}
}
