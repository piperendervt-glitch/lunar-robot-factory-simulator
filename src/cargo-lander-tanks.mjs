// The pressure shell fits inside a loose, gore-cut jacket. Distances on
// the jacket are measured along the centre meridian and the equator.
const {PI,cos,sin,abs,max,min,acos,exp}=Math
const bell=d=>exp(-d*d)

export function tank(b,{x,y,z,r,length,fluid},q){
 const foil=fluid==='CH4',{fine,rod}=b,neck=length/2-r
 const cap=acos(.199/r),end=neck+cap*r
 const seam=q+(foil?.217:.116)+.096*cos(q*3)
 const rows=[]
 const head=fine?(foil?15:21):3,body=fine?(foil?15:12):1
 for(let i=0;i<head;i++)rows.push(-neck-(head-i)/head*cap*r)
 for(let i=0;i<=body;i++)rows.push(neck*(2*i/body-1))
 for(let i=1;i<=head;i++)rows.push(neck+i/head*cap*r)
 // Densify the return edge of the lap, so its shadow follows the
 // meridian even where it turns sharply under the heads.
 const arc=[0,.011,.022,.028,.034,.06,.097,.139,.198]
 const segments=foil?36:45
 for(let i=1;i<=segments;i++)arc.push(.198+(PI-.198)*i/segments)
 const n=fine?arc.length-1:7
 b.grid(2*n,rows.length-1,(u,v,i,j)=>{
  const d=i-n,w=fine?Math.sign(d)*arc[abs(d)]:d*PI/n
  const h=rows[j],t=h-min(neck,max(-neck,h)),a=t/r
  const phase=3.97*q
  const theta=seam+w+.013*sin(3*h+phase)+.006*cos(7*h-phase)
  const surface=cos(a),s=w*r
  let excess=fine?.011:.035,shade=1
  if(fine){
   const lip=bell((s-.012)/.017),pinch=bell((s-.032)/.007)
   excess+=.006*lip-.0015*pinch
   shade-=.14*pinch
   if(foil){
    // Broad, irregularly buckled gores. A displaced lap at the lower
    // shoulder catches light without a rigid clamping ring.
    const lap=h+.83+.036*sin(4*theta+phase)+.018*cos(8*theta)
    excess+=.011*sin(21*w+phase+2.3*sin(7*h+3*w))*
      cos(8*h+2*cos(11*w))+.005*cos(37*w-11*h+phase)+.011*bell(lap/.086)
    shade*=1-.25*bell((lap+.062)/.037)
   }else{
    // Gentle longitudinal folds with locally gathered fabric where the
    // retaining flange and the closure pull on the blanket.
    const gather=bell((end-abs(h)-.12)/.32)
    const pull=bell((abs(h)-.74)/.22)*bell(s/.39)
    excess+=.0035*cos(9*w+phase+.56*sin(3*h+w))+
      .0026*sin(17*w+1.14*h+sin(h*2+phase))+
      .002*cos(25*w+.53*sin(h*4+phase)+phase)*bell(s/.65)+
      .007*gather*sin(18*w+sin(7*w+h)+phase)+
      .009*pull*sin(39*h+15*abs(s)+phase)
   }
   excess*=min(1,(end-abs(h))/.095)
   shade*=1-.27*bell((end-abs(h))/.081)
  }
  const radius=(r+excess)*surface
  b.vert([x+radius*cos(theta),y+radius*sin(theta),z+h-t+(r+excess)*sin(a)],
   foil?'gore':'silk',shade,s,h)
 })
 for(const k of [-1,1]){
  const pole=z+k*length/2
  const point=(h,R=0,angle=q)=>[x+R*cos(angle),y+R*sin(angle),pole+h*k]
  const port=(lo,hi,R,m,to=R,cap=false)=>rod(point(lo),point(hi),R,m,32,to,cap)
  port(-.064,.026,.284,'alloy',.21)
  rod(point(.021),[x,y,k>0?6.17:2.27],.124,'dark',fine?32:8,.124,fine)
  if(!fine){
   const outlet=q+(foil?-.64:.67)
   rod(point(.105,.11,outlet),point(.105,.38,outlet),.032,'alloy',4)
   rod(point(.105,.38,outlet),point(-.09,.452,outlet),.022,'steel',4)
   continue
  }
  port(-.043,-.014,.27,'titanium',.27,true)
  port(-.012,.032,.188,'steel',.18)
  port(.032,.051,.18,'black',.18,true)
  port(.051,.078,.181,'steel',.173,true)
  port(.078,.095,.153,'alloy',.123)
  for(let j=0;j<10;j++){
   const a=q+PI*j/5
   rod(point(-.016,.244,a),point(.003,.244,a),.016,'steel',6)
  }
  // A sample valve and bent instrument line on the accessible side of
  // each head. Keep the barrel itself free of straps and plumbing.
  const outlet=q+(foil?-.64:.67)
  const at=(R,h)=>point(h,R,outlet)
  rod(at(.111,.107),at(.265,.107),.035,'steel',10)
  rod(at(.186,.107),at(.228,.107),.057,'alloy',6)
  rod(at(.25,.107),at(.289,.107),.043,'dark',12)
  const line=[at(.28,.107),at(.333,.107),at(.375,.095),at(.406,.068),at(.424,.029),
   at(.442,-.028),at(.452,-.09)]
  b.pipe(line,.017,'steel')
  rod(at(.452,-.065),at(.452,-.126),.052,'alloy',12)
  rod(at(.452,-.061),at(.452,-.082),.034,'dark',6)
 }
}
