// Each profile gives the laid-flat courses wrapped round a pressure shell.
// fit returns [half-width, half-depth, height, warp ease, pinning, contact AO,
//              lateral and fore-aft centre offsets], lengths in millimetres.
// Initial darts are [angle from outside, height, half-width, reach, bias].
const {sin,cos,exp,abs,min,max,sqrt,PI}=Math
const bell=x=>exp(-x*x)
function profile(z,rows){
 let i=1
 while(i<rows.length-1&&z>rows[i][0])i++
 const [a,r,s=r]=rows[i-1],[b,u,v=u]=rows[i]
 const t=(z-a)/(b-a)
 // Tangent-continuous inner layer through the shoulder and waist lines.
 // A monotone tangent keeps the fitted profile inside its control cage.
 const [l,p,q=p]=rows[Math.max(0,i-2)]
 const [h,f,g=f]=rows[Math.min(i+1,rows.length-1)]
 function cubic(prev,from,to,next){
  const slope=to-from
  const inSlope=((to-prev)*(b-a))/(b-l),outSlope=((next-from)*(b-a))/(h-a)
  const left=(from-prev)*slope>0?inSlope:0,right=(next-to)*slope>0?outSlope:0
  return from+(3-2*t)*t*t*slope+t*(1-t)*((1-t)*left-t*right)
 }
 return [cubic(p,r,u,f),cubic(q,s,v,g)]
}

export function *patterns(fallen){
 for(const side of [-1,1]){
  const limb=(name,n,m,fit,creases)=>({name,n,m,side,fallen,fit,creases})
  yield limb('upper',48,48,(t,x,y)=>{
   const h=-265+375*t
   const [r,s]=profile(h,[[-265,68],[-235,77],[-177,85],[-95,91],[-41,95,102],
    [8,102,107],[39,100,103],[65,90,92],[82,78,79],[95,59,62],[104,40,42],[110,9]])
   const slack=max(0,.33+.3*y-.36*x)
   const ease=(.011+.097*slack+.035*(fallen?x:0))*bell((h+165)/99)
   const drop=18*max(0,x)*bell((h-76)/62)+12*t**3
   return [r,s,h+6*x*sin(PI*t)-drop,ease,.37*bell((h-90)/31),1-.23*bell((h+265)/22)-.22*bell((x+1)/.39),-15*t*t]
  },[[2.31,-170,8,82,.31],[1.95,-137,11,132,.18],[2.19,-82,6.8,68,.085],
     [-.26,-156,11,72,.52],[-1.87,-99,9,84,.56],[1.83,-202,8,73,.46],
     ...(side<0?[[1.45,-38,13,118,-.5],[.77,-181,8,53,.38],[-1.03,-3,12,82,-.38]]:
      [[.53,-88,9,73,-.19],[1.54,-26,14,105,-.53],[-.78,-44,11,96,.33]])])
  yield limb('fore',40,24,(t,x,y)=>{
   const h=-215+191*t
   const [r]=profile(h,[[-215,71],[-190,73],[-149,79],[-94,76],[-60,71],[-24,68]])
   const ease=.014+(.081+(fallen?.014:.039))*(.42+.29*y-.21*x)*t
   return [r,r,h,ease,.42*bell((h+210)/14),1-.21*bell((h+24)/19)]
  },[[1.64,-67,8,71,-.64],[.64,-99,8,72,.42],[-.67,-154,8,89,.52],[-2.68,-117,9,81,-.49],
     [1.15,-180,7,65,.28*side]])
  yield limb('thigh',52,52,(t,x,y)=>{
   const h=-346+t*445
   const [r,s]=profile(h,[[-346,72],[-306,78,79],[-266,82,83],[-233,103,108],[-176,108,114],[-122,113,122],
    [-62,115,124],[-29,115,126],[11,114,123],[47,105,105],[79,76,86],[99,31,56]])
   const rise=16*x*sin(PI*t)**3
   const slack=(1-.94*y)*.5
   const scrunch=.14*bell((h+287)/48)*slack+.12*bell((h+95)/50)*max(0,.33+.29*y-.25*x)
   const tuck=fallen?.15*slack*bell((h+251)/71):0
   // Keep the outseam full and take the width out of the inner gusset.
   const inside=max(0,-x)**2,allowance=98+7*bell((h+103)/67)
   return [r-inside*max(0,r-allowance),s,h+rise,.008+scrunch+tuck,.77*max(0,-x),.98-.23*bell((h+346)/23)-.2*bell((x+1)/.38),3,-4*(1-t)]
  },[[1.96,-85,9,109,-.57],[2.26,-138,10,81,-.42],[-2.05,-232,10,127,.57],
     [-1.57,-275,9,101,.35],[-.09,-97,11,88,.62],[.12,-249,9,68,.46]])
  yield limb('shin',48,36,(t,x,y)=>{
   const h=-348+t*303
   const [r,s]=profile(h,[[-348,92,94],[-324,98,99],[-287,87,94],[-221,81,87],[-166,86,92],[-134,81,82],[-112,77,78],[-45,67,70]])
   const pull=.14*bell((h+308)/30)+(.097+(fallen?.18:0))*bell((h+89)/62)*max(0,.44-.48*y)
   return [r,s,h+(-11*x+5*y)*(1-t)**4,.009+pull,.16*bell((h+335)/10),1-.32*bell((h+45)/27),0,-7*bell((h+163)/56)]
  },[[1.46,-305,9,93,-.33],[2.68,-274,11,84,.44],[-1.89,-291,10,114,.66],[-.42,-172,9,82,.62],
     [-1.38,-99,10,118,-.49],[.08,-101,11,67,-.37],[.84,-282,9,75,.5*side]])
  for(const knee of [true,false]){
   if(fallen&&knee)continue // the compressed kneeling pad has its own cut
   const axis=knee?1:-1,w=knee?123:96
   const bend=sin((knee?(side>0?5:18):fallen?20:19)*PI/360)
   const inward=knee?0:sin((fallen?17:25)*PI/360)
   yield limb(knee?'knee':'elbow',44,28,(t,x,y)=>{
    const h=(t*2-1)*w,travel=sqrt(h*h+110)-10
    const r=knee?94+3*(t*2-1)**4-12*(t*2-1)**16:81*(1-.14*(t*2-1)**6)
    const inner=max(0,.42-.58*y*axis-(knee?0:.23*x))
    const bias=knee?side*x*(4+10*t)+y*11*(1-2*t):side*x*8
    return [r,r,h+bias,.011+.17*inner,.015+.038*max(0,y*axis),.98-.37*(t*2-1)**6,
     -travel*inward+(knee?(side>0?.035:.105)*max(0,-h):0),-axis*travel*bend]
   },[[axis*-1.42,-w*.41,11,86,knee?.29:-.31],[axis*-1.75,w*.09,12,96,knee?.21:.45],[axis*-1.98,w*.42,9,67,knee?.08:-.56],
      [axis*1.27,-w*.21,14,84,.31*side],[axis*1.82,w*.31,12,66,-.22]])
  }
 }
 yield {name:'hut',side:0,n:76,m:48,fallen,fit(t,x,y){
  const h=-31+t*435
  let [r,s]=profile(h,[[-31,209,153],[14,204,151],[39,209,157],[95,216,166],[168,219,176],
    [262,221,177],[318,241,176],[359,244,170],[383,229,161],[404,181,149]])
  const pull=max(0,fallen?y:0)*.21*bell((h-58)/66)
  const seam=bell((abs(x)-.57)/.048)
  const chest=max(0,y)*bell(x/.59)*bell((h-219)/97)
  const full=.079*bell((h-56)/45)+.048*bell((h-299)/39)*abs(x)
  // A loaded yoke bridges the shoulder. Suppress buckling against the
  // webbing at the crown while leaving the fabric free under the arm.
  const yoke=.81*bell((h-367)/48)*bell((abs(x)-.79)/.29)
  const square=1+.26*x*x*y*y
  const dam=.48*bell((h-406)/24)+.40*max(0,y)*bell((h-336-abs(x)*113)/14)*bell(x/.64)
  // Cut a raised saddle from the nape out to the sleeve, leaving
  // the front low enough for the chin latch and its steel band.
  const saddle=(41-31*max(0,y)**3)*max(0,min(1,(h-295)/109))**1.5
  return [r*square,s*square,h+saddle+(14-28*y)*sin(PI*t)+28*x*(1-t)**4,.009+full+pull,min(.93,.28*seam+.5*chest+yoke),
   .99-.32*chest-.21*bell((abs(x)-1)/.09)-dam,0,8*t*t]
 },creases:[[.89,295,12,124,-.6],[2.31,305,13,110,.58],[1.82,327,12,137,.32],[1.13,109,11,142,-.29],
   [2.23,69,13,155,.28],[1.47,68,9,97,-.12],[-1.24,68,13,202,.13],[-2.26,182,11,116,.45]]}
 yield {name:'hips',side:0,n:84,m:36,fallen,fit(t,x,y){
  const h=-132+t*291
  const [r,s]=profile(h,[[-132,130,46],[-111,161,99],[-88,194,132],[-51,215,154],[-21,218,156],[19,214,158],
   [72,202,147],[105,194,136],[159,170,114]])
  const pull=fallen?.21*max(0,y)*bell((h-97)/74):.005
  const split=bell((abs(x)-.57)/.067)
  // The trouser fork is one panel spreading over both hips. Draw the
  // central channel in between the inflated thighs before fitting it.
  const splitSeat=bell((h+100)/73)
  const square=1+(.19+.57*splitSeat)*x*x*y*y
  const fork=38*bell(x/.26)*splitSeat
  const hem=12+48*(1-bell(x/.52))
  return [r,s*square-fork,h+hem*bell((h+130)/122),.011+.06*bell((h-41)/57)+pull,.22*split,
   .98-.23*bell((h-128)/31)-.21*bell(x/.23)*splitSeat,0,(fallen?26:6)*splitSeat]
 },creases:[[1.72,77,12,142,.15],[.85,14,13,147,-.44],[2.08,-22,15,126,.48],[1.29,-57,14,117,-.48],
   [2.03,30,12,134,.28],[-1.81,37,13,116,-.39],[-.73,-30,11,102,.18]]}
}
