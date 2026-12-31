import {carPoses} from './worm.mjs'
import {ground} from './terrain.mjs'
import {phase} from './mapping-next.mjs'
import {routeAt} from './line-chart.mjs'

const kinds={
 worm:['worms','Train ','ミミズ '],
 pillar:['pillars','Tower ','塔 '],
 tender:['tenders','Service robot ','整備 '],
 feed:['feeds','Power line ','送電線 '],
 left:['left','Detached car ','外した車 ']
}
export function surveyRobot(w,key){
 const [kind,id]=key.split(':')
 const group=kinds[kind]
 if(!group)return
 const list=w.mapping?.[group[0]],i=list?.findIndex(p=>String(p.id)===id)
 if(i>=0)return {t:list[i],kind,i}
}
export function surveyLabel(w,key,D){
 const robot=surveyRobot(w,key)
 if(!robot)return D('Ground survey','地面の測量')
 const {kind,i,t}=robot
 if(kind==='feed')return D('Power line #','送電線 #')+t.id+' · '+
  (t.open?D('Open circuit','断線'):!t.on?D('Off','停止中'):t.ready?D('Connected','接続済み'):D('Installing','敷設中'))
 return D(...kinds[kind].slice(1))+(i+1)+' · '+(kind==='left'?D('Awaiting recovery','回収待ち'):phase(t,D))
}

// Frame the middle of the actual path so a train in a bend stays in shot.
export function surveyCamera(w,key,aspect=1){
 const robot=surveyRobot(w,key)
 if(!robot)return
 const {t,kind}=robot
 let {x,y,a:az=0}=t,dist=5,alt=.4,h=.52
 if(kind==='worm'){
  const cars=carPoses(t),j=cars.length-1
  const p=cars[Math.floor(j/2)],q=cars[Math.ceil(j/2)]
  x=(p.x+q.x)/2
  y=(p.y+q.y)/2
  az=Math.atan2(t.y-cars[j].y,t.x-cars[j].x)+.17
  dist=Math.max(6,11*cars.length/10)/Math.min(1,Math.max(.33,aspect))
  alt=.49
  h=.4
 }else if(kind==='feed'){
  const focus=t.open?t.posts[t.fault.index]:t.ready?t.posts.at(-1):null
  const p=routeAt(t.points,focus?.s??(t.ready?t.length/2:t.rig.s))
  x=p.x
  y=p.y
  az=p.az+.58
  h=t.method==='poles'?1.85:.45
  dist=(t.method==='poles'?10:6)/Math.min(1,Math.max(.5,aspect))
  alt=.32
 }else if(kind==='pillar'){
  const size=t.size??3
  h=size*(.33+.17*t.mast)
  dist=size===5?14:9
  az+=.68
  alt=.27
 }else if(kind==='tender')az+=.95
 const z=(w.terrain?.estimated?t.z||0:ground(x,y,w))+h
 return {inspectFocus:{x,y,z},dist,alt,az,snap:true}
}
