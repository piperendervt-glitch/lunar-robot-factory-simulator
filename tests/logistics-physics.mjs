import assert from 'node:assert/strict'
import {turnRadius,constructionTime} from '../src/line-physics.mjs'
import {gradeLimit,railForce,railJoint,catenary,metalTemperature,cartPotential,cartHeight,position} from '../src/line-physics.mjs'
const close=(v,r,tol=1e-9)=>assert.ok(Math.abs(v-r)<tol,v+' ≠ '+r)
// At 90°, 60° and 120°, cot(θ/2) = 1, √3 and 1/√3.
close(turnRadius(10,8,0),4)
close(turnRadius(6,9,.5),3*Math.sqrt(3))
close(turnRadius(5,4,-.5),2/Math.sqrt(3))
// seconds of firing + driving + arm movements
close(constructionTime(800000,6,1,0,1.5,1,false),100+8+14)
close(constructionTime(0,18,2,9,.18,20,true),500+1400)
close(constructionTime(36000000,7.5,3,5,1.5,1,false),4500+40+32)
// For steel on steel, tan θ = μ − .008. 100 kg weighs 162.4 N.
// For a 3:4 rise cos θ = 4/5, for 5:12 cos θ = 12/13.
for(const [mu,g] of [[.1,.092],[.18,.172],[.25,.242]]){
 close(gradeLimit(mu),g)
 assert.equal(railForce(100,g-1e-6,mu).slip,false)
 assert.equal(railForce(100,g+1e-6,mu).slip,true)
}
for(const [kg,slope,mu,N] of [[100,0,.1,162.4],[100,.75,.2,129.92],[130,5/12,.3,194.88]]){
 const q=railForce(kg,slope,mu)
 close(q.available,N*mu);close(q.required,N*(slope+.008))
}
// Linear expansion, 12 µm/(m K). At 1 m × 250 K the gap just closes.
// 2 m × 150 K needs 3.6 mm. 4 m × 50 K needs 2.4 mm.
for(const [m,K,gap,mm,buckled] of [[1,250,3,3,false],[2,150,3,3.6,true],[4,50,3,2.4,false],[1,250,0,3,true]]){
 const q=railJoint(m,K,gap)
 close(q.mm,mm);assert.equal(q.buckled,buckled)
}
for(const [vis,T] of [[0,100],[.5,225],[1,350]])close(metalTemperature(vis),T)
// Choose a=10 m and half-span a ln 2. cosh(ln 2)=5/4,
// sinh(ln 2)=3/4. Add a central load with sinh u=0, 3/4,
// or 15/8. cosh u=1, 5/4, 17/8. The support argument is u+ln 2,
// hence cosh v=5/4, 17/8, 65/16 and sinh v=3/4, 15/8, 63/16.
// At H=16.24 N and λ=1 kg/m, central mass = 20 sinh u.
for(const [kg,sag,T,length] of [[0,2.5,20.3,15],[15,8.75,34.51,22.5],[37.5,19.375,65.975,41.25]]){
 const q=catenary(20*Math.log(2),16.24,kg,1)
 close(q.sag,sag);close(q.tension,T);close(q.length,length)
 assert.ok(catenary(20*Math.log(2),16.24,kg,1,9.81).sag>sag)
}
// Linear 3-4-5 supports. The bucket hangs 1.128 m down from a 4 m
// mast. A 100 kg trolley climbing 1.5 m gains 243.6 J.
const a={x:0,y:0,z:0,s:0},b={x:4,y:0,z:3,s:5}
const l={kind:'rail',points:[a,b],spans:[{a,b,sag:1}],tare:20}
for(const [s,x,z,work,h] of [[0,0,0,0,2.872],[2.5,2,1.5,243.6,3.372],[5,4,3,487.2,5.872]]){
 close(position(l,s).x,x);close(position(l,s).z,z)
 close(cartPotential(l,0,s,80)*3.6e6,work)
 close(cartHeight({...l,kind:'rope'},s),h)
}
console.log('PASS rail adhesion, expansion, buckling, loaded catenary, support tension, potential and surface temperatures')
