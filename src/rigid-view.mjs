import {box as B,cyl as C,rod as R,group,along,lathe} from './mesh.mjs'

const pi=Math.PI,tau=2*pi,steel='8a949d',edge='586574',rim='bdc4c8',dark='242d38',heat='b77943'
const hoop=(r,w,z,h,c)=>lathe([[z,r-w],[z,r],[z+h,r],[z+h,r-w],[z,r-w]],c,48)

export function rigidCrown(h,near){
 const iron=h.shell==='iron',colour=iron?steel:'b9a894'
 const profile=[[2.281,.951],[2.393,.952],[2.47,.939],[2.564,.86],[2.648,.706],[2.71,.475],[2.741,.232],[2.745,0]]
 for(let i=0;i<12;i++){
  lathe(profile,i%2?colour:iron?'989491':'cabc9c',4,i*pi/6,pi/6)
  if(near){
   const rib=profile.slice(1,-1).map(([z,r])=>[z+.006,r+.006])
   lathe(rib,iron?heat:dark,2,i*pi/6-.019,.038)
   if(iron)lathe(rib.map(([z,r])=>[z+.003,r+.003]),rim,2,i*pi/6-.006,.012)
  }
 }
 if(iron){
  hoop(.957,.014,2.362,.054,heat)
  hoop(.963,.014,2.382,.013,rim)
 }
 for(const z of [.204,2.233]){
  hoop(.976,.057,z,.069,edge)
  hoop(.984,.016,z+.044,.014,rim)
 }
 C(0,0,2.74,.246,.054,edge,32,.009)
 C(0,0,2.77,.197,.021,rim,32)
 if(!near)return
 for(let i=0;i<4;i++)group([0,0,0],pi/4+i*pi/2,()=>{
  for(const s of [-1,1]){
   B(.914,.163*s,1.242,.067,.043,2.047,edge)
   B(.955,.163*s,1.242,.018,.06,2.047,rim)
  }
 })
 // The mechanical dial is fixed to the outside of the manifold. Its
 // passive witness flag follows the outcome of the player's proof test.
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  B(.933,0,2.109,.092,.381,.231,edge,.017)
  B(.98,.118,2.114,.016,.089,.155,h.proof>0?'de511b':h.proven?'529985':dark)
  if(i===0)along([.959,-.048,2.109],[1,-.048,2.109],()=>{
   C(0,0,.011,.099,.039,dark,24)
   C(0,0,.031,.087,.006,'f2f0e6',24)
   for(let j=0;j<=12;j++)group([0,0,0],pi*(1.25-j/8),()=>B(.071,0,.035,.016,.004,.002,dark))
   group([0,0,0],pi*(1.25-1.5*(h.dial||0)/16),()=>B(.027,0,.038,.092,.008,.003,'de511b'))
   C(0,0,.039,.012,.005,dark,10)
  })
 })
}

// A portable rotary fixture clamps to the central plate. No free-standing
// torch and no visible beam in vacuum. The work spot alone glows.
export function weldHead(){
 C(0,0,2.825,.194,.109,dark,24,.015)
 C(0,0,2.927,.143,.138,edge,16)
 C(0,0,3.005,.159,.048,'e8aa42',16)
 B(.403,0,2.977,1.109,.142,.109,'de511b',.027,.009)
 for(const s of [-1,1]){
  R([0,.072*s,3.046],[.814,.072*s,3.046],.019,rim,8)
  R([.132,.052*s,2.818],[.764,.052*s,2.933],.024,rim,8)
 }
 const x=.856
 B(x,0,2.828,.151,.179,.271,edge,.016)
 for(let i=0;i<5;i++)B(x,0,2.744+i*.041,.175,.192,.023,rim,.01)
 C(x,0,2.682,.068,.08,'de511b',16,.012)
 along([x,0,2.657],[x,0,2.564],()=>lathe([[0,.039],[.029,.041],[.047,.021],[.064,.017]],heat,16))
}

// A straight guide uses the same gun carriage for the lock liner.
export function weldCart(){
 B(0,0,.959,.231,.162,.034,edge,.013)
 B(0,0,.985,.162,.145,.018,'de511b',.018)
 for(const s of [-1,1])B(.107*s,0,.945,.037,.081,.059,rim)
 C(0,0,.938,.041,.037,heat,16)
}

export const weldAngle=q=>tau*q
