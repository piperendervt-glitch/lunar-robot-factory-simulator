// Signs and displays inside the rooms. The crew shuttle also carries
// bilingual passenger placards. Returns seconds until the next update.
import {plan,futureGround} from './future-plan.mjs'
import {truckAt} from './future-haul.mjs'
import {trainAt} from './future-rail.mjs'
import {seenUtc} from './future-date.mjs'
// The approach that is being flown, for the screens in the shuttle and at
// the bridge. Written by trial-arrival.mjs.
export const descent={height:0,fall:0,speed:0,t:0,landed:true,docked:1}

const {sin,cos,PI,floor,max,min}=Math
const pad=(n,k=2)=>String(floor(n)).padStart(k,'0')
const sans='"Helvetica Neue",Arial,sans-serif'
function plate(c,w,h,bg,rim='#e9e6dc'){c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=rim;c.lineWidth=max(2,h*.03);c.strokeRect(h*.05,h*.05,w-h*.1,h-h*.1)}
function fit(c,text,x,y,size,wide,weight='bold'){c.font=weight+' '+size+'px '+sans;const k=min(1,wide/c.measureText(text).width);c.font=weight+' '+size*k+'px '+sans;c.fillText(text,x,y)}
const sign=(bg,...rows)=>(c,w,h)=>{plate(c,w,h,bg);c.fillStyle='#f3f1e8';c.textAlign='center';c.textBaseline='middle';rows.forEach((r,i)=>fit(c,r,w/2,h*(i+1)/(rows.length+1)+h*.02,h*(rows.length>1?.72/rows.length:.55),w*.84))}
function panel(c,w,h,title){
 c.fillStyle='#060d12';c.fillRect(0,0,w,h);c.fillStyle='#123240';c.fillRect(0,0,w,h*.11)
 c.fillStyle='#bfe3ea';c.textAlign='left';c.textBaseline='middle';c.font='bold '+h*.065+'px '+sans;c.fillText(title,w*.02,h*.058)
}
function gauge(c,x,y,w,h,label,value,unit,part,color='#63d8c0'){
 c.textAlign='left';c.textBaseline='alphabetic'
 c.fillStyle='#7fa3ad';c.font=h*.24+'px '+sans;c.fillText(label,x,y+h*.24)
 c.fillStyle='#eaf4f2';c.font='bold '+h*.40+'px '+sans;c.fillText(value,x,y+h*.68)
 const q=c.measureText(value).width;c.fillStyle='#7fa3ad';c.font=h*.22+'px '+sans;c.fillText(unit,x+q+h*.08,y+h*.68)
 c.fillStyle='#173039';c.fillRect(x,y+h*.80,w,h*.08);c.fillStyle=color;c.fillRect(x,y+h*.80,w*min(1,part),h*.08)
}
const ink='#dfeceb',soft='#7fa3ad',teal='#63d8c0',amber='#f0b45a',red='#ff6a4d'
const text=(c,s,x,y,size,color=ink,weight='600',align='left')=>{c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;c.font=weight+' '+size+'px '+sans;c.fillText(s,x,y)}
const clock=t=>{const d=new Date(Date.parse(seenUtc())+t*1000);return d.toISOString().slice(11,19)}
// Rows of a table: name, value, state colour.
function table(c,w,h,title,rows,widths=[.04,.52,.80]){
 panel(c,w,h,title)
 const n=rows.length,k=(h*.86)/n
 rows.forEach((r,i)=>{
  const y=h*.13+k*i
  c.fillStyle=i%2?'#0a161c':'#0d1c23';c.fillRect(w*.02,y,w*.96,k*.92)
  c.fillStyle=r[3]||teal;c.fillRect(w*.02,y,w*.010,k*.92)
  for(let j=0;j<3;j++)if(r[j]!==undefined)text(c,String(r[j]),w*(widths[j]+.01),y+k*.64,min(k*.54,h*.075),j===2?r[3]||teal:j?ink:soft,j?'bold':'600')
 })
}
function chart(c,x,y,w,h,f,color,lo=0,hi=1,n=90){
 c.strokeStyle='#1a333d';c.lineWidth=max(1,h*.008);for(let i=0;i<=4;i++){c.beginPath();c.moveTo(x,y+h*i/4);c.lineTo(x+w,y+h*i/4);c.stroke()}
 c.strokeStyle=color;c.lineWidth=max(2,h*.02);c.beginPath();for(let i=0;i<=n;i++){const v=(f(i/n)-lo)/(hi-lo);c.lineTo(x+w*i/n,y+h*(1-v))}c.stroke()
}
let relief
// The base from above, north up. Hill shading from the graded ground.
function chartOfBase(c,x,y,w,h,[x0,y0,x1,y1],t,marks=true){
 const k=min(w/(x1-x0),h/(y1-y0)),ox=x+(w-k*(x1-x0))/2,oy=y+(h+k*(y1-y0))/2,at=(a,b)=>[ox+k*(a-x0),oy-k*(b-y0)]
 const key=[x0,y0,x1,y1].join()
 if(relief?.key!==key){
  const n=220,m=Math.round(n*(y1-y0)/(x1-x0)),q=document.createElement('canvas');q.width=n;q.height=m
  const e=q.getContext('2d'),im=e.createImageData(n,m),dx=(x1-x0)/n,z=new Float32Array((n+1)*(m+1))
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)z[j*(n+1)+i]=futureGround(x0+i*dx,y1-j*dx)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=z[j*(n+1)+i],s=(z[j*(n+1)+i+1]-a+a-z[(j+1)*(n+1)+i])/dx,v=max(0,min(1,.42+.9*s)),p=4*(j*n+i);im.data[p]=18+46*v;im.data[p+1]=30+62*v;im.data[p+2]=38+68*v;im.data[p+3]=255}
  e.putImageData(im,0,0);relief={key,q}
 }
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.imageSmoothingEnabled=true
 c.drawImage(relief.q,...at(x0,y1),k*(x1-x0),k*(y1-y0))
 const line=(points,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach((p,i)=>{if(i%4===0||i===points.length-1)c.lineTo(...at(p.x,p.y))});c.stroke()}
 for(const r of [...plan.roads,...plan.lanes.map(l=>l.points)])line(r,'#8b9a9c',max(1.5,k*7))
 line(plan.rail.points,amber,max(1.5,k*4));line(plan.driver.track,'#5db7ff',max(2,k*6))
 const box=(p,a,b,color)=>{c.fillStyle=color;const q=at(p.x-a/2,p.y+b/2);c.fillRect(...q,max(2,k*a),max(2,k*b))}
 for(const p of plan.homes)box(p,16,p.length,'#7fd6c4');for(const p of plan.greenhouses)box(p,16,p.length,'#79b765')
 for(const p of plan.terraces)box(p,p.width,p.length,'#a7b3b5');box(plan.hall,plan.hall.width,plan.hall.length,'#d9dfdc');box(plan.factory,plan.factory.width,plan.factory.length,'#d9dfdc')
 for(const p of plan.domes){c.fillStyle='#8fe07c';c.beginPath();c.arc(...at(p.x,p.y),k*p.radius,0,7);c.fill()}
 for(const p of plan.pads){c.strokeStyle=ink;c.lineWidth=max(1.5,k*5);c.beginPath();c.arc(...at(p.x,p.y),k*62,0,7);c.stroke()}
 c.fillStyle='#4a86b8';for(const p of plan.towers)c.fillRect(...at(p.x-5,p.y+5),max(1.2,k*10),max(1.2,k*10))
 if(marks){
  const dot=(p,color,r=.011)=>{c.fillStyle=color;c.beginPath();c.arc(...at(p.x,p.y),h*r,0,7);c.fill();c.strokeStyle='#04090b';c.lineWidth=h*.003;c.stroke()}
  dot(truckAt(plan,t),amber);for(const p of trainAt(plan,t))dot(p,red,.008)
 }
 c.restore()
 return at
}
const wave=(t,a,b,c0)=>sin(t*a+b)*c0
const list={
 AIR(c,w,h,t){panel(c,w,h,'CABIN AIR');const k=[['PRESSURE',(56+.06*sin(t*.11)).toFixed(1),'kPa',.8],['OXYGEN',(19.6+.05*sin(t*.07)).toFixed(1),'kPa',.72],['CO2',(.31+.01*sin(t*.05)).toFixed(2),'kPa',.3],['TEMP',(22.4+.1*sin(t*.03)).toFixed(1),'°C',.6]];k.forEach((q,i)=>gauge(c,w*.08,h*(.16+.2*i),w*.84,h*.19,...q));return 2},
 LOCK(c,w,h){plate(c,w,h,'#d9d5c8','#2b2d2c');c.fillStyle='#b1331c';c.fillRect(w*.07,h*.05,w*.86,h*.17);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';fit(c,'BEFORE OPENING',w/2,h*.14,h*.075,w*.8);c.fillStyle='#23282a';c.textAlign='left';['1  Suits on, seals green','2  Partner check','3  Inner door shut','4  Vent, wait for 0 kPa','5  Open outer door'].forEach((s,i)=>fit(c,s,w*.1,h*(.32+.13*i),h*.062,w*.8,'600'))},
 HOME:sign('#1d4a7c','HOME'),WASH:sign('#1d4a7c','WASH'),LAUNDRY:sign('#1d4a7c','LAUNDRY'),
 MUSTER(c,w,h){plate(c,w,h,'#0f6b40');c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';fit(c,'SHELTER',w/2,h*.28,h*.24,w*.8);fit(c,'Air loss: masks, count to eight,',w/2,h*.56,h*.12,w*.86,'600');fit(c,'close the hatch, call control.',w/2,h*.75,h*.12,w*.86,'600')},
 PASSAGE:sign('#0f6b40','TO THE OTHER HOUSES'),
 OVEN(c,w,h,t){c.fillStyle='#04090b';c.fillRect(0,0,w,h);c.fillStyle='#8fe0ff';c.font='bold '+h*.7+'px Consolas,monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(pad(7+t/3600%12)+':'+pad(t/60%60),w/2,h*.54);return 20},
 FRIDGE(c,w,h){c.fillStyle='#04090b';c.fillRect(0,0,w,h);c.fillStyle='#8fe0ff';c.font='bold '+h*.62+'px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText('4 °C',w/2,h*.54)},
 FREEZER(c,w,h){c.fillStyle='#04090b';c.fillRect(0,0,w,h);c.fillStyle='#8fe0ff';c.font='bold '+h*.62+'px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText('−21 °C',w/2,h*.54)},
 READ(c,w,h){c.fillStyle='#dfe3dd';c.fillRect(0,0,w,h);c.fillStyle='#2c3336';c.font='bold '+h*.045+'px '+sans;c.textBaseline='top';c.fillText('Shift notes',w*.08,h*.06);for(let i=0;i<17;i++){c.fillStyle=i%6?'#59646a':'#1f5a7a';c.fillRect(w*.08,h*(.15+.045*i),w*(.55+.3*Math.abs(sin(i*2.7))),h*.014)}},
 NOTE(c,w,h){c.fillStyle='#0b1a22';c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,h*.2,0,h);g.addColorStop(0,'#24506b');g.addColorStop(1,'#d8a067');c.fillStyle=g;c.fillRect(0,0,w,h*.66);c.fillStyle='#17323a';c.beginPath();c.moveTo(0,h*.66);for(let i=0;i<=20;i++)c.lineTo(w*i/20,h*(.52-.09*sin(i*.9)-.05*sin(i*2.3)));c.lineTo(w,h*.66);c.fill();c.fillStyle='#cfe4e8';c.font='bold '+h*.1+'px '+sans;c.fillText('Good morning',w*.06,h*.80);c.font=h*.07+'px '+sans;c.fillText('Shift from 08:00, works 2',w*.06,h*.91)},
 BIKE(c,w,h,t){panel(c,w,h,'RIDE');gauge(c,w*.06,h*.2,w*.4,h*.5,'TIME',pad(21)+':'+pad(40),'',.7);gauge(c,w*.54,h*.2,w*.4,h*.5,'LOAD','140','W',.55)},
MAP(c,w,h,t){
  panel(c,w,h,'SOUTH POLE BASE');text(c,clock(t)+' UTC',w*.98,h*.075,h*.055,ink,'bold','right')
  const at=chartOfBase(c,w*.01,h*.125,w*.98,h*.865,[-250,-2480,1500,700],t)
  for(const [s,x,y] of [['PADS 1, 2, 4',220,620],['PAD 3',60,-1390],['MASS DRIVER',300,-900],['WORKS',760,-2380],['HOMES',800,-2030],['GLASS',430,-2170],['SOLAR PARK, 610 TOWERS',900,-700]])text(c,s,...at(x,y),h*.030,'#ffffff','bold')
  return 1
 },
 ROADS(c,w,h,t){panel(c,w,h,'ROADS AND RAIL');chartOfBase(c,w*.01,h*.125,w*.98,h*.865,[330,-2470,900,-1780],t);return 1},
 PADA(c,w,h,t){panel(c,w,h,'PAD 3');c.save();c.translate(w*.31,h*.57);for(const [r,s] of [[.40,'#30505b'],[.32,ink],[.06,amber]]){c.strokeStyle=s;c.lineWidth=h*.012;c.beginPath();c.arc(0,0,h*r,0,7);c.stroke()}for(let i=0;i<12;i++){const a=i*PI/6;c.fillStyle=teal;c.beginPath();c.arc(h*.32*cos(a),h*.32*sin(a),h*.013,0,7);c.fill()}c.strokeStyle='rgba(99,216,192,.7)';c.beginPath();c.moveTo(0,0);c.lineTo(h*.4*cos(t),h*.4*sin(t));c.stroke();c.restore()
  ;[['LANDER','ON PAD'],['CREW','CLEAR'],['BERM','CLOSED'],['LAMPS','12 OF 12']].forEach(([a,b],i)=>{text(c,a,w*.62,h*(.24+.19*i),h*.055,soft);text(c,b,w*.62,h*(.315+.19*i),h*.078,teal,'bold')});return .1},
 PADB(c,w,h){table(c,w,h,'ARRIVALS AND DEPARTURES',[['PAD 3','40 t cargo','ON PAD'],['PAD 1','Tanker','DAY 3',amber],['PAD 2','40 t cargo','DAY 6',amber],['PAD 4','Crew of 12','DAY 9',amber],['PAD 1','Return','DAY 11',soft]],[.03,.24,.70])},
 LANDER(c,w,h,t){panel(c,w,h,'LANDER ON PAD 3');gauge(c,w*.05,h*.16,w*.40,h*.24,'OXYGEN',(61.2+wave(t,.05,0,.1)).toFixed(1),'%',.61);gauge(c,w*.05,h*.43,w*.40,h*.24,'METHANE','58.9','%',.59);gauge(c,w*.05,h*.70,w*.40,h*.24,'BATTERY','94','%',.94);chart(c,w*.53,h*.2,w*.42,h*.62,x=>.5+.3*sin(x*7+t*.05)+.08*sin(x*31),amber);text(c,'Leg loads, 24 h',w*.53,h*.93,h*.05,soft);return 3},
 WEATHER(c,w,h,t){panel(c,w,h,'SPACE WEATHER');chart(c,w*.05,h*.2,w*.9,h*.42,x=>.16+.05*sin(x*40+t*.02)+.55*Math.exp(-(((x-.36)/.03)**2))*.6,amber);text(c,'Protons above 10 MeV, 3 days',w*.05,h*.72,h*.05,soft);text(c,'QUIET',w*.05,h*.90,h*.13,teal,'bold');text(c,'No shelter order',w*.42,h*.89,h*.065,ink);return 5},
 TRAINS(c,w,h){table(c,w,h,'TRAINS AND TRUCKS',[['T1','Iron, 120 t','MOVING'],['T2','Empty, at the works','LOADING',amber],['H4','Soil to the presses','MOVING'],['H7','Bricks to house 12','MOVING'],['R2','Survey, north road','RETURNING'],['TANK','Oxygen to pad 3','MOVING']],[.03,.16,.72])},
 POWER(c,w,h,t){panel(c,w,h,'POWER');gauge(c,w*.05,h*.16,w*.42,h*.30,'SOLAR PARK',(7.94+wave(t,.08,0,.03)).toFixed(2),'MW',7.94/8.97);gauge(c,w*.53,h*.16,w*.42,h*.30,'LOAD',(6.31+wave(t,.21,1,.05)).toFixed(2),'MW',6.31/8.97,amber);chart(c,w*.05,h*.54,w*.9,h*.36,x=>.72+.14*sin(x*6.28)+.02*sin(x*50+t*.03),teal);return 2},
 GRID(c,w,h,t){panel(c,w,h,'STORAGE AND LINES');for(let i=0;i<8;i++){const v=.62+.3*Math.abs(sin(i*2.1)),x=w*(.05+.115*i);c.fillStyle='#173039';c.fillRect(x,h*.18,w*.085,h*.52);c.fillStyle=v>.7?teal:amber;c.fillRect(x,h*(.18+.52*(1-v)),w*.085,h*.52*v);text(c,'B'+(i+1),x+w*.0425,h*.79,h*.055,soft,'600','center')}text(c,'2 000 V bus, all sections closed',w*.05,h*.92,h*.06,ink);return 9},
 ALARMS(c,w,h){table(c,w,h,'EVENTS',[['05:12','House 4, filter change due','INFO',soft],['04:47','Tower 318, slow turn','WATCH',amber],['03:30','Works, cell 2 tapped','DONE'],['02:05','Pad 3, stairs in place','DONE'],['00:51','North road, stone moved','DONE']],[.02,.15,.80])},
 CREW(c,w,h){table(c,w,h,'PEOPLE',[['Indoors','83',''],['Outdoors in suits','9','ALL WELL'],['In vehicles','4','ALL WELL'],['Total','96','']],[.03,.50,.68])},
 AIRMAP(c,w,h,t){panel(c,w,h,'AIR, BY HOUSE');for(let i=0;i<12;i++){const x=w*(.04+.16*(i%6)),y=h*(.18+.40*floor(i/6)),b=i===11;c.fillStyle=b?'#1a2226':'#0f3d3a';c.fillRect(x,y,w*.145,h*.35);text(c,'H'+(i+1),x+w*.0725,y+h*.11,h*.065,soft,'600','center');text(c,b?'BUILD':(56+.2*sin(i+t*.02)).toFixed(1),x+w*.0725,y+h*.24,h*.085,b?amber:ink,'bold','center')}return 5},
 PLAN(c,w,h){table(c,w,h,'TODAY',[['06:00','Shift change','NEXT',amber],['08:30','House 12, shell course 41',''],['10:00','Pad 3, unload 40 t',''],['13:00','Glasshouse 2, wheat cut',''],['16:00','Driver, coil check','']],[.02,.17,.82])},
 CALL(c,w,h){panel(c,w,h,'RADIO');['Loop 1  Pads','Loop 2  Roads','Loop 3  Works','Earth  1.3 s each way'].forEach((s,i)=>{c.fillStyle=i===1?'#174d49':'#0d1c23';c.fillRect(w*.04,h*(.17+.205*i),w*.92,h*.175);text(c,s,w*.08,h*(.28+.205*i),h*.075,i===1?teal:ink,'bold')})},
 SHIFT(c,w,h){c.fillStyle='#dfe3dd';c.fillRect(0,0,w,h);text(c,'Hand-over',w*.05,h*.13,h*.08,'#23323a','bold');['Cell 2 runs 15 °C cool. Watch it.','Tanker 4 pulls to the left when empty.','Visitors today: slow traffic near the stop.','Coffee is low. Ask for it on the next lander.'].forEach((s,i)=>text(c,'•  '+s,w*.05,h*(.29+.155*i),h*.068,'#33434b','500'))},
 OXYGEN(c,w,h,t){panel(c,w,h,'OXYGEN');chart(c,w*.05,h*.2,w*.9,h*.45,x=>.35+.45*x+.05*sin(x*24),'#8fc7ff');gauge(c,w*.05,h*.68,w*.42,h*.28,'IN TANKS','412','t',.68,'#8fc7ff');gauge(c,w*.53,h*.68,w*.42,h*.28,'PER DAY',(3.1+wave(t,.03,0,.02)).toFixed(2),'t',.6,'#8fc7ff');return 6},
 WATER(c,w,h,t){panel(c,w,h,'WATER');gauge(c,w*.05,h*.17,w*.9,h*.36,'IN TANKS','186','t',.74,'#4a9ff0');gauge(c,w*.05,h*.58,w*.9,h*.36,'RECOVERED','98.4','%',.984,'#4a9ff0');return 0},
 HOMES(c,w,h,t){panel(c,w,h,'HOUSES');gauge(c,w*.05,h*.17,w*.42,h*.36,'WARMEST','23.1','°C',.7);gauge(c,w*.53,h*.17,w*.42,h*.36,'COOLEST','20.8','°C',.5);gauge(c,w*.05,h*.58,w*.42,h*.36,'CO2','0.31','kPa',.3);gauge(c,w*.53,h*.58,w*.42,h*.36,'LEAK','0.02','%/d',.1);return 0},
 // The glasshouse. Red and blue make leaves; the figures are of its design.
 GREEN(c,w,h,t){panel(c,w,h,'GLASSHOUSE');gauge(c,w*.05,h*.16,w*.42,h*.38,'GROW LIGHT','17.5','klx',.7);gauge(c,w*.53,h*.16,w*.42,h*.38,'HUMIDITY',(64+wave(t,.04,0,.6)).toFixed(0),'%',.64);gauge(c,w*.05,h*.57,w*.42,h*.38,'CO2',(.12+wave(t,.03,1,.004)).toFixed(2),'kPa',.4);gauge(c,w*.53,h*.57,w*.42,h*.38,'LAMPS OFF IN',pad(5-floor(t/3600)%5)+':'+pad(59-floor(t/60)%60),'',.35,amber);return 5},
 DOMESIGN:sign('#0f6b40','WAY OUT'),WATERTANK:sign('#1d4a7c','WATER','1.8 m³'),
 CLOCKS(c,w,h,t){panel(c,w,h,'TIME');text(c,clock(t),w*.5,h*.46,h*.27,ink,'bold','center');text(c,seenUtc().slice(0,10)+'  UTC',w*.5,h*.63,h*.095,soft,'600','center');const d=Date.parse(seenUtc())+t*1000;[['TOKYO',9],['HOUSTON',-6],['PARIS',1]].forEach(([s,z],i)=>{text(c,s,w*(.18+.32*i),h*.80,h*.065,soft,'600','center');text(c,new Date(d+z*36e5).toISOString().slice(11,16),w*(.18+.32*i),h*.93,h*.115,teal,'bold','center')});return 1},
 LIFT:sign('#0f6b40','LIFT TO THE LOCK'),MASKS:sign('#b1331c','MASKS'),
 TON5:sign('#2a2c2b','5 t'),HEAT:sign('#b1331c','HOT WORK. FACE SHIELD AND COAT.'),WORKSIGN:sign('#1d4a7c','OXYGEN PLANT'),
 CELLS(c,w,h,t){panel(c,w,h,'MELT CELLS');for(let i=0;i<4;i++){const x=w*(.04+.24*i),v=[1612,1597,1608,1604][i]+3*sin(t*.11+i);text(c,'CELL '+(i+1),x,h*.24,h*.055,soft);text(c,v.toFixed(0),x,h*.38,h*.12,i===1?amber:ink,'bold');text(c,'°C',x+w*.15,h*.38,h*.05,soft);c.fillStyle='#173039';c.fillRect(x,h*.46,w*.2,h*.36);c.fillStyle='#d9702a';const k=[.62,.35,.78,.5][i];c.fillRect(x,h*(.46+.36*(1-k)),w*.2,h*.36*k);c.fillStyle='#6d6a66';c.fillRect(x,h*.80,w*.2,h*.02);text(c,(k*4.8).toFixed(1)+' t',x,h*.92,h*.06,ink)}return 1},
 GASES(c,w,h,t){panel(c,w,h,'OXYGEN LINE');gauge(c,w*.05,h*.16,w*.42,h*.3,'FLOW',(36.4+wave(t,.4,0,.4)).toFixed(1),'g/s',.62,'#8fc7ff');gauge(c,w*.53,h*.16,w*.42,h*.3,'PURITY','99.6','%',.996,'#8fc7ff');chart(c,w*.05,h*.54,w*.9,h*.36,x=>.55+.2*sin(x*9+t*.05)+.05*sin(x*47),'#8fc7ff');return 1},
 // The shuttle, its bridge and the hall at pad 3.
 S04EXIT(c,w,h){
  c.fillStyle='#e9e8de';c.fillRect(0,0,w,h)
  c.fillStyle='#136148';c.fillRect(w*.021,h*.033,w*.958,h*.52)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fffef5'
  fit(c,'非常口   EXIT',w*.5,h*.304,h*.314,w*.88)
  c.fillStyle='#16262a'
  fit(c,'圧力確認後に開放',w*.5,h*.68,h*.161,w*.91)
  fit(c,'CHECK PRESSURE FIRST',w*.5,h*.872,h*.124,w*.91)
 },
 S04AIR:sign('#174968','空調 ・ CABIN AIR','送風口をふさがないでください','KEEP VENT CLEAR'),
 S04MED:sign('#18604d','救急箱','FIRST AID'),
 S04OXY:sign('#174968','携帯酸素','PORTABLE OXYGEN'),
 S04FIRE:sign('#a03928','消火器','FIRE EXTINGUISHER'),
 S04PATCH:sign('#174968','気密補修具','SEAL KIT'),
 S04:cabinPlate('S04','連絡艇    CREW SHUTTLE'),
 TOPAD:sign('#1d4a7c','OUTSIDE   ·   PAD 3'),HOMESIGN:sign('#0f6b40','HOME 10'),
 TOBASE:sign('#0f6b40','↑   BASE   ·   HOME 10'),
 TOGATE(c,w,h){plate(c,w,h,'#0a3f86');c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';fit(c,'↑   GATE 3   SHUTTLE S04',w/2,h*.54,h*.44,w*.9)},
 GATE(c,w,h){c.fillStyle='#06141c';c.fillRect(0,0,w,h);c.fillStyle='#0a3f86';c.fillRect(0,0,w,h*.30);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';fit(c,'GATE',w/2,h*.16,h*.17,w*.8);fit(c,'3',w/2,h*.60,h*.46,w*.8);c.fillStyle=teal;fit(c,'SEAL TIGHT',w/2,h*.90,h*.085,w*.86)},
 DESCENT(c,w,h,t){
  const q=descent,tall=h>w;panel(c,w,h,tall?'S04':'S04 APPROACH')
  text(c,'HEIGHT',w*.07,h*.21,h*.055,soft);text(c,q.height<100?q.height.toFixed(q.landed?0:1):q.height.toFixed(0),w*.07,h*.35,h*.135,ink,'bold');text(c,'m',w*.93,h*.35,h*.07,soft,'600','right')
  text(c,q.fall<=-.05?'UP':'DOWN',w*.07,h*.46,h*.055,soft);text(c,Math.abs(q.fall).toFixed(1),w*.07,h*.58,h*.11,ink,'bold');text(c,'m/s',w*.93,h*.58,h*.06,soft,'600','right')
  text(c,'GROUND SPEED',w*.07,h*.68,h*.055,soft);text(c,q.speed.toFixed(1),w*.07,h*.80,h*.11,ink,'bold');text(c,'m/s',w*.93,h*.80,h*.06,soft,'600','right')
  c.fillStyle=q.landed?'#0f6b40':q.height<60?'#8a5510':'#123240';c.fillRect(0,h*.87,w,h*.13);text(c,q.landed?'ON THE PAD':q.height<60?'STAY SEATED':'PAD 3',w/2,h*.955,h*.07,'#fff','bold','center');return .1
 },
 DOCK(c,w,h,t){
  panel(c,w,h,'BRIDGE 3');const X=w*.36,Y=h*.60,k=h*.030
  c.strokeStyle='#30505b';c.lineWidth=h*.008;for(let r=1;r<4;r++){c.beginPath();c.arc(X,Y,r*k*4.2,0,7);c.stroke()}
  c.fillStyle='#24424c';c.beginPath();c.arc(X,Y,k*5.2,0,7);c.fill();c.strokeStyle=ink;c.stroke()
  c.save();c.translate(X,Y);c.rotate(-.38);c.fillStyle=teal;c.fillRect(k*5.2,-k*1.1,k*4,k*2.2);c.rotate(.68);c.restore()
  c.strokeStyle=teal;c.lineWidth=k*2.6;c.beginPath();c.moveTo(X+k*9.2*cos(.38),Y-k*9.2*sin(.38));c.lineTo(w*.98,Y+h*.02);c.stroke()
  ;[['SEAL','56.0 kPa'],['BRIDGE','DOCKED'],['HATCH','CLOSED']].forEach(([a,b],i)=>{text(c,a,w*.62,h*(.23+.24*i),h*.055,soft);text(c,b,w*.62,h*(.31+.24*i),h*.075,teal,'bold')})
 },
 ARRIVALS(c,w,h,t){
  c.fillStyle='#04090b';c.fillRect(0,0,w,h);const y=h*.23,rows=[['06:02','S04','NEARSIDE STATION','GATE 3','ON THE PAD',teal],['09:40','L27','CARGO  40 t','PAD 3','UNLOADING',amber],['14:15','S02','LOW LUNAR ORBIT','GATE 3','EXPECTED',ink]]
  text(c,'ARRIVALS',w*.015,h*.19,h*.15,amber,'bold');text(c,clock(t).slice(0,5)+' UTC',w*.985,h*.19,h*.15,ink,'bold','right')
  rows.forEach((r,i)=>{const Y=y+h*.245*(i+1)-h*.05;c.fillStyle=i%2?'#0a161c':'#0d1c23';c.fillRect(w*.01,Y-h*.175,w*.98,h*.225);[.02,.12,.22,.58,.76].forEach((x,j)=>text(c,r[j],w*x,Y,h*.155,j===4?r[5]:ink,j<2||j===4?'bold':'600'))});return 20
 },
 BASEMAP(c,w,h,t){
  panel(c,w,h,'WELCOME TO THE BASE');const at=chartOfBase(c,w*.01,h*.125,w*.98,h*.865,[60,-2480,1240,-1240],t)
  for(const [s,x,y] of [['CONTROL',110,-1225],['MASS DRIVER',470,-1480],['WORKS',700,-2400],['HOMES',760,-2010],['GLASSHOUSES',440,-2170],['LOOKOUT',960,-1560]])text(c,s,...at(x,y),h*.030,'#ffffff','bold')
  const [x,y]=at(277,-1377);c.fillStyle=red;c.beginPath();c.arc(x,y,h*.014,0,7);c.fill();text(c,'YOU ARE HERE',x+h*.025,y+h*.012,h*.036,red,'bold');return 2
 },
 MOONBASE(c,w,h){
  // The base under the low Earth, printed on enamel.
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#04070d');g.addColorStop(1,'#122033');c.fillStyle=g;c.fillRect(0,0,w,h)
  const e=c.createRadialGradient(w*.70,h*.27,h*.01,w*.72,h*.29,h*.15);e.addColorStop(0,'#d9ecf5');e.addColorStop(.5,'#5b9bd0');e.addColorStop(.97,'#1d4a86');e.addColorStop(1,'#1d4a8600');c.fillStyle=e;c.beginPath();c.arc(w*.72,h*.29,h*.15,0,7);c.fill()
  for(let k=0;k<4;k++){c.fillStyle=['#5e646b','#7d8084','#a3a29f','#c9c4ba'][k];c.beginPath();c.moveTo(0,h);for(let i=0;i<=90;i++){const x=i/90;c.lineTo(w*x,h*(.60+.085*k-.05*sin(x*(4+2*k)+k*1.9)-.012*sin(x*(23+7*k)+k)))}c.lineTo(w,h);c.fill()}
  c.fillStyle='#f3f1e8';for(let i=0;i<5;i++){const x=w*(.12+.095*i),y=h*(.80+.02*sin(i*2));c.beginPath();c.ellipse(x,y,w*.036,h*.055,0,PI,0);c.fill();c.fillStyle='#ffcf7a';c.fillRect(x-w*.006,y-h*.028,w*.012,h*.02);c.fillStyle='#f3f1e8'}
  c.fillStyle='#fff';c.textAlign='left';c.textBaseline='alphabetic';c.font='300 '+h*.10+'px '+sans;c.fillText('Welcome',w*.06,h*.19);c.font='600 '+h*.040+'px '+sans;c.fillText('96 people live here. Now it is one more.',w*.062,h*.255)
 },
 // A slow view over a lake at home on Earth, painted, not a photograph.
 WINDOW(c,w,h,t){
  const g=c.createLinearGradient(0,0,0,h*.62);g.addColorStop(0,'#3f6f9c');g.addColorStop(.7,'#c9d6d6');g.addColorStop(1,'#f0d9b5');c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let k=0;k<4;k++){c.fillStyle=['#8ea6b4','#64808d','#43606a','#2a4448'][k];c.beginPath();c.moveTo(0,h);for(let i=0;i<=80;i++){const x=i/80;c.lineTo(w*x,h*(.44+.045*k-.09*(1-k*.18)*(.5+.5*sin(x*(5+3*k)+k*2.1))-.03*sin(x*(17+9*k)+k)-.010*sin(x*61+k*5)))}c.lineTo(w,h);c.fill()}
  const y0=h*.62,q=c.createLinearGradient(0,y0,0,h);q.addColorStop(0,'#a9bfc2');q.addColorStop(.4,'#5d7f8c');q.addColorStop(1,'#1f3a45');c.fillStyle=q;c.fillRect(0,y0,w,h-y0)
  for(let i=0;i<240;i++){const d=(i/240)**1.7,y=y0+(h-y0)*d,x=w*((sin(i*127.1)*43758.5)%1+1)%1*w,s=.5+.5*sin(t*.6+i*1.9);c.fillStyle='rgba(235,240,232,'+(.05+.20*s*(1-d*.6))+')';c.fillRect((x+t*3*d)%w,y,w*(.01+.05*d),max(1,h*.0025*(1+3*d)))}
  c.fillStyle='#142a2a';for(let i=0;i<13;i++){const x=w*(.02+.022*i+.01*sin(i*5)),b=h*(1.0-.12*sin(i*.6)),k=h*(.25+.18*Math.abs(sin(i*3.3)));for(let j=0;j<7;j++){const y=b-k*j/7,r=k*.11*(1-j/8);c.beginPath();c.moveTo(x-r*1.6,y);c.lineTo(x,y-k*.24);c.lineTo(x+r*1.6,y);c.fill()}}
  return .12
 }
}
// Same enamel stock above the hatch and on the grab rails. A wider
// numeral block lets riders find the seat without reading both scripts.
function cabinPlate(code,caption){
 return (c,w,h)=>{
  c.fillStyle='#102836';c.fillRect(0,0,w,h)
  c.fillStyle='#e6e7de';c.fillRect(h*.034,h*.046,w-h*.068,h*.908)
  c.fillStyle='#15476b';c.fillRect(h*.05,h*.06,w*.28,h*.88)
  c.fillStyle='#f3f3e9';c.textAlign='center';c.textBaseline='middle'
  fit(c,code,w*.14+h*.05,h*.545,h*.75,w*.235)
  c.fillStyle='#172b39'
  fit(c,caption,w*.637,h*.53,h*.522,w*.609)
  c.fillStyle='#315976';c.fillRect(w*.96,h*.06,w*.017,h*.88)
 }
}
for(let i=1;i<=7;i++)list['ROW'+i]=cabinPlate(pad(i),'座席   SEAT')
export function drawPicture(canvas,p,t){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas
 c.setTransform(1,0,0,1,0,0);c.textAlign='left';c.textBaseline='alphabetic'
 if(/^CELL\d$/.test(p.name)){const i=+p.name[4]-1;panel(c,w,h,p.name.replace('L','L ').replace('CEL L','CELL ').replace('  ',' '));gauge(c,w*.06,h*.2,w*.4,h*.7,'MELT',([1612,1597,1608,1604][i]+3*sin(t*.11+i)).toFixed(0),'°C',.8,'#f0a05a');gauge(c,w*.54,h*.2,w*.4,h*.7,'CURRENT',(41+i*.7+.2*sin(t+i)).toFixed(1),'kA',.7);return 1}
 if(/^M\d$/.test(p.name)){plate(c,w,h,'#e4e1d6','#2b2d2c');c.fillStyle='#23282a';c.textAlign='center';c.textBaseline='middle';c.font='bold '+h*.62+'px '+sans;c.fillText(p.name[1],w/2,h*.54);return}
 const f=list[p.name]
 if(f)return f(c,w,h,t,p)
 if(/^CROP /.test(p.name))return void sign('#2f5d3a',p.name.slice(5))(c,w,h)
 if(/^[LH]\d$/.test(p.name)){plate(c,w,h,p.name[0]==='H'?'#1d4a7c':'#e4e1d6','#2b2d2c');c.fillStyle=p.name[0]==='H'?'#fff':'#23282a';c.textAlign='center';c.textBaseline='middle';c.font='bold '+h*.62+'px '+sans;c.fillText(p.name[1],w/2,h*.54)}
}
export const pictureList=list
