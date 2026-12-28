// Every datagram between desk and rover carries a seal made with a secret file
// both hold. A stranger on the network can neither steer the rover nor pose as
// it. The seal does not hide the contents: that is the job of the private
// network the two are joined by.
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
const SIZE=32,most=4096
const stamp=(key,way,body)=>createHmac('sha256',key).update(way+'\n').update(body).digest('hex').slice(0,SIZE)
// way: 'order' or 'report', so that one can never be sent back as the other.
export function seal(key,way,message){const body=JSON.stringify(message);return Buffer.from(stamp(key,way,body)+body)}
export function open(key,way,bytes){
 if(bytes.length<=SIZE||bytes.length>most)return null
 const body=bytes.subarray(SIZE),want=Buffer.from(stamp(key,way,body)),got=bytes.subarray(0,SIZE)
 if(!timingSafeEqual(want,got))return null
 try{return JSON.parse(body.toString('utf8'))}catch{return null}
}
// The desk makes the file on first use. The rover needs a copy of it.
export function secret(path,make=false){
 if(!existsSync(path)){
  if(!make)throw Error('No key file at '+path)
  mkdirSync(dirname(path),{recursive:true});writeFileSync(path,randomBytes(32).toString('hex')+'\n',{mode:0o600,flag:'wx'})
 }
 const text=readFileSync(path,'utf8').trim()
 if(!/^[0-9a-f]{64}$/.test(text))throw Error('Not a key file: '+path)
 return Buffer.from(text,'hex')
}
