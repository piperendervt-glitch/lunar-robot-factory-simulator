import assert from 'node:assert/strict'
import {experimentOptions,halfPower} from '../src/experiment-values.mjs'
import {benchResults} from '../src/experiments.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
// At 0, 5 and 20 mA the fractions are 0.04, 0.16 and 0.64.
// Half drive at 10 mA is 1/3 through the second interval.
// At 0, 12.5, 20 mA it is 4/5 through the first interval.
// Retain a flat curve and a falling curve as measured.
for(const [zero,current,middle,full,ratio,turns] of [
 [.1,5,.2,.4,.32,19.2],
 [.1,12.5,.2,.4,.136,8.16],
 [.3,10,.3,.3,.36,21.6],
 [.5,15,.25,.1,.50,30],
 [0,10,0,0,0,0]
]){
 const v={zero,current,middle,full}
 close(halfPower(v),ratio)
 const b=benchResults('amp',v)
 close(b.reference.turns,15)
 close(b.measured.turns,turns)
}
// Input is +2 mm. Front-end gain scales signal before quantisation.
for(const [sensitivity,gain,signal,output] of [[.0025,20,.10,4],[.001,25,.05,2],[.003,1,.006,0]]){
 const b=benchResults('lvdt',{sensitivity,gain,range:3}).measured
 close(b.signal,signal)
 close(b.output,output)
}
for(const [threshold,expected] of [[12,.012],[38,.038],[50,.050]])
 close(experimentOptions('core',{threshold}).core.threshold,expected)
// SET and RESET each use V²t/R for the measured duration.
for(const [volts,resetVolts,ms,ohms,set,reset] of [
 [3,4,10,200,.00045,.0008],[5,2,16,400,.001,.00016],[4,3,5,250,.00032,.00018]
]){
 const b=benchResults('relay',{volts,resetVolts,ms,ohms}).measured
 close(b.set,set)
 close(b.reset,reset)
 close(b.delay,ms/1000)
}
console.log('PASS tabletop measurements, interpolation and isolated alignment calculations')
