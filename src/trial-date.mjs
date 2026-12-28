// Photo mode of the visit: choose the date the sky is seen at. A dialog on
// the screen, a card on the visor for a headset. View only.
import {ink,type,lit,put,hair,box,cap,page} from './visor-ink.mjs'
import {plan} from './future-plan.mjs'
import {forecast,range,rideDay,seenUtc} from './future-date.mjs'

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
 ['film',rideDay,'The day of the ride: Sun on the base, Earth 60 % lit','案内の日。基地に日が当たり、地球は6割が明るい'],
 ['crescent',plan.utc,'Sun beside the Earth, a thin crescent','太陽の近くに細い地球'],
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
// The same sky in one colour for the visor: outlines, with the lit part of the
// Earth filled in.
function skyline(ctx,x,y,w,h,f){
 const base=y+h*.64,px=a=>x+w*(((a+180)%360)/360),py=e=>base-e*h*.075,r=h*.1
 hair(ctx,[[x,base],[x+w,base]],ink.mid,3)
 for(let a=0;a<360;a+=10)hair(ctx,[[x+w*a/360,base],[x+w*a/360,base+(a%90?a%30?7:12:20)]],ink.hair,2)
 type(ctx,24,1);for(const [a,n] of [[270,'W'],[0,'N'],[90,'E']])put(ctx,n,px(a),base+48,ink.mid,'center')
 put(ctx,'S',x+4,base+48,ink.mid);put(ctx,'S',x+w-4,base+48,ink.mid,'right')
 ctx.save();ctx.beginPath();ctx.rect(x,y-10,w,base-y+10);ctx.clip();ctx.strokeStyle=ctx.fillStyle=ink.bright;ctx.lineWidth=3
 if(f.sun.lit>0){
  const X=px(f.sun.az),Y=py(f.sun.el)
  ctx.beginPath();ctx.arc(X,Y,r*.62,0,2*PI);ctx.fill()
  for(let i=0;i<12;i++){const a=i*PI/6;hair(ctx,[[X+cos(a)*r,Y+sin(a)*r],[X+cos(a)*r*1.45,Y+sin(a)*r*1.45]],ink.bright,3)}
 }
 const X=px(f.earth.az),Y=py(f.earth.el),left=((f.sun.az-f.earth.az+540)%360-180)<0?-1:1,k=1-2*f.earth.phase
 ctx.strokeStyle=ink.mid;ctx.beginPath();ctx.arc(X,Y,r,0,2*PI);ctx.stroke()
 ctx.fillStyle=ink.bright;ctx.beginPath();ctx.arc(X,Y,r,-PI/2,PI/2,left<0);ctx.ellipse(X,Y,Math.abs(k)*r,r,0,PI/2,-PI/2,(k>0)===(left>0));ctx.fill()
 ctx.restore()
}
export function dateBoard(){
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=720
 const ctx=canvas.getContext('2d')
 let last=''
 return {canvas,stamp:0,paint(t,field,ja){
  const key=[t,field,ja].join()
  if(key===last)return
  this.stamp=last=key
  const d=new Date(t),q=describe(iso(t),ja)
  page(ctx,1200,720,ja?'眺める日を選ぶ':'SKY VIEW: DATE','UTC')
  const words=[d.getUTCFullYear(),pad(d.getUTCMonth()+1),pad(d.getUTCDate()),pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())]
  const at=[54,322,506,690],wide=[238,154,154,290]
  lit(ctx,()=>{
   for(const [i,w] of words.entries()){
    if(i===field)continue
    box(ctx,at[i],122,wide[i],104,ink.dim,2.5);type(ctx,72,2);put(ctx,w,at[i]+wide[i]/2,199,ink.bright,'center')
   }
   type(ctx,31);for(const [i,l] of q.lines.entries())put(ctx,l,54,282+46*i,ink.bright,'left',1092)
   skyline(ctx,54,372,1092,176,q)
   let y=632
   for(const row of ja?[[['L STICK'],'左右で項目　上下で増減',['X'],'おすすめの日'],[['A'],'この日にする',['B'],'やめる　（景色だけが変わります）']]:
    [[['L STICK'],'Pick and change',['X'],'Suggested day'],[['A'],'Go to this day',['B'],'Cancel (only the view changes)']]){
    let x=54
    for(const part of row){
     if(Array.isArray(part))x=cap(ctx,part[0],x,y,24)+14
     else{type(ctx,27);put(ctx,part,x,y,ink.mid);x=Math.max(x+ctx.measureText(part).width+34,500)}
    }
    y+=48
   }
  })
  // The field being changed is lit through, its number cut out.
  ctx.save();ctx.shadowColor='rgba(170,255,70,.5)';ctx.shadowBlur=14;ctx.fillStyle=ink.bright;ctx.beginPath();ctx.roundRect(at[field],122,wide[field],104,9);ctx.fill();ctx.restore()
  type(ctx,72,2);put(ctx,words[field],at[field]+wide[field]/2,199,ink.dark,'center')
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
