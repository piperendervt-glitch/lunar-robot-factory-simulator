// A short knock in both hands, where the controllers can give one.
let session
export const feel=s=>{session=s}
export function vibrate(strength,ms,side=''){
 for(const input of session?.inputSources??[])if(!side||input.handedness===side){
  const a=input.gamepad?.hapticActuators?.[0]
  a?.pulse?.(strength,ms)?.catch?.(()=>{})
 }
}
