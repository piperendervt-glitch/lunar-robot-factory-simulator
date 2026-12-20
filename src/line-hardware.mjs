// Models in metres, local +X along the line. The running tread of the
// wheel touches the polished rail head. The pulley turns on the same
// lateral axis. Both bins and their hinges are fixed to their underframes.
import {box as B,cyl as C,rod as R,group,tilt,lathe} from './mesh.mjs'

const sides=[-1,1],pi=Math.PI
export const railHeight=.122
const iron='586574',bright='c3c5c1',alu='bdc4c8',ceramic='b4a79a',paint='f2f0e6',blue='377c94',
 orange='de511b',gold='edb84d',coil='b77943',black='111922',dark='242d38'
const hub=(x,y,z,r,w,col,n=16)=>tilt([x,y,z],pi/2,()=>C(0,0,0,r,w,col,n,.002))

export function sleeper(left,right,near){
 const depth=.055+Math.max(.018,-left,-right)
 B(0,0,.055-depth/2,.145,1.06,depth,ceramic,near?.02:0)
 if(!near)return
 for(const side of sides){
  B(0,.4*side,.059,.135,.155,.008,iron,.011)
  for(const k of sides){
   const y=.4*side+.053*k
   B(0,y,.073,.058,.042,.014,'989491',.004)
   C(0,y,.085,.012,.016,iron,6)
  }
 }
}

export function wheel(){
 for(const d of sides){
  tilt([0,.4*d,0],-d*pi/2,()=>{
   lathe([[-.034,0],[-.034,.094],[-.031,.1],[-.02,.1],[-.019,.09],[.021,.09],
    [.024,.086],[.024,.078],[.016,.069],[.016,0]],bright,24)
   C(0,0,.025,.047,.021,iron,16,.002)
   C(0,0,.037,.024,.006,gold,12)
   for(let i=0;i<5;i++){
    const t=2*pi*i/5
    C(.058*Math.sin(t),.058*Math.cos(t),.017,.009,.005,dark,8)
   }
  })
 }
 hub(0,0,0,.025,.81,iron)
}

export function car(rope){
 B(0,0,.198,.89,.71,.061,dark,.018,.005)
 if(!rope){
  for(const d of sides){
   const x=d*.283
   B(0,d*.32,.135,.86,.046,.081,iron,.013)
   B(x,d*.32,.104,.138,.085,.125,'989491',.016)
   hub(x,0,.105,.073,.318,iron)
   for(let i=-4;i<=4;i++)hub(x,.03*i,.105,.077,.011,alu)
   hub(x,.159,.105,.074,.022,orange)
   hub(x,-.159,.105,.074,.022,blue)
   B(d*.454,0,.159,.094,.58,.059,iron,.014)
   B(d*.503,0,.159,.008,.41,.05,orange)
  }
  B(0,0,.11,.25,.54,.11,alu,.016)
 }else{
  // The suspension forks sit clear of the bin opening.
  for(const d of sides)for(const k of sides)
   R([d*.345,k*.338,.239],[d*.052,k*.046,1.153],.015,alu)
  for(const d of sides)B(0,.044*d,1.15,.256,.023,.162,iron,.011)
  hub(0,0,1.185,.057,.065,gold)
  hub(0,0,1.185,.026,.122,alu)
 }
 B(0,0,.242,.821,.649,.026,iron,.009)
 for(const d of sides){
  const y=d*.326
  B(0,y,.361,.842,.021,.25,paint)
  B(0,y,.334,.84,.024,.07,orange)
  B(0,y,.465,.886,.049,.041,gold,.014,.006)
  B(d*.409,0,.361,.024,.633,.253,iron)
  B(d*.421,0,.465,.045,.622,.041,gold)
  for(const x of [-.392,-.195,0,.195,.392]){
   B(x,y*1.045,.348,.027,.024,.218,alu)
   for(const z of [.27,.421])hub(x,d*.355,z,.008,.008,iron,6)
  }
  for(const k of sides){
   B(d*.428,k*.19,.357,.019,.166,.155,paint,.012)
   B(d*.444,k*.19,.355,.013,.113,.082,blue)
   for(let i=-1;i<=1;i++)B(d*.452,k*.19+.033*i,.355,.008,.012,.063,dark)
  }
 }
}

export function ropeMast(dz,end,near){
 // Offset mast and cantilever let the hanger pass the support.
 const y=-.63
 C(0,y,dz+.013,.191,.05,ceramic,8)
 B(0,y,(3.91+dz)/2,.112,.123,3.91-dz,iron)
 B(0,-.326,3.87,.119,.75,.092,alu)
 R([0,y,3.29],[0,-.08,3.84],.032,iron,8)
 hub(0,0,3.92,.072,.096,'989491')
 if(near){
  for(let i=0;i<4;i++)B(0,y,.29+dz+i*.84,.124,.135,.067,i?alu:orange)
  hub(0,0,3.92,.041,.132,gold)
  for(const d of sides)R([0,y,.32+dz],[.31*d,y,dz],.02,iron)
  for(const d of sides)hub(0,.051*d,3.92,.082,.009,alu)
 }
 if(end){
  B(0,y,.476+dz,.463,.43,.74,paint,.041,.016)
  B(0,y,.67+dz,.482,.444,.126,blue,.034)
  hub(0,y+.25,.456+dz,.19,.169,iron)
  hub(0,y+.344,.456+dz,.161,.036,gold)
  C(0,y+.15,(3.88+dz+.61)/2,.029,3.27-dz,alu)
  hub(0,y+.116,3.893,.101,.176,iron)
 }
}

export function pipeJoint(kind,r,buried,near,terminal,joint,pitch){
 const color=kind==='oxygen'?blue:kind==='hydrogen'?gold:'269d9a'
 const z=.155
 B(0,0,.037,.133,.263,.105,ceramic,.009)
 B(0,0,.114,.086,.158,.062,iron,.006)
 if(buried){
  C(0,0,.089,.036,.18,iron)
  C(0,0,z,.061,.054,alu)
 }else{
  group([0,0,z],pi/2,()=>tilt([0,0,0],-pitch,()=>{
   const band=(x,f,w,c)=>R([0,x-w/2,0],[0,x+w/2,0],f,c,near?16:6)
   band(0,r+.013,.083,iron)
   if(!joint)return
   for(const d of sides){
    band(d*.026,r+.023,.017,alu)
    band(d*.094,r+.002,.035,color)
   }
   if(near)for(let i=0;i<8;i++){
    const a=i*pi/4,y=Math.cos(a)*(r+.014),h=Math.sin(a)*(r+.014)
    R([y,-.039,h],[y,.039,h],.004,iron,6)
   }
  }))
 }
 if(!terminal)return
 C(0,0,.223,.028,.112,iron)
 C(0,0,.257,.058,.038,alu)
 C(0,0,.303,.014,.068,iron)
 C(0,0,.342,.081,.014,color,16,.003)
 B(0,0,.357,.119,.025,.013,paint,.004)
}

function insulator(y,z,near){
 C(0,y,z-.07,.021,.144,ceramic,8)
 if(near)for(let j=0;j<4;j++)C(0,y,z-.023-j*.027,.041,.009,'e1d6c2',12)
 C(0,y,z,.022,.018,'989491',8)
}
export function gridMast(overhead,near){
 const z=overhead?3:.15
 if(overhead){
  B(0,0,1.416,.09,.09,2.855,iron)
  C(0,0,.018,.157,.068,ceramic,8)
  B(0,0,2.835,.079,.599,.054,alu)
  if(near){
   for(const d of sides)R([0,0,2.519],[0,d*.207,2.819],.015,iron,8)
   for(const h of [.25,.4,2.23,2.37])B(0,0,h,.093,.093,.068,h<.35||h>2.3?paint:orange)
  }
 }
 for(const d of sides)insulator(.225*d,z,near)
}

export function gridEnd(l,sender,base){
 const {ac,overhead,protect}=l.options,g=l.grid
 if(!ac&&!sender)return
 const h=overhead?3:.15,burned=sender&&g.burned
 const y=.535
 group([0,y,base],0,()=>{
  B(0,0,.026,.81,.59,.11,ceramic,.012)
  B(0,0,.129,.68,.5,.094,iron,.028,.007)
  B(0,0,.361,.64,.42,.39,burned?black:alu,.025,.006)
  B(0,0,.559,.692,.447,.045,dark,.013)
  if(ac){
   // Laminated core, paired windings on ceramic spools and cooling fins.
   B(0,0,.711,.533,.088,.28,iron)
   for(let j=-6;j<=6;j++)B(0,0,.859+.0032*j,.546,.11,.0016,'989491')
   for(const d of sides){
    const x=.167*d
    C(x,0,.719,.108,.269,ceramic)
    for(let i=0;i<11;i++)C(x,0,.611+.021*i,.116,.017,burned?dark:coil,20)
   }
   for(const d of sides)for(let j=-5;j<=5;j++)
    B(j*.055,d*.228,.353,.014,.129,.303,iron,.004)
  }
  if(sender){
   B(.35,0,.362,.058,.342,.315,burned?black:paint,.014)
   B(.387,0,.351,.028,.241,.207,dark)
   const open=burned||g.mode!=='connect'||g.relay&&!g.relay.closed
   B(.412,0,open?.313:.401,.035,.148,.055,burned?black:open?orange:'259876',.005)
   if(protect)for(let i=0;i<3;i++)
    B(.413,.05*(i-1),.485,.026,.039,.024,iron)
  }
 })
 for(const d of sides){
  const x=.164*d
  R([0,d*.225,h],[x,d*.225,h],.008,alu,6)
  R([x,d*.225,h],[x,y-.151,base+(ac?.719:.54)],.008,alu,6)
  R([x,y-.151,base+(ac?.719:.54)],[x,y,base+(ac?.719:.54)],.018,iron,6)
 }
}
