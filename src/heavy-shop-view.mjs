// The bay has one clear span. The longitudinal girders are fixed, only
// the bridge and carriage move, all above the machine clearance gauge.
import {box as B,cyl as C,rod as R,group,tilt,lathe,loft,sheet} from './mesh.mjs'
import {facing} from './building-finish.mjs'
import {steel,rim,alloy,dark,seal,foil,cloth,safety,white,edge,both,tau,beam,cable,ring} from './heavy-geometry.mjs'

const plain={rolled:B,brace:beam}
export const columns=[-8.6,-4.3,0,4.3,8.6]
export function floor(l){
 B(0,0,-.081,18,12,.157,dark)
 B(0,6,.236,1.151,.34,.49,steel)
 // Both chords bear on the same screw-jack axes as the portal posts.
 // The box beams and bracing stay inside the 18 by 12 metre footprint.
 for(const s of both){
  B(0,5.61*s,-.285,17.78,.306,.404,steel)
  B(8.61*s,0,-.284,.291,10.936,.386,steel)
 }
 if(!l)return
 for(const s of both){
  for(const z of [-.176,-.482]){
   B(0,5.61*s,z,17.841,.484,.052,edge)
   B(8.61*s,0,z,.441,11.013,.052,edge)
  }
  for(const x of columns.slice(1)){
   const y=s*5.61
   beam([x-4.048,y,-.213],[x-.252,y,-.801],.112,.148,steel)
   if(l===2){
    beam([x-4.048,y,-.801],[x-.252,y,-.213],.092,.093,edge)
    for(let i=0;i<5;i++){
     const u=x-.434-i*.86
     B(u,y,-.327,.038,.468,.278,alloy)
     for(const z of [-.237,-.417])R([u,y+.223*s,z],[u,y+.254*s,z],.02,rim,6)
    }
   }
  }
 }
 for(const x of columns.slice(1,-1))B(x,0,-.246,.271,11.017,.216,dark)
 for(let i=0;i<9;i++)for(let j=0;j<6;j++){
  const x=2*i-8,y=2*j-5
  const coat=(i+j)%3?'666966':'616463',landing=l===2&&x===6&&y>=3
  B(x,y,-.006,1.985,1.985,landing?.036:.04,coat)
  // The two plates at the foot of the inspection ladder carry a finer
  // wear field. Keep the same stock thickness and hole pattern.
  if(landing)sheet(Array.from({length:17},(_,a)=>Array.from({length:17},(_,b)=>
   [x+1.985*(b/16-.5),y+1.985*(a/16-.5),.014])),coat)
  if(l===2){
   for(const s of both){
    B(x+.93*s,y,.016,.04,1.875,.007,edge)
    for(const t of both)C(x+.93*s,y+.911*t,.02,.021,.017,rim,6)
   }
  }
 }
 if(l===2)for(let j=0;j<3;j++){
  R([.29*j-.29,6.144,.233],[.29*j-.29,6.213,.233],.092,alloy,12)
  R([.29*j-.29,6.212,.233],[.29*j-.29,6.247,.233],.063,seal,12)
 }
}

// Folded side plates close the bays between the screw-jack seats. Survey
// the lower cut of the plates and the shoulder of disturbed soil along
// the entire edge, keeping the rigid deck on its ten original bearings.
export function skirt(l,t,z,road,soil=false){
 for(const side of both)for(const long of [true,false]){
  const span=long?9:6
  const n=span*[1,2,16][l]
  const rows=soil?[1,.73,.4,.17,0]:[1,0]
  sheet(rows.map(f=>Array.from({length:n+1},(_,i)=>{
   const along=(i/n*2-1)*(long===soil?-side:side)
   const a=along*span,b=(long?6:9)*side
   const fold=l===2&&i%4<2?.028:0
   const c=i===0||i===n?.48:.48+.23*Math.sin(a*8.1+b)+.16*Math.sin(a*21.2-b)+.13*Math.cos(3.14*a+b*5)
   const r=soil?-.16+f*(.69+.31*c):-.098+fold
   const x=long?along*(span+r):side*(9+r)
   const y=long?side*(6+r):along*(span+r)
   const h=road(t.x+x,t.y+y)-z
   // Keep the apron below the coping on the uphill side. Where more
   // of the skirt is exposed the shoulder reaches 20 to 30 cm.
   const crest=Math.max(.025,Math.min(.2+.1*c,-h-.091))
   const edge=f===1?-.026:f===0?.9*crest:crest*(1-f)*1.16
   return [x,y,soil?h+edge:f?-.124:h-.027]
  })),soil?steel:dark)
 }
}
export function portal(l,{rolled:B,brace:beam}=plain){
 for(const s of both){
  const y=5.61*s
  B(0,y,3.405,l?.119:.351,.362,6.81,l?edge:white)
  B(0,y,.223,.673,.664,.414,steel)
  beam([0,y,5.455],[0,3.968*s,6.52],.205,.234,alloy)
  if(!l)continue
  for(const t of both){
   B(.188*t,y,3.412,.039,.386,6.82,facing({x:t,y:s},s+t))
   for(const z of [.411,2.623,4.704,6.409]){
    B(0,y,z,.438,.428,.079,edge)
    B(.209*t,y,z,.019,.364,.174,alloy)
   }
   if(l<2)continue
   for(const z of [2.56,2.69,4.64,4.77,6.35,6.47])for(const d of both){
    R([.217*t,y+.122*d,z],[.225*t,y+.122*d,z],.036,dark,6)
    R([.222*t,y+.122*d,z],[.243*t,y+.122*d,z],.022,steel,6)
   }
   for(const d of both)C(.256*t,y+.251*d,.447,.039,.076,alloy,6)
  }
  if(l===2){
   for(const k of both){
    R([.213*k,y+.071*s,.531],[.213*k,y+.071*s,.962],.025,safety,8)
    for(const z of [.531,.962])R([.171*k,y,z],[.213*k,y+.071*s,z],.025,edge,8)
   }
   B(.226,y,1.766,.026,.266,.128,dark)
   for(let j=0;j<4;j++)B(.241,y+.024*j,1.759+.018*j,.011,.053,.009,alloy)
  }
 }
}
export function rails(l,{rolled:B,brace:beam}=plain){
 for(const s of both){
  const y=s*5.61
  B(0,y,6.82,17.994,l?.135:.424,.596,alloy)
  if(!l)continue
  for(const z of [6.52,7.104])B(0,y,z,17.99,.468,.063,steel)
  B(0,y,7.168,17.96,.116,.074,rim)
  for(const x of columns.slice(1)){
   beam([x-4.113,y,5.29],[x-3.063,y,6.492],.148,.161,edge)
   beam([x-.186,y,5.29],[x-1.236,y,6.492],.148,.161,edge)
   for(const t of both){
    if(l===2){
     for(let k=0;k<5;k++)B(x-.86*k,y+.14*t,6.82,.034,.152,.564,edge)
     for(const z of [6.641,6.936])B(x-.21,y+.102*t,z,.531,.056,.119,steel)
    }
   }
  }
  if(l===2){
   B(0,y+.271*s,6.63,17.97,.068,.071,dark)
   for(let i=0;i<25;i++){
    const x=i*.71-8.51
    B(x,y+.223*s,6.632,.044,.151,.144,edge)
    for(const z of [6.579,6.69])R([x,y+.266*s,z],[x+.71,y+.266*s,z],.018,foil,6)
   }
  }
 }
}
export function bridge(l,{rolled:B}=plain){
 for(const s of both){
  B(.498*s,0,7.513,.284,11.554,.466,edge)
  B(0,5.612*s,7.376,1.982,.436,.314,white)
  if(!l)continue
  B(.498*s,0,7.748,.31,11.421,.046,rim)
  B(.498*s,0,7.27,.324,11.379,.045,safety)
  for(const t of both)R([.748*t,5.475*s,7.373],[.748*t,5.768*s,7.373],.185,steel,14)
  if(l===2)for(let i=0;i<13;i++){
   const y=.836*i-5.018
   B(.644*s,y,7.515,.057,.046,.437,steel)
   B(.498*s,y,7.752,.125,.054,.071,dark)
  }
 }
 B(0,0,7.866,1.368,1.157,.194,white)
 R([-.364,0,7.421],[.364,0,7.421],.269,steel,l?24:8)
 if(l===2){
  for(let i=0;i<8;i++)R([i*.071-.286,0,7.421],[i*.071-.251,0,7.421],.279,dark,20)
  for(const s of both)B(.454*s,0,7.934,.141,.989,.076,safety)
 }
 for(const s of both)R([.225*s,.246,7.421],[.123*s,.089,4.572],l?.017:.043,steel,6)
 B(0,.089,4.513,.432,.228,.283,safety,.011)
 if(!l)return
 R([0,.089,4.542],[0,.089,4.173],.064,steel,14)
 cable([[0,.089,4.235],[-.133,.089,4.055],[-.066,.089,3.918],[.097,.089,3.953],[.149,.089,4.099]],.054,alloy)
}

// Twelve one-metre, 2.5-m-high double-sided radiators along the rear
// edge. The feed and return pipes remain distinct all the way to the pot.
export function cooling(l){
 for(const z of [.416,.665])R([-6.621,-4.738,z],[6.66,-4.738,z],.091,edge,l?12:6)
 for(let i=0;i<12;i++){
  const x=(i-5.5)*1.065
  tilt([x,-4.766,2.211],(i%2?-.026:.026),()=>{
   B(0,0,0,1,.092,2.5,i%2?cloth:white)
   if(!l)return
   for(const s of both){
    B(.481*s,0,0,.035,.126,2.499,alloy)
    B(0,0,1.222*s,.998,.141,.065,steel)
    R([.34*s,0,-1.23],[.34*s,.03,-1.797],.048,foil,8)
   }
   if(l===2)for(let j=1;j<10;j++)B(.099*(j-5),0,0,.025,.102,2.426,alloy)
  })
  if(i%2===0||i===11){
   B(x,-4.781,.524,.158,.252,1.048,steel)
   B(x,-4.781,.062,.562,.451,.116,alloy)
  }
 }
 for(const s of both){
  const x=4.6+.416*s
  cable([[x,-4.738,.54+.124*s],[x,-2.014,.54+.124*s],[x,-1.938,2.796],[x,-1.36,2.971]],.072,foil)
 }
}
// Open sight port faces the unloading side. The molten core is a
// separate emitter whose radiance follows actual bath temperature.
export function furnace(l){
 const n=[10,24,52][l]
 C(0,0,.268,1.603,.52,steel,n)
 lathe([[.49,1.07],[.81,1.391],[3.551,1.391],[3.797,1.165],[3.797,.837],[3.636,.801]],cloth,n)
 // Retain an open mouth in the top.
 ring(3.632,3.854,.981,.198,steel,n)
 B(0,1.369,1.865,1.092,.347,.691,edge,l?.059:0,l===2?.017:0)
 if(!l)return
 // Refractory blocks and the protective grille remain cold in front
 // of the ceramic window. Both faces have their own thickness.
 for(let j=0;j<11;j++)B(.081*(j-5),1.59,1.863,.013,.019,.511,dark)
 for(const s of both){
  B(0,1.618,1.866+.218*s,.904,.108,.084,seal)
  B(.422*s,1.613,1.865,.087,.098,.496,seal)
  B(.404*s,1.669,1.875,.027,.019,.411,steel)
 }
 for(const z of [.836,1.321,2.419,3.492])ring(z-.081,z+.081,1.453,.097,alloy,n)
 for(let i=0;i<16;i++){
  if(i===4)continue
  group([0,0,0],tau*i/16,()=>{
   B(1.406,0,2.151,.081,.13,2.525,i%2?rim:steel)
   if(l===2)for(const z of [1.002,1.246,2.493,3.363]){
    B(1.463,0,z,.056,.191,.121,edge)
    for(const s of both){
     R([1.49,.052*s,z],[1.502,.052*s,z],.044,dark,8)
     R([1.5,.052*s,z],[1.525,.052*s,z],.028,rim,6)
    }
   }
  })
 }
 for(const s of both){
  C(.463*s,-.29,4.231,.139,1.281,dark,n)
  C(.463*s,-.29,4.84,.201,.298,alloy,n)
  B(0,1.549,1.866+.291*s,1.048,.106,.107,steel)
  B(.47*s,1.549,1.866,.082,.093,.544,rim)
  B(.713*s,1.169,1.586,.096,.83,.115,edge)
  cable([[.46*s,-.29,4.966],[.51*s,-.717,5.086],[.552*s,-1.879,4.923],[.59*s,-2.473,3.86],[.59*s,-2.624,2.379]],.078,s>0?foil:seal)
  B(.596*s,-2.632,1.233,1.127,1.126,2.445,cloth,.078)
  if(l<2)continue
  R([.125*s,1.426,2.642],[.125*s,1.461,2.642],.032,steel,8)
  B(.48*s,1.35,2.661,.343,.094,.164,dark,.022)
  for(const t of both)B(.48*s+.112*t,1.405,2.68,.091,.018,.037,rim)
  // Paired distribution lines run up the furnace shield to the cover.
  for(const t of both){
   const x=.85*s+.062*t
   cable([[.56*s,1.412,.532],[x,1.416,.734],[x,1.406,2.774],[x,1.27,3.056],
    [x,1.142,3.64],[.767*s,1.03,3.847],[.643*s,.877,3.828]],.036,t>0?foil:dark)
  }
  for(let i=0;i<6;i++)B(.85*s,1.37,.819+i*.339,.236,.172,.049,steel)
  for(let j=0;j<9;j++){
   C(.463*s,-.29,4.046+j*.069,.167,.024,j%2?alloy:steel,16)
   B(.596*s,-3.208,.718+j*.154,1.046,.051,.047,steel)
  }
  for(const t of both)R([.39*s,1.567,1.864+.292*t],[.39*s,1.611,1.864+.292*t],.022,alloy,6)
 }
 // Inspection platform and ladder on the +Y side of the furnace.
 B(0,2.181,.98,3.455,1.082,.119,edge)
 for(const s of both){
  for(const y of [1.739,2.637])B(1.563*s,y,.51,.124,.127,.995,alloy)
  for(const z of [1.518,2.01])R([1.681*s,1.712,z],[1.681*s,2.686,z],.026,alloy,6)
  R([1.681*s,2.686,.968],[1.681*s,2.686,2.01],.029,safety,8)
  R([1.681*s,1.712,.968],[1.681*s,1.712,2.01],.029,alloy,8)
 }
 for(let i=0;i<5;i++)B(1.034,3.73-i*.219,.19*(i+1),.811,.242,.069,alloy)
 for(const x of [.685,1.399]){
  beam([x,3.763,.024],[x,2.642,.974],.089,.087,steel)
  R([x,3.763,1.021],[x,2.642,1.971],.024,safety,8)
  for(const y of [2.642,3.763])R([x,y,y>3?.048:.96],[x,y,y>3?1.021:1.971],.024,alloy,8)
 }
 if(l===2)for(let j=0;j<25;j++)B(j*.136-1.632,2.181,1.042,.041,1.02,.018,rim)
}

export function intake(l){
 for(const s of both){
  B(8.074,1.219*s,.409,1.724,.182,.793,steel)
  beam([8.134,.437*s,.432],[5.622,.437*s,3.956],.168,.217,edge)
 }
 beam([8.134,0,.432],[5.622,0,3.956],.784,.115,steel)
 if(l){
  for(let i=0;i<21;i++)B(8.084-.119*i,0,.63+.168*i,.132,.782,.069,alloy)
  for(const s of both){
   B(8.065,1.199*s,.817,1.827,.207,.068,safety)
   sheet([[[7.428,.375*s,.12],[8.802,.375*s,.12]],[[7.161,1.158*s,.805],[8.965,1.158*s,.805]]],alloy)
  }
  for(let j=0;j<6;j++)B(8.519+.081*j,0,.125,.041,2.172,.108,dark)
 }
}
export function mill(l){
 const n=[6,12,20][l]
 B(-.488,0,.354,5.708,2.039,.676,steel,l===2?.045:0,l===2?.019:0)
 for(const x of [-1.571,.654]){
  for(const s of both){
   B(x,1.072*s,1.263,.877,.431,2.492,white,l?.056:0,l===2?.028:0)
   B(x,1.072*s,2.574,1.193,.491,.309,alloy,l===2?.047:0,l===2?.018:0)
   if(l===2){
    B(x,1.072*s,.049,.98,.59,.079,edge,.035,.011)
    for(const d of both)for(const z of [.81,1.444,2.153]){
     const u=x+.31*d
     R([u,1.285*s,z],[u,1.3*s,z],.041,dark,8)
     R([u,1.297*s,z],[u,1.327*s,z],.026,steel,6)
    }
   }
   C(x,1.072*s,2.834,.264,.32,dark,n)
  }
  B(x,0,2.566,.865,2.593,.311,edge,l===2?.036:0,l===2?.018:0)
  for(const z of [1.053,1.851]){
   R([x,-1.428,z],[x,1.428,z],.348,rim,n)
   if(l)for(const s of both){
    if(l===2)R([x,1.284*s,z],[x,1.302*s,z],.375,dark,24)
    R([x,1.302*s,z],[x,1.453*s,z],.284,edge,n)
    R([x,1.446*s,z],[x,1.498*s,z],.188,alloy,n)
    if(l===2)for(let j=0;j<6;j++){
     const u=x+.233*Math.cos(tau*j/6),v=z+.233*Math.sin(tau*j/6)
     R([u,1.45*s,v],[u,1.46*s,v],.048,dark,8)
     R([u,1.458*s,v],[u,1.487*s,v],.03,steel,6)
    }
   }
  }
 }
 for(const y of both){
  R([-6.467,.821*y,1.213],[2.081,.821*y,1.213],.108,edge,n)
  for(const x of [-6.218,-4.139])B(x,.821*y,.589,.19,.162,1.178,alloy)
 }
 if(!l)return
 for(let j=0;j<22;j++){
  const x=.393*j-6.313
  if(Math.abs(x+1.571)>.58&&Math.abs(x-.654)>.58)R([x,-.952,1.252],[x,.952,1.252],.156,alloy,n)
 }
 // Weld head and its return braid at the end of the runout table.
 B(-4.16,-1.119,1.261,.411,.361,2.521,white,l===2?.035:0,l===2?.015:0)
 B(-4.16,-.586,2.429,.298,1.702,.254,edge,l===2?.031:0,l===2?.014:0)
 C(-4.16,0,2.098,.158,.726,alloy,n)
 C(-4.16,0,1.649,.076,.184,steel,n)
 cable([[-4.16,0,2.521],[-4.28,-.321,2.921],[-4.38,-1.03,2.883],[-4.31,-1.391,2.431],[-4.31,-1.354,.63]],.055)
 if(l===2){
  for(const x of [-1.571,.654])for(const s of both){
   for(let i=0;i<7;i++)C(x,1.072*s,2.749+i*.037,.288,.019,alloy,16)
   B(x,1.287*s,.504,.641,.066,.453,edge)
   for(let i=0;i<5;i++)B(x,1.323*s,.355+.074*i,.558,.043,.027,alloy)
   for(const t of both)cable([[x+.377*t,1.302*s,.497],[x+.483*t,1.407*s,.678],[x+.491*t,1.412*s,2.429],[x+.312*t,1.269*s,2.532]],.035,t>0?foil:seal)
  }
 }
}
export function stock(type,l){
 if(type==='beam'){
  B(0,0,.07,.948,.007,.122,edge)
  for(const z of [.0045,.1355])B(0,0,z,.948,.104,.009,alloy)
 }else if(type==='plate')B(0,0,.0034,.914,.418,.0068,steel)
 else if(type==='iron')B(0,0,.025,.464,.111,.05,rim,l?.005:0)
}
