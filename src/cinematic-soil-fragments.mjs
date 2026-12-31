// A small population of angular breccia around the outer turn. Generate
// once per JS context, independently of the walker's route. Keep the
// template unscaled and unseated. Each new grid supplies both elevation
// and visibility for the same rock in the depth and colour passes.
export function fragmentField(random,trailStones){
 const clip=t=>Math.min(1,Math.max(0,t))
 const ease=t=>clip(t)**2*(3-2*clip(t))
 const cross=(x,y)=>Math.abs(Math.hypot(x-304,Math.max(0,-2048-y))-12)
 const cells=new Map()
 const key=(x,y)=>Math.floor(x/10)+4096*Math.floor(y/10)
 function prepare(cleared){
  // Keep a family across a tile boundary. Sparse outliers and fragments
  // thrown along a preferred axis inhabit the same patch. A coarse grid
  // of occupied centres prevents overlapping the main mass of two chips.
  const occupied=new Map()
  function vacant(x,y,r,reserve=false){
   const i=Math.floor(x*2),j=Math.floor(y*2)
   const limit=r>.15?2:1
   if(!reserve)for(let u=i-limit;u<=i+limit;u++)for(let v=j-limit;v<=j+limit;v++){
    const row=occupied.get(u+4096*v)
    if(row)for(const q of row)if((x-q.x)**2+(y-q.y)**2<(r+q.r)**2)return false
   }
   const k=i+4096*j
   if(!occupied.has(k))occupied.set(k,[])
   occupied.get(k).push({x,y,r})
   return true
  }
  // Keep the naturally occurring blocks. Reserve the intact size before
  // camera-based culling, so a change of view cannot uncover a new stone.
  for(let i=282;i<=329;i++)for(let j=-2073;j<=-2025;j++)
   for(const s of trailStones(i,j))if(s.d>=.075&&!cleared(s.x,s.y,false,s))
    vacant(s.x,s.y,.45*s.d,true)
  for(let i=-19;i<=22;i++)for(let j=-22;j<=19;j++){
   const rand=random(7125+i,-13355+j)
   const cx=304+i+rand(),cy=-2048+j+rand()
   const d=cross(cx,cy),loose=ease((d-1.45)/3.45)
   if(rand()>.89-.25*loose)continue
   const strength=rand()**1.75
   const big=loose*(.055+.31*strength**1.35)
   const major=.039+.108*strength+big*.88
   const phi=rand()*Math.PI*2,c=Math.cos(phi),s=Math.sin(phi)
   const spread=.24+rand()*.68+big
   const count=3+Math.floor((11+16*loose)*strength+5*rand())
   for(let k=0;k<count;k++){
    const a=rand()*Math.PI*2,r=k?spread*(.14+rand()**1.45):0
    const u=r*Math.cos(a),v=r*Math.sin(a)*(.36+.59*rand())
    const x=cx+u*c-v*s,y=cy+u*s+v*c
    const lane=cross(x,y),edge=ease((lane-1.34)/3.42)
    // This tapered boundary belongs to the spoil field, not the camera.
    const outside=Math.max(Math.abs(x-306),Math.abs(y+2050))
    const size=k?(.010+major*(.16+.64*rand()**2)*(.98-.42*r/spread)):major
    const diam=Math.min(.46,.132+.33*edge,size)
    if(diam<.011||rand()<ease((outside-16)/5))continue
    if(Math.abs(lane-1.075)<.215+.56*diam)continue
    const post=Math.round((y+2044)/2.4)
    if(post>=0&&post<=16&&Math.hypot(x-318.9,y+2044-2.4*post)<.28+.6*diam)continue
    if(!vacant(x,y,.48*diam))continue
    const piece={x,y,trail:true,d:diam,shape:Math.floor(24*rand()),
     turn:phi+2.8*(rand()-.5),long:.45+.53*rand(),flat:.38+.25*rand()+.16*edge*rand(),
     sunk:.48-.062*edge+.15*rand(),tone:rand(),lean:.55*(rand()-.5),roll:.46*(rand()-.5),
     lunarFracture:.075+.113*rand()**1.56,street:lane<5.1}
    const id=key(x,y)
    if(!cells.has(id))cells.set(id,[])
    cells.get(id).push(piece)
   }
  }
 }
 let ready=false
 return function add(tile,w,height,list,eye,projection){
  if(tile.i<28||tile.i>32||tile.j< -208||tile.j> -203)return
  if(!ready){prepare(w.cleared);ready=true}
  const focal=Math.min(935,projection)
  for(const s of cells.get(tile.i+4096*tile.j)||[]){
   const r2=(s.x-eye.x)**2+(s.y-eye.y)**2
   // Reject even before sampling the contact height if the horizontal
   // range alone puts the fragment below a pixel or outside its taper.
   if(r2>32*32||r2>(s.d*focal)**2)continue
   if(!s.street&&w.cleared(s.x,s.y,true))continue
   if(w.underBoot?.(s)||w.wheelCover?.(s.x,s.y)||w.buried?.(s))continue
   const z=height(s.x,s.y)
   const near=Math.sqrt(r2+(z-eye.z)**2)
   const scale=ease((32-near)/13)*ease((s.d*focal/near-1)/2.3)
   if(scale>.04)list.push({...s,z,near,d:s.d*scale})
  }
 }
}
