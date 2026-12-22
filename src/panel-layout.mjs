// Metric layout on the developed sheet. The CPU and shader use integers
// small enough to be exact even on successive plates of a long deck.
export const pitch=.62, inset=.020, spacing=.12
export const panelCount=w=>Math.max(1,Math.round(w/pitch))
export const fastenerRow=w=>{
 const run=w-2*inset,count=Math.max(1,Math.round(run/spacing+1e-5))
 return Array.from({length:count+1},(_,i)=>inset+run*i/count)
}
export const serial=part=>Math.round(part*1024)%100
// part: seed of the assembly's leading carrier, shared by all its numbers.
export function panelPlan(w,h,seed,i=0,j=0,{label=false,white=false,part=0,plain=false}={}){
 const short=Math.min(w,h)
 if(short<.12)return {corners:false}
 if(short<.22)return {corners:true}
 const code=(Math.round(seed*4096)+(31+13*j)*i+(47+17*j)*j)%101
 const hatch=short>=.4&&code<34
 const number=label&&!plain&&short>=.45?serial(part):null
 const shape=hatch||number!==null?0:white&&label&&short>.32?1:
  (code+Math.floor(Math.max(w,h)/short+.001))%3
 return {corners:true,shape,hatch,number}
}

// A seven-stroke stencil. From low bit to high bit: top, upper right,
// lower right, bottom, lower left, upper left, centre. Normalised height 1.
export const digits=[63,6,91,79,102,109,125,7,127,111]
export function inkAt(d,x,y){
 const mask=digits[d],side=x<0?y>0?32:16:y>0?2:4
 const row=Math.abs(y)<.215?64:y>0?1:8
 const dx=Math.abs(x),dy=Math.abs(y)
 return !!((mask&side)&&Math.abs(dx-.242)<=.069&&dy>=.046&&dy<=.441||
  (mask&row)&&Math.abs(dy-(row===64?0:.43))<=.069&&dx>=.029&&dx<=.212)
}
