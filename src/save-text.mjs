// A late polar survey can outgrow a browser's per-origin storage even
// though the simulation still fits in memory. Keep the synchronous save
// on page exit. In the fallback only, store two ASCII codes per UTF-16
// unit (0x100..0x40ff), and escape non-ASCII units, including surrogates.
// v32 also fits triples of common JSON characters in 0x4100..0xc0ff.
// Numeric terrain records dominate late missions. Leave prior save slots
// untouched and support their two-character coding without any rounding.
const alphabet='0123456789.-,":e{}[]trufalsnoyix'
const codes=new Int8Array(128).fill(-1)
for(let i=0;i<alphabet.length;i++)codes[alphabet.charCodeAt(i)]=i

// U+0081 was never emitted unescaped. A block stands for just the inside
// of a numeric terrain map. Preserve enumeration order, even for negative
// keys (where sorting by row would change the result of JSON.stringify).
// Use 14-bit digits with continuation, and one UTF-16 unit for common
// integer pressures. Other values keep all 64 bits, including tiny cuts.
const GRID=129,BASE=256,MORE=16384,DOUBLE=54000
// 524288 is the v40 grid row stride, frozen here for future readers.
// South of the origin, insertion order often follows the wheel across
// rows instead of increasing east addresses.
const steps=[1,-1,524288,-524288,524289,-524289,524287,-524287]
function packGrid(s,begin,end){
 const bits=new DataView(new ArrayBuffer(8))
 const buf=new Uint16Array(8192)
 let out=String.fromCharCode(GRID),n=0,last=0,key=0,value,count=0,direction=0
 function put(a){
  buf[n++]=BASE+a
  if(n===buf.length){out+=String.fromCharCode(...buf);n=0}
 }
 function emit(){
  const d=key-last
  let tag=(d<0?-2*d:2*d+1)*2+(count>1?1:0)
  while(tag>=MORE){put(MORE+tag%MORE);tag=Math.floor(tag/MORE)}
  put(tag)
  if(count>1)put((direction<<8)+(count-2))
  if(Number.isInteger(value)&&value>=0&&value<DOUBLE)put(value)
  else{
   bits.setFloat64(0,value)
   // The four high bits travel in the marker. The other 15 bits of
   // each word fit in a single code unit below the surrogate range.
   let high=0
   for(let j=0;j<4;j++)high|=(bits.getUint16(2*j)>>>15)<<j
   put(DOUBLE+high)
   for(let j=0;j<4;j++)put(bits.getUint16(2*j)&32767)
  }
  last=key+(count-1)*steps[direction]
 }
 for(let i=begin;i<end;){
  if(s[i]!=='"')return
  const q=s.indexOf('":',i+1),comma=s.indexOf(',',q+2)
  if(q<0||q>=end)return
  const a=s.slice(i+1,q),b=s.slice(q+2,comma<0||comma>end?end:comma)
  const k=+a,v=+b
  // A field of the same name outside terrain, or noncanonical JSON,
  // must always round-trip literally. Only encode the known number form.
  if(!Number.isSafeInteger(k)||Math.abs(k)>=2**42||String(k)!==a||
     !Number.isFinite(v)||String(v)!==b)return
  const next=count===1&&v===value?steps.indexOf(k-key):direction
  if(count&&count<257&&v===value&&next>=0&&k===key+count*steps[next]){
   direction=next;count++
  }else{
   if(count)emit()
   key=k;value=v;count=1;direction=0
  }
  if(comma<0||comma>end)break
  i=comma+1
 }
 if(count)emit()
 put(0)
 return out+String.fromCharCode(...buf.subarray(0,n))
}
function unpackGrid(s,start){
 const bits=new DataView(new ArrayBuffer(8))
 const rows=[]
 let i=start,last=0,out=''
 function read(max){
  const v=s.charCodeAt(i++)-BASE
  if(!(v>=0&&v<=max))throw Error('Invalid terrain record')
  return v
 }
 for(;;){
  let digit=read(2*MORE-1),tag=digit%MORE,scale=1
  while(digit>=MORE){
   if(scale>=MORE**3)throw Error('Invalid terrain address')
   digit=read(2*MORE-1)
   scale*=MORE;tag+=digit%MORE*scale
  }
  if(!tag)break
  const run=tag%2?read(steps.length*256-1):0
  const count=tag%2?(run&255)+2:1,step=steps[run>>8],d=Math.floor(tag/2)-1
  const key=last+(d%2?-(d+1)/2:d/2)
  if(Math.abs(key)>=2**42)throw Error('Invalid terrain address')
  let value=read(DOUBLE+15)
  if(value>=DOUBLE){
   const high=value-DOUBLE
   for(let j=0;j<4;j++)bits.setUint16(2*j,read(32767)|((high>>j)&1)<<15)
   value=bits.getFloat64(0)
  }
  const suffix='":'+value
  for(let j=0;j<count;j++){
   rows.push('"'+(key+j*step)+suffix)
   if(rows.length===8192){out+=rows.join(',')+',';rows.length=0}
  }
  last=key+(count-1)*step
 }
 return {text:rows.length?out+rows.join(','):out.slice(0,-1),next:i}
}
function recodeText(s,unpack){
 const buf=new Uint16Array(8192)
 const chunk=n=>String.fromCharCode.apply(null,buf.subarray(0,n))
 let out='',n=0
 for(let i=unpack?1:0;i<s.length;i++){
  const a=s.charCodeAt(i)
  if(unpack){
   if(a<128)buf[n++]=a
   else if(a===128&&i+1<s.length)buf[n++]=s.charCodeAt(++i)
   else if(a===GRID){
    const {text,next}=unpackGrid(s,i+1)
    out+=chunk(n)+text;n=0;i=next-1
   }
   else if(a>=256&&a<16640){buf[n++]=(a-256)>>7;buf[n++]=a&127}
   else if(a>=0x4100&&a<=0xc0ff){
    const v=a-0x4100
    buf[n++]=alphabet.charCodeAt(v>>10)
    buf[n++]=alphabet.charCodeAt((v>>5)&31)
    buf[n++]=alphabet.charCodeAt(v&31)
   }else throw Error('Invalid packed save')
  }else if(a>=128){
   buf[n++]=128;buf[n++]=a
  }else if(codes[a]>=0&&codes[s.charCodeAt(i+1)]>=0&&codes[s.charCodeAt(i+2)]>=0){
   buf[n++]=0x4100+(codes[a]<<10)+(codes[s.charCodeAt(i+1)]<<5)+codes[s.charCodeAt(i+2)]
   i+=2
  }else if(s.charCodeAt(i+1)<128){
   buf[n++]=256+(a<<7)+s.charCodeAt(++i)
  }else buf[n++]=a
  if(n>=buf.length-2){out+=chunk(n);n=0}
 }
 return out+chunk(n)
}

export function recode(s,unpack){
 if(unpack)return recodeText(s,true)
 // Find maps in an already serialized save without parsing a second
 // world. The worker and the synchronous quota fallback share this path.
 const fields=/"(?:pressure|dz|passes|road)":\{(?="-?\d+":)/g
 let offset=0,out='~'
 while(fields.exec(s)){
  const begin=fields.lastIndex,end=s.indexOf('}',begin)
  if(end-begin<256)continue
  const block=packGrid(s,begin,end)
  if(!block)continue
  out+=recodeText(s.slice(offset,begin),false)+block
  offset=fields.lastIndex=end
 }
 return out+recodeText(s.slice(offset),false)
}

// Reject reports even if the current interval contains an earlier EVA copy.
export const developerWorld=w=>w?.crew?.eva?.unlimited||w?.span?.crew?.eva?.unlimited

// The worker holds the committed world, except for the records that only the
// main thread edits. Same keys, same order, same bytes as a save made there.
export function missionText(world,{operator,completions,project=world.project,pack}){
 if(developerWorld(world))throw Error('Developer world')
 const copy={...world,operator,completions,project}
 const json=JSON.stringify(copy)
 return pack?recode(json,false):json
}
