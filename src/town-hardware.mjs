// Reference geometry shared by the optics, the station and the inspection rig.
// Local +Z is up. At zero rotation the opening is south, a tube points east.
import {box as B,cyl as C,rod as R,group,along,tilt} from './mesh.mjs'
import {facing,skirt,cladding,roof,bracket} from './building-finish.mjs'

const pi=Math.PI,sides=[-1,1],edge='586574',metal='bdc4c8',dark='242d38',
 ochre='e9ae42',orange='dc602c'
const colours={ceramic:'af9d8e',iron:'989491',fiber:'d7bb84',glass:'578e9e'}
const girder=(a,b,width,depth,color)=>along(a,b,h=>B(0,0,h/2,width,depth,h,color))

function pad(p,near,skin){
 const bottom=Math.min(-.10,(p.bottom??p.z-.15)-p.z)
 const pile=p.kind==='pile'
 if(!pile)B(0,0,-.034,1.992,1.992,.05,edge)
 if(!near&&!pile){B(0,0,bottom/2,1.7,1.7,-bottom,'8f8179');return}
 for(const x of sides)for(const y of sides){
  const index=(y===-1?x===-1?0:1:x===1?2:3)
  const toe=p.feet?Math.min(p.feet[(index+(p.rot||0))%4]-p.z,-.1):bottom
  const h=-toe-.05,d=pile?.917:.824
  const sink=skin>0?.064:.0355
  B(x*d,y*d,toe+(.0195-sink)/2,pile?.155:.34,pile?.155:.34,sink+.0195,skin>=0?'858584':'a49183',.03)
  if(skin===2)skirt(x*d,y*d,toe,pile?.082:.18)
  C(x*d,y*d,toe+h/2,pile?.065:.11,h,metal,8)
  C(x*d,y*d,-.07,pile?.078:.13,.033,skin>=0?edge:ochre,6)
 }
 for(const i of sides){
  B(0,i*.917,-.055,1.94,.085,.069,metal)
  B(i*.917,0,-.056,.085,1.94,.069,metal)
 }
}

function decking(p,col,near){
 const hole=p.hole
 if(!near&&!hole){B(0,0,-.03,1.996,1.996,.06,col);return}
 group([0,0,0],0,()=>{
  const width=hole?.22:.993
  if(hole){
   B(0,p.level===1?.806:-.806,-.032,1.56,.386,.059,col)
   B(0,p.level===1?.628:-.628,.002,1.56,.03,.005,ochre)
   if(p.level===2)B(-.381,.19,-.032,.748,1.607,.059,col)
  }
  for(const s of sides){
   const x=s*(.998-width/2)
   B(x,0,-.03,width,1.997,.056,dark)
   for(let i=0;i<4;i++){
    const y=i*.5-.75
    B(x,y,-.011,width-.009,.49,.022,col,.019,.003)
    if(near)for(const d of sides)C(x+d*(width/2-.068),y+.177,0,.016,.003,edge,6)
   }
   if(hole)B(s*.785,0,.002,.034,1.99,.004,ochre)
  }
 })
}

function crane(near,ballast){
 // Four straight chords with alternating diagonal webs. Tip sheave at 4 m.
 const yellow='d49034',grey='616873'
 B(0,0,.1,1.76,1.76,.2,colours.ceramic,.18)
 B(0,0,.29,1.32,1.32,.18,grey,.07)
 if(ballast)B(0,.8,.278,.3,.3,.152,'c2c4c2',.008)
 const pitch=(11.095-.62)/12
 for(let j=0;j<4;j++)group([0,0,0],pi*j/2,()=>{
  B(.32,.32,5.73,.086,.086,10.74,yellow)
  for(let i=0;i<12;i++){
   const x=(i%2?.32:-.32)
   girder([x,.32,i*pitch+.639],[-x,.32,(i+1)*pitch+.601],.047,.047,near?ochre:yellow)
   if(near)B(0,.32,i*pitch+.644,.64,.047,.047,grey)
  }
 })
 C(0,0,11.19,.57,.19,grey,16)
}

export function boom(){
 const yellow='d49034',grey='616873'
 B(0,0,11.33,1.43,1,.135,ochre)
 B(-1,0,11.31,.89,.96,.74,grey,.05,.04)
 for(const side of sides){
  B(1.3,side*.244,11.46,5.32,.057,.076,yellow)
  B(1.3,side*.244,11.89,5.32,.057,.063,yellow)
  for(let i=0;i<13;i++){
   const x=i*.4-1.28
   girder([x,side*.244,11.46],[x+.2,side*.244,11.89],.04,.04,ochre)
   girder([x+.2,side*.244,11.89],[x+.4,side*.244,11.46],.04,.04,ochre)
  }
 }
}
export function sheave(){B(0,0,0,.35,.62,.35,'616873',.04)}
export function belt(){
 for(const d of sides)R([0,.078*d,0],[0,.044*d,-1],.012,'616873',6)
}
export function hook(){
 B(0,0,0,.15,.133,.27,orange,.042)
 R([0,0,-.04],[0,0,-.28],.025,metal,6)
 R([0,0,-.28],[.1,0,-.23],.025,metal,6)
}

function rubble(p,c){
 const n=p.kind==='post'||p.kind==='beam'?4:9
 for(let i=0;i<n;i++){
  const a=(i*2.4),r=.21*Math.sqrt(i)
  group([r*Math.cos(a),r*Math.sin(a),0],a,()=>B(0,0,.046,.44,.33,.132,c,.085,.05))
 }
 if(p.sand)B(0,0,p.sand/2,2,2,p.sand,'888480',.2,.11)
}

export function drawMember(p,near,glass=false,preview=false,skin=-1){
 const k=p.kind,c=skin>=0?facing(p):colours[p.material]||colours.ceramic
 if(glass&&(p.broken||k!=='wall'||p.material!=='glass'))return
 group([p.x,p.y,p.z],(p.rot||0)*pi/2,()=>{
  if(p.broken){rubble(p,c);return}
  if(k==='crane'){pad(p,near,skin);crane(near,p.stages);if(preview)boom();return}
  if(k==='base'||k==='pile')pad(p,near,skin)
  else if(k==='floor'){
   decking(p,c,near)
  }else if(k==='post'){
   if(skin>0){
    B(-1,-1,.177,.119,.119,.354,metal,.014)
    B(-1,-1,1.677,.12,.12,2.646,c,.014)
   }else B(-1,-1,1.5,.12,.12,3,c,near?.014:0)
   if(p.habitat!=null){
    const h=Math.max(.1,p.z-(p.feet?.[p.rot]??p.bottom))
    B(-1,-1,-h/2,.114,.114,h+.06,edge)
    B(-1,-1,-h,.175,.175,.063,metal,.016)
    if(skin===2)skirt(-1,-1,-h,.094)
   }
   if(near)for(const z of [.044,.185,2.84,2.955]){
    B(-1,-1,z,.144,.144,.052,z<.1||z>2.9?dark:skin>=0?metal:ochre,.012)
    for(const i of sides)C(-1+.037*i,-1,z+.028,.012,.028,metal,6)
   }
   if(skin===2&&p.habitat!=null)bracket()
  }else if(k==='beam'){
   B(0,-1,2.92,1.98,near?.035:.1,.16,c)
   if(near)for(const z of [2.849,2.985])B(0,-1,z,1.978,.113,.018,edge)
  }else if(k==='brace'){
   girder([-.96,-1,.045],[.96,-1,2.955],.06,.06,c)
   if(near)for(const i of sides)B(.932*i,-1,1.5+1.39*i,.112,.076,.133,edge,.02)
  }else if(k==='wall'||k==='door'){
   if(glass){B(0,-1,1.5,1.93,.014,2.92,c);return}
   if(k==='wall'&&p.material!=='glass'&&skin>0)cladding(p,skin===2)
   else if(k==='wall'&&p.material!=='glass'){
    B(0,-1,1.5,1.984,.056,2.995,c)
    if(near)for(const s of sides){
     for(let i=1;i<6;i++)B(0,-1+.029*s,i/2,1.98,.003,.008,edge)
     for(const i of sides)B(i*.735,-1+s*.034,1.5,.037,.011,2.984,edge)
    }
   }
   if(k==='door'){
    B(0,-1,2.7,1.996,.063,.6,c)
    B(0,-1,2.46,1.63,.079,.108,skin>=0?'bc8260':ochre)
    if(Number.isFinite(p.approach)){
     const dz=p.z-p.approach
     tilt([0,-1.5,-dz/2],Math.atan(dz),()=>{
      const length=Math.hypot(1,dz)
      B(0,0,-.012,1.598,length,.024,c)
      if(near){
       for(const s of sides)B(.756*s,0,0,.042,length,.012,ochre)
       for(let j=1;j<9;j++)B(0,(j/9-.5)*length,0,1.455,.014,.009,edge)
      }
     })
    }
    if(near)for(const s of sides)for(let j=-3;j<=3;j++)B(j*.21,-1+.041*s,2.46,.117,.006,.11,dark)
   }
   for(const s of sides){
    if(k==='door'){
     B(.9*s,-1,1.2,.2,.065,2.4,c)
     B(.825*s,-1,1.2,.043,.095,2.4,skin>=0?metal:orange)
     if(skin===2){
      R([.862*s,-1.078,.88],[.862*s,-1.078,1.41],.016,'bc8260',8)
      for(const z of [.88,1.41])R([.862*s,-1.078,z],[.862*s,-1.008,z],.019,edge,8)
      for(let j=0;j<10;j++)B(.875*s,-1.036,.143+.236*j,.072,.017,.029,edge)
     }
    }
    B(.961*s,-1,1.5,.07,.09,2.998,edge)
    B(0,-1,1.5+s*1.455,1.978,.081,.08,edge)
   }
   if(near&&p.material==='glass'&&k==='wall')B(0,-1,1.5,.033,.041,2.9,edge)
  }else if(k==='roof'&&skin>0)roof(p,skin===2)
  else if(k==='roof'){
   B(0,0,3.03,1.996,1.996,.06,c)
   if(near){
    for(const i of sides){
     B(i*.964,0,3.033,.066,1.992,.076,edge)
     B(0,i*.964,3.033,1.85,.066,.076,edge)
    }
    if(!p.sand)for(let j=-4;j<=4;j++)B(j*.21,0,3.062,.025,1.855,.009,edge)
   }
   if(p.sand){
    const h=p.sand
    B(0,0,3.06+h/2,1.983,1.983,h,'827d78',near?.028:0,near?.025:0)
    if(near)for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
     B(0,-.99,3.06+h/2,1.993,.016,h*.96,'9e8772')
     const rows=Math.ceil(h/.21)
     for(let j=0;j<=rows;j++)B(0,-.999,3.06+h*j/rows,2,.012,.018,edge)
     for(const s of [-.92,-.46,0,.46,.92])B(s,-1,3.06+h/2,.028,.012,h,'d4ab6d')
    })
   }
  }else if(k==='stairs'||k==='ramp')group([-.4,0,0],0,()=>{
   for(const s of sides){
    girder([.37*s,-.62,0],[.37*s,.62,3],.046,.06,edge)
    if(near)girder([.37*s,-.62,.03],[.37*s,.62,3.03],.02,.024,ochre)
   }
   if(k==='stairs')for(let j=0;j<16;j++){
    B(0,-.62+(j+.5)*.0775,(j+1)*3/16-.02,.72,.12,.04,c)
    if(near)B(0,-.62+j*.0775,(j+1)*3/16-.011,.7,.02,.022,ochre)
   }
   else girder([0,-.62,-.02],[0,.62,2.98],.725,.04,c)
  })
 })
}

export function tins(x,y,z,count){
 group([x+.61,y+.42,z],0,()=>{
  for(let j=0;j<Math.min(6,count);j++){
   const h=.081+j*.166
   B(0,0,h,.412,.558,.16,edge,.022,.015)
   B(0,0,h+.054,.424,.561,.03,metal,.019)
   B(0,-.282,h-.01,.215,.011,.058,ochre)
   for(const s of sides)B(.151*s,-.283,h,.033,.017,.067,dark)
  }
 })
}

export function staged(){
 B(0,0,.1,.86,.79,.2,edge,.054)
 for(let j=0;j<6;j++)B(0,0,.25+.13*j,.782,.745,.128,'cfbf9f',.042)
 for(const d of sides){
  B(.215*d,0,1.015,.041,.78,.027,orange)
  for(const k of sides)B(.215*d,.382*k,.58,.041,.029,.9,orange)
 }
}

