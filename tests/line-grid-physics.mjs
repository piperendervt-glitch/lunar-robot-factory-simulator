import assert from 'node:assert/strict'
import {spanSag,transformer,transfer} from '../src/line-grid.mjs'
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)

// Cable, 5 mm² per leg. R = 2 × 2.82e-8 L / 5e-6, I = P/V.
// At 1 kW/200 V: 25 × 1.128 = 28.2 W. At 10 kW/1 kV:
// 100 × 5.64 = 564 W. At 10 kW/2 kV: 25 × 22.56 = 564 W.
for(const [metres,V,kw,ohms,A,loss,net] of [
 [100,200,1,1.128,5,.0282,.9718],
 [500,1000,10,5.64,10,.564,9.436],
 [2000,2000,10,22.56,5,.564,9.436]
]){
 const q=transfer(kw,metres,V)
 close(q.ohms,ohms);close(q.amps,A);close(q.line,loss);close(q.net,net)
}
// A parabolic span s = 0.0135 × 1.624 × d² / (8 × 15).
for(const [d,s] of [[10,.01827],[20,.07308],[40,.29232]])close(spanSag(d),s)
// 205 × 0.24 = 49.2 m. Each winding, referred to 200 V,
// has 4e-8 × 2700 × 49.2² / 2 = .13071456 ohm.
// At 1, 5, 20 A: 24 W iron plus 2 × .13071456 × I².
for(const [W,loss,out] of [[200,.26142912,175.73857088],
 [1000,6.535728,969.464272],[4000,104.571648,3871.428352]]){
 const q=transformer(W)
 close(q.core,24);close(q.winding,loss);close(q.out,out)
}
// Two stages. First send 92%, subtract 24 W and winding heat, use
// 5.64 ohm at 1 kV, then a second 24 W + winding stage and 92%.
for(const [kw,A,net] of [[.2,.159778726392832,.12463073468616],
 [1,.8904681598208,.78831629721690],[4,3.5674905571328,3.12049629965591]]){
 const q=transfer(kw,500,1000,true)
 close(q.amps,A);close(q.net,net)
}
for(const k of [0,.001,.025,.05,1,8,10])for(const ac of [false,true])for(const short of [false,true]){
 const q=transfer(k,3000,ac?1000:200,ac,[],short)
 close(q.sent,q.net+q.line+q.core+q.winding+q.conversion+q.arc)
 assert.ok(q.net>=0&&q.sent<=k&&q.sent<=(ac?8:10))
 if(short)close(q.net,0)
}
console.log('PASS bare Al pair losses, sag, core, referred winding and two-stage heat balance')
