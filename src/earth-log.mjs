// What a run leaves behind, in the units a real rover would report.
import {attitude,speed} from './earth-rover.mjs'
export const RATE=50
const columns=['time_s','left_order','right_order','battery_V','battery_A','charge',
 ...['fl','fr','rl','rr'].map(k=>'rpm_'+k),'accel_x_ms2','accel_y_ms2','accel_z_ms2','gyro_x_dps','gyro_y_dps','gyro_z_dps',
 'roll_deg','pitch_deg','yaw_deg','x_m','y_m','z_m','speed_ms','travelled_m',
 ...['fl','fr','rl','rr'].map(k=>'slip_'+k),...['fl','fr','rl','rr'].map(k=>'sinkage_mm_'+k),'wind_ms','energy_J','ground']
export function recorder(){
 const log={on:false,rows:[],about:null,next:0,
  begin(e,p){log.on=true;log.rows=[];log.next=0;const {tuned,field,...weather}=e;log.about={weather,rover:{...p},...(tuned?{corrected_ground:Object.fromEntries(Object.entries(tuned).flatMap(([g,by])=>Object.entries(by).map(([k,v])=>[g+'_'+k,v])))}:{})}},
  stop(){log.on=false},
  // Called after every slice of 0.02 s or less. Times are the rover's own.
  take(o){
   if(!log.on)return
   if(!log.rows.length){log.zero=o.t;log.used=o.used;log.way=o.way;log.next=0}
   const t=o.t-log.zero
   if(t<log.next-1e-6)return
   log.next+=1/RATE
   const a=attitude(o),d=180/Math.PI
   log.rows.push([t,o.power[0],o.power[1],o.volts,o.amps,o.charge,...o.wheels.map(w=>w.omega*30/Math.PI),...o.accel,...o.spin.map(v=>v*d),a.roll,a.pitch,a.yaw,...o.pos,speed(o),o.way-log.way,
    ...o.wheels.map(w=>w.slip),...o.wheels.map(w=>w.sink*1000),Math.hypot(...o.wind),o.used-log.used,o.wheels[0].ground])
  }}
 return log
}
// The settings come first, on lines that begin with a hash.
export const sheet=log=>'\ufeff'+Object.entries(log.about||{}).map(([k,v])=>'# '+k+' '+Object.entries(v).map(([a,b])=>a+'='+(typeof b==='number'?+b.toFixed(5):b)).join(' ')).concat(columns.join(','),log.rows.map(r=>r.map(v=>typeof v==='number'?+v.toFixed(5):v).join(','))).flat().join('\r\n')+'\r\n'
export function sum(log){
 const at=k=>columns.indexOf(k),rows=log.rows,a=rows[0],b=rows.at(-1)
 if(!a)return {way:0,straight:0,turned:0,top:0,amps:0,energy:0}
 const most=k=>rows.reduce((m,r)=>Math.max(m,Math.abs(r[at(k)])),0)
 // Whole turns count too.
 let turned=0;for(let i=1;i<rows.length;i++){const d=rows[i][at('yaw_deg')]-rows[i-1][at('yaw_deg')];turned+=((d+540)%360+360)%360-180}
 return {way:b[at('travelled_m')],straight:Math.hypot(b[at('x_m')]-a[at('x_m')],b[at('y_m')]-a[at('y_m')]),turned,top:most('speed_ms'),amps:most('battery_A'),energy:b[at('energy_J')]}
}
