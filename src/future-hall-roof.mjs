import {box as B,cyl as C,rod as R,group,loft} from './mesh.mjs'
import {drain} from './future-bond.mjs'

const {cos,sin,PI,sqrt}=Math
const beam='5a5a57',lip='817f78',casework='807e78',iron='353735',duct='97958f'
const ladderAxis=.52,serviceRise=12.25

// A ring on the horizontal spring plane supports the crown plant.
export function hallRoof({length,radius:r,wall:w}){
 const centre=[0,r-length/2,w]
 for(const longitude of [-1.01,1.13])
  group([0,centre[1],0],longitude,()=>drain({radius:r,wall:w}))
 const point=(a,r,x=0)=>[x,-r*cos(a),r*sin(a)]
 // Bent access ladder with intermediate brackets and two projecting
 // side rails up to the removable crown panels.
 group(centre,ladderAxis,()=>{
  for(const x of [-.392,.392]){
   const line=a=>point(a,r+.51,x)
   R([x,-r-.51,-w],line(0),.062,iron,6)
   for(let j=0;j<23;j++){
    const angle=j*.064
    R(line(angle),line(angle+.064),.063,iron,6)
    if(j%2===0)R(point(angle,r-.08,x),line(angle),.061,beam,6)
   }
  }
  for(let j=1;j<24;j++)B(0,-r-.51,-w+w*j/24,.842,.081,.073,beam)
  for(let j=0;j<103;j++){
   const a=j*.0142
   R(point(a,r+.518,-.386),point(a,r+.518,.386),.041,j%5?lip:iron,5)
  }
 })
 const floor=sqrt(r*r-serviceRise*serviceRise),step=2.15/(floor+1.1)
 for(let j=-9;j<10;j++)group([0,centre[1],w+serviceRise],(j+.5)*step,()=>{
  B(0,-floor-.71,-.053,2.166,1.54,.134,beam)
  B(0,-floor-1.415,.091,2.215,.092,.245,iron)
  R([0,-floor-1.29,-.124],[0,-floor-.45,-1.619],.072,beam,5)
  C(-1.09,-floor-1.349,.521,.05,1.162,beam,6)
  for(const h of [.543,1.069])B(0,-floor-1.349,h,2.214,.077,.084,lip)
 })
 group(centre,0,()=>{
  C(0,0,r-.106,3.89,.65,beam,32)
  B(0,0,r+.269,8.8,6.65,.27,iron)
  for(const [x,y,width,height] of [[-2.45,-.51,2.86,2.87],[1.09,.916,3.53,1.89],[3.338,-.832,1.181,1.35]]){
   B(x,y,r+.37+height/2,width,3.47,height,casework,.072)
   B(x,y,r+.436+height,width+.237,3.63,.161,beam,.07)
   B(x,y-1.744,r+.404+height/2,width-.432,.131,height*.69,iron)
   for(let k=.188;k<height*.69;k+=.278)B(x,y-1.85,r+.404+.155*height+k,width-.412,.247,.068,lip)
  }
  for(const x of [-1.03,.061,1.126]){
   C(x,-2.494,r+.927,.178,1.136,duct,10)
   R([x,-2.494,r+1.454],[x,-.712,r+1.454],.192,duct,8)
  }
  for(let i=-3;i<=3;i++)C(i*1.42,-3.16,r+.962,.049,1.118,lip,6)
  for(const h of [.944,1.519])B(0,-3.16,r+h,8.606,.095,.082,lip)
 })
}
