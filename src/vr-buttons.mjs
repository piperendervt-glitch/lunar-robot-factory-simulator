import {vrOptions} from './vr-options.mjs'

// Quest Touch may report a partial squeeze while just holding the grip.
// Digital-only devices still provide the pressed bit.
const squeeze=b=>b?.value==null?b?.pressed:b.value>=.6
export const padDown=pad=>pad?.buttons.some((b,i)=>i===1?squeeze(b):b.pressed||b.value>.1)
const tools=new Set(['inspect','part','patch','calibrate'])

// Decide ownership on the trigger edge. Opening or closing a board and
// changing the grip pressure cannot turn a held trigger into a new step.
export function debugTrigger(pad,board){
 return board||vrOptions.mode!=='feet'||!!squeeze(pad?.buttons[1])
}
export function feetTrigger(v,side,pad){
 const held=v.tracking.footTriggers??={}
 if(!pad?.buttons[0]?.pressed){delete held[side];return false}
 if(v.debug?.blocked)return held[side]=false
 return held[side]??=!(v.debug&&debugTrigger(pad,false))
}

// Sample raw edges even while inhibited. A trigger held through the end
// of a swing must be released and pressed again to initiate an action.
export function suitButtons(v,left,right,last){
 const buttons={visor:right?.buttons[4]?.pressed,return:right?.buttons[5]?.pressed,
  inspect:right?.buttons[0]?.pressed,rise:left?.buttons[4]?.pressed,sample:left?.buttons[5]?.pressed,
  part:squeeze(right?.buttons[1]),patch:squeeze(left?.buttons[1]),calibrate:left?.buttons[0]?.pressed}
 const feet=vrOptions.mode==='feet'
 if(!feet&&v.tracking?.footTriggers)v.tracking.footTriggers=null
 if(!v.debug)for(const [key,down] of Object.entries(buttons)){
  if(v.tracking?.armBusy&&tools.has(key))continue
  if(feet&&(key==='inspect'||key==='calibrate')){
   if(v.tracking?.feetTap===(key==='inspect'?'right':'left'))v.action(key)
  }else if(down&&!last[key])v.action(key)
 }
 return buttons
}

// Existing boards and cancellation of an active warp remain usable.
export function canStartAim(v){
 return !v.tracking?.armBusy&&!v.moving&&!v.tracking?.following&&!v.across&&!v.forward
}
