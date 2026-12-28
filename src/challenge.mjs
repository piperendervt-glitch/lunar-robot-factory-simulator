// Challenges: a base that is already standing, one thing to achieve and a time
// to do it in, like a problem in shogi. This file holds the rules only. What
// the base can do is decided by the same simulation as in a normal mission:
// a challenge never hands out material, locks a control or moves the clock.
//
// w.challenge is saved with the world:
//  id     which challenge      from   when it began, s
//  end    deadline, s, or null base   readings at the start
//  marks  what has to be watched all the way, such as a blackout
//  won, lost   the time and the readings of the result, once there is one
import {challenges} from './challenge-list.mjs'
import {retune,settingsFor} from './challenge-setup.mjs'
import {initTeleop} from './teleop.mjs'

const DAY=86400
export {challenges}
export const challengeOf=id=>challenges.find(a=>a.id===id)
// Time allowed at each difficulty. Work at the real speed takes longer.
export const paces=[['calm',2],['normal',1],['tight',.7],['none',null]]
export const defaultWish=(preset='intro')=>({preset,pace:'normal'})
export function daysFor(a,wish){
 // Lasting longer is the harder way round, and it cannot go on for ever.
 if(a.hold)return a.hold[wish.pace]??a.hold.normal
 const share=paces.find(([k])=>k===wish.pace)?.[1]
 return share===null?null:a.days[wish.preset]*(share||1)
}

const damaged=w=>w.cells.reduce((n,c)=>n+(c.damage||0),0)
// Everything a goal or a score compares with the start.
export function readings(w){
 return {t:w.t,credits:w.credits,imported:w.accounts.imported,delivered:w.delivered,feed:w.feed,gen:w.gen,
  ice:w.ice,water:w.water,sold:w.port?.sold||0,received:w.driver?.received||0,oxygen:w.oxygen,spares:w.spares,cells:w.cells.length,rovers:w.rovers.length,damage:damaged(w)}
}
export function beginChallenge(w,id,wish=defaultWish()){
 const a=challengeOf(id)
 if(!a)throw Error('Unknown challenge')
 retune(w,wish,a.funds??w.credits)
 const days=daysFor(a,wish)
 // Notes of the automatic play that built the base are not the player's.
 w.events.length=0;w.completions=[]
 w.operator={seen:{},spoken:[],pending:[]}
 w.challenge={id,from:w.t,end:days==null?null:w.t+days*DAY,pace:wish.pace,base:readings(w),marks:{},helped:false}
 // The first report from the Moon has to carry the problem as well.
 initTeleop(w)
 return w
}
export const live=w=>w.challenge&&!w.challenge.won&&!w.challenge.lost
// The next moment at which the clock itself decides something.
export const deadline=w=>live(w)&&w.challenge.end!=null?Math.ceil(w.challenge.end*30-1e-6):Infinity

// Goals as the player sees them: what is there now and what is wanted.
export function progress(w,c=w.challenge){
 return challengeOf(c.id).goals(w,c).map(g=>({...g,ok:g.most?g.now<=g.want+1e-9:g.now>=g.want-1e-9}))
}
export function score(w,c=w.challenge){
 const b=c.base
 return {seconds:w.t-c.from,spent:b.credits-w.credits,earth:w.accounts.imported-b.imported}
}
// Called at the end of every solved interval, so that the result does not
// depend on how fast the player lets the time run.
export function judge(w,s){
 const c=w.challenge,a=challengeOf(c.id)
 if(!a)return ''
 if(w.operator?.easy?.runs.length)c.helped=true
 a.watch?.(w,c,s)
 const why=w.tip?'tip':a.fails?.(w,c)||''
 if(why){c.lost={t:w.t,why};return 'lost'}
 if(progress(w,c).every(g=>g.ok)){c.won={t:w.t,...score(w,c)};return 'won'}
 if(c.end!=null&&w.t>=c.end-1e-6){c.lost={t:w.t,why:'time'};return 'lost'}
 return ''
}
export {settingsFor}
