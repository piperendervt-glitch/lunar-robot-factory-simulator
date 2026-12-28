// Finished cuts in alternating 3.5 m drum passes, away from the tracks
// and graded footings. All share the existing earthworks cross section.
function pit(x,y,width,height,depth,fill=false){
 const lanes=Math.ceil(width/3.5),steps=10*height
 return {x,y,width,height,depth,fill,shape:'rect',grade:.21,lanes,steps,
  pitch:width/lanes,at:lanes*steps}
}
// Spread the additional borrow across the five cuts rather than
// making one deep pit near a road. Widths and batter remain unchanged.
const extra=1.07999640
// The lookout is built from its own borrow, 290 m to the south and out
// of sight behind the visitors who look over the base from the top.
const hillBorrow=8.023198
export const pits=[
 pit(500,-2330,160,180,4+extra),
 pit(228,-1890,180,180,3+extra),
 pit(494,-1550,160,180,3.473992+extra),
 pit(680,-1550,140,180,3+extra),
 pit(15,-1550,180,180,5+extra),
 pit(300,-2345,260,280,hillBorrow)
]
