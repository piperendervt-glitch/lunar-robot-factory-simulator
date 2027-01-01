// The program aboard the rover. It calls the desk, takes its orders and stops
// by itself when they fail to come (src/rover-onboard.mjs decides that).
//   node rover/rover.mjs --standin                    no hardware: a calculated rover
//   node rover/rover.mjs --hardware ./my-rover.mjs    the real one, once it exists
//        --desk 127.0.0.1:47800   where the desk listens
//        --key private/rover-key.txt
// A hardware file exports `default async()=>({wheel,track,sense,drive,close})`;
// src/rover-onboard.mjs says what sense and drive must do.
import {createSocket} from 'node:dgram'
import {randomBytes} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {onboard} from '../src/rover-onboard.mjs'
import {seal,open,secret} from './seal.mjs'
const arg=(name,other)=>{const i=process.argv.indexOf('--'+name);return i<0?other:process.argv[i+1]}
const [host,port]=arg('desk','127.0.0.1:47800').split(/:(?=\d+$)/)
const key=secret(arg('key',fileURLToPath(new URL('../private/rover-key.txt',import.meta.url))))
const clock=()=>performance.now()/1000
async function pretend(){
 const {standin}=await import('../src/rover-standin.mjs'),{environment}=await import('../src/earth-env.mjs'),{rover}=await import('../src/earth-rover.mjs')
 const field={ground:arg('ground','concrete'),slope:Number(arg('slope',0))},s=standin({e:environment('clear',{field})});let was=clock()
 return {wheel:rover.wheel,track:rover.track,drive:s.drive,sense(){const now=clock(),dt=Math.min(.1,now-was);was=now;s.advance(dt);return s.sense()}}
}
const file=arg('hardware'),hardware=process.argv.includes('--standin')?await pretend():file?await (await import(pathToFileURL(resolve(file)))).default():null
if(!hardware){console.error('Say --standin, or --hardware with a file.');process.exit(2)}
const nonce=randomBytes(8).toString('hex'),brain=onboard({hardware,nonce,wheel:hardware.wheel,track:hardware.track,
 kind:process.argv.includes('--standin')?'standin':hardware.kind??'bench'})
const socket=createSocket('udp4');let heard=-Infinity,spoke=-Infinity,said='',sent=0
socket.on('message',bytes=>{const now=clock(),m=open(key,'order',bytes);if(m&&brain.receive(m,now))heard=now})
socket.on('error',error=>console.error('Network: '+error.message))
function rest(code){
 clearInterval(beat)
 try{hardware.drive([0,0])}catch{code=1}
 try{Promise.resolve(hardware.close?.()).then(()=>process.exit(code),()=>process.exit(1))}catch{process.exit(1)}
}
const beat=setInterval(()=>{
 try{
  const now=clock(),report=brain.tick(now)
  // Nobody there: call twice a second, not fifty times.
  if(report&&(now-heard<5||now-spoke>=.5)){spoke=now;report.i=++sent;socket.send(seal(key,'report',report),Number(port),host,()=>{})}
  const word=brain.state+(brain.why?' ('+brain.why+')':'');if(word!==said)console.log(said=word)
 }catch(error){console.error(error);rest(1)}
},10)
for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>rest(0))
process.on('uncaughtException',error=>{console.error(error);rest(1)})
console.log(`Rover ${nonce} calls ${host}:${port}`)
