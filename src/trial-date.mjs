// Photo mode of the visit: choose the date the sky is seen at. A dialog on
// the screen, a board in the room for a headset. View only.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {plan} from './future-plan.mjs'
import {forecast,range,seenUtc} from './future-date.mjs'

const {PI,cos,sin,min,max}=Math
const pad=n=>String(n).padStart(2,'0')
export const iso=t=>new Date(t).toISOString().slice(0,19)+'Z'
const clip=t=>max(range[0],min(range[1],Math.round(t/6e4)*6e4))
// Calendar steps keep the day of the month where the month allows it.
export function shiftDate(t,field,n){
 const d=new Date(t)
 if(field==='hour')return clip(t+36e5*n)
 if(field==='day')return clip(t+864e5*n)
 const m=d.getUTCFullYear()*12+d.getUTCMonth()+(field==='year'?12*n:n),y=Math.floor(m/12),last=new Date(Date.UTC(y,m%12+1,0)).getUTCDate()
 return clip(Date.UTC(y,m%12,min(d.getUTCDate(),last),d.getUTCHours(),d.getUTCMinutes()))
}
export const fields=['year','month','day','hour']
// Dates with a view worth going to, checked with forecast().
export const presets=[
 ['film',plan.utc,'The day of the film: Sun behind the Earth','映像と同じ日。太陽の近くに細い地球'],
 ['half','2038-04-13T18:00:00Z','A wide Earth, Sun on the front of the base','太い三日月の地球。基地の正面に日が当たる'],
 ['gibbous','2036-01-01T00:00:00Z','Night at the base, nearly full Earth','基地は夜。満月のような地球'],
 ['cross','2037-04-05T00:00:00Z','Sun from the far side, long shadows','反対側からの光と長い影']
]
const compass=[['N','北'],['NE','北東'],['E','東'],['SE','南東'],['S','南'],['SW','南西'],['W','西'],['NW','北西']]
const bearing=(a,j)=>compass[Math.round(a/45)%8][j]
export function describe(utc,ja){
 const f=forecast(utc),j=ja?1:0,{sun,earth}=f
 const s=sun.lit<=0?(ja?'太陽　地平線か山のかげ（基地は夜）':'Sun: below the skyline (night at the base)'):
  (ja?'太陽　'+bearing(sun.az,1)+'、高さ '+sun.el.toFixed(1)+'°'+(sun.lit<1?'（一部が山のかげ）':''):
   'Sun: '+bearing(sun.az,0)+', '+sun.el.toFixed(1)+'° high'+(sun.lit<1?' (partly hidden)':''))
 const e=earth.up?(ja?'地球　'+bearing(earth.az,1)+'、高さ '+earth.el.toFixed(1)+'°、'+Math.round(100*earth.phase)+'% が明るい':
   'Earth: '+bearing(earth.az,0)+', '+earth.el.toFixed(1)+'° high, '+Math.round(100*earth.phase)+'% lit'):
  (ja?'地球　地平線の下':'Earth: below the skyline')
 return {lines:[s,e],...f}
}
// One drawing for both. The strip shows the whole skyline, north at both
// ends, with the Sun and the Earth at their true heights, five times taller.
export function drawSky(ctx,x,y,w,h,f){
 const base=y+h*.62,px=a=>x+w*(((a+180)%360)/360),py=e=>base-e*h*.075
 ctx.fillStyle='#02060a';ctx.fillRect(x,y,w,h)
 ctx.fillStyle='#4a4d4d';ctx.fillRect(x,base,w,y+h-base)
 if(f.sun.lit>0){
  const g=ctx.createRadialGradient(px(f.sun.az),py(f.sun.el),2,px(f.sun.az),py(f.sun.el),h*.32)
  g.addColorStop(0,'#ffffff');g.addColorStop(.12,'#ffe9b0');g.addColorStop(1,'rgba(255,220,140,0)')
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,base-y);ctx.clip();ctx.fillStyle=g;ctx.fillRect(x,y,w,h);ctx.restore()
 }
 const r=h*.085,X=px(f.earth.az),Y=py(f.earth.el)
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,base-y);ctx.clip()
 ctx.fillStyle='#16324a';ctx.beginPath();ctx.arc(X,Y,r,0,2*PI);ctx.fill()
 // Lit side towards the Sun.
 const left=((f.sun.az-f.earth.az+540)%360-180)<0?-1:1,k=1-2*f.earth.phase
 ctx.fillStyle='#8fc6ee';ctx.beginPath()
 ctx.arc(X,Y,r,-PI/2,PI/2,left<0)
 ctx.ellipse(X,Y,Math.abs(k)*r,r,0,PI/2,-PI/2,(k>0)===(left>0))
 ctx.fill();ctx.restore()
 ctx.fillStyle='#8fa3a8';ctx.font=Math.round(h*.12)+'px sans-serif';ctx.textAlign='center'
 for(const [a,n] of [[270,'W'],[0,'N'],[90,'E'],[180,'S']])ctx.fillText(n,min(x+w-12,max(x+12,px(a))),y+h*.93)
 ctx.textAlign='left'
}
export function dateBoard(){
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=720
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const mesh=new T.Mesh(new T.PlaneGeometry(1.2,.72),new T.MeshBasicMaterial({map:texture,color:new T.Color().setScalar(SENSOR/5)}))
 mesh.userData.debugGuide=mesh.userData.worn=true;mesh.visible=false
 let last=''
 return {mesh,paint(t,field,ja){
  const key=[t,field,ja].join()
  if(key===last)return
  last=key
  const d=new Date(t),q=describe(iso(t),ja)
  ctx.fillStyle='#07131a';ctx.fillRect(0,0,1200,720);ctx.fillStyle='#ffc374';ctx.fillRect(0,0,1200,10)
  ctx.font='bold 50px sans-serif';ctx.fillText(ja?'眺める日を選ぶ':'Choose the day to see',50,80)
  const words=[d.getUTCFullYear(),pad(d.getUTCMonth()+1),pad(d.getUTCDate()),pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())]
  const at=[50,320,500,690],wide=[230,140,140,250]
  words.forEach((w,i)=>{
   ctx.fillStyle=i===field?'#ffc374':'#1a323d';ctx.fillRect(at[i],115,wide[i],110)
   ctx.fillStyle=i===field?'#07131a':'#edf3ec';ctx.font='bold 78px Consolas,monospace';ctx.textAlign='center'
   ctx.fillText(w,at[i]+wide[i]/2,198)
  })
  ctx.textAlign='left';ctx.fillStyle='#b3cdcf';ctx.font='34px sans-serif';ctx.fillText('UTC',965,198)
  ctx.fillStyle='#edf3ec';ctx.font='38px sans-serif'
  q.lines.forEach((l,i)=>ctx.fillText(l,50,290+54*i,1100))
  drawSky(ctx,50,375,1100,200,q)
  ctx.fillStyle='#ffc374';ctx.font='34px sans-serif'
  for(const [i,l] of (ja?['左スティック　左右で項目、上下で増減　　左 X　おすすめの日へ','A　この日にする　　B　やめる　　（景色の見え方だけが変わります）']:
   ['Left stick: sideways picks, up and down changes   Left X: a suggested day','A: go to this day   B: cancel   (Only the view changes)']).entries())ctx.fillText(l,50,628+50*i,1100)
  texture.needsUpdate=true
 }}
}
export function dateCard({D,button,ja},t){
 const d=iso(t).slice(0,16),q=describe(iso(t),ja)
 return [D('Choose the day to see','眺める日を選ぶ'),
  '<div class="vrCard trialDate"><p>'+D('Sun, Earth, stars and shadows follow the date. Only the view changes. The base, the clock of the mission and your records stay as they are.','太陽、地球、星、影が、選んだ日のものになります。変わるのは見え方だけで、基地も、記録も変わりません。')+'</p>'+
  '<label>'+D('Date and time, UTC','日時（世界時 UTC）')+' <input type="datetime-local" id="trialDate" min="2020-01-01T00:00" max="2099-12-31T23:00" value="'+d+'"></label>'+
  '<label>'+D('Day of the year','1 年の中の日')+' <input type="range" id="trialDay" min="0" max="365" value="'+Math.floor((t-Date.UTC(new Date(t).getUTCFullYear(),0,1))/864e5)+'"></label>'+
  '<label>'+D('Hour','時刻')+' <input type="range" id="trialHour" min="0" max="23" value="'+new Date(t).getUTCHours()+'"></label>'+
  '<canvas id="trialSky" width="880" height="190" aria-hidden="true"></canvas><output id="trialSkyText">'+q.lines.join('<br>')+'</output>'+
  '<div class="days">'+presets.map(([id,,en,jp])=>button('trial:day-'+id,D(en,jp))).join('')+'</div>'+
  '<div class="row wrap">'+button('trial:date-go',D('Go to this day','この日にする'),'hot')+button('trial:date-close',D('Cancel','やめる'))+'</div></div>']
}
