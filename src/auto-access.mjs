// Only the new-game launch path marks an Intro mission. Trials, old
// saves and challenge worlds may have the same preset. The QA override
// belongs to the build, never to a save or a URL parameter.
export const autoDeveloper=typeof __QA__!=='undefined'&&__QA__
export const canChooseAutoBase=preset=>preset==='intro'||(autoDeveloper&&(preset==='standard'||preset==='realistic'))
export function markAutoStart(w){
 if(w.realism.preset==='intro')w.autoBaseEligible=true
 return w
}
export const canAutoBase=w=>canChooseAutoBase(w?.realism?.preset)&&(autoDeveloper||w.autoBaseEligible===true&&!w.challenge)
