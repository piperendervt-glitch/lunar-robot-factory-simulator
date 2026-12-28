// Detail on existing service faces. Local -Y is out of the wall.
import {box as B,rod as R,group,sheet,tilt} from './mesh.mjs'
import {roomOptics,paneCd,cabin} from './future-task-lights.mjs'
const soot='292b2a',steel='8e8c83',rail='a87742',iron='484a49'
const sides=[-1,1]
const warm='ffbe84'
// Record radiance relative to the existing 1260 cd/m² observation
// batch. Use the same sRGB conversion as the packed vertex colours.
export function lampScale(spec){
 const linear=n=>(n/255)**2.17
 return paneCd(spec)/(1260*(.2126+.7152*linear(190)+.0722*linear(132)))
}

// Pairs of return flanges, a ladder with stand-offs and a removable
// access panel. Heights are measured from the walking surface.
export function ladderBay(width,h,run,reverse){
 const side=reverse?-1:1,x=(width/2-.42)*side
 const steps=Math.floor(h/.3)
 for(const s of sides){
  B(x+s*.335,-.39,(h+1.1)/2,.075,.097,h+1.1,steel)
  for(let i=1;i<=steps;i+=7)B(x+s*.335,-.22,.3*i,.084,.44,.091,iron)
 }
 for(let j=1;j<=steps;j++)B(x,-.397,.3*j,.675,.079,.051,j===steps?rail:steel)
 const u=-side*(width*.5-.23)
 B(u,-.16,h/2,.41,.35,h,iron)
 for(const s of sides)B(u+s*.175,-.34,h/2,.053,.18,h,steel)
 for(let j=0;j<h;j+=1.46)B(u,-.365,j+.21,.53,.16,.064,soot)
 for(let j=0;j<h-1;j+=3.21){
  B(0,-.06,.43+j,width,.16,.116,iron)
  B(0,-.15,.49+j,width,.038,.033,steel)
 }
 for(let j=0;j<h-2;j+=5.4){
  B(0,-.085,j+1.53,.84,.22,1.14,soot)
  B(0,-.212,j+1.53,.737,.074,1.044,run?iron:steel)
  for(const t of sides)B(.284,-.28,j+1.53+.32*t,.064,.093,.19,rail)
 }
 if(!run)return
 B(0,-.82,h-.095,width+.33,1.82,.19,iron)
 B(0,-1.71,h+.071,width+.35,.095,.142,steel)
 for(const s of [-1,0,1])B(s*width*.5,-1.69,h+.55,.061,.066,1.1,iron)
 for(const t of [.54,1.1])B(0,-1.69,h+t,width+.17,.072,.078,t>1?rail:steel)
}

// Narrow screens attached to the loading decks. Put the inspection
// position between the two vertical return pipes on their east faces.
export function screenFittings(x,y,z,height){
 const h=height-1.7
 group([x+.33,y,z+.7],Math.PI/2,()=>{
  ladderBay(2.83,h,false,false)
  for(const s of sides){
   const v=1.66*s
   R([v,-.53,.3],[v,-.53,h],.162,s>0?iron:steel,9)
   for(let j=.74;j<h;j+=3.3){
    B(v,-.31,j,.41,.77,.13,iron)
    R([v,-.53,j],[v,-.53,j+.24],.207,soot,8)
   }
  }
  for(let j=2;j<h;j+=5.4){
   B(-.07,-.48,j,.78,.77,.11,iron)
   B(-.07,-.865,j+.12,.81,.08,.17,rail)
  }
  // Turn the feeder around the leading edge of the baffle. A bolted
  // junction box on each landing has a deep, open-bottom sun hood.
  B(-3.39,-.19,h*.5,.93,.46,h,'232424')
  for(const k of [-3.7,-3.12])B(k,-.47,h*.5,.13,.26,h,iron)
  for(let j=.64;j<h-2.36;j+=4.71){
   const u=-3.16
   B(u,-.34,j+1.03,1.27,.84,1.87,soot)
   B(u,-.81,j+.81,1.02,.16,1.26,iron)
   B(u,-.94,j+.74,.68,.14,.81,'232423')
   B(u,-.77,j+2.04,1.56,1.64,.17,steel)
   B(u,-1.53,j+1.94,1.58,.11,.23,iron)
   for(const t of sides)B(u+t*.63,-1.16,j+1.54,.098,.91,.9,iron)
   R([u,-.75,j+.21],[u+1.57,-.75,j+.21],.113,steel,8)
   B(u+.29,-1.04,j+.83,.104,.082,.47,rail)
  }
 })
}
export function roofService(q){
 const {x,y,z,width:w,length:d,height:h}=q
 const u=x+w*.31,a=y-d*.5,top=z+h
 if(q.tier===2&&(q.hangar||h>45)){
  // Pipe offsets and a short aerial clamped to the frame. The split
  // return clears the removable cover, reachable between the uprights.
  group([x-.29*w,a+1.08,top],0,()=>{
   for(const s of sides){
    const v=s*.42,t=(x%3+1)*.23+1.71+s*.22
    R([-.86,v,-.06],[-.86,v,t],.19,steel,9)
    R([-.86,v,t],[1.97,v,t],.19,s<0?steel:iron,9)
    R([1.97,v,t],[1.97,v,0],.19,iron,9)
    R([-.58,v,t],[-.34,v,t],.29,soot,9)
    B(.78,v,.53,1.21,.64,1.11,iron)
   }
   const m=q.hangar?3.92:3.22
   B(-2.01,.49,.81,.46,.5,1.66,steel)
   R([-2.01,.49,1],[-2.01,.49,m],.073,steel,8)
   R([-2.01,.49,2.6],[-.86,.49,1.19],.069,iron,7)
   B(-2.01,.49,m-.77,1.16,.14,.16,steel)
   B(-2.49,.49,m-.41,.104,.11,1.14,iron)
  })
 }
 // Offset the hot and cold legs around the existing roof tray.
 group([u,a+2.97,top],0,()=>{
  for(const s of sides){
   const p=.38*s,v=1.19+s*.27
   R([0,p,-.14],[0,p,v],.215,iron,9)
   R([0,p,v],[-4.35,p,v],.215,s>0?iron:steel,9)
   R([-4.35,p,v],[-4.35,p,0],.215,iron,9)
   for(const l of [-.42,-3.89])R([l-.13,p,v],[l+.13,p,v],.299,soot,9)
  }
  for(const l of [-1,-3.36])B(l,0,.51,.22,1.37,1.12,iron)
  if(q.extra>=2||q.hangar){
   B(-.35,1.11,.48,.96,1.17,.97,iron)
   const reach=q.extra>=3?3.02:1.91
   R([-.35,1.11,.94],[-.35,1.11,reach],.055,steel,6)
   B(-.35,1.11,reach-.26,.81,.096,.094,iron)
   R([-.73,1.11,.95],[-.73,1.11,reach-.26],.046,iron,6)
  }
 })
 if(x!==561)return
 // Access to the upper furnace return. A platform and rail wrap
 // the east cheek. Stop short of the observation glazing.
 group([x+w/2,a+10.73,top-8.16],Math.PI/2,()=>ladderBay(2.92,8.16,true,true))
 for(const j of [0,1,2]){
  const v=top-2.3-j*.78,t=x+.5*w
  R([t-1.2,a-.66,v],[t+.81,a-.66,v],.185,j===1?steel:iron,9)
  R([t+.81,a-.66,v],[t+.81,a+9.46,v],.185,j===1?steel:iron,9)
  for(const b of [1.3,5,8])B(t+.46,a+b,v,.99,.18,.51,iron)
 }
 group([x+w/2+3.21,a+5.04,top-7.64],Math.PI/2,()=>{
  for(const s of sides)for(const v of [.14,6.74])B(s*1.38,1.55,v,.14,3.42,.19,iron)
  for(let i=0;i<4;i++){
   B(0,-.085,i*1.72+.8,3.19,.29,1.55,'222423')
   for(let j=0;j<3;j++)B(0,-.53,i*1.72+.4+.4*j,3.16,.92,.14,j===2?steel:soot)
  }
  for(const s of sides)B(s*1.6,-.33,3.46,.13,1.27,6.79,iron)
  for(const k of [1,5.68])B(0,-1.11,k,3.49,.12,.24,steel)
 })
}
export function serviceDeck(q){
 const {x,z,width:w,height:h}=q,a=q.y-q.length/2
 const s=x%4>1?1:-1,reach=1.65+(x%5)*1.13
 const spine=x+s*(w*.5-2.32)
 const access=h-8.64
 if(h>27){
  // Link the lift landings without extending across a service opening.
  group([spine,a-1.12*reach-.225,z+.38*h],0,()=>ladderBay(2.05,access-.38*h-3.4,true,s<0))
  for(let i=0;i<5;i++){
   const t=z+(i+.7)*h*.159
   B(spine,a-1.155*reach,t,4.26,1.12,.25,iron)
   for(const k of sides){
    const u=spine+1.77*k
    B(u,a-1.16*reach-.37,t+.45,.49,.23,.81,soot)
    B(u,a-1.16*reach-.51,t+.48,.39,.13,.55,k<0?steel:iron)
   }
  }
 }
 // Short welded runs on the sun-facing wall. The elbows enter the
 // top of the return gallery. The offsets leave room for clamps.
 const u=x+w/2
 if(x!==471&&x!==561&&x!==553)return
 for(let i=0;i<3;i++){
  const y=a+.53+i*.41,b=z+h*(.45+i*.07)
  R([u+.24,y,b],[u+.24,y,z+h+.55],.123,i===1?steel:iron,8)
  R([u+.24,y,z+h+.55],[u-1.4,y,z+h+.55],.123,i===1?steel:iron,8)
  R([u-1.4,y,z+h+.55],[u-1.4,y,z+h-.18],.123,iron,8)
  for(let v=b+.32;v<z+h;v+=4.7)B(u+.22,y,v,.62,.36,.145,soot)
 }
}

export function garageRoof(q){
 const {x,y,width:w,length:d}=q,z=q.z+q.height
 // Replacement sheet on an existing lap, with two narrower straps.
 const step=d/Math.ceil(d/2.8)
 if(x>650)for(const [i,j] of [[1,0],[2,0],[3,2],[1,2]]){
  group([x-w/2+3+i*6,y-d/2+(.5+j)*step,z+.067],0,()=>{
   B(0,0,0,5.91,step-.081,.075,i===2?'57595a':'756e60')
   for(const s of sides)B(2.85*s,0,.06,.16,step-.05,.059,steel)
   for(let k=0;k<6;k++){
    const span=.37+.29*Math.sin(k+j)
    B(k-2.5,step*.46-span*.47,.048,.97,span,.036,k%3?'635e53':'757065')
   }
  })
 }
 group([x+w/2-3-6*(x%2),y-d/2+1.5*step,z+.072],0,()=>{
  B(0,0,0,5.89,step-.078,.095,'4f575a')
  for(const s of sides)B(s*2.82,0,.068,.13,step,.05,steel)
  for(let j=0;j<4;j++)B(-2+j*1.21,step*.43,.064,.87+.1*j,.18+.07*j,.042,'6d675c')
 })
 group([x-w/2+1,y-d/2+.83,z],0,()=>{
  for(const s of sides){
   const t=1.35+s*.18,v=.25*s
   R([0,v,0],[0,v,t],.16,iron,9)
   R([0,v,t],[3.19,v,t],.16,s>0?iron:steel,9)
   R([3.19,v,t],[3.19,v,0],.16,iron,9)
   for(const u of [.47,2.87])R([u,v,t],[u+.14,v,t],.207,soot,9)
   B(1.6,v,.76,.14,.44,1.52,iron)
  }
  for(let i=0;i<4;i++)B(4.2+i*.32,-.51,.43,.12,.54,.91,steel)
  B(4.68,-.5,.43,1.24,.49,.8,soot)
 })
}

export function storeService(){
 // Reference is the pole of the small storage vault. Stand the trays
 // proud of the printed lips, returning to the existing cooler pipes.
 group([2.69,9.7,0],Math.PI/2,()=>ladderBay(2.26,4.88,false,true))
 for(const y of [4.18,6.39,11.77,14.1,19.32,25.94,30.9,34.44]){
  B(2.51,y,4.71,.7,.135,.38,iron)
  B(2.79,y,4.74,.26,.19,.58,steel)
  B(2.54,y,3.31,.45,.22,1.24,'625c51')
 }
 for(const i of [0,1]){
  const x=2.82,z=4.57+.31*i
  R([x,4,z],[x,34.59,z],.108,i===1?steel:iron,9)
  R([x,34.59,z],[x,34.59,2.44+i*.48],.108,iron,9)
  for(let j=0;j<6;j++)R([x,5+j*5,z],[x,5.16+j*5,z],.156,soot,9)
 }
 for(const y of [6.39,19.32,30.9])group([0,y,5.5],Math.PI/2,()=>{
  for(const j of [0,1,2,3])tilt([0,0,0],-j*Math.PI/12,()=>{
   B(0,-2.61,.34,.274,.17,.75,iron)
   B(0,-2.709,.34,.105,.063,.72,steel)
   if(j%3===0)B(0,-2.58,0,.39,.44,.23,soot)
  })
 })
 for(const y of [18.1,28.6]){
  R([1.91,y,7.02],[1.91,y,7.56],.169,iron,9)
  R([1.91,y,7.56],[1.21,y,7.56],.169,steel,9)
  R([1.21,y,7.56],[1.21,y,7.22],.169,iron,9)
  B(1.91,y,7.28,.45,.43,.155,soot)
 }
 // Skirt of sacrificial kick plates below the two return lines.
 for(let j=0;j<6;j++){
  const y=3.8+j*1.86
  B(2.535,y,.4,.252,1.834,.83,j%3?'625d54':'4f504e')
  B(2.67,y,.83,.094,1.84,.057,steel)
 }
}
export function occupied(plan,lit){
 function lens({w,h},door,blind){
  if(lit){
   const t=door?.115:.104
   sheet([[[-w/2,-t,-h/2],[w/2,-t,-h/2]],[[-w/2,-t,h/2],[w/2,-t,h/2]]],warm)
  }else{
   B(0,.14,0,w+.24,.46,h+.24,soot)
   B(0,-.126,h/2+.08,w+.29,.42,.077,steel)
   if(!door){
    B(0,-.082,-h/2-.06,w+.17,.18,.078,iron)
    B(-.12,-.125,0,.034,.064,h,iron)
    if(blind)B(0,-.15,(1-blind)*h*.5,w+.018,.062,blind*h,iron)
   }
  }
 }
 const blind=(i,q)=>[0,.12,.38,.04,0,.98,.12,.02,.25][(i+q.x)%9]
 for(const q of plan.homes||[]){
  if(q.building)continue
  // Tangent sleeves around the completed south cap, above the hatch.
  for(let i=0;i<6;i++)group([q.x,q.y-q.length/2+q.radius,q.z+6.14],(i-2.5)*.196,()=>{
   group([0,-q.radius-.21,0],0,()=>lens(roomOptics.window,false,blind(i,q)))
  })
  const y=q.y-q.length/2
  if(q.rover)group([q.x+2.48,y-1.095,q.z+3.83],Math.PI/2,()=>lens(roomOptics.entry,true))
  else group([q.x,y-5.59,q.z+4.14],0,()=>lens(roomOptics.entry,true))
 }
 for(const q of plan.terraces.filter(cabin)){
  const s=q.x%4>1?1:-1,service=q.z+q.height-Math.min(8.64,q.height*.39)
  const x=q.x-q.width*.13*s,a=q.y-q.length/2
  for(let i=0;i<6;i++)group([x+(i-2.5)*1.31,a-3.2,service+4.17],0,
   ()=>lens(roomOptics.window,false,blind(i,q)))
  // A door at the actual service platform below the control cabin.
  group([x,a-.33,service+.17],0,()=>{
   if(!lit){
    B(0,0,1,1.31,.76,2.12,soot)
    B(0,-.414,1,1.04,.093,2,steel)
    B(.4,-.49,.95,.067,.099,.48,rail)
   }
   group([0,-.39,2.26],0,()=>lens(roomOptics.entry,true))
  })
 }
}
