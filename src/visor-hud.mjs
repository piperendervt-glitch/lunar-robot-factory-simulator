// The menus of a headset, drawn on the inside of the visor. They turn with
// the helmet, a breath behind the head, and hang 1.6 m ahead where the eyes
// rest easily. A thin line stays faint at the lower rim. The list of controls
// comes up clear when it is called, or when the wearer looks down for it.
import * as T from 'three'
import {vrOptions} from './vr-options.mjs'
import {SUIT} from './eva-physics.mjs'

const AWAY=1.6,deg=Math.PI/180
export const look={down:-28*deg,up:-20*deg,wait:.5,faint:.5,lag:.07,slack:5*deg}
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
const ink='#eaf6f6',amber='#ffc97e',line='rgba(125,226,214,.75)'
export function pane(ctx,w,h){
 ctx.clearRect(0,0,w,h);ctx.shadowBlur=0
 const g=ctx.createLinearGradient(0,0,0,h)
 g.addColorStop(0,'rgba(5,16,24,.72)');g.addColorStop(1,'rgba(5,16,24,.6)')
 ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(6,6,w-12,h-12,30);ctx.fill()
 // Only the corners are drawn, like the marks of a sight.
 ctx.strokeStyle=line;ctx.lineWidth=4;const c=62
 for(const [x,y,a,b] of [[8,8,1,1],[w-8,8,-1,1],[8,h-8,1,-1],[w-8,h-8,-1,-1]]){
  ctx.beginPath();ctx.moveTo(x+a*c,y);ctx.lineTo(x+a*28,y);ctx.quadraticCurveTo(x,y,x,y+b*28);ctx.lineTo(x,y+b*c);ctx.stroke()
 }
 // Dark round every letter: the ground behind may be in full sun.
 ctx.shadowColor='rgba(0,8,14,.95)';ctx.shadowBlur=9
}
function sheet(w,h,y,wide=1.2){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const g=new T.PlaneGeometry(wide,wide*h/w,24,1),p=g.attributes.position
 // Bent round the head, every part as far away as the middle.
 for(let i=0;i<p.count;i++){const a=p.getX(i)/AWAY;p.setXYZ(i,AWAY*Math.sin(a),p.getY(i)+y,-AWAY*Math.cos(a))}
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
 mesh.frustumCulled=false
 return {canvas,ctx:canvas.getContext('2d'),mesh,map}
}
export function visorHud(lines,clock=String){
 let scene,group,list,card,strip,said='',row='',stamp,state={},last,data=null
 const at=new T.Quaternion(),head=new T.Quaternion(),turn=new T.Quaternion(),place=new T.Vector3(),size=new T.Vector3(),m=new T.Matrix4(),gaze=new T.Vector3(),hand=new T.Vector3()
 function create(){
  scene=new T.Scene();group=new T.Group();scene.add(group)
  list=sheet(1200,640,.02);card=sheet(1200,720,.02);strip=sheet(1200,96,-.56)
  group.add(list.mesh,card.mesh,strip.mesh)
 }
 function controls(v){
  const guide=(v.lines||lines)[v.ja?'ja':'en'],key=v.ja+guide.join('|')
  if(key===said)return
  said=key
  const {ctx,map}=list
  pane(ctx,1200,640)
  ctx.textAlign='left';ctx.textBaseline='alphabetic'
  ctx.fillStyle=amber;ctx.font='bold 56px "Yu Gothic UI",sans-serif';ctx.fillText(v.ja?'操作':'Controls',58,98)
  ctx.font='34px "Yu Gothic UI",sans-serif';ctx.fillText(v.ja?'左スティックを押すと歩き方を変更':'Press left stick to change how you walk',365,95,775)
  ctx.fillStyle=ink;ctx.font='600 44px "Yu Gothic UI",sans-serif'
  const step=Math.min(80,440/guide.length)
  for(const [i,t] of guide.entries())ctx.fillText(t,58,178+step*i,1084)
  map.needsUpdate=true
 }
 function reserve(v){
  const s=data?.suit,q=data?.state,f=k=>Math.floor(100*s[k]/SUIT[k])+'%'
  const low=!!s&&!data.endless&&(q?.remaining-q?.back<600||['oxygen','kwh','water'].some(k=>s[k]<.2*SUIT[k]))
  const text=s&&!data.endless?'O₂ '+f('oxygen')+'　BAT '+f('kwh')+'　H₂O '+f('water'):''
  const call=low&&q?(v.ja?'残り '+clock(q.remaining)+'　帰り '+clock(q.back):'Left '+clock(q.remaining)+'  Home '+clock(q.back)):v.ja?'右スティックを押す　操作':'Press right stick: controls'
  const key=text+call
  if(key!==row){
   row=key
   const {ctx,map}=strip
   ctx.clearRect(0,0,1200,96);ctx.shadowBlur=0
   ctx.fillStyle='rgba(5,16,24,.5)';ctx.beginPath();ctx.roundRect(48,26,1104,62,[0,0,22,22]);ctx.fill()
   ctx.shadowColor='rgba(0,8,14,.95)';ctx.shadowBlur=8
   ctx.strokeStyle=line;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(40,10);ctx.lineTo(70,26);ctx.lineTo(1130,26);ctx.lineTo(1160,10);ctx.stroke()
   ctx.font='600 34px "Yu Gothic UI",sans-serif';ctx.textBaseline='alphabetic'
   ctx.textAlign='left';ctx.fillStyle=low?amber:ink;ctx.fillText(text,74,72,600)
   ctx.textAlign='right';ctx.fillStyle=low?amber:ink;ctx.fillText(call,1126,72,500)
   map.needsUpdate=true
  }
  return low
 }
 return {
  // What the suit has left, from the same place as the wrist display.
  tell(q){data=q},
  draw(renderer,cam,v,rig,pose,{first,fade=0,eye}){
   const s=v.tracking
   if(!s||v.debug)return
   if(!scene)create()
   if(first){
    const dt=last===undefined?0:Math.max(0,Math.min(.1,s.time-last));last=s.time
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
    if(data?.seated&&v.guide)delete v.guide.at
    else if(v.guide&&eye){v.guide.at??=eye.clone();if(v.guide.at.distanceTo(eye)>1)v.guide=null}
    const ease=(k,to)=>{state[k]=(state[k]||0)+(to-(state[k]||0))*(1-Math.exp(-dt/.09));return state[k]}
    const lit=1-Math.min(1,fade*1.6)
    const day=ease('day',v.panel?1:0),menu=Math.max(ease('menu',v.guide&&!v.panel?1:0),v.panel?0:down)*(1-day)
    if(menu>.01)controls(v)
    if(v.panel&&stamp!==v.panel.stamp){
     stamp=v.panel.stamp
     card.ctx.clearRect(0,0,1200,720);card.ctx.drawImage(v.panel.canvas,0,0);card.map.needsUpdate=true
    }
    const low=reserve(v)
    list.mesh.material.opacity=menu*lit;card.mesh.material.opacity=day*lit
    strip.mesh.material.opacity=v.off?0:lit*Math.max(low?.95:look.faint,.95*Math.max(menu,day))
    for(const o of [list,card,strip])o.mesh.visible=o.mesh.material.opacity>.01
    // The notice moves out of the way of an open list.
    v.hudOpen=Math.max(menu,day)
    m.fromArray(pose.transform.matrix).premultiply(rig).decompose(place,turn,size)
    group.position.copy(place)
    group.quaternion.setFromRotationMatrix(rig).multiply(at)
   }
   const clear=renderer.autoClear
   renderer.autoClear=false
   try{renderer.render(scene,cam)}finally{renderer.autoClear=clear}
  }
 }
}
