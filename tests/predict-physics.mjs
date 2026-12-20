import assert from 'node:assert/strict'
import {cameraPose,projectPixel,predict,predictionError,probe,learnTraction} from '../src/predict.mjs'
import {summarize} from '../src/telemetry-lab.mjs'
const close=(x,y,eps=1e-9)=>assert.ok(Math.abs(x-y)<eps,x+' ≠ '+y)
const vec=(a,b)=>b.forEach((y,i)=>close(a[i],y))
const rad=Math.PI/180
const body={kind:'rover',t:0,x:0,y:0,z:0,a:0,pitch:0,roll:0,v:0,w:0,drive:0,turn:0,tool:0,load:0,
 arm:.025,wrist:0,force:0,current:0,points:[],objects:[]}
// Camera offset (2 forward, 1 left, 1 up) at yaw 0°, 90°, 180° gives
// (2,1,1), (-1,2,1), (-2,-1,1). At +90° pitch, the nose points up.
for(const [a,expected] of [[0,[2,1,1]],[90,[-1,2,1]],[180,[-2,-1,1]]])
 vec(cameraPose({...body,a:a*rad,camera:{forward:2,left:1,up:1}}).eye,expected)
vec(cameraPose({...body,pitch:90*rad,camera:{pitch:0}}).forward,[0,0,1])
// 400 by 200 pixels, 90° vertical, f=100. Depth 2 m. Each metre
// to camera left reduces u by 50, each metre up reduces v by 50.
const camera={forward:0,left:0,up:0,pitch:0,fov:90,width:400,height:200}
for(const [left,up,u,v] of [[0,0,200,100],[1,1,150,50],[-2,-1,300,150]])
 vec(projectPixel({...body,camera},[2,left,up]),[u,v])
assert.equal(projectPixel({...body,camera},[-1,0,0]),null)
// Euclidean translation scaled by 100. At depth 2, move the camera
// by 3/4 cm, 5/12 cm, 8/15 cm. Norm 5,13,17 cm gives 2.5,6.5,8.5 px.
// Paired contact instants ±0.5, +1.25, -2 s around t=3.
for(const [y,z,cm,time] of [[3,4,5,.5],[5,12,13,1.25],[8,15,17,-2]]){
 const o={...body,camera,points:[[2,0,0]],contactTime:3}
 const e=predictionError({...o,y:y/100,z:z/100,contactTime:3+time},o)
 close(e.cm,cm);close(e.px,cm/2);close(e.seconds,Math.abs(time))
}
// Smallest component angle across a full turn, then 3-4-5 and 5-12-13.
for(const [a,pitch,roll,want] of [[359,0,0,1],[0,3,4,5],[5,12,0,13]])
 close(predictionError({...body,a:a*rad,pitch:pitch*rad,roll:roll*rad},body).deg,want)
// At zero wrist, x=.67+.09*c+.12. Starts folded, half extension
// and full extension. z=.45-arm. Quarter turn moves .12 into y.
for(const [arm,x,z] of [[.025,.79,.425],[.1,.835,.35],[.175,.88,.275]])
 vec(probe({...body,arm}),[x,-.11,z])
vec(probe({...body,arm:.175,wrist:90*rad}),[.76,.01,.275])
// Tangent-plane lift for a tip at (+.88,-.11,.275) with slopes
// (+.1,0), (0,+.2), (-.1,-.2) gives +.088, -.022 and -.066 m.
for(const [p,r,z] of [[.1,0,.363],[0,.2,.253],[-.1,-.2,.209]])
 close(probe({...body,arm:.175,pitch:Math.atan(p),roll:Math.atan(r)})[2],z)
// Parked builder hand, origin offset -.014 m, extension .30 m.
for(const [angle,x,y] of [[0,.286,0],[90,-.014,.30],[-90,-.014,-.30]])
 vec(probe({...body,kind:'builder',phase:'parked',arm:.3,wrist:angle*rad}),[x,y,.59])
// 30 Hz, stroke .03 m/s, wrist .1 rad/s, heading .30 rad/s. All
// three move for the half, one or two seconds AFTER the 1 s command.
for(const t of [.5,1,2]){
 const p=predict([body],[{t:1,tool:1,turn:1,wristTarget:1}],1+t).state
 close(p.arm,.025+.03*t);close(p.wrist,.1*t);close(p.a,.30*t)
}
// Linear .18 m/s at yaws 0, 90, 180 degrees for 1, 2 and 2.564 s.
for(const [a,t,x,y] of [[0,1,.18,0],[90,2,0,.36],[180,2.564,-.46152,0]]){
 const p=predict([{...body,v:.18,a:a*rad}],[],t,'linear').state
 vec([p.x,p.y],[x,y])
}
// z0=10, vz0=0. Falls by .812 t², giving 0.203, 0.812, 3.248 m.
for(const [t,z] of [[.5,9.797],[1,9.188],[2,6.752]]){
 const p=predict([{...body,objects:[{type:'fall',x:1,y:0,z:10,vz:0,h:.1}]}],[],t)
 close(p.state.objects[0].z,z)
}
// Range samples 0 and .15 m from impact have weights .0625 and
// .0625-.0225=.04, or 25:16. At .30 m the third sample has zero weight.
for(const [a,b,h] of [[.41,0,.25],[0,.41,.16],[.41,.41,.41]]){
 const points=[[1,0,a],[1.15,0,b],[1.30,0,9]]
 const objects=[{type:'fall',x:1,y:0,z:.5,vz:0,h:.1}]
 close(predict([{...body,points,objects}],[],1).state.objects[0].z,h)
}
// W=180*1.624/6=48.72 N, k=1500+.144*800000=116700, z=.01070127,
// Rc=6.6820715 N. At slips .16,.20,.25 the prior gives
// H=6.8916917,8.3123874,9.9465813 N from the wheel law. dt=.1,
// six wheels, x=H/300, y=Rc/300. For 60 equal measurements,
// gain=(.0001+60*x*y)/(.0001+60*x*x) gives the three values below.
for(const [slip,gain] of [[.16,.96967940],[.20,.80429397],[.25,.67229265]]){
 const history=Array.from({length:61},(_,i)=>({...body,t:i/10,w:.18,v:.18*(1-slip)}))
 close(learnTraction(history),gain,1e-7)
}
// Nearest rank 95th: ranks 1, 3, 19; mean excludes missing values.
assert.deepEqual(summarize([null,4]),[4,4])
assert.deepEqual(summarize([6,3,0]),[3,6])
assert.deepEqual(summarize(Array.from({length:20},(_,i)=>20-i)),[10.5,19])
console.log('PASS camera transform, projection, pose, contact, tool, motion and error reductions')
