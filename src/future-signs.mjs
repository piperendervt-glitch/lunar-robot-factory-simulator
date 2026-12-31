// Station signs. Local +X faces the reader, +Y points to the reader's right.
// The atlas contains all possible legends. Only a few UVs change at a minute
// boundary, when the door reaches its stop, or when a vehicle changes state.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {box as B,rod as R,loft} from './mesh.mjs'
import {both,alloy,edge,steel,seal,beam} from './heavy-geometry.mjs'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {signFont} from './future-polish.mjs'
import {panels} from './future-processing.mjs'
import {signRows} from './future-sign-rows.mjs'
import {roadside,siteNames} from './future-sign-road.mjs'
import {timetableCase,timetableDust} from './future-sign-back.mjs'
import {signState,timetable} from './future-sign-state.mjs'
import {hallSignLight} from './future-room-light.mjs'
import {futureGround,rideAt} from './future-plan.mjs'

const {cos,sin,PI,round}=Math
const south=-PI/2
export const lockPressure=clock=>0
// Readings of the plate while a visitor's lock is let down. The atlas has
// room for three.
export const ventSteps=[56,30,8]
const ofLock=k=>k==='open'||k==='vacuum'||k.startsWith('lock')
export const pigmentKg=area=>.0001*2500*.05*area
export const displayWatts=(area,cd,duty=1)=>PI*cd*area*duty/100
export function signLayout(plan){
 const boards=roadside(plan,rideAt,futureGround)
 const {airlock:l,hall,factory,pads,stop}=plan
 // A sealed opal diffuser behind the fired mask, rated at full white.
 const backlit=b=>Object.assign(b,{cd:4800,backlit:true})
 const add=(key,p,x,y,z,yaw,w,h,cd=0,duty=1)=>{
  const b={key,x:p.x+x,y:p.y+y,z:p.z+z,yaw,w,h,cd,duty}
  boards.push(b)
  return b
 }
 add('lock',l,9.27,0,5.27,PI,3.2,.6,1050,.22)
 add('exit',l,2.55,-2.93,2.04,-south,1.2,.4,1050,.22)
 add('check',l,.83,-2.93,2.04,-south,1.2,.4,1050,.22)
 const free=b=>{
  b.pole=.113
  b.feet=both.map(side=>{
   const u=side*b.w*.39,x=b.x-u*sin(b.yaw),y=b.y+u*cos(b.yaw)
   return {x,y,z:futureGround(x,y),u,v:0}
  })
 }
 free(add('board',stop,timetable.x,timetable.y,timetable.z,timetable.yaw,4,1.2,1850,.3))
 backlit(add('hall',hall,0,-hall.length/2-2.94,14.51,south,14,1.8))
 add('works',factory,0,89.52,23,-south,10,1.4,1850,.22)
 for(const [i,p] of pads.entries()){
  const b=add('pad'+(i+1),p,7.2,-81,1.7,south,2.4,1,1850,.24)
  // Counter the reduced eye exposure while the descent jets are lit.
  if(i===plan.lander.pad)b.descentCd=6250
  free(b)
 }
 for(const [i,p] of plan.homes.entries())
  add('H-'+String(i+1).padStart(2,'0'),p,0,-p.length/2-(p.rover?2.82:.59),5.74,south,1.4,1.4).rim=true
 for(const p of panels(plan))backlit(add(p.name,p,0,0,0,south,p.w,p.h)).inset=true
 backlit(add('CROP STORE',plan.store,0,-plan.store.length/2-.391,3.08,south,2.95,.65)).inset=true
 add('CONTROL TOWER',plan.terraceTower,0,-3.63,4.64,south,4,.7).inset=true
 for(const p of plan.homes)if(!p.rover)
  add('KEEP CLEAR',p,.644,-p.length/2-5.581,2.24,south,.44,.18).inset=true
 for(const [i,p] of plan.domes.entries())
  backlit(add('garden'+i,p,0,-16.413,2.78,south,4.55,.67)).inset=true
 for(const [i,p] of plan.greenhouses.entries())
  add('G-'+(i+1),p,0,-p.length/2-1.39,5.5,south,1.4,1.4).rim=true
 return boards
}
// Strip behind the lip illuminates enamel through the front cover.
function wash(b){
 if(!b.cd||b.backlit||b.key==='board')return 0
 return b.key==='works'?8400:b.key.startsWith('pad')?8000:4800
}
export function signBill(boards){
 let enamel=0,watts=0,stripWatts=0
 for(const b of boards){
  const {w,h,cd,duty,rim}=b
  stripWatts+=wash(b)*w*h/(.6*150)
  if(cd)watts+=displayWatts(w*h,b.descentCd??cd,duty)
  if(!cd||b.backlit)enamel+=w*h
  if(rim)watts+=displayWatts(2*(w+h)*.022,850)
 }
 return {enamel,watts:watts+stripWatts,stripWatts,kg:pigmentKg(enamel)}
}
export function legends(boards){
 const art=new Map()
 function tile(name,w,h,bg,lines,icon){
  art.set(name,{w,h,bg,lines,icon})
 }
 for(const p of boards){
  const k=p.key
  if(k==='road70')tile(k,650,250,'green',[
   ['ASSEMBLY WORKS',34,76,50,362],[(p.metres/1000).toFixed(1)+' km',407,76,38,110],
   ['RIDGE ROAD',36,196,32]],'arrow')
  if(k==='road230')tile(k,688,301,'green',[
   ['WORKS ENTRANCE',31,76,50,452],[round(p.metres/100)*100+' m',505,76,43],
   ['HEAVY VEHICLES',35,190,40],['FREIGHT CROSSING',101,250,36]],'train')
  if(k.startsWith('site')){
   const n=Number(k.slice(4))
   tile(k,650,120,'blue',[[String(n),30,63,92,60],[siteNames[n-1],118,64,74,506]])
  }
  if(k==='lookout')tile(k,520,160,'green',[['LOOKOUT',150,82,86,340]],'left')
  if(k.startsWith('post'))tile(k,80,120,'blue',[[String(p.metres),6,48,44,68],['m',26,89,26]])
  if(p.inset&&!k.startsWith('garden')){
   const height=k==='KEEP CLEAR'?42:82
   tile(k,Math.round(p.w/p.h*height),height,k==='WATER PLANT'||k==='CROP STORE'?'green':'blue',
    [[k,9,height*.52,height*.81,Math.round(p.w/p.h*height)-18]])
  }
  if(k.startsWith('garden'))tile(k,812,120,'green',[['GREENHOUSE '+(9+Number(k.slice(6))),34,62,89,743]])
  if(p.rim)tile(k,133,133,k[0]==='G'?'green':'blue',[[k,12,60,47,109]],k[0]==='G'?'leaf':null)
  if(k.startsWith('pad'))for(const status of ['LANDING','CLEAR'])tile(k+status,331,138,'blue',[
   ['PAD '+k.slice(3),18,42,55],[status,18,104,37]])
 }
 for(const open of [false,true]){
  tile(open?'open':'vacuum',800,150,'blue',[
   ['CARGO LOCK 2',22,78,59,435],[lockPressure(0)+' kPa',550,35,36],
   [open?'DOOR OPEN':'VACUUM',510,101,40,267]])
 }
 for(const p of ventSteps)tile('lock'+p,800,150,'blue',[
  ['CARGO LOCK 2',22,78,59,435],[p+' kPa',550,35,36],[p===ventSteps[0]?'SEALED':'VENTING',510,101,40,267]])
 tile('exit',420,140,'green',[['SURFACE',111,73,58,279]],'exit')
 tile('check',420,140,'blue',[['SUIT CHECK',22,73,60,378]])
 tile('works',990,139,'blue',[['ASSEMBLY WORKS',495,73,103,901]])
 tile('hall',980,126,'blue',[['HALL 1',490,66,96,800]])
 tile('board',920,276,'ink',[['DEPARTURES',22,34,46],['UTC',669,31,25]])
 for(const s of '0123456789:')for(const bg of ['ink','blue'])tile(s+bg,38,60,bg,[[s,2,32,54,34]])
 for(const s of ['QUARRY','WORKS','BASE RD','PAD 3','1','RD','AIR','ON TIME','HOLD','PARKED','LANDING','CLEAR']){
  const ok=['ON TIME','CLEAR'].includes(s)
  const w=s.length<=3?90:243
  tile(s,w,60,'ink',[[s,ok?32:9,32,46,w-(ok?40:18)]],ok?'go':null)
 }
 return art
}
const colours={white:'#bfbfbf',blue:'#031747',green:'#033618',ink:'#000103',amber:'#ac4002'}
function drawTile(ctx,k,{x,y,w,h,bg,lines,icon}){
 ctx.save()
 ctx.translate(x,y)
 const rect=(c,...args)=>{ctx.fillStyle=colours[c];ctx.fillRect(...args)}
 // Unencoded canvas bytes are linear reflectances for fired enamel.
 rect(bg,-3,-3,w+6,h+6)
 if(k==='road70')rect('white',24,152,w-48,3)
 if(k==='road230')rect('blue',0,149,w,h-149)
 if(k==='board'){
  rect('blue',0,0,w,65)
  for(const v of [66,135,204])rect('blue',0,v,w,2)
 }
 if(k.startsWith('site'))rect('white',98,18,4,84)
 if(k==='open')rect('green',483,62,317,88)
 if(ofLock(k))rect('white',474,12,2,126)
 if(k.startsWith('pad'))rect(k.endsWith('CLEAR')?'green':'ink',0,75,w,63)
 ctx.strokeStyle=ctx.fillStyle=colours.white
 if(k!=='board'&&!ofLock(k)&&w>=300||w===133||w===80){
  ctx.lineWidth=w<150?2:4
  const d=ctx.lineWidth*2
  ctx.strokeRect(d,d,w-2*d,h-2*d)
 }
 ctx.textBaseline='middle'
 if(k==='hall'||k==='works')ctx.textAlign='center'
 if(icon==='go'){
  ctx.fillStyle='#0ac93c'
  ctx.beginPath();ctx.arc(15,30,8,0,PI*2);ctx.fill()
 }
 for(const [line,u,v,size,limit] of lines){
  ctx.font=signFont(size)
  if(line==='HOLD')ctx.fillStyle='#ff8408'
  ctx.fillText(line,u,v,limit??w-u-5)
 }
 function path(width,...points){
  ctx.lineWidth=width
  ctx.beginPath()
  for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  ctx.stroke()
 }
 if(icon==='arrow'){
  path(15,567,134,567,36)
  path(15,530,75,567,35,604,75)
 }else if(icon==='left'){
  path(15,118,80,34,80);path(15,70,44,34,80,70,116)
 }else if(icon==='exit'){
  path(9,42,64,67,49,89,64,101,64)
  path(11,66,51,57,78,77,86,83,109)
  path(9,58,79,43,102,27,102)
  ctx.beginPath();ctx.arc(76,33,10,0,PI*2);ctx.fill()
  path(6,40,36,22,52,40,68)
 }else if(icon==='train'){
  ctx.lineWidth=5;ctx.strokeRect(37,225,39,38)
  rect('white',43,232,27,12);path(4,43,261,32,276);path(4,70,261,80,276)
 }else if(icon==='leaf'){
  ctx.beginPath();ctx.ellipse(92,97,20,10,-.7,0,2*PI);ctx.fill()
  path(3,69,113,88,100)
 }
 ctx.restore()
}
const page=[2048,2560]
function atlas(art,renderer){
 const canvas=document.createElement('canvas')
 ;[canvas.width,canvas.height]=page
 const c=canvas.getContext('2d',{alpha:false})
 let x=4,y=4,row=0
 for(const [key,t] of [...art].sort((a,b)=>b[1].h-a[1].h)){
  if(x+t.w>page[0]-4){y+=row+8;row=0;x=4}
  if(y+t.h>page[1]-4)throw Error('Sign atlas overflow')
  Object.assign(t,{x,y});drawTile(c,key,t)
  x+=t.w+8;row=Math.max(row,t.h)
 }
 const map=new T.CanvasTexture(canvas)
 map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 return map
}

// The display state is separate from the rasterizer so that waiting at
// a filming mark, stepping backwards and jumping ahead are equivalent.
export function displayState(plan,frame,day){
 const {clock,landing,rows}=signState(plan,frame,day)
 const kPa=(frame.pressure||0)*ventSteps[0]
 const keys=[kPa>.5?'lock'+ventSteps.reduce((a,b)=>Math.abs(b-kPa)<Math.abs(a-kPa)?b:a):frame.door>=1&&lockPressure(frame.time)===0?'open':'vacuum']
 for(let pad=1;pad<=plan.pads.length;pad++)keys.push('pad'+pad+(pad===landing?'LANDING':'CLEAR'))
 for(const c of clock)keys.push(c+'blue')
 for(const r of rows){
  for(const c of r.time)keys.push(c+'ink')
  keys.push(r.destination,r.track,r.status)
 }
 return keys
}
export function refreshLegends(tiles,keys,write){
 let n=0
 for(let i=0;i<keys.length;i++)if(tiles[i]!==keys[i]){
  write(i,keys[i]);tiles[i]=keys[i];n++
 }
 return n
}
function cabinet(b,kit){
 const {w,h,feet,pole,cd}=b
 const lip=Math.min(.046,.05*h)
 const road=b.key==='road70'||b.key==='road230'
 const display=b.key==='board'
 const frame=kit.mesh(()=>{
  if(display)timetableCase(b,lip)
  else if(road){
   // Fold the rear skin into two stiffening ribs between the posts.
   // The returns and the ribs share the original rear bearing plane.
   const a=w/2+lip,c=h/2+lip
   const top=[[.54*c,-.092],[.54*c+.028,-.124],[.54*c+.066,-.124],
    [.54*c+.094,-.092],[c-lip-.022,-.092],[c-lip,-.124],[c,-.124]]
   const profile=[...top.map(([z,x])=>[-z,x]).reverse(),...top]
   loft(profile.map(([z,x])=>[[x,-a,z],[-.008,-a,z],[-.008,a,z],[x,a,z]]),edge)
  }else B(-.066,0,0,.116,w+lip*2,h+lip*2,edge)
  for(const p of feet||[]){
   const floor=p.z-b.z
   beam([p.v,p.u,floor],[-.085,p.u,-h*.5],pole,pole,alloy)
  }
  for(const s of both){
   B(-.027,s*(w+lip)/2,0,.105,lip,h+2*lip,alloy,.004)
   B(-.023,0,s*(h+lip)/2,.096,w,lip,steel,.006)
   if(road)B(-.15,s*w*.32,0,.061,pole,h,steel,.012,.007)
   else if(!display)B(-.142,s*w*.31,0,.07,lip,h,steel)
   if(cd)B(h<.5?.013:.076,s*(w+lip)/2,0,h<.5?.057:.19,.026,h,edge)
   for(const t of both){
    const u=s*(w*.5+lip*.5),z=t*(h*.5-lip)
    R([road?-.131:.018,u,z],[.033,u,z],lip*.27,'454e56',6)
    R([.032,u,z],[.037,u,z],lip*.16,alloy,6)
   }
   if(!feet)B(h<.5?-.502:-.243,s*w*.31,0,h<.5?.806:.24,.085,.18,steel)
  }
  if(cd){
   B(h<.5?.026:.104,0,h*.5+lip,h<.5?.105:.31,w+.102,.035,edge,.012)
   if(wash(b))B(h<.5?.054:.177,0,h*.5+.012,.038,w,.014,alloy)
   if(!display){
    R([-.173,w*.31,0],[-.173,w*.31,-h*.44],.014,seal,8)
    R([-.173,w*.31,-h*.44],[-.173,0,-h*.44],.014,seal,8)
    R([-.173,0,-h*.44],[-.32,0,-h*.44],.014,seal,8)
   }
  }
  for(const p of feet||[]){
   const d=p.z-b.z,wide=pole*3.6
   B(p.v,p.u,d+.052,wide,wide,.132,'817e79',.024,.011)
   B(p.v,p.u,d+.13,wide*.72,wide*.72,.032,edge,.014)
   for(const a of both)for(const s of both)R([p.v+a*pole,p.u+s*pole,d+.14],[p.v+a*pole,p.u+s*pole,d+.163],.012,alloy,6)
   if(cd)R([p.v+.05,p.u,d+.131],[-.022,p.u,-h*.5],.013,seal,8)
  }
 },false)
 // At the stop the timetable is viewed from behind as well as in
 // front. A 195 mm shadow column spans 257 mm in depth on the broad
 // rear face. Compare against the plane at each sample on this box.
 if(display)frame.material=kit.boardMetal??kit.metal
 const {position,dust,finish}=frame.geometry.attributes
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i)
  dust.setX(i,Math.min(.65,.028+.093*Math.max(0,-z/h)+.34*Math.max(0,-z-h*.5)))
  finish.setY(i,67)
 }
 if(display)timetableDust(frame.geometry,h)
 return frame
}
// Metre coordinates remain continuous across the changing UV rectangles.
// Mesh filters the subpixel scratches and the 8 mm display lattice.
function panelMaterial(map,hall){
 const material=new T.MeshPhysicalMaterial({map,roughness:.35,ior:1.05})
 const centre=new T.Vector3()
 material.onBeforeRender=(renderer,scene,camera)=>{
  const shift=camera.userData.filmOffset
  if(shift)centre.set(shift[0],shift[1],1)
  else centre.set(0,0,0)
 }
 material.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.uniforms.panelShift={value:centre}
  const header='varying vec2 panelUV; varying vec4 card; varying float strip,routeFace;\n'
  sh.vertexShader=header+'attribute vec4 label;attribute vec2 stockXY;attribute float frontLux,routePanel;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\npanelUV=stockXY;card=label;strip=frontLux;routeFace=routePanel;')
  sh.fragmentShader=header+`
   uniform vec3 panelShift;
   float fleck(vec2 v){
    vec3 q=fract(v.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float mottle(vec2 p){
    vec2 f=smoothstep(vec2(0.),vec2(1.),fract(p)),i=floor(p);
    return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),
     mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);
   }
  `+sh.fragmentShader.replace('#include <map_fragment>',`$&
   vec2 p=panelUV+card.xy*.5,uv=p/card.xy;
   vec2 edge=min(p,card.xy-p);
   float d=max(length(dFdx(p)),length(dFdy(p)));
   // The green road plates can cross a whole stroke in one exposure.
   // Integrate the original linear inks over nine equal subareas in
   // the pixel, before the shutter. Each tap filters only its own
   // third-pixel parallelogram. Keep ordinary coverage on the frame.
   vec2 dxInk=dFdx(vMapUv),dyInk=dFdy(vMapUv);
   // The four-unit outline is centred eight units from the edge.
   // Keep its entire width under ordinary motion coverage, plus two
   // pixels for reconstruction. Use the narrower (650 vs 688) atlas
   // tile as the conservative width for both road panels.
   bool inkCentre=routeFace>.5&&min(edge.x,edge.y)>card.x*(10./650.)+2.*d;
   if(inkCentre&&panelShift.z>0.){
    vec2 originInk=vMapUv-panelShift.x*dxInk-panelShift.y*dyInk;
    dxInk/=3.;dyInk/=3.;
    vec3 ink=vec3(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     vec2 pointInk=originInk+float(i)*dxInk+float(j)*dyInk;
     ink+=textureGrad(map,pointInk,dxInk,dyInk).rgb;
    }
    diffuseColor.rgb=ink/9.;
   }
   float seed=card.w,colour=mottle(p*1.74+seed);
   // Integrate unresolved specks into their mean. A subpixel dead
   // LED must not turn a whole stroke off for a single frame.
   float grain=mix(fleck(floor(p*711.)+seed),.5,smoothstep(.0007,.002,d));
   float veil=mottle(p*vec2(4.,3.)+seed+colour*.49);
   float grit=clamp(.068+.056*(1.-uv.y)+.22*(1.-smoothstep(.0,.29,uv.y))
    +.091*exp(-min(edge.x,edge.y)*25.)+.11*exp(-length(edge)*9.)
    +.24*(veil-.5)+.16*(grain-.5),.02,.53);
   float sweep=p.y+.05*card.y*pow(uv.x*2.-1.,2.)+.026*p.x;
   float swath=min(abs(sweep/card.y-.31),abs(sweep/card.y-.72));
   swath+=.09*smoothstep(.22,.46,abs(uv.x-.47));
   grit*=.53+.47*smoothstep(.044,.059,swath);
   // Directional thrown grains reach the traffic-side bottom edge.
   float streak=mottle(vec2(p.x,18.*p.y-8.*p.x)+seed);
   grit+=.063*smoothstep(.54,.82,streak)*(1.-uv.y);
   float nick=0.;
   for(int i=0;i<6;i++){
    vec2 s=vec2(float(i),seed);
    float x=fleck(s),size=.005+.02*fleck(s+5.);
    vec2 scratch=p-vec2(x,fleck(s-1.))*card.xy;
    nick+=.55*(1.-smoothstep(.0006,.001+d,abs(scratch.y+scratch.x*(x-.4))))*
     min(1.,.002/d)*step(abs(scratch.x),.025+.08*x);
    vec2 dent=p-vec2(x*card.x,0.);
    if(i<2){dent=vec2(i==0?p.x:p.x-card.x,p.y);size=.024;}
    nick+=(1.-smoothstep(size*.68,size+.4*d,length(dent*vec2(1.,1.7))+.003*grain))*min(1.,size/d);
   }
   vec3 pigment=diffuseColor.rgb;
   vec3 lit=vec3(0.);
   float dotGrid=1.,emit=0.;
   // A negative strip tag denotes a transmissive colour mask. Its
   // White dies shine through the clear lettering. The blue and green
   // glass pass 500 and 1050 cd/m² at the peak of their passbands.
   bool opal=strip<0.;
   if(opal){
    float white=smoothstep(.065,.52,pigment.r);
    vec3 field=pigment.b>pigment.g?vec3(.004,.19,1.)*(500./4800.):vec3(.009,1.,.32)*(1050./4800.);
    lit=card.z*mix(field,vec3(1.),white);
    emit=1.;
    grit*=.17;
    pigment*=.035;
   }else if(card.z>0.){
    // White pixels, status accents and their pilot lights alone emit.
    emit=smoothstep(.018,.71,pigment.r);
    float mark=smoothstep(.28,.71,pigment.g-pigment.b);
    vec2 cells=p/vec2(.32,.16);
    vec2 seam=abs(fract(cells+.5)-.5)*vec2(.32,.16);
    float lattice=1.-.29*(1.-smoothstep(.0002,.0018+d,min(seam.x,seam.y)))*min(1.,.002/d);
    float module=.94+.12*fleck(floor(cells)+seed);
    float column=min(abs(p.x-.108),abs(p.x-1.900));
    module*=1.-.35*clamp((.004+.5*d-column)/d,0.,min(1.,.008/d));
    float led=1.-smoothstep(.32,.48,length(fract(p/.008)-.5));
    dotGrid+=1.8*(led-.51)*(1.-smoothstep(.001,.008,d));
    if(fleck(floor(p/.008)+seed)<.00006)dotGrid*=smoothstep(.003,.013,d);
    lit=mix(vec3(.93,.962,1.),vec3(.029,1.,.29),mark)*card.z*module*lattice*dotGrid;
    if(pigment.r>pigment.b+.28)lit*=vec3(1.,.46,.025);
    emit=max(emit,mark);
    pigment*=1.-emit;
   }
   float paint=1.+.12*(colour-.5);
   float glass=card.z>0.?1.-smoothstep(.004,.065,max(pigment.b,pigment.g)):0.;
   vec3 coat=mix(pigment*paint,vec3(.1345),grit*mix(1.,.42,glass));
   // Directional transmission of the anti-glare laminate, including
   // its second crossing on reflected light.
   diffuseColor.rgb=mix(coat,vec3(.26),min(1.,nick))*(card.z>0.?.211:.155)
    *(.72+.5*veil+.06*colour);
   float brow=card.z>0.?1.-.54*(1.-smoothstep(0.,.068,card.y-p.y)):1.;
   diffuseColor.rgb*=brow;
   #ifdef CINEMATIC_OPAL
    if(opal&&card.x>14.)diffuseColor.rgb*=.28;
   #endif
   vec3 activeLED=lit*emit*(1.-grit*.88);
   vec3 washLight=coat*(1.-glass)*max(0.,strip)*brow*(.68+.64*uv.y)*RECIPROCAL_PI;
  `).replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(.35,.8,clamp(grit*2.+.42*(grain-.5),0.,1.));\n#ifdef CINEMATIC_OPAL\nif(opal&&card.x>14.)roughnessFactor=.76;\n#endif\n')
   .replace('#include <lights_fragment_end>','$&\n#ifdef CINEMATIC_OPAL\nif(opal&&card.x>14.){reflectedLight.directSpecular*=.052;reflectedLight.indirectSpecular*=.12;}\n#endif\n')
   .replace('#include <lights_fragment_maps>','$&\n'+hallSignLight(hall))
   .replace('#include <emissivemap_fragment>','$&\nreflectedLight.indirectDiffuse+=washLight;totalEmissiveRadiance+=activeLED;')
   // Opaque HDR tag only, after lighting. Keep the optical shutter and
   // the final screen alpha independent of the coverage reconstruction.
   .replace('#include <dithering_fragment>','$&\nif(inkCentre)gl_FragColor.a=.25;')
 }
 return material
}
export function stationSigns(plan,kit,renderer){
 const boards=signLayout(plan),art=legends(boards),map=atlas(art,renderer)
 const root=new T.Group(),dynamic=[],last=[]
 const plate=panelMaterial(map,plan.hall)
 if(kit.cinematic)plate.defines.CINEMATIC_OPAL=1
 const rim=new T.MeshBasicMaterial({color:new T.Color(.19,.57,1).multiplyScalar(SENSOR*850/136000)})
 function sheet(b){
  const pos=[],uv=[],col=[],indices=[],washLux=[]
  function put(k,x=0,y=0,w=920,h=276,depth=0){
   const n=pos.length/3
   for(const [a,c] of [[0,0],[0,1],[1,1],[1,0]]){
    pos.push(depth,((x+a*w)/920-.5)*b.w,(.5-(y+c*h)/276)*b.h)
    const scale=b.cd*SENSOR/136000
    washLux.push(b.backlit?-1:wash(b)*SENSOR/136000)
    col.push(b.w,b.h,scale,(b.x*3.17+b.y*8.52)%71)
    uv.push(0,0)
   }
   indices.push(n,n+1,n+2,n,n+2,n+3)
   if(k==null)dynamic.push({geom:g,n,b})
   else crop(uv,n,k)
  }
  const g=new T.BufferGeometry()
  put(b.key==='lock'||b.key.startsWith('pad')?null:b.key)
  if(b.key==='board'){
   for(let i=0;i<5;i++)put(null,735+34*i,6,33,54,.004)
   for(let j=0;j<3;j++){
    const y=71+69*j
    for(let i=0;i<5;i++)put(null,14+39*i,y,38,60,.004)
    put(null,223,y,257,60,.004)
    put(null,493,y,100,60,.004)
    put(null,613,y,294,60,.004)
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('stockXY',new T.Float32BufferAttribute(pos.filter((_,i)=>i%3),2))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('frontLux',new T.Float32BufferAttribute(washLux,1))
  const road=b.key==='road70'||b.key==='road230'
  g.setAttribute('routePanel',new T.BufferAttribute(new Uint8Array(washLux.length).fill(+road),1))
  g.setAttribute('label',new T.Float32BufferAttribute(col,4))
  g.setIndex(indices);g.computeVertexNormals()
  const face=new T.Mesh(g,plate)
  // At the hall the sunward face is out beyond the soffit. Sampling a
  // 60 cm shadow texel there lets the cabinet shadow its own face.
  face.receiveShadow=b.key!=='hall'
  return face
 }
 function crop(uv,n,k){
  const {x,y,w,h}=art.get(k),u=(x+.5)/page[0],v=1-(y+.5)/page[1],r=u+(w-1)/page[0],s=v-(h-1)/page[1]
  for(const [i,t] of [u,v,u,s,r,s,r,v].entries())uv[2*n+i]=t
 }
 // Both verges have the same local post and concrete shoe. Keep them
 // together, including the hold-down bolts, at every viewing distance.
 // The vestibule signs likewise share a housing and a luminous rim.
 const fixed=[],posts=boards.filter(b=>b.key.startsWith('post')),labels=boards.filter(b=>b.rim)
 let frames,edges,markers,post=0,rimIndex=0
 const copies=(part,material,count)=>{
  const mesh=new T.InstancedMesh(part.geometry,material,count)
  mesh.castShadow=part.castShadow
  mesh.receiveShadow=part.receiveShadow
  root.add(mesh)
  return mesh
 }
 // Build dynamic rectangles in the order used by displayState.
 for(const b of boards.slice().sort((a,b)=>Number(a.key==='board')-Number(b.key==='board'))){
  const group=new T.Group()
  group.name=b.key;group.position.copy(b);group.rotation.z=b.yaw
  const face=sheet(b)
  root.add(group)
  if(b.rim||b.inset||b.key.startsWith('post')){
   group.updateMatrix()
   face.geometry.applyMatrix4(group.matrix)
   fixed.push(face.geometry)
  }else group.add(face)
  if(b.inset)continue
  if(b.key.startsWith('post')){
   markers??=copies(cabinet(b,kit),kit.metal,posts.length)
   markers.setMatrixAt(post++,group.matrix)
   continue
  }
  if(!b.rim){group.add(cabinet(b,kit));continue}
  if(!frames){
   frames=copies(cabinet(b,kit),kit.metal,labels.length)
   const border=kit.mesh(()=>{
    for(const t of both){
     B(.026,t*(b.w+.041)/2,0,.012,.022,b.h,'ffffff')
     B(.026,0,t*(b.h+.041)/2,.012,b.w,.022,'ffffff')
    }
   },false)
   border.castShadow=false
   edges=copies(border,rim,labels.length)
  }
  frames.setMatrixAt(rimIndex,group.matrix)
  edges.setMatrixAt(rimIndex++,group.matrix)
 }
 // Single-sided quads let the rasterizer reject back faces. Distance
 // alone used to remove metre plates while they still spanned 3 px.
 const panels=new T.Mesh(mergeGeometries(fixed),plate)
 panels.receiveShadow=true
 root.add(panels)
 root.userData.visitGeometry=()=>{
  if(root.parent)root.parent.userData.signRows??=signRows(root,plate,kit.metal,markers,panels)
 }
 function write(i,k){
  const {geom,n,b}=dynamic[i],{uv,label}=geom.attributes
  if(b.descentCd){
   const level=(k.endsWith('LANDING')?b.descentCd:b.cd)*SENSOR/136000
   for(let j=0;j<4;j++)label.setZ(n+j,level)
   label.needsUpdate=true
  }
  crop(uv.array,n,k)
  uv.needsUpdate=true
 }
 let tick,door
 function update(eye,frame){
  const open=frame.door>=1
  if(tick!==frame.elapsed||door!==open){
   tick=frame.elapsed;door=open
   refreshLegends(last,displayState(plan,frame,kit.utc),write)
  }
 }
 return {root,update}
}
