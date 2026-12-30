// The displays of a headset, drawn on the inside of the visor. They turn with
// the helmet, a breath behind the head, and hang 1.6 m ahead where the eyes
// rest easily. The bearing above and the suit below stay faint and leave the
// middle clear. The list of controls comes up when it is called, or when the
// wearer looks down for it. Colours and letters are in visor-ink.mjs.
import * as T from 'three'
import {vrOptions,modeName} from './vr-options.mjs'
import {SUIT} from './eva-physics.mjs'
import {ink,type,smoke,lit,put,hair,box,cap,page,drawSheets} from './visor-ink.mjs'
import {suitDetails} from './visor-suit.mjs'

const AWAY=1.6,deg=Math.PI/180
export const look={down:-28*deg,up:-20*deg,wait:.5,faint:.62,lag:.07,slack:5*deg,tape:17*deg}
// The part of the list that shows, 0 to 1, from the pitch of the head. A
// wrist raised to be read keeps it away, so does walking by the feet, and so
// does a door or a car in reach: the wearer is looking for the handrail.
export function glance(s,{pitch,wrist=9,busy=false,dt}){
 if(busy||wrist<16*deg||pitch>look.up)s.held=0
 else if(pitch<look.down||s.held>look.wait)s.held=(s.held||0)+dt
 const want=s.held>look.wait?1:0
 s.shown=Math.max(0,Math.min(1,(s.shown||0)+Math.sign(want-(s.shown||0))*Math.min(dt/.18,Math.abs(want-(s.shown||0)))))
 return s.shown
}
// The picture follows the head with a short delay and never by more than
// five degrees behind, so that a trembling head does not shake the letters.
export function trail(at,head,dt){
 at.slerp(head,1-Math.exp(-dt/look.lag))
 const off=at.angleTo(head)
 if(off>look.slack)at.slerp(head,1-look.slack/off)
 return at
}
// Bearing of a direction on the ground, x east and y north, clockwise from
// north, and where a bearing stands on the tape: right of the middle is plus.
export const bearing=(x,y)=>(Math.atan2(x,y)+2*Math.PI)%(2*Math.PI)
export const onTape=(b,heading)=>{const a=b-heading;return a-2*Math.PI*Math.round(a/(2*Math.PI))}

// The list of controls, then the pages of a system test that is running, then
// nothing.
export const nextPage=v=>{const n=v.guide?(v.guide.page||0)+1:0;return n<=(!v.debug&&v.pages?.length||0)?{page:n}:null}
// Lines of a text that fit the width. Japanese breaks after any letter, a
// word or a number in Latin letters stays whole.
function wrap(ctx,text,width){
 const lines=['']
 for(const c of text.match(/[\w.,×%/-]+|[^]/g)||[]){
  if(ctx.measureText(lines.at(-1)+c).width>width&&!'、。）」'.includes(c))lines.push('')
  lines[lines.length-1]+=c
 }
 return lines
}
// What each control does: its keys, then the words in both languages.
export function keys(visit){
 const mode=vrOptions.mode,feet=mode==='feet'
 const walk={stick:[['L STICK'],'歩く','Walk'],room:[['BODY'],'部屋の中を歩く','Walk in the room'],arms:[['ARMS'],'両腕を交互に振って歩く','Swing in turn to walk'],
  feet:[['L TRIG','R TRIG'],'両方押したまま、手を交互に前へ','Hold both, reach ahead in turn']}[mode]
 const turn=[['R STICK'],'30 度ずつ向きを変える','Turn by 30 degrees'],list=[['R STICK PUSH'],'この一覧を出す、消す','Show or hide this list']
 const ways=[['L STICK PUSH'],'歩き方を変える（今は'+modeName(true)+'）','Change how you walk']
 const rows=visit?[
  ...(mode==='stick'?[[['L TRIG'],'引いている間、速く歩く','Hold to walk faster']]:[]),turn,
  [feet?['R TRIG']:['GRIP','A'],(feet?'短押し　':'')+'光る手すりで乗る、降りる、扉に入る','At a lit handrail: board, get off, enter'],
  [['Y'],'眺める日（太陽、地球、星）を選ぶ','Choose the day to see'],
  [['A'],feet?'日よけ':'手すりから離れて　日よけ',feet?'Sun visor':'Sun visor, away from a handrail'],
  [['B','B'],'2 回押すと終わる','Press twice to leave']
 ]:[turn,
  ...(feet?[[['L STICK'],'歩く','Walk'],[['R TRIG'],'短押し　点検','Tap to inspect'],[['L TRIG'],'短押し　校正','Tap to calibrate']]:[]),
  [['A'],'日よけを上げる、下ろす','Raise or lower the sun visor'],
  [['X'],'転んだ時に起き上がる','Get up after a fall'],
  [['B'],'エアロックへ歩いて帰る','Walk back to the airlock']]
 return [walk,...rows,ways,list]
}

function sheet(w,h,y,wide,order=1,x=0){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const g=new T.PlaneGeometry(wide,wide*h/w,24,1),p=g.attributes.position
 // Bent round the head, every part as far away as the middle.
 for(let i=0;i<p.count;i++){const a=(p.getX(i)+x)/AWAY;p.setXYZ(i,AWAY*Math.sin(a),p.getY(i)+y,-AWAY*Math.cos(a))}
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
 mesh.frustumCulled=false;mesh.renderOrder=order
 return {canvas,ctx:canvas.getContext('2d'),mesh,map}
}
// The whole horizon as one ring of strokes and names, one degree on the tape
// for one degree outside. Turning it costs a number, not a new picture.
const HIGH=.47
function horizon(){
 const cell=128,canvas=document.createElement('canvas');canvas.width=cell*4;canvas.height=cell*4
 const ctx=canvas.getContext('2d'),at=[],uv=[],mid=[]
 const quad=(a,w,y0,y1,u,v,du,dv)=>{for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){at.push(a+(i-.5)*w/AWAY,y0+(y1-y0)*j,0);uv.push(u+du*i,v+dv*j);mid.push(a)}}
 // One stroke fills the last cell; names have the first twelve.
 const place=i=>[i%4/4,1-(Math.floor(i/4)+1)/4]
 lit(ctx,()=>{for(let i=0;i<12;i++){const b=i*30,n={0:'N',90:'E',180:'S',270:'W'}[b]||String(b).padStart(3,'0');type(ctx,n.length>1?46:66,1);put(ctx,n,(i%4+.5)*cell,Math.floor(i/4)*cell+86,n.length>1?ink.mid:ink.bright,'center')}})
 ctx.fillStyle=ink.bright;ctx.fillRect(cell*3+20,cell*3+20,88,88)
 const [u,v]=place(15)
 for(let b=0;b<360;b+=2.5)quad(b*deg,b%30?.0032:.0046,HIGH,HIGH+(b%30?b%10?.011:.019:.027),u+.06,v+.06,.12,.12)
 for(let i=0;i<12;i++)quad(i*30*deg,.078,HIGH+.02,HIGH+.098,...place(i),.25,.25)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(at,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('mid',new T.Float32BufferAttribute(mid,1))
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide,
  uniforms:{map:{value:map},turn:{value:0},opacity:{value:0},reach:{value:look.tape}},
  // The nearest turn is found for the whole stroke, or one behind the head
  // would be torn across the view.
  vertexShader:'attribute float mid;uniform float turn;varying vec2 at;varying float side;void main(){at=uv;float a=position.x-turn;side=a-6.2831853*floor((mid-turn)/6.2831853+.5);gl_Position=projectionMatrix*modelViewMatrix*vec4('+AWAY+'*sin(side),position.y,-'+AWAY+'*cos(side),1.);}',
  fragmentShader:'uniform sampler2D map;uniform float opacity,reach;varying vec2 at;varying float side;void main(){gl_FragColor=texture2D(map,at);gl_FragColor.a*=opacity*(1.-smoothstep(reach*.8,reach,abs(side)));\n#include <colorspace_fragment>\n}'
 }))
 mesh.frustumCulled=false;mesh.renderOrder=2
 return mesh
}
// Time in the suit, by wearer: every room outside the base's own scene has a
// visor of its own, and the count goes on from one to the next.
const spent=new WeakMap()
const clockOf=(t,seconds=true)=>[t/3600,t/60%60,...seconds?[t%60]:[]].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')

export function visorHud(){
 let scene,group,list,card,strip,band,tape,digits,clock,flags=[],drawn={},state={},last,data={},since=0
 const at=new T.Quaternion(),head=new T.Quaternion(),turn=new T.Quaternion(),place=new T.Vector3(),size=new T.Vector3(),m=new T.Matrix4(),gaze=new T.Vector3(),hand=new T.Vector3(),world=new T.Vector3()
 function create(){
  scene=new T.Scene();group=new T.Group();scene.add(group)
  list=sheet(1200,700,.045,1.2);card=sheet(1200,720,.035,1.2)
  band=sheet(1700,150,HIGH+.02,1.7,0);strip=sheet(1320,140,-.55,1.32)
  digits=sheet(160,72,HIGH-.036,.16,2);clock=sheet(230,60,HIGH+.023,.23,2,.705);tape=horizon()
  flags=[0,1].map(()=>sheet(240,104,HIGH+.15,.24,3))
  group.add(list.mesh,card.mesh,band.mesh,strip.mesh,digits.mesh,clock.mesh,tape,...flags.map(f=>f.mesh))
 }
 // Each sheet is painted again only when its words have changed.
 const paint=(name,q,key,draw)=>{if(drawn[name]===key)return;drawn[name]=key;draw(q.ctx);q.map.needsUpdate=true}
 function words(q){
  paint('list',list,q.title+q.rows.join(),ctx=>{
   page(ctx,1200,700,q.title,q.name)
   let px=36,rows,step
   do{px-=2;step=px*1.36;type(ctx,px);rows=q.rows.map(r=>{const [head,...rest]=r.split('　'),x=Math.max(px*1.5,ctx.measureText(head).width+px*.5);return {head,x,lines:wrap(ctx,rest.join('　'),1092-x)}})}
   while(px>20&&rows.reduce((n,r)=>n+r.lines.length*step+px*.35,0)>560)
   lit(ctx,()=>{
    let y=104+step
    type(ctx,px)
    for(const r of rows){
     put(ctx,r.head,54,y,ink.dim)
     for(const line of r.lines){put(ctx,line,54+r.x,y);y+=step}
     y+=px*.35
    }
   })
  })
 }
 function controls(v){
  const rows=keys(v.visit),j=v.ja?1:2
  // A moving vehicle can cross many tenths of a metre between frames.
  // Sample the coordinates four times a second. Warnings run independently.
  const sample=Math.floor(v.tracking.time*4)
  if(state.sample!==sample||!state.details){
   state.sample=sample;state.details=suitDetails(data,v)
  }
  const [title,...values]=state.details
  paint('list',list,v.ja+rows.map(r=>r[0]+r[j]).join()+state.details.join(),ctx=>{
   page(ctx,1200,700,v.ja?'操作':'CONTROLS',title)
   const step=Math.min(63,442/rows.length)
   lit(ctx,()=>{
    type(ctx,30)
    values.forEach((value,i)=>put(ctx,value,54+276*(i%4),137+44*(i>>2),ink.bright,'left',260))
    hair(ctx,[[54,204],[1146,204]])
   })
   lit(ctx,()=>{for(const [i,r] of rows.entries()){
    const y=249+step*i
    let x=54
    for(const k of r[0])x=cap(ctx,k,x,y,25)+12
    type(ctx,v.ja?33:31);put(ctx,r[j],372,y,ink.bright,'left',774)
   }})
  })
 }
 // In whole percent, or the sheet would be painted again in every frame.
 const share=k=>Math.max(0,Math.min(1,Math.floor(100*data.suit[k]/SUIT[k])/100))
 function reserve(v){
  const {suit:s,state:q,endless}=data
  if(!s)return false
  const late=!endless&&q?.remaining-q?.back<600
  const cells=[['O2','oxygen'],['BATT','kwh'],['H2O','water']].map(([n,k])=>[n,endless?'--':Math.round(100*share(k))+'%',endless?1:share(k),!endless&&share(k)<.2])
  if(q)cells.push(['KPA',q.pressure.toFixed(1),+(q.pressure/40).toFixed(2),!endless&&q.pressure<20])
  const low=late||cells.some(c=>c[3]),full=late||state.menu>.01||state.shown>.01
  const times=q&&!endless&&(!data.inside||full)?[[v.ja?'残り':'LEFT',clockOf(q.remaining,full)],[v.ja?'帰り':'HOME',clockOf(q.back,full)]]:[]
  const hint=!v.waitForBridge
  paint('strip',strip,JSON.stringify([cells,times,late,v.ja,hint]),ctx=>{
   ctx.clearRect(0,0,1320,140);smoke(ctx,0,0,hint||low?1320:1060,140,.55,44)
   lit(ctx,()=>{
    for(const [i,[name,value,f,bad]] of cells.entries()){
     const x=48+176*i,w=142,c=bad?ink.amber:ink.bright
     type(ctx,25,2);put(ctx,name,x,45,bad?ink.amber:ink.dim)
     type(ctx,38,1);put(ctx,value,x,84,c)
     // How full, and the stroke below which it is a matter for concern.
     hair(ctx,[[x,106],[x+w,106]],ink.hair,2);hair(ctx,[[x,106],[x+w*f,106]],c,6)
     const limit=name==='KPA'?.5:.2;hair(ctx,[[x+w*limit,96],[x+w*limit,116]],ink.mid,2.5)
    }
    for(const [i,[name,value]] of times.entries()){
     const y=56+37*i
     type(ctx,25,2);put(ctx,name,772,y,late?ink.amber:ink.dim)
     type(ctx,31,1);put(ctx,value,862,y,late?ink.amber:ink.bright)
    }
    hair(ctx,[[746,30],[746,112]])
    if(!hint&&!low)return
    hair(ctx,[[1050,30],[1050,112]])
    if(hint)cap(ctx,'R STICK PUSH',1072,60,22)
    const warning=late?(v.ja?'帰還注意':'RETURN NOW'):(v.ja?'残量・圧力注意':'LOW RESERVE')
    type(ctx,26,1);put(ctx,low?warning:v.ja?'操作の一覧':'CONTROLS',1072,102,low?ink.amber:ink.mid,'left',200)
   })
  })
  return low
 }
 // The top line: who, where and how long, with the bearing between them.
 function above(v,heading){
  const lost=data.radio&&!data.radio.mbps
  const vehicle=v.waitForBridge?'CABIN':'LTV'
  const left='EV'+(data.person||1),where=lost?(v.ja?'通信なし':'NO SIGNAL'):data.seated?vehicle:data.inside?'CABIN':'EVA',time=clockOf(since)
  paint('band',band,left+where+!!data.inside,ctx=>{
   ctx.clearRect(0,0,1700,150)
   smoke(ctx,0,34,330,84,.55,34);smoke(ctx,1350,34,350,84,.55,34);if(!data.inside)smoke(ctx,360,0,980,150,.45,70)
   lit(ctx,()=>{
    const x=cap(ctx,left,44,85,27);type(ctx,29,3);put(ctx,where,x+20,86,lost?ink.amber:ink.bright,'left',190)
    type(ctx,25,3);put(ctx,'PET',1390,86,ink.dim)
   })
  })
  // Painted every second, so by itself and small.
  paint('clock',clock,time,ctx=>{ctx.clearRect(0,0,230,60);lit(ctx,()=>{type(ctx,31,1);put(ctx,time,216,44,ink.bright,'right')})})
  if(data.inside)return
  tape.material.uniforms.turn.value=heading
  const n=String(Math.round(heading/deg)%360).padStart(3,'0')
  paint('digits',digits,n,ctx=>{
   ctx.clearRect(0,0,160,72);lit(ctx,()=>{
    ctx.fillStyle=ink.bright;ctx.beginPath();ctx.moveTo(80,2);ctx.lineTo(90,18);ctx.lineTo(70,18);ctx.fill()
    box(ctx,34,22,92,46,ink.mid,2.5);type(ctx,33,1);put(ctx,n,80.5,57,ink.bright,'center')
   })
  })
 }
 // Places worth walking to, on the tape or at the end of it that is nearer.
 function places(heading,eye){
  const all=data.inside?[]:[...(data.state?.entrance?[{name:'LOCK',...data.state.entrance}]:[]),...(data.marks||[])]
  let before=9
  for(const [i,f] of flags.entries()){
   const p=all[i]
   f.on=!!p&&!!eye
   if(!f.on)continue
   const x=p.x-eye.x,y=p.y-eye.y,far=Math.hypot(x,y),a=onTape(bearing(x,y),heading),end=look.tape-1.2*deg,shown=Math.max(-end,Math.min(end,a)),out=shown!==a?Math.sign(a):0
   if(far<12){f.on=false;continue}
   const text=far<1000?Math.round(far)+' M':(far/1000).toFixed(1)+' KM'
   paint('flag'+i,f,p.name+text+out,ctx=>{
    ctx.clearRect(0,0,240,104);smoke(ctx,20,0,200,104,.45,40);lit(ctx,()=>{
     type(ctx,22,2);put(ctx,p.name,120,30,ink.mid,'center');type(ctx,25);put(ctx,text,120,60,ink.bright,'center')
     ctx.strokeStyle=ink.bright;ctx.lineWidth=3;ctx.beginPath()
     if(out){ctx.moveTo(120-out*8,72);ctx.lineTo(120+out*8,82);ctx.lineTo(120-out*8,92)}
     else{ctx.moveTo(110,74);ctx.lineTo(120,90);ctx.lineTo(130,74)}
     ctx.stroke()
    })
   })
   f.mesh.rotation.y=-shown
   f.mesh.position.y=Math.abs(shown-before)<6*deg?.1:0
   if(!f.mesh.position.y)before=shown
  }
 }
 return {
  // What the suit has left, from the same place as the wrist display.
  tell(q){data=q},
  draw(renderer,cam,v,rig,pose,{first,fade=0,eye}){
   const s=v.tracking
   if(!s||v.debug)return
   const upload=!scene&&v.visit&&renderer.xr.isPresenting
   if(!scene)create()
   if(first){
    const dt=last===undefined?0:Math.max(0,Math.min(.1,s.time-last));last=s.time
    if(data.eva)spent.set(data.eva,since=(spent.get(data.eva)||0)+dt)
    const {position:p,orientation:q}=pose.transform
    head.set(q.x,q.y,q.z,q.w)
    if(!dt&&!state.ready){at.copy(head);state.ready=true}
    trail(at,head,dt)
    gaze.set(0,0,-1).applyQuaternion(head)
    const w=s.grips?.left?.position
    const wrist=w?hand.set(w.x-p.x,w.y-p.y,w.z-p.z).angleTo(gaze):9
    const down=glance(state,{pitch:Math.asin(Math.max(-1,Math.min(1,gaze.y))),wrist,busy:vrOptions.mode==='feet'||!!v.off||!!s.notice&&s.time<s.until,dt})
    // Called up by the button, it goes when the wearer walks off. A ride
    // does not put it away.
    if(data.seated&&v.guide)delete v.guide.at
    else if(v.guide&&eye){v.guide.at??=eye.clone();if(v.guide.at.distanceTo(eye)>1)v.guide=null}
    const ease=(k,to)=>{state[k]=(state[k]||0)+(to-(state[k]||0))*(1-Math.exp(-dt/.09));return state[k]}
    const clear=1-Math.min(1,fade*1.6)
    // Upload the list at entry, but leave the shuttle window clear
    // even if the passenger looks down or presses the stick.
    const day=ease('day',v.panel?1:0),menu=v.waitForBridge?0:Math.max(ease('menu',v.guide&&!v.panel?1:0),v.panel?0:down)*(1-day)
    if(v.guide)state.sheet=v.pages?.[v.guide.page-1]||null
    else if(menu<.02||down)state.sheet=null
    if(menu>.01||upload)state.sheet?words(state.sheet):controls(v)
    if(v.panel)paint('card',card,v.panel.stamp,ctx=>{ctx.clearRect(0,0,1200,720);ctx.drawImage(v.panel.canvas,0,0)})
    m.fromArray(pose.transform.matrix).premultiply(rig).decompose(place,turn,size)
    group.position.copy(place)
    group.quaternion.setFromRotationMatrix(rig).multiply(at)
    // Looking steeply up or down, the way the head leans tells the bearing.
    world.set(0,0,-1).applyQuaternion(group.quaternion)
    if(Math.abs(world.z)>.94)world.set(0,world.z<0?1:-1,0).applyQuaternion(group.quaternion)
    const heading=bearing(world.x,world.y),low=reserve(v)
    above(v,heading);places(heading,eye)
    const open=Math.max(menu,day),idle=v.off?0:clear*Math.max(look.faint,.95*open),out=data.inside?0:idle
    list.mesh.material.opacity=menu*clear;card.mesh.material.opacity=day*clear
    strip.mesh.material.opacity=v.off?0:clear*Math.max(low?.98:look.faint,.95*open)
    band.mesh.material.opacity=clock.mesh.material.opacity=idle;digits.mesh.material.opacity=tape.material.uniforms.opacity.value=out
    for(const f of flags)f.mesh.material.opacity=f.on?out:0
    for(const o of [list,card,strip,band,digits,clock,...flags])o.mesh.visible=o.mesh.material.opacity>.01
    tape.visible=out>.01
    // The notice moves out of the way of an open list.
    v.hudOpen=open
   }
   drawSheets(renderer,scene,cam,upload&&group.children)
  }
 }
}
