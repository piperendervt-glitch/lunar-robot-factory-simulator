// Stock and service fittings for the excursion only. Coordinates are in
// metres from the centre of one prefabricated 18 m x 12 m workshop.
import {box as B,rod as R,group,sheet} from './mesh.mjs'
import {both,cable,dark,seal,steel,edge,alloy,safety} from './heavy-geometry.mjs'
import {columns} from './heavy-shop-view.mjs'

export function shopStock(g){
 const {position:p,finish,normal:n,color,surf}=g.attributes
 // Material boundaries follow triangle edges, including both sides
 // of the thin radiator leaves. Only heat and wear vary within a face.
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3
  const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3
  const z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3
  const id=finish.getX(i)&31
  const post=Math.abs(Math.abs(y)-5.61)<.35
  const bath=(x-4.6)**2+y*y<1.52**2
  const cooler=Math.abs(y+4.766)<.14
  const flooring=n.getZ(i)>.99&&z>=-.003&&z<.015
  const skin=id===6||id===10
  let pigment,type=id,m=surf.getX(i),r=surf.getY(i)
  if(flooring){
   // Plate centres have even X and odd Y. A 2 m plate must keep its
   // finish across the diagonal and across the refined ladder landing.
   const lot=Math.cos(11*Math.round(x/2)+23*Math.floor(y/2))
   const grey=.117+.024*lot
   pigment=[grey,grey*.977,grey*.941];type=24;m=.08;r=.83
  }else if(cooler&&skin){
   const grey=.064+.012*Math.sin(5*x)
   pigment=[grey*.96,grey,grey];type=6;m=.04;r=.76
  }else if(bath&&skin){
   pigment=[.51,.49,.46];type=10;m=0;r=.79
  }else if(post&&skin){
   const bare=Math.sin(9*Math.round(x/4.3)+Math.sign(y))>.32
   pigment=bare?[.291,.298,.304]:[.335,.33,.289]
   type=bare?2:6;m=bare?.98:.03;r=bare?.43:.68
  }else if(skin){
   pigment=[.363,.376,.366];type=6;m=.05;r=.61
  }else if(id>=1&&id<=3){
   // A blasted web and a machined flange have different roughness.
   pigment=id===1?[.416,.431,.438]:id===2?[.269,.261,.24]:[.358,.37,.38]
   r=id===3?.32:id===1?.47:.58
  }
  for(let k=i;k<i+3;k++){
   if(pigment){
    color.setXYZ(k,...pigment)
    surf.setXY(k,m,r)
    finish.setX(k,(finish.getX(k)&~31)|type)
   }
   if(bath&&z>.48){
    const port=Math.abs(p.getZ(k)-1.865)+Math.max(0,1.45-y)
    const heat=Math.max(0,Math.min(1,(p.getZ(k)-2.12)/1.59),1-port)
    finish.setZ(k,Math.round(255*heat))
   }
   if(post&&!flooring&&p.getZ(k)<.55&&p.getZ(k)>.015){
    // Graphite grease at the jack seat, fine soil trapped higher up.
    const f=Math.min(1,.16+1.51*p.getZ(k))
    color.setXYZ(k,f*color.getX(k),f*color.getY(k),f*color.getZ(k))
    surf.setY(k,.3+.44*f)
   }
  }
 }
 return g
}

// Thin deposits follow the four mill supports, jack screws and the
// actual hopper. The slide scars follow the direction of stock movement.
function deck(level){
 let seed=14837
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 function spill(x,y,w,h,z,tint){
  sheet(both.map(s=>Array.from({length:8},(_,j)=>{
   const a=.19+2.76*j/7,r=.52+.48*rand()
   return [x-Math.cos(a)*w,y+s*Math.sin(a)*h*r,z+.004*(1-r)]
  })),tint)
 }
 for(const s of both){
  for(const x of columns){
   spill(x,5.36*s,.39,.58,.018,'554d43')
   spill(x,5.42*s,.31,.47,.024,'2b2927')
  }
  for(const x of [-1.571,.654])spill(x,1.26*s,.71,.66,.018,'343030')
  spill(7.78,1.42*s,1.1,.75,.018,'817568')
  for(let i=0;i<11;i++){
   const x=7.11+1.52*rand(),y=s*(1.39+.96*rand())
   B(x,y,.035,.04+.17*rand(),.087,.059,i%3?'62584c':'46433f')
  }
  for(let j=0;j<6;j++){
   const x=-6.7+7*rand(),y=s*(2.24+1.19*rand())
   group([x,y,.02],.21*(rand()-.5),()=>{
    const span=.24+rand()*1.89
    for(let k=0;k<3;k++)B(.16*k,.046*k,0,span,.013+.018*rand(),.006,k===1?steel:'535351')
   })
  }
 }
 if(level===2)for(const s of both){
  for(let j=0;j<16;j++)spill(7+rand(),s*(1.2+2*rand()),.07,.12,.023,'686259')
 }
}

export function shopServices(level){
 // Supply and control run on opposite sides of the lower flange.
 // Each column carries an independent splice and rear cable clips.
 for(const s of both){
  const v=5.61*s
  B(0,v+s*.22,6.11,17.76,.188,.197,dark)
  for(const t of both)R([-8.72,v+s*.32,6.11+.076*t],[8.72,v+s*.32,6.11+.076*t],.054,t<0?steel:safety,6)
  for(const x of columns){
   B(x,v+s*.221,5.83,.54,.087,.681,steel)
   B(x,v+s*.236,.583,.461,.071,.304,'79533a')
   if(!level)continue
   for(const t of both)for(const z of [5.607,5.861])
    B(x+.167*t,v+s*.283,z,.069,.057,.069,dark)
   for(const z of [2.64,4.72,6.11])B(x,v+s*.283,z,.109,.216,.113,alloy)
   if(Math.abs(x)>7||x===0){
    R([x+.087,v+s*.264,.682],[x+.087,v+s*.264,6.12],.051,seal,6)
    B(x,v+s*.231,1.22,.317,.192,.524,edge)
    B(x,v+s*.339,1.31,.21,.033,.139,'9f602f')
   }
  }
 }
 if(!level)return
 deck(level)
 // Feed the tap controls from the corner post. A short service
 // loop leaves the junction box accessible below the high cable tray.
 cable([[8.69,5.87,1.13],[8.47,5.66,.66],[8.16,5.15,.24],
  [7.52,4.79,.11],[6.51,4.56,.105],[6.28,2.47,.105],[6.28,1.67,1.16]],.059,seal)
 for(const s of both){
  const x=4.6+s*.866
  cable([[4.6+s*.71,1.157,.72],[x,1.38,.84],[x,1.38,3.08],[x,1.08,3.64],
   [4.6+s*.64,.873,3.815]],.055,s<0?steel:safety)
 }
}

export function lineServices(x,y,length){
 group([x,y,0],0,()=>{
  // Insulated bus and the take-off at the end of each rail.
  const end=length-.64
  B((end-.33)/2,.463,.274,end+.33,.094,.155,dark)
  for(const s of both)R([-.28,.513,.274+s*.064],[end,.513,.274+s*.064],.026,s>0?safety:steel,6)
  for(let j=0;j<length;j++){
   B(j,.483,.277,.068,.157,.237,steel)
   B(j,.471,.673,.846,.071,.078,(j%4===1)?safety:edge)
  }
  for(const j of [0,length-1]){
   B(j,.49,.529,.309,.142,.477,'60615d')
   B(j,.569,.615,.241,.036,.127,'484b49')
   for(const s of both)B(j+.091*s,.564,.442,.043,.064,.065,alloy)
   cable([[j-.137,.518,.566],[j-.224,.576,.43],[j-.26,.571,.276],
    [j-.221,.568,.159],[j-.078,.529,.202]],.027,seal)
  }
  for(let j=1;j<length;j+=3)for(const s of both){
   const u=j+.42
   B(u,s*.412,.047,.31,.222,.088,'60594e')
   B(u,s*.412,.109,.236,.156,.051,dark)
   B(u,s*.477,.238,.111,.071,.243,steel)
  }
 })
}
