// Hand sketches, longitude east and latitude north, in degrees. The range
// is in the Indian Ocean. No coastline, population or lunar imagery is used.
// Only the coarse placement is geographic. Shader detail is illustrative.
const coasts=[
 // Africa
 [-17,15,-16,21,-7,29,-5,36,11,37,11,34,20,31,23,32,32,31,35,24,43,12,51,12,49,6,42,-1,40,-10,35,-19,32,-28,26,-34,18,-35,12,-23,14,-12,9,-4,10,4,5,6,-4,5,-10,7,-16,12],
 [44,-16,50,-12,49,-20,45,-26,43,-23],
 // Eurasia
 [-10,36,0,36,4,43,8,44,16,38,15,42,12,45,20,40,23,36,25,41,28,41,26,36,35,36,34,30,41,16,45,13,57,18,59,23,55,26,50,24,48,30,56,27,67,25,72,19,77,8,81,9,86,21,90,22,96,16,100,7,103,1,105,2,101,14,106,9,110,13,108,20,119,24,122,31,120,36,125,40,129,35,130,42,135,44,141,53,137,56,143,59,162,62,156,51,161,54,166,62,179,64,179,70,161,68,147,73,120,73,104,78,87,74,72,70,64,69,58,70,45,67,40,65,32,68,26,71,16,69,5,61,5,58,11,56,17,60,23,66,22,60,29,60,19,55,8,54,-5,48,-1,44,-9,43],
 [-6,50,1,51,0,54,-4,59,-7,57,-4,54],[-11,52,-10,55,-6,55,-6,51],
 [-24,63,-22,67,-14,67,-14,64],[130,31,134,35,139,37,142,42,141,34],
 [140,42,141,46,146,44],[119,15,121,19,125,8,121,7],
 [95,5,100,4,106,-5,104,-6,100,-3],[105,-6,114,-7,114,-9,106,-8],
 [109,1,117,7,119,2,116,-4,110,-3],[131,-1,137,-2,150,-6,151,-10,140,-8],
 // Australia and New Zealand
 [113,-22,121,-17,130,-12,137,-13,140,-18,143,-11,153,-26,150,-36,146,-39,139,-36,135,-33,129,-31,116,-35],
 [145,-41,149,-41,147,-44],[166,-46,177,-36,178,-40,171,-46],
 // North America and Greenland
 [-168,65,-162,70,-148,71,-135,69,-125,70,-115,68,-100,73,-81,72,-71,69,-63,63,-76,61,-85,65,-94,58,-82,52,-77,55,-77,61,-67,58,-62,53,-56,51,-61,47,-67,45,-71,42,-75,40,-76,36,-81,31,-80,25,-82,25,-84,29,-89,30,-94,29,-98,26,-96,19,-92,18,-90,21,-87,21,-88,16,-83,15,-83,10,-77,8,-80,7,-86,10,-92,14,-104,19,-109,25,-113,31,-110,23,-117,32,-123,38,-125,48,-132,54,-141,60,-151,59,-163,55,-158,60,-166,61],
 [-73,78,-54,82,-23,83,-12,78,-22,70,-43,60,-49,61,-54,68,-58,75],
 [-85,22,-80,23,-74,20,-77,20],[-74,20,-68,19,-70,18,-75,18],
 // South America
 [-80,8,-75,11,-71,12,-61,10,-52,5,-50,0,-41,-3,-35,-6,-39,-15,-41,-22,-48,-24,-52,-32,-58,-35,-57,-38,-63,-41,-66,-48,-65,-54,-71,-55,-75,-48,-73,-39,-71,-30,-70,-19,-76,-14,-81,-6,-79,0],
 // Southern ice sheet
 [-180,-78,-145,-75,-115,-74,-76,-72,-64,-64,-59,-72,-37,-79,-18,-72,10,-70,40,-68,68,-69,91,-66,124,-66,157,-70,164,-78,180,-78,180,-90,-180,-90]
]
// Major light concentrations. The extent and intensity are assumptions.
const cities=[
 [-122,38,-118,34,-122,48,-112,33,-104,40,-97,33,-95,30,-90,30,-81,26,-87,42,-85,34,-82,42,-79,44,-75,45,-71,42,-74,41,-76,40,-77,39,-99,19,-83,23],
 [-74,5,-77,-12,-58,-35,-71,-33,-47,-24,-43,-23,-49,-16,-46,-23,-35,-8,-67,11],
 [-4,55,-2,53,0,52,2,49,4,52,6,51,10,48,13,52,15,48,20,52,12,42,9,46,2,41,-4,40,-9,39,18,60,24,38,29,41,37,56,30,60,31,50,45,41],
 [31,30,32,26,3,6,0,6,-4,5,12,-4,-1,34,29,-26,18,-34,37,-1,39,9,47,24,55,25,51,36,67,25],
 [74,31,77,29,73,19,78,17,80,13,88,23,90,24,101,14,103,2,106,-6,114,23,114,30,104,31,121,31,117,40,126,38,130,33,135,35,139,36,121,15,106,11],
 [151,-34,145,-38,116,-32,153,-28,175,-37]
]
// Near-side mare outlines as overlapping ellipses. Far-side South Pole–
// Aitken is a highland basin, so it is not painted as a dark lava plain.
const maria=[
 [-56,15,16,27],[-45,2,15,15],[-41,26,12,17],[-35,-12,12,12], // Procellarum
 [-16,33,21,18],[-25,44,17,9],[-15,52,38,5],               // Imbrium, Frigoris
 [18,28,12,11],[27,9,13,10],[42,-7,11,9],[56,17,10,8],     // Serenitatis, Tranquillitatis, Fecunditatis, Crisium
 [35,-16,6,6],[-17,-22,12,10],[-39,-24,8,8],[3,12,7,6],    // Nectaris, Nubium, Humorum, Vaporum
 [-92,-19,9,8],[86,12,7,7],[93,-2,8,7],[148,28,5,5]
]

export const mapWidth=1024
export const mapHeight=mapWidth/2
export const rangeLongitude=60
const scale=mapWidth/360
export const atlasUV=(lon,lat)=>[.5+lon/360,.5-lat/180]

// R coast mask, G proximity to cities, B mare coverage, A land fraction
// in a small neighbourhood (continental shelf). Generated only once.
export function globeAtlas(){
 const w=mapWidth,h=mapHeight,data=new Uint8Array(w*h*4)
 for(const path of coasts)for(let y=0;y<h;y++){
  const lat=90-(y+.5)/scale,cuts=[]
  for(let i=0,j=path.length-2;i<path.length;j=i,i+=2){
   const a=path[i+1],b=path[j+1]
   if((a<lat)!==(b<lat)){
    const lon=path[i]+(lat-a)*(path[j]-path[i])/(b-a)
    cuts.push(Math.round((lon+180)*scale))
   }
  }
  cuts.sort((a,b)=>a-b)
  for(let i=0;i<cuts.length;i+=2)for(let x=cuts[i];x<cuts[i+1];x++)data[4*(y*w+x)]=255
 }
 function patch(lon,lat,rx,ry,channel){
  const [u,v]=atlasUV(lon,lat),cx=u*w-.5,cy=v*h-.5,a=rx*scale,b=ry*scale
  for(let y=Math.max(0,Math.floor(cy-b));y<=cy+b&&y<h;y++)for(let x=Math.floor(cx-a);x<=cx+a;x++){
   const weight=1-((y-cy)/b)**2-((x-cx)/a)**2
   if(weight<=0)continue
   const k=4*(y*w+(x+w)%w)+channel
   const value=channel===1?weight**4:Math.min(1,weight*3)
   data[k]=Math.max(data[k],Math.round(255*value))
  }
 }
 for(const group of cities)for(let i=0;i<group.length;i+=2)patch(group[i],group[i+1],4.5,3.3,1)
 for(const mare of maria)patch(...mare,2)
 // Separable box filter for the shelf (nine longitude by nine latitude samples).
 const rows=new Uint16Array(w*h)
 for(let y=0;y<h;y++){
  let sum=0
  const at=x=>data[4*(y*w+((x+w)%w))]
  for(let i=-4;i<=3;i++)sum+=at(i)
  for(let x=0;x<w;x++){
   sum+=at(x+4)
   rows[y*w+x]=sum
   sum-=at(x-4)
  }
 }
 for(let x=0;x<w;x++){
  let sum=0
  const at=y=>rows[Math.max(0,Math.min(h-1,y))*w+x]
  for(let i=-4;i<=3;i++)sum+=at(i)
  for(let y=0;y<h;y++){
   sum+=at(y+4)
   data[4*(y*w+x)+3]=Math.round(sum/81)
   sum-=at(y-4)
  }
 }
 return data
}
