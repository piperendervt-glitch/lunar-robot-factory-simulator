// Three northern aprons form a 3:4:5 pair of 500 m links. The bearing
// varies to follow the ridge instead of forcing a single level airfield.
export const remotePads=[[-80,75,-6.25],[220,475,-25.15],[520,75,-52.95]]

export function accessRoads({pads,roads,road,access,rideAt,spineStart}){
 const north=Math.PI/2,west=Math.PI
 // Skirt the deep hollow north of the village on its eastern shoulder.
 // All three corners and each intersection have a flat 10 m landing.
 function run(a,yaw,length,end,crossings,bias){
  return access({...a,yaw},length,end,crossings,bias)
 }
 const shoulder=run(spineStart,0,770-spineStart.x,-173)
 const ascent=run(shoulder.at(-1),north,-1410-spineStart.y,-133.5)
 const saddle=run(ascent.at(-1),west,180,-107)
 const rows=[-1100,-750,-430,-280],apronY=-100
 const spine=run(saddle.at(-1),north,apronY+1410,-55,rows.map(y=>y+1410))
 const remote=[pads[0],pads[1],pads[3]]
 const exits=remote.map(p=>590-p.x)
 const apron=run(spine.at(-1),west,exits[0],3,exits)
 remote.forEach((p,i)=>run(rideAt(exits[i],apron),north,p.y-apronY-80,p.z))
 // Allocate the rest of the 10 km paving budget to solar access spurs.
 const used=roads.slice(1).reduce((s,l)=>s+l.at(-1).s,0)
 const span=(road.length-used)/rows.length
 // Shift the unconstrained portions of each branch up or down to use
 // material from its own cutting. The slope and end constraints still win.
 const bias=[.25,1,.3,-.05]
 rows.forEach((y,i)=>run(rideAt(y+1410,spine),west,span,undefined,[],bias[i]))
 return [...rows,apronY]
}
