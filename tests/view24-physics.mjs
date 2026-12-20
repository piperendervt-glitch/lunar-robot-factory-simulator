import assert from 'node:assert/strict'
import {ground} from '../src/terrain.mjs'
import {distantLevel,surveyNormals} from '../src/winter-relief.mjs'
import {towerPose} from '../src/winter-rig.mjs'
import {surveyPoint} from '../src/winter-map.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' versus '+b)
// The coarse rings meet the editable terrain at 768 m. At twice that
// radius the added drop is (1536² − 768²) / 3474800. At a diagonal with
// squared length twice as large, twice that much curvature is retained.
for(const [x,y,numerator] of [[768,0,0],[1536,0,1769472],[1536,-1536,3538944],[3072,0,8847360]]){
 near(ground(x,y)-distantLevel(x,y,x),numerator/3474800)
}
// Over 20 m, flat ground gives (0,0,1), a 15 m increase to the east
// gives (-3,0,4)/5, and the opposite north slope gives (0,3,4)/5.
for(const [east,north,expected] of [[0,0,[0,0,1]],[.75,0,[-.6,0,.8]],[0,-.75,[0,.6,.8]]]){
 let values
 const position={count:1,getX:()=>80,getY:()=>80}
 const normal={getX:()=>0,getY:()=>0,getZ:()=>1,setXYZ:(i,...xyz)=>{values=xyz}}
 const disturbed={getX:()=>0}
 surveyNormals({attributes:{position,normal,disturbed}},(x,y)=>east*x+north*y)
 for(let i=0;i<3;i++)near(values[i],expected[i])
}
// A 4 m string has a 34 cm jack stroke already exposed. Half of the
// remaining 3.66 m brings the tracker mount to 2.17 m above the datum.
for(const [progress,height,open] of [[0,.34,0],[.37,2.17,0],[.74,4,0],[.87,4,.5],[1,4,1]]){
 const pose=towerPose({phase:'raise',height:4,progress})
 near(pose.height,height);near(pose.open,open);near(pose.placed,1)
}
for(const [progress,value] of [[.64,0],[.82,.5],[1,1]])
 near(towerPose({phase:'place',height:4,progress}).placed,value)
// 10 m grid, north upward, centred on (0,0). Nearest samples only.
for(const [x,y,u,v] of [[4.99,-4,0,0],[6,-11,10,-10],[168,-244,170,-240],[-386,366,-390,370]]){
 const p=surveyPoint(x,y)
 near(p.x,u);near(p.y,v)
}
console.log('PASS  Distant ring curvature, tower jack and chart registration')
