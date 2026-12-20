// The overview rotates with the Earth–Moon line. Project positions onto
// the plane of the lunar orbit, not onto a spline through camera cuts.
import {EARTH,MOON,TERMINAL} from './physics.mjs'
import {flightFrame,PRELUDE} from './opening.mjs'

export function transferPoint({earth,moon,lunarAxis:n,time,rangeToSite,altitude}){
 const axis=moon.map((q,i)=>(q-earth[i])/MOON.distance)
 const east=axis.map((_,i)=>n[(i+1)%3]*axis[(i+2)%3]-n[(i+2)%3]*axis[(i+1)%3])
 const project=unit=>-unit.reduce((sum,k,i)=>sum+k*earth[i],0)/MOON.distance
 return {x:project(axis),y:project(east),time,rangeToSite,altitude,
  earth:Math.max(0,Math.hypot(...earth)-EARTH.radius),
  moon:Math.max(0,Math.hypot(...moon)-MOON.radius)}
}

let cache
export function flightPath(plan){
 if(cache&&cache.tier===plan?.tier&&cache.landed===plan?.landed)return cache
 const path=[]
 // Sample by camera position, to resolve the short burns as well as the
 // three-day coast. Time ordering uses physical seconds throughout.
 const add=s=>{
  const f=flightFrame(s,Math.max(0,s-PRELUDE),plan)
  path.push({...transferPoint(f),phase:f.phase,local:f.local,vertical:s>=PRELUDE})
 }
 for(let i=0;i<8*(PRELUDE+TERMINAL.duration);i++)add(i/8)
 add(PRELUDE+TERMINAL.duration)
 const descent=path.filter(p=>p.rangeToSite!=null)
 cache={tier:plan?.tier,landed:plan?.landed,path,descent}
 return cache
}

export const chartHTML=`<figure id="flightChart">
 <figcaption><strong></strong><time></time></figcaption>
 <canvas width="576" height="176" aria-hidden="true"></canvas>
 <div class="distances"><span></span><span></span></div>
 <div class="approach" hidden><canvas width="576" height="176" aria-hidden="true"></canvas>
 <div class="distances"><span></span><span></span></div></div>
</figure>`
const amber='#ffca68',aqua='#6be3e6'
function layer(canvas){
 const g=canvas.getContext('2d')
 g.setTransform(2,0,0,2,0,0)
 g.clearRect(0,0,288,88)
 g.strokeStyle='#9fd0e31d'
 g.lineWidth=.65
 g.beginPath()
 for(let x=24;x<288;x+=24){g.moveTo(x,4);g.lineTo(x,84)}
 for(let y=14;y<88;y+=24){g.moveTo(4,y);g.lineTo(284,y)}
 g.stroke()
 return g
}
function circle(g,x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2)
 g.fillStyle=color;g.fill()
}
function drawTrack(g,points,now,xy){
 const [x,y]=xy(now)
 g.lineWidth=2
 g.lineJoin='round'
 g.strokeStyle=aqua
 g.beginPath()
 for(const p of points)if(p.time<now.time)g.lineTo(...xy(p))
 g.lineTo(x,y);g.stroke()
 g.lineWidth=1.5;g.strokeStyle='#c1d1de';g.setLineDash([4,4])
 g.beginPath();g.moveTo(x,y)
 for(const p of points)if(p.time>now.time)g.lineTo(...xy(p))
 g.stroke();g.setLineDash([])
 const side=x>215?-1:1,up=y>38?-1:1
 g.strokeStyle=amber;g.lineWidth=1
 g.beginPath();g.moveTo(x,y);g.lineTo(x+13*side,y+18*up);g.lineTo(x+18*side,y+18*up);g.stroke()
 g.fillStyle='#091622';g.fillRect(x+(side===1?20:-60),y+18*up-8,40,15)
 g.font='bold 12px monospace';g.textAlign=side===1?'left':'right'
 g.fillStyle=amber;g.fillText('LR–01',x+22*side,y+18*up+4)
 circle(g,x,y,6,'#121b23')
 circle(g,x,y,4,amber)
 circle(g,x,y,1.5,'#fffbe4')
}
function globe(g,x,r,lit,shade){
 // Discs are location symbols. Their centres are on the orbital scale.
 const gradient=g.createRadialGradient(x-r/2,63,1,x,66,r)
 gradient.addColorStop(0,lit);gradient.addColorStop(1,shade)
 circle(g,x,66,r,gradient)
 g.strokeStyle=lit;g.lineWidth=1;g.stroke()
}
function distance(m){
 return m<1000?m.toFixed(1)+' m':m<1e5?(m/1000).toFixed(1)+' km':
  Math.round(m/1000).toLocaleString('en-US')+' km'
}
export function drawFlightChart(element,f,plan,met,D){
 const now=transferPoint(f),{path,descent}=flightPath(plan)
 element.querySelector('strong').textContent=D('Flight path','飛行経路')
 element.querySelector('time').textContent=met
 const [from,to,range,height]=element.querySelectorAll('span')
 from.textContent=D('Earth ','地球から ')+distance(now.earth)
 to.textContent=D('Moon ','月まで ')+distance(now.moon)
 const [overview,profile]=element.querySelectorAll('canvas')
 const g=layer(overview)
 globe(g,24,13,'#9edfff','#1762a7')
 globe(g,264,9,'#f8fbff','#708696')
 drawTrack(g,path,now,p=>[24+240*p.x,66-240*p.y])
 const panel=element.querySelector('.approach')
 panel.hidden=now.rangeToSite==null
 if(panel.hidden)return
 // Change scales at actual changes of guidance. A fixed scale during
 // each burn keeps vertical and horizontal motion legible on approach.
 const start=f.seconds==null?descent.find(p=>p.vertical):f.local?descent.find(p=>p.local):
  f.engine==='belly'?descent.find(p=>p.phase==='braking'):descent[0]
 const leg=descent.slice(descent.indexOf(start))
 const h=layer(profile)
 h.fillStyle='#73848a';h.fillRect(4,74,280,7)
 h.fillStyle=aqua;h.fillRect(249,72,30,3)
 h.fillStyle='#f7fbfc';h.font='bold 12px sans-serif';h.textAlign='left'
 h.fillText(D('Lunar surface','月面'),8,68)
 drawTrack(h,leg,now,p=>[264-240*p.rangeToSite/(start.rangeToSite||1),74-62*p.altitude/start.altitude])
 range.textContent=D('To site (ground) ','着陸点まで（地表） ')+distance(now.rangeToSite)
 height.textContent=D('Altitude ','高度 ')+distance(now.altitude)
}
