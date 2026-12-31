// Persist the position at the time of contact in the incident ledger.
// A rover may since have been driven clear, or the obstacle removed.
const obstacles={
 lander:['Supply lander','補給着陸機'],guest:['Visiting lander','来訪船'],wall:['Lander wall','着陸機の壁'],
 rover:['Rover','ローバー'],tower:['Tower','塔'],fission:['Reactor','原子炉'],walker:['EVA crew','船外活動中の乗員'],
 rail:['Rail cart','レール台車'],driver:['Mass driver','マスドライバー'],pod:['Sample pod','試料容器'],
 site:['Work site','工事区画'],building:['Building','建物'],yard:['Separate frame','離れたフレーム'],bridge:['Boarding bridge','連絡橋'],debris:['Debris','残骸'],
 rock:['Stopped before a rock that was missing from the map. Send a worm robot to survey the route first so the rover can go around it.',
  '地図にない岩の手前で止まりました。先にミミズ型で測ると、よけて通れます'],
 terrain:['Terrain or traction','地形・車輪の空転'],route:['No passable route','通行できる経路なし']
}
const number=i=>String(i+1).padStart(2,'0')
export function surveyWarning(unknown,D){
 if(unknown<10)return ''
 const d=Math.round(unknown)
 return D('The route crosses about '+d+' m of unsurveyed ground. The rover may stop at a rock.',
  '測っていない所を約 '+d+' m 通ります。岩で止まるかもしれません')
}
export function routeReport(e,D){
 const id=number(+e.id.slice(5))
 const cause=D(...(obstacles[e.detail]||obstacles.route))+(e.obstacle!=null?' '+number(e.obstacle):'')
 const who=e.detail==='rock'?D('Rover ','ローバー ')+id:D('Rover '+id+' blocked','ローバー '+id+' が立ち往生')
 return who+'　X '+e.x.toFixed(2)+' m　Y '+e.y.toFixed(2)+' m · '+cause
}
export function blockedWork(w,D,button){
 const i=w.rovers.findIndex(r=>r.service==='line'&&r.stalled)
 if(i<0)return ''
 const e=w.history?.findLast(a=>a.id==='rover'+i&&a.type==='stalled')
 const r=w.rovers[i]
 return '<div class="caution">'+routeReport(e||{id:'rover'+i,x:r.x,y:r.y},D)+
  '<br>'+D('Clear the route or drive clear, then retry.','通り道を空けるか、運転して移動後に再始動してください。')+
  (button?button('retryOne:'+i,D('Retry','再始動')):'')+'</div>'
}
