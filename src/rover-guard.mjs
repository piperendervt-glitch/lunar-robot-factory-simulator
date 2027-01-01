// The finite part of the rover interlock. Keep the exhaustive comparison
// with rover/Failsafe.lean in tests/rover-lean.mjs alongside any change.
export function transition(state,event,expired,zero){
 if(event==='stop')return 'stopped'
 if(event==='off')return 'idle'
 if(state==='idle'||state==='stopped')return event==='neutral'&&zero?'ready':state
 if(expired)return 'stopped'
 if(state==='ready')return event==='start'?'run':'ready'
 return event==='tick'||event==='keep'?'run':'ready'
}
