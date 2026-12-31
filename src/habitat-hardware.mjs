// Docking face normal is local +X. Keep the negative space of every
// open hatch in the geometry. The observer and the pressure boundary use
// identical per-face latch states, including in the station reconstruction.
import {box as B,cyl as C,rod as R,group,along,lathe,loft,tilt} from './mesh.mjs'
import {quarter} from './building-space.mjs'
import {quilt,clothCrown,foldedPod} from './fabric-view.mjs'
import {rigidCrown} from './rigid-view.mjs'
import {drawShaft,shaft,fitOut,surfaceFit,below,outerFace} from './underground-view.mjs'
import {skirt} from './building-finish.mjs'

const pi=Math.PI,sides=[-1,1],edge='586574',metal='bdc4c8',light='f2f0e6',dark='242d38',
 ochre='e9ae42',orange='dc602c',sea='327d8c',chalk='ddd7cb',rubber='1b2732'
const axial=(x,y,z,fn)=>along([x,y,z],[x+1,y,z],fn)
const ring=(r,width,z,h,c,n=32)=>lathe([[z,r-width],[z,r],[z+h,r],[z+h,r-width],[z,r-width]],c,n)
const strap=(a,r,h,w,z,c)=>group([0,0,0],a,()=>B(r,0,z,.024,w,h,c))
const arc=(r,z1,z2,a,b,c,n=12)=>lathe([[z1,r],[z2,r]],c,n,a,b-a)

export function ports(h,list){
 const open=[false,false,false,false],peers=[]
 for(const d of h.doors||[]){
  const peer=list.find(p=>p.id===d.to)
  if(!peer)continue
  for(let i=0;i<4;i++){
   const [x,y]=quarter(2,0,i)
   if(h.x+x===peer.x&&h.y+y===peer.y){
    peers[i]=peer
    open[i]=d.open&&peer.inflate>=1&&h.inflate>=1&&!peer.broken&&!h.broken
   }
  }
 }
 if(h.kind==='lock'&&h.outer){
  const face=shaft(h)?outerFace(h,list):[h.rot%2,h.rot%2+2].find(i=>!peers[i])
  if(face!=null)open[face]=true
 }
 return open
}

export function foot(h,near){
 B(0,0,-.04,1.96,1.96,.08,h.skin>=0?'898989':'988679',.115)
 for(const i of sides){
  for(const j of sides){
   const heel=h.feet?.[j<0?i<0?0:1:i>0?2:3]
   const dz=Math.max(.1,h.z-(heel??h.bottom??h.z-.5))
   if(h.skin>0){
    B(.785*i,.785*j,-dz-.03,.357,.357,.097,'8d8c89',.04)
    if(near)skirt(.785*i,.785*j,-dz,.179)
   }else B(.785*i,.785*j,-dz-.012,.357,.357,.061,'ad9988',.04)
   C(.785*i,.785*j,-dz/2,.112,dz,metal,8)
   C(.785*i,.785*j,-.095,.145,.047,edge,8)
  }
  if(!near)continue
  B(.795*i,0,.011,.144,1.874,.066,edge)
  B(0,.835*i,.01,1.673,.078,.04,metal)
 }
}

// Inside of a sealed door only. Keep the original clear opening, handle
// and scale. Dimensions in metres, relative to the inner pressure plate.
function trimHatch(x){
 const screw=(depth,y,z)=>axial(x-depth,y,z,()=>{
  C(0,0,0,.007,.003,metal,8)
  C(0,0,-.0018,.003,.001,dark,6)
 })
 for(const s of sides){
  // Laminated frame, compressible gasket, corner screws and hinge pins.
  B(x-.012,.222*s,1.44,.011,.023,.284,edge,.003,.002)
  B(x-.015,.208*s,1.44,.006,.006,.231,rubber)
  B(x-.012,0,1.44+.13*s,.011,.424,.023,edge,.003,.002)
  B(x-.015,0,1.44+.112*s,.006,.417,.005,rubber)
  B(x-.006,0,1.44+.167*s,.009,.50,.006,metal)
  for(const z of [1.322,1.558])screw(.018,.222*s,z)
  for(const z of [.525,1.014,1.605]){
   C(x-.021,.325*s,z,.009,.082,'989491',10,.002)
   for(const j of sides)C(x-.021,.325*s,z+j*.033,.012,.013,metal,10)
  }
  for(const z of [.596,1.248,1.715])screw(.013,.277*s,z)
  B(x-.007,.196*s,1.012,.013,.013,.259,edge,.003,.002)
  B(x-.007,0,1.012+.131*s,.013,.405,.012,edge,.003,.002)
  B(x-.007,0,1.227+s*.004,.009,.518,.007,s>0?metal:edge)
 }
 // The orange latch is fixed to a spindle, clear of the painted scale.
 axial(x-.016,.073,.947,()=>C(0,0,0,.024,.014,edge,16,.002))
 screw(.023,.073,.947)
 tilt([x-.023,0,.987],-.5,()=>{
  B(0,-.066,0,.014,.073,.042,'b77943',.005,.003)
  for(let j=0;j<5;j++)B(-.007,-.092+j*.013,0,.002,.004,.037,'e9ae42')
 })
}
export function hatch(open,near,h){
 const c=h.skin>=0?h.kind==='lock'?dark:'8a949d':h.kind==='lock'?orange:sea,hoop=h.kind!=='pod'
 const grip=h.skin>=0?'bc8260':orange
 // The cloth is cut around a rectangular coaming. Fill the remaining
 // annulus of a tunnel end with two accurately curved cheeks.
 for(const i of sides){
  if(hoop){
   const n=near?14:6,arc=Math.acos(.378/.91)
   const profile=x=>Array.from({length:2*n+1},(_,j)=>{
    const a=(j/n-1)*arc
    return [x,i*.91*Math.cos(a),1.1+i*.91*Math.sin(a)]
   })
   loft([profile(.831),profile(.981)],edge)
  }else{
   B(.92,i*.426,1.1,.13,.065,1.698,edge,.008)
   B(.982,i*.424,1.1,.021,.051,1.597,metal,.007)
   for(const d of sides)B(.925,d*.416,1.1+.788*i,.135,.097,.122,edge,.01)
   if(near){
    B(.98,0,1.1+.81*i,.03,.816,.074,metal)
    for(let j=0;j<8;j++)axial(.995,.425*i,.444+j*.182,()=>C(0,0,0,.011,.007,dark,6))
   }
  }
  B(.894,.397*i,1.1,.201,.061,1.527,c)
  B(.892,0,1.1+.773*i,.2,.786,.049,edge)
  B(.786,.394*i,1.1,.026,.035,1.532,h.skin>=0?metal:ochre)
  for(const s of sides)B(.906,.203*s,1.1+.797*i,.137,.399,.084,edge)
  if(hoop)B(.91,0,1.1+.869*i,.142,.35,.102,edge)
 }
 if(!open){
  B(.924,0,1.1,.055,.746,1.52,dark,.017)
  for(const s of sides){
   B(.924+.037*s,0,1.1,.036,.701,1.457,h.skin>=0?'d4d6d6':chalk,.012)
   if(near||h.skin===1){
    const x=.924+.055*s
    B(x,0,1.44,.018,.501,.304,c)
    B(x+s*.012,0,1.44,.012,.418,.22,dark)
    B(x+s*.014,0,1.44,.012,.324,.158,h.skin>=0?'112333':'203b4a')
    if(!near){
     B(x,0,1.012,.018,.367,.247,dark)
     tilt([x+s*.016,0,.987],s*.5,()=>B(0,0,0,.008,.193,.034,grip))
     B(x,0,.697,.018,.321,.107,edge)
     continue
    }
    if(s<0&&h.interior)trimHatch(x)
    for(const i of sides){
     B(x+s*.006,.277*i,1.143,.012,.026,1.21,'a8adaf')
     for(const z of [.525,1.014,1.605]){
      B(x,.325*i,z,.034,.066,.106,edge,.008)
      B(x+s*.018,.325*i,z,.004,.035,.067,metal)
     }
    }
    for(let j=0;j<5;j++)B(x+s*.009,0,.651+j*.023,.019,.323,.012,edge)
    B(x,0,.582,.009,.548,.032,h.skin>=0?edge:ochre)
    // A fixed pressure-scale motif with a slanted latch handle. No
    // closed roundel, crossing bar, light source or simulated reading.
    B(x,0,1.012,.018,.367,.247,dark,.026)
    for(let j=-2;j<=2;j++){
     B(x+s*.01,s*.061*j,1.075-.008*j*j,.004,.021,j%2?.026:.048,j===2?ochre:light)
    }
    B(x+s*.012,-s*.073,.947,.009,.063,.064,metal,.004)
    tilt([x+s*.016,0,.987],s*.5,()=>B(0,0,0,.008,.193,.034,h.skin>=0?grip:ochre,.003))
   }
  }
 }
 if(!near)return
 if(hoop)axial(.99,0,1.1,()=>{
  ring(.914,.037,-.033,.031,metal)
  ring(.911,.029,-.066,.034,rubber)
  for(let i=0;i<16;i++)group([0,0,0],pi*i/8,()=>C(.888,0,-.003,.012,.015,dark,6))
 })
 for(const s of sides){
  // Handholds and lock dogs sit outside the clear aperture.
  for(const z of [.565,1.555]){
   R([.706,.493*s,z-.121],[.706,.493*s,z+.121],.014,grip,8)
   for(const j of sides)R([.706,.493*s,z+.121*j],[.848,.493*s,z+.121*j],.015,metal,8)
  }
  for(let j=0;j<6;j++)B(.773,.398*s,.478+j*.247,.021,.05,.063,dark)
 }
 // A passive, painted latch indicator. No fictional source of cabin light.
 B(.738,0,1.879,.084,.496,.067,dark)
 B(.694,0,1.879,.011,.347,.035,open?'6fcdc0':grip)
}

function flooring(width,length,near){
 B(0,0,.292,length,width,.07,edge)
 if(!near)return
 const n=Math.round(length/.25)
 for(let i=0;i<n;i++){
  const x=length*((i+.5)/n-.5)
  B(x,0,.33,length/n-.004,width-.016,.012,'89949b',.016)
  for(const s of sides){
   B(x,(width/2-.07)*s,.338,length/n-.008,.023,.005,ochre)
   C(x,(width/2-.17)*s,.337,.013,.004,dark,6)
  }
 }
}

export function pressureWindow(glass){
 if(glass)return arc(.945,1.139,1.658,.61,.96,'417aaa')
 for(const z of [1.128,1.668])arc(.963,z-.035,z+.035,.56,1.01,edge)
 for(const a of [.584,.983])strap(a,.946,.59,.052,1.4,edge)
}

// A fabric sector between successive docking planes. At a glazed corner
// cut the same opening out of both the inner liner and outer cloth.
function podSector(i,h,open,near,glass){
 const a=.427,b=pi/2-a,window=h.window&&i===0
 if(glass){
  if(window)pressureWindow(true)
  return
 }
 const rigid=h.shell==='iron'||h.shell==='glass'
 const colour=h.shell==='iron'?'8a949d':'b9a894'
 for(const [r,c] of rigid?[[.949,colour],[.93,h.shell==='iron'?'778894':'cabc9c']]:[[.93,chalk]]){
  if(window){
   arc(r,.072,1.139,a,b,c);arc(r,1.658,2.383,a,b,c)
   arc(r,1.139,1.658,a,.61,c);arc(r,1.139,1.658,.96,b,c)
  }else arc(r,.072,2.383,a,b,c)
  arc(r,1.87,2.383,-a,a,c)
  arc(r,.072,.331,-a,a,c)
 }
 if(!rigid){
  const wrap=(lo,hi,start,end)=>quilt(lo,hi,start,end,near,h.skin>=0?(Number(h.id)||0)+i*1.6:undefined)
  if(window){
   wrap(.072,1.139,a,b);wrap(1.658,2.383,a,b)
   wrap(1.139,1.658,a,.61);wrap(1.139,1.658,.96,b)
  }else wrap(.072,2.383,a,b)
  wrap(1.87,2.383,-a,a)
  wrap(.072,.331,-a,a)
 }
 if(window)pressureWindow(false)
 hatch(open,near,h)
 if(!near)return
 for(const a of [.467,b-.04]){
  strap(a,rigid?.94:.976,2.208,.056,1.211,rigid||h.skin>=0?edge:'7b6651')
  if(!rigid)strap(a,.987,2.208,.032,1.211,h.skin>=0?'c2c4c2':'cab790')
  strap(a,.954,.115,.062,2.219,h.skin>=0?metal:orange)
 }
 group([0,0,0],pi/4,()=>{
  if(!i&&['store','shop'].includes(h.use))return
  // Service bay with an inlet grille, strain reliefs and a valve.
  B(.853,0,.679,.177,.409,.718,dark,.046)
  B(.746,0,.693,.05,.388,.613,chalk,.019)
  B(.718,0,.791,.018,.329,.296,sea)
  for(let j=0;j<7;j++)B(.701,0,.448+j*.027,.015,.272,.015,edge)
  for(const s of sides)B(.703,.089*s,.792,.016,.12,.192,edge)
  if(!window){
   B(.879,0,1.402,.079,.383,.698,edge,.013)
   B(.83,0,1.402,.04,.335,.606,light,.013)
   B(.808,0,1.465,.012,.291,.309,dark)
   if(h.interior)for(const s of sides){
    B(.802,.151*s,1.465,.012,.012,.328,metal,.003,.002)
    B(.802,0,1.465+.16*s,.012,.29,.011,metal,.003,.002)
    for(const z of [1.185,1.651])axial(.809,.145*s,z,()=>C(0,0,0,.008,.006,edge,6))
    B(.8,.087*s,1.217,.021,.064,.082,rubber,.006,.003)
    for(const z of [1.092,1.594,1.991]){
     B(.838,.237*s,z,.086,.044,.024,edge,.007)
     C(.811,.237*s,z,.022,.029,metal,12,.003)
    }
   }
   for(let j=0;j<4;j++)B(.798,.016,1.384+j*.052,.013,.167+.045*(j%2),.018,'91c5c4')
   for(let j=0;j<3;j++)B(.794,(j-1)*.087,1.218,.028,.047,.063,j===i%3?orange:metal)
  }
  for(const s of sides)R([.811,.237*s,.745],[.811,.237*s,2.149],.017,s===1?ochre:metal,8)
 })
 if(rigid){
  for(const z of [.618,1.093,1.717])arc(.951,z,z+.014,a,b,h.shell==='iron'?'b77943':dark)
 }else if(!window){
  strap(pi/4,.984,2.067,.074,1.269,h.skin>=0?edge:'7b6651')
  strap(pi/4,.99,2.067,.041,1.269,h.skin>=0?'c2c4c2':'cab790')
 }
}

function pod(h,open,near,glass){
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>podSector(i,h,open[(i+h.rot)%4],near,glass))
 if(glass)return
 C(0,0,.093,.956,.143,edge,40,.023)
 C(0,0,.281,.944,.091,dark,40)
 flooring(.782,1.996,near)
 for(const s of sides)B(0,.694*s,.311,.762,.612,.045,'89949b')
 fitOut(h)
 if(h.shell==='iron'||h.shell==='glass')rigidCrown(h,near||h.skin===1&&!below(h))
 else clothCrown(near,h.skin>=0?Number(h.id)||0:undefined)
 if(!near)return
 ring(.968,.024,.184,.097,h.skin>=0?edge:ochre,40)
 ring(.965,.024,.143,.045,metal,40)
 C(0,0,2.721,.361,.081,edge,32)
 ring(.349,.065,2.655,.03,light)
 ring(.674,.035,2.585,.129,edge)
 ring(.679,.025,2.554,.038,h.skin>=0?metal:ochre)
}

function tube(h,open,near){
 const lock=h.kind==='lock'
 const skin=h.skin>=0
 axial(0,0,1.1,()=>{
  const n=near?32:16
  for(let j=0;j<8;j++){
   const x=(j-4)*.232
   const profile=lock||h.shell?[[x,.916],[x+.232,.916]]:
    [[x,.874],[x+.037,.915],[x+.049,.909],[x+.125,.945],[x+.189,.915],[x+.232,.874]]
   const shade=lock?(skin&&j%3===0?'8a949d':metal):h.shell==='iron'?'8a949d':h.shell==='glass'?'b9a894':
    skin?j%3===0?'c2c4c2':'dcdcd8':light
   if(h.window&&(j===3||j===4)){
    // Local +V is up in the transverse section of an axial cylinder.
    lathe(profile,shade,n,1.08,2*pi-.46)
    for(const a of [.615,1.056])lathe(profile,edge,2,a,.036)
   }else lathe(profile,shade,n)
   ring(.925,.062,x-.022,.044,skin?edge:lock?orange:h.shell?edge:'7b6651',n)
   if(near)ring(.869,.046,x-.011,.022,skin?metal:ochre,n)
   if(skin&&lock&&near&&j%2===1){
    ring(.947,.031,x-.012,.024,metal,n)
    for(let k=0;k<8;k++)group([0,0,0],k*pi/4,()=>B(.946,0,x,.023,.057,.056,edge,.006))
   }
  }
  for(const i of sides)ring(.936,.061,.901*i-.042,.084,metal,n)
 })
 for(let i=0;i<=2;i+=2)group([0,0,0],i*pi/2,()=>hatch(open[(i+h.rot)%4],near,h))
 for(const i of sides){
  B(.579*i,0,.112,.11,1.266,.222,edge)
  B(0,.909*i,1.101,1.86,.058,.093,skin?edge:lock?orange:sea)
  if(near){
   R([-.83,.719*i,1.418],[.83,.719*i,1.418],.018,skin?metal:ochre,8)
   if(skin){
    // A double rail identifies the lock. Clips transmit the loads at
    // the reinforced hoops, outside the pressurised tube.
    for(const z of lock?[1.052,1.155]:[1.101]){
     R([-.802,.979*i,z],[.802,.979*i,z],.014,metal,8)
     for(const x of [-.69,0,.69])R([x,.924*i,z],[x,.979*i,z],.022,edge,8)
     for(const x of [-.451,.451])R([x-.115,.979*i,z],[x+.115,.979*i,z],.017,'bc8260',8)
    }
   }
   R([-.86,.666*i,.642],[.86,.666*i,.642],.022,metal,8)
   B(0,.238*i,1.891,1.519,.081,.066,edge)
   B(0,.238*i,1.854,1.462,.066,.011,chalk)
  }
 }
 flooring(.781,1.998,near)
}

export function drawHabitat(h,open,near,glass=false){
 const fraction=h.inflate??1
 if(glass&&(!h.window||!fraction))return
 if(!glass&&below(h))group([h.x,h.y,h.z],0,()=>surfaceFit(h,near))
 if(shaft(h)){
  if(!glass)group([h.x,h.y,h.z],h.face*pi/2,()=>drawShaft(h,open,near,hatch))
  return
 }
 group([h.x,h.y,h.z],h.rot*pi/2,()=>{
  if(fraction<=0){foldedPod(near);return}
  if(h.kind==='pod')pod(h,open,near,glass)
  else if(glass)axial(0,0,1.1,()=>arc(.911,-.232,.232,.623,1.08,'417aaa'))
  else tube(h,open,near)
  if(!glass&&h.hole){
   // Damage marker on the outside of the maintenance collar.
   const z=h.kind==='pod'?2.794:2.014
   C(0,0,z+.005,.091,.014,dark,10)
   C(0,0,z+.013,.063,.01,orange,9)
   C(0,0,z+.022,.049,.011,rubber,7)
  }
 })
}
