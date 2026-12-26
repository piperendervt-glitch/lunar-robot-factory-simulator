// Finished cuts in alternating 3.5 m drum passes, away from the tracks
// and graded footings. All share the existing earthworks cross section.
function pit(x,y,width,height,depth,fill=false){
 const lanes=Math.ceil(width/3.5),steps=10*height
 return {x,y,width,height,depth,fill,shape:'rect',grade:.21,lanes,steps,
  pitch:width/lanes,at:lanes*steps}
}
export const pits=[
 pit(500,-2330,160,180,4),
 pit(228,-1890,180,180,3),
 pit(494,-1550,160,180,4.772261),
 pit(680,-1550,140,180,3),
 pit(15,-1550,180,180,5)
]
