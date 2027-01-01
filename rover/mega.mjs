// USB bench adapter for rover/mega/mega.ino on Linux. Configure the tty first.
// No GPIO access. Only the explicit bench build can apply PWM.
// See docs/rover-bench.md for assumptions, limits and the wiring diagram.
import {openSync,readSync,writeSync,closeSync,constants,realpathSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const pulses=12*74.83 // Pololu #4886, rising edge of A only
const maxSeq=2147483647,staleMs=100 // bench assumption, below the independent 150 ms cutoff
const checksum=s=>[...s].reduce((a,c)=>a^c.charCodeAt(0),0).toString(16).toUpperCase().padStart(2,'0')
export const frame=body=>body+'*'+checksum(body)+'\n'
export function report(line){
 const body=line.slice(0,-3)
 if(!/^R,\d+,[01],\d+(,-?\d+){4}$/.test(body)||frame(body)!==line+'\n')throw Error('Invalid Mega reply')
 const [ack,on,us,...counts]=body.slice(2).split(',').map(Number)
 const rpm=counts.map(c=>c*60e6/(us*pulses))
 if(ack>maxSeq||us<1||us>staleMs*1000||rpm.some(r=>Math.abs(r)>10000))throw Error('Invalid Mega readings')
 return {ack,armed:on===1,rpm,counts,us}
}

// Synchronous, non-blocking transport. If it stalls, the Mega times out.
// A failed or disarmed session cannot be revived by queued traffic.
export function bench(port,clock=()=>performance.now(),probe=false){
 let sent=0,ack=0,at=-Infinity,rx='',failed=false,active=false,latest=null
 const pending=new Map()
 function transmit(left,right){
  if(sent>=maxSeq)throw Error('Restart the bench session')
  const line=frame(['D',++sent,left,right].join(','))
  if(port.write(line)!==line.length)throw Error('Short Mega write')
  pending.set(sent,clock())
  for(const [s,t] of pending){if(clock()-t<staleMs)break;pending.delete(s)}
 }
 function poll(){
  const now=clock()
  // A repeated acknowledgement must not keep even the zero-only probe alive.
  if(ack>0&&now-at>=staleMs)throw Error('Mega link timeout')
  rx+=port.read()
  for(let end;(end=rx.indexOf('\n'))!==-1;){
   const line=rx.slice(0,end);rx=rx.slice(end+1)
   if(line.length>96)throw Error('Oversize Mega reply')
   const r=report(line)
   if(probe&&r.armed)throw Error('Unexpected drive permission during zero check')
   if(r.ack>sent||r.ack<ack)throw Error('Unexpected Mega sequence')
   if(active&&!r.armed)throw Error('Local interlock opened')
   latest=r
   if(r.ack===ack)continue
   const issued=pending.get(r.ack)
   if(issued===undefined||now-issued>=staleMs)throw Error('Stale Mega acknowledgement')
   ack=r.ack;at=issued
   if(r.armed)active=true
  }
  if(rx.length>96)throw Error('Incomplete Mega reply')
 }
 function drive(pair){
  if(failed)throw Error('Bench interlock latched')
  try{
   if(!Array.isArray(pair)||pair.length!==2||!pair.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))throw Error('Invalid power')
   const moving=!!pair[0]||!!pair[1]
   if(moving&&!active)throw Error('Bench is not armed')
   poll()
   transmit(Math.round(pair[0]*1000),Math.round(pair[1]*1000))
  }catch(e){
   failed=true
   try{transmit(0,0)}catch{}
   throw e
  }
 }
 return {kind:'bench',wheel:.08,track:.18,drive,
  get armed(){return active&&!failed},get latest(){return latest},
  sense:()=>({volt:null,amp:null,rpm:latest?.rpm??[null,null,null,null],acc:null,gyro:null}),
  close(){failed=true;try{transmit(0,0)}finally{port.close()}}}
}
function usb(){
 const name=process.env.ROVER_TTY
 if(process.platform!=='linux'||!name||!/^\/dev\/ttyACM\d+$/.test(realpathSync(name)))throw Error('Select the Mega USB tty with ROVER_TTY on Linux')
 const fd=openSync(name,constants.O_RDWR|constants.O_NOCTTY|constants.O_NONBLOCK),buf=Buffer.alloc(1024)
 return {read(){
  try{return buf.toString('latin1',0,readSync(fd,buf,0,buf.length,null))}
  catch(e){if(e.code==='EAGAIN')return '';throw e}
 },write:line=>writeSync(fd,line),close:()=>closeSync(fd)}
}
async function start(probe){
 if(!probe&&process.env.ROVER_BENCH!=='WHEELS_LIFTED')throw Error('Bench operation is disabled. See docs/rover-bench.md.')
 const hw=bench(usb(),undefined,probe)
 try{
  // Opening USB can reset the Mega. Never send motion during startup.
  await wait(2000)
  console.log(probe?'Sending only zeros. Turn one wheel by hand.':'Keep wheels lifted. Open then close the local switch at zero.')
  const start=performance.now()
  let shown=null,answers=0
  while(performance.now()-start<30000){
   hw.drive([0,0])
   if(hw.latest&&hw.latest.ack!==shown?.ack){
    shown=hw.latest
    if(shown.ack>0)answers++
    if(probe&&(shown.counts.some(Boolean)||answers%50===1))console.log('ack',shown.ack,'armed',shown.armed,'FL FR RL RR',shown.counts)
   }
   if(!probe&&hw.armed)return hw
   await wait(10)
  }
  if(!probe||answers<2)throw Error('No sustained Mega response')
  hw.drive([0,0]) // check freshness again after the last wait
 }catch(e){try{hw.close()}catch{};throw e}
 hw.close()
}
export default ()=>start(false)
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await start(true)
