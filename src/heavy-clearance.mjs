// A read-only survey at the last reported positions. The two directions of
// a half-turn cover every orientation of the symmetric contact sections.
import {heavyCollision,sweepOf,machine,EXCAVATOR,distance} from './heavy.mjs'
import {machineNames} from './heavy-names.mjs'
import {inField} from './terrain.mjs'

export const sight=30

// At the midpoint of a straight segment, every section centre is within
// half a segment of all its possible positions. For a turn, the arc length
// bounds the displacement. Only an unpadded contact can raise an alarm.
function first(probe,a,b,scale){
 const mid=(a+b)/2,pad=scale*(b-a)/2
 if(!probe(mid,pad))return
 if(pad>.002)return first(probe,a,mid,scale)||first(probe,mid,b,scale)
 for(const at of [mid,b]){
  const hit=probe(at,0)
  if(hit)return {...hit,at}
 }
}
function turn(w,t,x,y,a,sign,angle=Math.PI){
 return first((v,pad)=>heavyCollision(w,t,x,y,a+sign*v,pad),0,angle,sweepOf(t))
}
function straight(w,t,a,sign,metres=sight){
 const dx=sign*Math.cos(a),dy=sign*Math.sin(a)
 const probe=(s,pad)=>heavyCollision(w,t,t.x+dx*s,t.y+dy*s,a,pad)
 // Limit each search radius so that a distant order doesn't query the
 // building index across the entire survey.
 for(let start=0;start<metres;start+=sight){
  const hit=first(probe,start,Math.min(start+sight,metres),1)
  if(hit)return hit
 }
}
export function heavyClearance(w,t){
 const {x,y,a=0}=t
 const now=heavyCollision(w,t,x,y,a)
 if(now){
  const hit={...now,at:0}
  return {front:hit,rear:hit,left:hit,right:hit}
 }
 return {front:straight(w,t,a,1),rear:straight(w,t,a,-1),
  left:turn(w,t,x,y,a,1),right:turn(w,t,x,y,a,-1)}
}
const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
// First leg only. A route can require a second pivot to line up a drum
// with the cut or bin after reaching the destination.
export function departure(w,t,room,goal){
 if(!goal||!inField(goal.x,goal.y))return
 const d=distance(t,goal)
 if(!Number.isFinite(d))return
 const a=t.a||0,heading=d<.055?goal.a??a:Math.atan2(goal.y-t.y,goal.x-t.x)
 const yaw=delta(heading-a),pivot=yaw>0?room.left:room.right
 if(pivot&&pivot.at<=Math.abs(yaw))return {stage:'turn',hit:pivot}
 if(d<.055)return
 const ahead=!yaw&&d<=sight?room.front:straight(w,t,heading,1,d)
 if(ahead&&ahead.at<=d)return {stage:'straight',hit:ahead}
 if(goal.a==null)return
 const adjustment=delta(goal.a-heading)
 if(!adjustment)return
 const hit=turn(w,t,goal.x,goal.y,heading,Math.sign(adjustment),Math.abs(adjustment))
 if(hit)return {stage:'arrive',hit}
}

const obstacles={
 edge:['survey limit','測量範囲の端'],base:['base','基地'],site:['structure','構造物'],
 reactor:['reactor','原子炉'],lander:['lander','着陸機'],frame:['frame','フレーム'],
 tower:['solar tower','太陽電池塔'],debris:['debris','落下部材'],cart:['rail cart','運搬台車']
}
function obstacle(w,hit,D){
 if(hit.rock)return D('rock','岩')
 if(hit.rover)return D('rover ','ローバー ')+String(w.rovers.indexOf(hit.rover)+1).padStart(2,'0')
 if(hit.walker)return D('crew member','船外活動中の人')
 if(hit.park)return D('solar park ','発電所 ')+hit.park.id
 if(hit.other)return (hit.other.kind==='shop'?D('workshop','重工場'):hit.other.kind==='excavator'?D('excavator','掘削機'):machineNames(D)[hit.other.kind])+' #'+hit.other.id
 return D(...obstacles[hit.kind])
}
const outline=t=>(machine(t)||EXCAVATOR).sections
const digs=t=>!t.kind||t.kind==='excavator'
function part(hit,D,t){
 if(!digs(t))return Math.abs(hit.u)<2?D('body','車体'):hit.u<0?D('rear','後ろ側'):D('front','前側')
 return Math.abs(hit.u)<2?D('chassis','車体'):hit.u<0?D('rear drum','後ろのドラム'):D('front drum','前のドラム')
}
export function routeWarning(w,t,room,goal,D,label){
 const result=departure(w,t,room,goal)
 if(!result)return ''
 const {stage,hit}=result
 const when=stage==='turn'?D('Turning to leave','出発の旋回で'):stage==='arrive'?D('Turning on arrival','到着時の旋回で'):
  D('After '+hit.at.toFixed(2)+' m',hit.at.toFixed(2)+' m 進むと')
 const a=part(hit,D,t),b=obstacle(w,hit,D)
 return '<div class="heavyAlert red">'+label+' · '+D(when+', the '+a+' will hit the '+b+'.',when+'、'+a+'が'+b+'に当たります。')+'</div>'
}

// The nose is up regardless of camera pan. A ghost circle marks the
// section at its first contact, not the centre of the obstacle.
function diagram(t,room){
 const color=room.left||room.right?'#ff9278':'#ffcd73'
 const sweep=sweepOf(t),size=Math.ceil(Math.max(64,sweep*10+8))
 let art='<circle r="'+sweep*10+'" stroke="'+color+'" stroke-width="3" stroke-dasharray="6 5" fill="'+color+'15"/>'+
  '<path d="'+(digs(t)?'M-22 -28H22V28H-22Z M-17.5 -50H17.5V-32H-17.5Z M-17.5 32H17.5V50H-17.5Z':
   machine(t).boxes.map(([u,v,a,b])=>'M'+-10*(v+b)+' '+-10*(u+a)+'h'+20*b+'v'+20*a+'h'+-20*b+'Z').join(' '))+'" stroke="#bfd5df" fill="#273f50"/>'+
  '<path d="M-10 0L0 -16L10 0M0 -16V15" stroke="#83fff1" stroke-width="5"/>'
 for(const [hit,sign] of [[room.left,1],[room.right,-1]])if(hit){
  const a=sign*hit.at,x=-10*hit.u*Math.sin(a),y=-10*hit.u*Math.cos(a)
  art+='<circle cx="'+x+'" cy="'+y+'" r="'+Math.max(...outline(t).filter(q=>q.u===hit.u).map(q=>q.r))*10+'" stroke="#ff9278" stroke-width="3" fill="#ff927839"/>'
 }
 for(const rover of new Set([room.left?.rover,room.right?.rover]))if(rover){
  const a=t.a||0,x=rover.x-t.x,y=rover.y-t.y
  art+='<circle cx="'+10*(x*Math.sin(a)-y*Math.cos(a))+'" cy="'+(-10*(x*Math.cos(a)+y*Math.sin(a)))+'" r="6" fill="#ff9278"/>'
 }
 return '<svg viewBox="'+[-size,-size,2*size,2*size].join(' ')+'" aria-hidden="true">'+art+'</svg>'
}
export function clearancePanel(w,t,room,D){
 const gap=(label,hit)=>'<b'+(hit&&hit.at<sweepOf(t)?' class="red"':'')+'>'+label+' '+
  (hit?hit.at.toFixed(2)+' m · '+obstacle(w,hit,D):D('≥ '+sight+' m',sight+' m以上'))+'</b>'
 const turn=(direction,hit)=>{
  if(!hit)return ''
  const angle=(hit.at*180/Math.PI).toFixed(1)+'°',a=part(hit,D,t),b=obstacle(w,hit,D)
  return '<div class="red">'+D(direction+' '+angle+' · '+a+' hits '+b,direction+' '+angle+' で'+a+'が'+b+'に接触')+'</div>'
 }
 return '<div class="heavySpace">'+diagram(t,room)+'<div><div class="flex wrap">'+
  gap(D('Ahead','前の空き'),room.front)+gap(D('Behind','後ろの空き'),room.rear)+'</div>'+
  D('Turning radius ','旋回半径 ')+sweepOf(t).toFixed(2)+' m'+
  (w.terrain.estimated?D(' · Last report',' ・ 最後に受信した位置'):'')+
  turn(D('Left','左'),room.left)+turn(D('Right','右'),room.right)+'</div></div>'
}

// CSS-pixel survey overlays shared by the order chart and the atlas.
export function sweepOnMap(g,F,t,room){
 const r=sweepOf(t)*F.scale
 if(r<2)return
 const color=room?.left||room?.right?'#ff9278':'#ffcd73'
 g.save();g.translate(...F.pixel(t))
 g.beginPath();g.arc(0,0,r,0,2*Math.PI)
 g.fillStyle=color+'19';g.fill()
 g.setLineDash([4,3])
 g.strokeStyle='#061622';g.lineWidth=3.5;g.stroke()
 g.strokeStyle=color;g.lineWidth=1.8;g.stroke()
 g.restore()
}
