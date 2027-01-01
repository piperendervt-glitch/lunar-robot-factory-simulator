// Fabrication details for the close launch camera. All dimensions here
// are visual assumptions in metres relative to the host frames. Each
// function emits into the current rigid part, with the same vertex paint.
import {box as B,cyl as C,rod as R,group,lathe,sheet,facets} from './mesh.mjs'

const pi=Math.PI,both=[-1,1]
const spin=(angle,draw)=>group([0,0,0],angle,draw)
const polar=(r,t,z)=>[r*Math.cos(t),r*Math.sin(t),z]
const pipe=(points,r,col,n=8)=>{
 for(let i=1;i<points.length;i++)R(points[i-1],points[i],r,col,n)
}
// Clock a hinged access door to the curved skin. The centre panel sits
// lower than the bevelled rim, with a recessed seal behind it.
function hatch(radius,z,w,h,edge,seal,face){
 const half=w/2/radius,lip=.043/radius
 const arc=(a,b,r,t,c)=>lathe([[a,r],[b,r]],c,10,-t,t*2)
 const low=z-h/2,high=z+h/2
 arc(low,high,radius+.007,half,seal)
 arc(low+.043,high-.043,radius+.017,half-lip,face)
 for(const s of both){
  const end=z+s*(h/2-.014)
  arc(end-.014,end+.014,radius+.026,half,edge)
  spin(s*(half-.5*lip),()=>B(radius+.011,0,z,.035,.029,h,edge))
  spin(-half+2.2*lip,()=>C(radius+.02,0,z+s*h*.28,.014,.12,edge,6))
 }
 spin(half-2.8*lip,()=>B(radius+.023,0,z,.02,.065,.16,seal,.01))
}

// The segmented outer band is pinned to the flange at each break.
function flange(z,r,coat,bolt){
 lathe([[z-.083,r-.012],[z-.068,r+.021],[z+.068,r+.021],[z+.083,r-.012]],coat,128)
 for(let i=0;i<12;i++)spin((i+.5)*pi/6,()=>{
  B(r+.025,0,z,.065,.192,.214,coat,.027)
  for(const dz of [-.054,.054])R([r+.055,0,z+dz],[r+.081,0,z+dz],.032,bolt,6)
 })
}

export function launchStock({white,light,steel,dark,black,orange,gold,copper,blue,repeat,shellRadius}){
 function lower(){
  flange(2.12,2.5,steel,light)
  flange(25.71,2.5,steel,light)
  // Keep the stencil bays clear. The return line sits beside the
  // existing feed tunnel. Clamps meet the same twelve frame stations.
  repeat(2,()=>{
   C(2.592,-.113,15.21,.063,25.04,steel,10)
   for(let i=0;i<12;i++)C(2.592,-.113,3.82+2.12*i,.081,.082,light,10)
   for(const z of [5.47,24.37]){
    C(2.592,-.113,z,.103,.31,dark,10,.024)
    for(const s of both)C(2.592,-.113,z+s*.115,.119,.055,gold,10)
   }
  },pi/4)
  repeat(4,()=>{
   hatch(2.494,6.16,.77,1.24,light,steel,white)
   hatch(2.494,24.06,.68,.91,steel,dark,light)
   // Bolted sill and clevis on the four launch shoes.
   spin(pi/4,()=>{
    B(2.976,0,2.42,.092,.5,.58,dark,.034)
    R([2.84,-.465,2.4],[2.84,.465,2.4],.123,light,10)
    for(const s of both)R([2.84,s*.408,2.4],[2.84,s*.47,2.4],.165,steel,8)
   })
  })
  // Stiffened engine skirt and upper instrument bay.
  repeat(32,i=>{
   if(i%4===0)return
   B(2.496,0,2.947,.092,.095,1.402,steel)
   B(2.497,0,27.362,.078,.091,1.588,steel)
  })
  // An open truss is visible down the empty interstage after separation.
  // The inclined stays land on the two ring frames, clear of the bell.
  for(const z of [28.52,31.79])
   lathe([[z+.092,2.37],[z+.065,2.182],[z-.065,2.182],[z-.092,2.37]],light,96)
  repeat(16,i=>{
   const side=i%2?-1:1
   B(2.318,0,30.15,.101,.144,3.28,light)
   R([2.278,0,28.54],polar(2.278,side*pi/8,31.79),.054,steel,8)
   B(2.263,0,31.88,.19,.234,.21,dark,.034)
   C(2.263,0,31.98,.082,.034,light,8)
   // Raised edges separate the dark interstage panels from the shell.
   if(i%2)for(const s of both)spin(.296*s,()=>B(2.502,0,30.085,.052,.051,3.354,light))
  })
 }
 function upper(){
  flange(32.11,2.5,steel,light)
  flange(40.49,2.5,light,steel)
  // Fuel return manifolds and actuator links on the exposed thrust deck.
  lathe([[31.996,2.34],[31.928,2.29],[31.928,2.12],[32.01,2.12]],steel,96)
  repeat(8,i=>{
   B(1.956,0,31.95,.68,.162,.1,light)
   pipe([[2.18,0,31.981],[2.18,0,31.81],[1.98,0,31.64],[1.55,0,31.64]],.078,light)
   R([1.79,0,31.64],[1.87,0,31.64],.114,dark,10)
   if(i%2===0){
    R([1.62,0,31.83],[.82,0,30.91],.077,light)
    R([1.62,0,31.83],[1.164,0,31.306],.123,steel)
    C(1.55,0,31.732,.16,.412,copper,10,.049)
   }
   // Narrow lap strips run down the lengths of insulation blanket.
   spin(pi/8,()=>{
    B(2.493,0,37.05,.036,.058,5.084,'9e5639')
    for(const z of [35.5,37.5,39.5])B(2.511,0,z,.028,.146,.102,copper)
   })
   if(i%2===0){
    hatch(2.494,42.64,.97,1.436,light,steel,white)
    hatch(2.494,32.67,.664,.63,steel,black,dark)
   }else{
    C(2.615,.104,42.812,.055,19.04,light,10)
    for(let k=0;k<7;k++)C(2.615,.104,33.7+2.98*k,.076,.099,dark,8)
   }
  })
 }
 // Each removable lining cassette is puffed between the two battens.
 // Trace the angular rows downwards to put the lit side inside the shell.
 function blanket(a,b,bay){
  const pitch=pi/8
  const rows=[[b,.055],[b-.06,.106],[(a+b)/2,.132],[a+.06,.106],[a,.055]]
  sheet(rows.map(([z,thick])=>{
   const r=shellRadius(z)
   const gap=.05/r
   return Array.from({length:9},(_,i)=>{
    const t=bay*pitch+gap+(pitch-2*gap)*i/8
    const hem=(i===0||i===8) ? .051 : thick
    return polar(r-hem,t,z)
   })
  }),bay%2?'b6a78c':'c4b599')
 }
 function shell(sign){
  spin(-sign*pi/2,()=>{
   // Keep all fasteners on their own side of the split. The existing
   // ring frames define both the cassette edges and the rail brackets.
   for(let i=0;i<8;i++){
    for(const [a,b] of [[54.39,56.48],[56.51,58.701],[58.84,60.87],[60.9,62.97]])
     blanket(a,b,i)
    for(let z=63;z<68;z++)blanket(z+.12,z+.974,i)
    spin((i+.5)*pi/8,()=>{
     B(2.491,0,53.773,.092,.071,.84,steel)
     if(i%2){
      hatch(2.6,57.908,.612,.821,light,steel,white)
      // A shallow louvred cover below the gold band.
      lathe([[53.526,2.609],[53.901,2.609]],dark,8,-.098,.196)
      for(let j=0;j<4;j++)B(2.609,0,53.566+j*.093,.021,.419,.038,light)
     }
    })
   }
   for(const s of both)spin(s===1?0:pi,()=>{
    B(2.519,s*.086,58.025,.092,.102,9.96,steel)
    C(2.466,s*.095,58.044,.034,9.91,gold,8)
    B(2.595,s*.067,58.015,.028,.074,9.96,light)
    for(const z of [53.18,54.331,56.494,58.772,60.885,63.014]){
     B(2.482,s*.124,z,.143,.208,.23,light,.02)
     R([2.482,s*.023,z],[2.482,s*.262,z],.069,steel,8)
     B(2.598,s*.085,z,.041,.143,.245,steel,.017)
     R([2.612,s*.087,z],[2.63,s*.087,z],.052,light,8)
    }
    for(let z=63;z<68;z+=.5){
     const rail=h=>[shellRadius(h)-.115,s*.091,h]
     R(rail(z),rail(z+.5),.044,light,8)
     if(Number.isInteger(z))R([shellRadius(z)-.117,s*.049,z],rail(z),.057,steel,8)
    }
   })
   // Angular strips sit over the two long blanket seams.
   for(const z of [56.494,60.885])
    lathe([[z+.03,2.54],[z+.021,2.49],[z-.021,2.49],[z-.03,2.54]],light,64,0,pi)
   for(const z of [54.22,58.755,63])
    lathe([[z-.028,2.59],[z-.021,2.616],[z+.021,2.616],[z+.028,2.59]],z<55?gold:light,80,0,pi)
  })
 }
 function gantry(){
  // Junction plates tie the columns to each floor and carry the
  // transverse clamps for the five vertical supply risers.
  for(let i=0;i<12;i++){
   const z=(i+1)*5.6
   B(-1.568,0,z-.463,.18,5.33,.266,steel)
   for(let j=-2;j<=2;j++)C(-1.23,j,z-.463,.353,.196,j===0?dark:light,10)
   repeat(4,k=>{
    B(2.7,-2.7,z-.48,.616,.616,.7,light,.053)
    B(2.7,-2.7,z-.282,.69,.69,.206,steel)
    B(3,0,z+.524,.068,6,.055,gold)
    if(i%4===0&&k%2){
     // The lift house extends to the edges on the two long faces.
     for(let m=-2;m<=2;m++)B(3.13,m+(k===1?-.35:.35),z-.91,.074,.102,.91,steel)
    }
   })
   if(i%4===0)for(const s of both){
    B(.35,3.16*s,z-.401,5.043,.38,.103,steel)
    B(.35,3.126*s,z-1.424,4.922,.147,.117,white)
    B(.35,3.123*s,z-1.955,4.823,.134,.063,steel)
   }
  }
  for(const z of [11.2,33.6,56,67.2]){
   B(-7.49,0,z+1.719,2.372,2.493,.154,steel,.054)
   B(-7.49,0,z+1.863,1.08,1.425,.191,white,.036)
   for(const s of both){
    // Hanging line turns back into the retracted service cabin.
    const y=s*.901
    pipe([[-1.23,y,z-.69],[-3.46,y,z-.69],[-4.31,y,z-1.442],[-5.467,y,z-1.442],
     [-6.219,y,z-.69],[-7.49,y,z-.69],[-7.49,y,z+.33]],.139,light)
    R([-5.121,y,z-1.442],[-4.686,y,z-1.442],.204,steel)
    for(const x of [-5.121,-4.686])R([x-.037,y,z-1.442],[x+.037,y,z-1.442],.245,gold)
    B(-7.493,1.164*s,z+.798,2.186,.085,.17,steel)
    for(let j=0;j<5;j++){
     const x=-3.54-j
     R([x,s*1.35,z],[x,s*1.35,z-(8.35+x)*4/5.65],.081,steel,6)
    }
   }
   for(const y of [-.77,0,.77])B(-8.614,y,z+1.291,.072,.102,.487,steel)
  }
  // Framed windows and ventilation on the mast house.
  repeat(4,()=>{
   B(2.013,0,69.291,.063,3.724,.841,blue)
   for(let i=-2;i<=2;i++)B(2.071,i*.76,69.291,.097,.082,.977,steel)
   B(2.058,0,68.842,.182,3.83,.136,steel)
   for(let i=0;i<5;i++)B(2.014,0,67.755+i*.154,.113,2.203,.064,steel)
  })
 }
 // Annular inspection walk. The gaps in the railing are at the top of
 // the ladder or stair. Revolve the slender runs as closed folded sections
 // rather than putting a separate cylinder at every post.
 function gallery(z,inner,r,n,gate){
  lathe([[z-.176,inner],[z-.176,r+.074],[z,r+.074],[z,inner]],steel,2*n)
  for(const h of [.52,1.071]){
   const lo=z+h-.053,hi=z+h+.053
   lathe([[lo,r-.044],[lo,r+.044],[hi,r+.044],[hi,r-.044],[lo,r-.044]],
    gold,2*n,gate+.093,2*pi-.186)
  }
  for(let i=1;i<n;i++)spin(gate+i*2*pi/n,()=>B(r,0,z+.529,.103,.103,1.113,gold))
  for(const s of both)spin(gate+s*.093,()=>B(r,0,z+.529,.103,.103,1.113,gold))
 }
 function ladder(x,lo,hi){
  for(const s of both){
   B(x,s*.4,(lo+hi+1.12)/2,.112,.107,hi-lo+1.12,steel)
   B(x+.76,s*.4,(lo+hi+3)/2,.088,.088,hi-lo-3,light)
  }
  for(let h=lo+.186;h<hi;h+=.351)B(x,0,h,.078,.878,.076,light)
  for(let h=lo+3;h<=hi;h+=1.9){
   for(const s of both)B(x-.019,s*.4,h,1.629,.117,.128,steel)
   B(x+.76,0,h,.112,1.025,.106,gold)
  }
 }
 // The tall centre tank carries a stair up to the top pipe landing.
 // Draw only the treads and risers, backed by the inclined stringers.
 function stair(top){
  const start=-3.11,sweep=4.18,n=86,rows=[],skirt=[],rail=[]
  for(let i=0;i<=n;i++){
   const t=start+i*sweep/n,z=.42+(top-.42)*i/n
   const row=h=>[polar(6.152,t,h),polar(7.161,t,h)]
   if(i)rows.push(row(z-(top-.42)/n))
   rows.push(row(z))
   skirt.push([polar(7.161,t,z-.389),polar(7.161,t,z-.053)])
   rail.push([polar(7.153,t,z+.93),polar(7.153,t,z+1.058)])
   if(i%5===0||i===n)spin(t,()=>B(7.147,0,z+.428,.106,.107,1.215,gold))
   if(i%10===0)spin(t,()=>{
    B(6.49,0,z-.171,1.338,.154,.183,steel)
    if(i)R([5.873,0,z-1.126],[7.015,0,z-.23],.091,steel,6)
   })
  }
  sheet(rows,light)
  sheet(skirt.reverse(),steel)
  sheet(rail.reverse(),gold)
  spin(start+sweep,()=>B(6.59,0,top-.091,1.152,1.179,.183,steel))
 }
 function reservoir(j){
  const h=j===2?11:16,top=h+.576,gate=j===1?1.07:-2.184
  // A dished head rolls out of the upper knuckle, then returns to the
  // round manway and the vent line above the existing rear riser.
  lathe([[h-.08,5.894],[h+.087,6.038],[h+.54,5.913],[h+.963,5.483],
   [h+1.328,4.606],[h+1.61,3.275],[h+1.827,1.405],[h+1.84,.529]],white,40)
  C(0,0,h+1.87,.887,.391,steel,12)
  C(0,0,h+2.123,.712,.169,light,12)
  pipe([[0,0,h+2.134],[0,0,h+2.646],[0,6.39,h+2.646],[0,7,h+2.036],[0,7,h+.8]],.224,light)
  for(const y of [2.82,4.95])B(0,y,h+1.919,.309,.314,1.521,steel)
  gallery(top,5.573,6.478,16,gate)
  if(j===1)stair(top)
  else spin(gate,()=>ladder(6.634,1,top))
  for(const z of [1.51,h*.48,h-2.325])
   lathe([[z-.135,5.896],[z-.064,6.084],[z+.064,6.084],[z+.135,5.896]],light,20)
  repeat(8,()=>{
   B(6.054,0,1.285,.638,.358,.751,steel)
   B(6.235,0,1.034,.712,.75,.198,dark)
   R([5.724,0,top-1.288],[6.387,0,top-.13],.121,steel,6)
  })
  // The two end vessels have accessible low-level valves. The centre
  // vessel takes the same line on its rear side, clear of the stairs.
  const s=j===1?1:-1
  R([0,s*5.87,2.224],[0,s*8.541,2.224],.398,steel)
  R([0,s*6.02,2.224],[0,s*6.419,2.224],.727,light,12)
  B(0,s*7.819,2.173,1.181,1.043,1.179,dark,.212)
  C(0,s*7.819,3.043,.289,.774,light,8)
  C(0,s*7.819,3.424,.541,.18,orange,10)
  B(0,s*7.819,.878,1.395,1.506,1.669,steel)
  if(j!==1)spin(-pi/3.16,()=>{
   C(6.251,0,(top+1.195)/2,.277,top-1.195,steel,8)
   B(6.262,0,1.087,.929,1.101,.387,steel)
   for(let z=2;z<top;z+=3.88)B(6.111,0,z,.962,.684,.222,light)
  })
 }
 function storehouse(){
  // The shed uses the existing six structural bays and ribbon windows.
  // Recess the shutters under the canopy and bridge over the lintels.
  B(2,19,.493,42.845,17.481,.859,steel)
  for(const s of both){
   const x=2+s*21
   for(let j=-1;j<=1;j++){
    B(x,19+j*6,4.985,.391,.446,9.987,steel)
    B(x+s*.267,19+j*6,4.771,.135,.214,9.294,light)
   }
   B(x+s*.27,19,6.948,.602,17.51,.435,steel)
   B(x+s*.147,19,9.512,.482,17.5,.427,steel)
   for(let i=-1;i<=1;i++){
    B(x+s*.189,19+i*5.327+1.846,4.421,.436,2.258,2.86,dark)
    for(let k=0;k<5;k++)B(x+s*.438,19+i*5.327+1.846,3.376+.522*k,.325,2.294,.185,steel)
   }
  }
  for(let i=0;i<=6;i++){
   const x=7*i-19
   B(x,10.435,4.934,.491,.532,9.823,steel)
   B(x,10.121,4.932,.223,.177,9.427,light)
   if(i===6)break
   B(x+3.5,10.261,3.169,5.675,.594,6.212,dark)
   B(x+3.5,9.889,3.07,5.173,.207,5.652,steel)
   B(x+3.5,9.769,4.292,4.873,.104,.836,blue)
   B(x+3.5,9.691,6.198,6.551,1.896,.317,light)
   for(let k=0;k<4;k++)B(x+3.5,9.754,.973+k*.799,5.29,.116,.119,light)
   for(const s of both)B(x+3.5+s*2.954,9.609,.857,.239,.239,1.494,gold)
   // Standing seams run over the roof between the air handlers.
   for(let j=0;j<3;j++)B(x+1.136+j*2.3,19,10.36,.174,17.831,.139,light)
  }
  B(2,10.299,8.904,42.438,.81,.209,steel)
  B(2,10.272,7.155,42.387,.82,.272,light)
  B(0,19,12.139,11.512,7.53,.324,light)
  for(const s of both){
   const x=2+13*s
   B(x,19,10.861,7.536,4.972,1.293,steel)
   B(x,19,11.611,7.764,5.229,.246,light)
   for(const dx of [-1.882,1.882]){
    C(x+dx,19,11.945,1.592,.577,dark,12)
    C(x+dx,19,12.266,1.739,.177,steel,12)
    C(x+dx,19,12.354,1.36,.125,black,12)
   }
   B(x,15.482,10.922,2.823,2.632,.879,light)
   B((x+3*s)/2,14.395,10.953,Math.abs(x-3*s)+1.87,1.681,.932,light)
   B(3*s,15.5,10.999,1.87,2.579,1.167,steel)
  }
 }
 function depot(){
  storehouse()
  // A containment wall separates the low header and each independent
  // branch from the access road. The end returns go to buried lines.
  for(const s of both){
   B(27.312*s,-17,.685,.41,21.237,1.232,steel)
   B(0,-17+s*10.421,.694,54.696,.411,1.267,light)
  }
  for(let j=0;j<3;j++)group([j*16-16,-17,0],0,()=>reservoir(j))
  for(const y of [-25.54,-8.46]){
   R([-24,y,2.224],[24,y,2.224],.361,light)
   for(let i=-3;i<=3;i++){
    B(i*7.69,y,1.019,.619,.682,1.946,steel)
    B(i*7.69,y,1.907,.978,1.11,.264,dark)
    R([i*7.69-.13,y,2.224],[i*7.69+.13,y,2.224],.484,steel,8)
   }
   for(const x of [-24,24])C(x,y,1.122,.375,2.226,light,8)
  }
 }
 function waterTower(){
  const gate=-pi/4
  gallery(38.102,7.084,8.117,20,gate)
  gallery(44.121,6.91,7.723,20,gate)
  repeat(12,()=>{
   R([5.823,0,36.338],[8.02,0,38.03],.105,steel,6)
   R([7.118,0,43.224],[7.675,0,44.061],.086,steel,6)
  })
  // Access from the tower column to the tapered floor, then along
  // the outside of the lower cone to the two inspection platforms.
  spin(gate,()=>{
   ladder(4.751,0,33.46)
   B(5.343,0,33.344,3.689,1.577,.218,steel)
   for(const s of both){
    R([4.178,0,30.456],[6.98,s*.639,33.277],.128,steel,6)
    R([6.466,s*.4,33.35],[8.41,s*.4,38.275],.088,steel,6)
   }
   for(let i=0;i<13;i++)B(6.525+.151*i,0,33.586+.373*i,.154,.881,.102,light)
   ladder(7.997,38.133,44.129)
  })
  // An overflow line drops along one column and enters the catch pit.
  pipe([[-4.66,-4.66,43.439],[-5.96,-5.96,43.439],[-5.96,-5.96,37.744],
   [-4,-4,34.627],[-4,-4,.23]],.221,steel)
  for(let i=1;i<=6;i++){
   const z=i*5
   R([-3,-3,z],[-4,-4,z],.146,light,6)
   C(-4,-4,z,.304,.193,light,8)
   if(i%2)B(0,0,z,6.483,6.483,.219,steel)
  }
  B(-4,-4,.257,2.213,2.213,.498,steel)
  repeat(4,()=>{
   B(3,3,.529,1.323,1.323,1.083,steel)
   B(3,3,1.157,.721,.721,.283,light)
  })
 }
 function quay(){
  // Fixed bridge crane, hoist parked with the spreader above the quay.
  for(const x of [9,22]){
   for(const y of [169,181]){
    B(x,y,-7.06,1.865,2.02,1.682,steel)
    B(x,y,8.84,1.741,1.483,.441,steel)
   }
   B(x,176,10.863,.541,16.072,.404,steel)
   R([x,169,4.145],[x,171.872,9.413],.231,light)
   R([x,181,4.145],[x,178.128,9.413],.231,light)
  }
  B(15.5,176,11.431,15.323,2.618,1.143,orange)
  B(15.5,176,12.607,4.831,3.113,1.346,steel)
  B(20.613,176,9.099,1.794,2.619,2.824,light)
  B(20.613,176,9.366,1.874,2.715,1.618,blue)
  for(const x of [13.71,17.29])for(const y of [175.258,176.742])
   B(x,y,7.861,.137,.137,6.416,steel)
  B(15.5,176,4.502,8.78,2.216,.463,gold)
  for(const s of both)for(let j=0;j<5;j++){
   const x=s*17,y=164+j*4
   for(const d of both){
    B(x+d*4.911,y,-6.329,.25,3.162,3.179,steel)
    B(x,y+d*1.556,-4.91,10.123,.112,.154,light)
   }
   for(let i=-4;i<=4;i++)B(x+i,y,-4.81,.178,2.978,.143,steel)
  }
 }
 // Reclaimed ground, in metres above the range lawn. Use a local seed
 // so rebuilding the launch geometry never touches simulation state.
 function earthworks(){
  let seed=7142
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Two staggered courses of armour stone follow the sloping sea wall.
  // The inner toes sink into the grass. Leave the cargo quay clear.
  const stone=['333739','404348','494b4a','535655','474541','34393a']
  for(let row=0;row<2;row++)for(let i=0;i<502;i++){
   const t=(i+.5*row+.37*rand())*2*pi/502
   if(Math.sin(t)>0&&Math.abs(Math.cos(t))<.165)continue
   const r=177.75+row*2.57+rand()-.5
   const high=(row?.74:1.04)+.84*rand()+.22*Math.sin(t*17)
   const cap=[],toe=[]
   for(let k=0;k<5;k++){
    const a=(k+.32*rand())*2*pi/5
    const u=2.58*Math.cos(a),v=1.96*Math.sin(a)
    toe.push(polar(r+u,t+v/r,row?-1.46:-.15))
    cap.push(polar(r+.54*u,t+.61*v/r,high-.27*rand()-.21*u))
   }
   facets([cap,...toe.map((p,k)=>[p,toe[(k+1)%5],cap[(k+1)%5],cap[k]])],stone[Math.floor(6*rand())])
  }
  // Graded earth banks screen the lower tanks. The shorter, shallower
  // banks border the drainage swales and stop short of the road.
  function bank(x,y,angle,length,width,h){
   group([x,y,0],angle,()=>{
    const n=Math.ceil(length/2.3),phase=rand()*6.28
    const rows=Array.from({length:11},()=>[])
    for(let i=0;i<=n;i++){
     const u=i/n,d=u*length,run=Math.min(d,length-d)
     const rise=Math.min(1,run/(width*.7))
     const crest=rise*rise*(3-2*rise)*h*(.94+.058*Math.sin(.25*d+phase)+.063*rand())
     const centre=.064*width*Math.sin(.24*d+phase)
     for(let j=0;j<=10;j++){
      const v=(j-5)/5
      rows[j].push([d-length/2,centre+v*width*(.46+.047*rand()),
       crest*(1-v*v)*(1-.61*v*v)+.09*rand()-.106])
     }
    }
    sheet(rows,'536357')
   })
  }
  for(const s of both){
   bank(94*s,49,0,85,17,3.35)
   bank(50*s,76,pi/2,17,13,2.42)
   bank(49*s,124,pi/2,47,11,1.76)
   bank(98*s,24,.13*s,74,13,1.27)
   bank(106*s,-9,-.16*s,85,18,1.11)
   bank(76*s,-37,-.34*s,56,13,.84)
   bank(22*s,-76,-.33*s,23,8,.65)
   bank(12*s,-91,pi/2,66,5,.36)
   // Insulated feeds from a common valve chest step down into a
   // covered duct on the near side of the cross road.
   B(68*s,67,2.224,1.24,2.16,1.081,steel,.13)
   B(68*s,67,2.792,1.34,2.23,.169,light)
   B(68*s,67,.858,1.06,1.75,1.726,'6b6a64')
   for(const y of [66.46,67.49]){
    const line=(x,z)=>[s*x,y,z]
    pipe([line(68,2.224),line(66.4,2.224),line(65.3,1.21),line(16,1.21),
     line(15.38,.59),line(15.38,.06)],.333,light)
    for(const x of [17,33,49,65])R(line(x-.12,1.21),line(x+.12,1.21),.43,steel)
   }
   for(let i=0;i<=8;i++){
    const x=s*(17+i*6)
    B(x,67,.37,.54,2.31,.78,'6b6a64')
    B(x,67,.815,.84,2.36,.19,dark)
   }
   B(15.4*s,67,.19,2.38,2.91,.46,steel)
   // Reflector inserts are paint. The inset marker lights along the
   // road retain their original positions and brightness.
   for(let i=-14;i<=14;i++){
    const y=10*i-4,x=8.31*s
    if(Math.abs(y)<58||Math.abs(y-92)<10)continue
    B(x,y,.43,.18,.15,1.04,'c3c1ac')
    B(x,y,.763,.192,.171,.302,dark)
    B(x,y-.093,.77,.136,.032,.174,gold)
   }
   // Segmented drain and raised kerb around the concrete apron.
   // Break the channel for both entrances and the deluge pipe.
   for(let j=-9;j<=9;j++){
    if(s<0&&j===0)continue
    const a=(s>0?0:pi)+.147*j-.072
    lathe([[.014,55.97],[.153,55.97],[.153,55.39],[.07,55.39]],dark,3,a,.144)
    lathe([[-.06,56.32],[.24,56.32],[.29,56.25],[.29,55.92],[.14,55.87]],
     j%3?'777972':'88887e',3,a,.144)
    for(let k=0;k<4;k++)spin(a+.015*k,()=>B(55.674,.02,.167,.61,.141,.064,steel))
   }
  }
  // Small tufts along the drainage channel and unpaved road shoulders.
  // The clumps are sparse around the dry concrete and fuller in the
  // swale. Taper each short fan into the lawn instead of using cards.
  const straw=['44462d','323a23','5f632f','81804a','625d35','7e7743']
  function tuft(x,y,h){
   const blades=[]
   for(let k=0;k<5;k++){
    const a=rand()*6.28,u=Math.cos(a)*h,v=Math.sin(a)*h
    const tip=[x+u*.65+.13*h,y+v*.62,h*(.54+.57*rand())]
    const left=[x+v*.28,y-u*.28,-.026],right=[x-v*.28,y+u*.28,-.026]
    blades.push([left,right,tip])
   }
   facets(blades,straw[Math.floor(rand()*straw.length)])
  }
  for(const s of both)for(let i=0;i<192;i++){
   const t=rand()*1.72-1.382,r=56.68+8.2*rand()**2
   const road=i<41
   const x=road?8.2+1.27*rand():r*Math.cos(t)
   const y=road?-58-57*rand():r*Math.sin(t)
   if(s<0&&Math.abs(y)<1.9)continue
   const h=.16+.29*rand()
   for(let j=0;j<10;j++)tuft(s*(x+rand()-.5),y+1.4*rand()-.7,h*(.54+.54*rand()))
  }
 }
 function pad(){
  group([0,0,-8],0,earthworks)
  for(const s of both)group([92*s,92,-8],0,depot)
  quay()
  group([9.4,9.4,-8],pi/4,gantry)
  // Extension of the deluge feeder to the existing annulus. No part
  // of the stationary outlet blocks the throat during a scale change.
  repeat(16,()=>{
   B(4.036,0,-2.325,.617,.35,.382,steel,.052)
   R([4.12,0,-2.349],[3.689,0,-2.349],.134,light)
   B(9.331,0,-1.427,.203,3.721,.154,steel)
   B(9.35,0,-.875,.069,3.715,.079,gold)
   for(const y of [-1.126,1.126])B(9.35,y,-1.001,.083,.083,.981,gold)
   B(9.856,0,-2.101,.302,.376,.472,light)
   R([9.796,0,-2.246],[8.94,0,-2.246],.139,dark)
  })
  repeat(8,()=>{
   B(8,0,-2.606,1.404,1.434,.758,dark)
   B(8,0,-2.937,1.522,1.515,.162,light)
   for(const s of both)R([8,0,-4.671],[8,2.391*s,-2.274],.15,steel)
  },pi/8)
  for(let i=0;i<9;i++){
   const x=-49.512+5*i
   R([x-.14,0,-6],[x+.14,0,-6],.861,light,12)
  }
  for(const x of [-45,-15]){
   R([x-.713,0,-6],[x+.713,0,-6],1.018,dark,12)
   C(x,0,-4.931,.526,.875,steel,12)
   C(x,0,-4.441,.627,.149,orange,12)
   B(x,0,-4.014,.816,.906,.734,light,.092,.042)
  }
  group([-52,24,-8],0,()=>{
   waterTower()
   for(const z of [38.23,43.87])flange(z,7.25,steel,light)
   for(const z of [5,15,25,33])C(0,0,z,.882,.41,steel,12)
   C(0,0,46.133,1.28,.297,steel,20)
   C(0,0,46.427,.854,.322,light,20)
  })
 }
 return {lower,upper,shell,pad}
}
