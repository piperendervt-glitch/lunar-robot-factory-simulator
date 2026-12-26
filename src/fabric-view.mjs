// Pressure bladder under the restraint net. The actual load law uses the
// neutral cylinder. Pleats and local lobes are exterior detail only.
import {box as B,cyl as C,group,sheet,lathe} from './mesh.mjs'

const pi=Math.PI,cream='f2f0e6',twill='e7dfca',beige='cab790',web='7b6651',dark='242d38'
const side=[-1,1]
const stripe=(z,r,w,c)=>lathe([[z-w/2,r-.01],[z-w/2,r],[z+w/2,r],[z+w/2,r-.01]],c,48)

export function foldedPod(near){
 B(0,0,.066,1.77,1.76,.122,dark,.143,.018)
 C(0,0,.17,.843,.095,'bdc4c8',24,.017)
 // Successive folds turn back underneath the next one. The same
 // ripples continue over the turn onto the underside.
 const n=near?64:24
 const fold=(r,z,i)=>Array.from({length:n+1},(_,j)=>{
  const a=j*2*pi/n,s=Math.sin(5*a+i*.57),d=r+.028*s+.012*Math.cos(13*a)
  return [d*Math.cos(a),d*Math.sin(a),z+.006*s+.005*Math.sin(19*a)]
 })
 for(let i=0;i<6;i++){
  const z=.225+.049*i,r=.843+.016*Math.sin(i*1.83)
  sheet([[.59,z-.016],[r-.045,z-.008],[r,z+.004],[r+.003,z+.028],[r-.032,z+.043],[.59,z+.052]]
   .map(([a,b])=>fold(a,b,i)),i%2?twill:cream)
 }
 C(0,0,.496,.712,.046,web,32,.013)
 C(0,0,.53,.696,.046,twill,32,.013)
 for(let j=1;j<=4;j++)stripe(.552,j*.165,.01,beige)
 // Tie-downs cross the textile bundle and terminate on the pallet.
 for(const i of side){
  const x=.245*i
  sheet([
   [-.855,.111],[-.869,.472],[-.78,.541],[-.65,.572],[.65,.572],[.78,.541],[.869,.472],[.855,.111]
  ].map(([y,z])=>[[x-.041,y,z],[x+.041,y,z]]),'de511b')
  for(const j of side){
   B(x,.854*j,.148,.124,.13,.053,'586574')
   B(x,.473*j,.576,.126,.125,.029,dark,.015)
   if(near){
    B(x,.473*j,.592,.095,.086,.012,'bdc4c8')
    B(x,.473*j,.601,.076,.041,.009,'de511b')
    B(i*.75,j*.695,.094,.276,.24,.174,'e9ae42',.04)
    C(i*.75,j*.695,.207,.047,.067,'bdc4c8',6)
   }
  }
 }
}

// Each strip interpolates between two hoop restraints. Keep the cutouts
// for coamings and glazing identical in both layers, including at low LOD.
export function quilt(lo,hi,start,end,near,phase){
 const n=near?16:6
 const row=(z,r,t)=>Array.from({length:n+1},(_,j)=>{
  const a=start+(end-start)*j/n
  const ripple=.5+.5*Math.cos(24*a)
  if(phase!=null){
   const pull=Math.sin(Math.PI*j/n),bulge=Math.sin(t*pi)*pull
   const gusset=Math.sin(33*a+phase+z*1.7)*.008+Math.cos(59*a+z*4+phase)*.005
   const radius=r+bulge*(.011*ripple+gusset)
   return [radius*Math.cos(a),radius*Math.sin(a),z-.014*bulge]
  }
  const d=r+Math.sin(t*pi)*(.019*ripple+.003*Math.cos(67*a))
  return [d*Math.cos(a),d*Math.sin(a),z]
 })
 const count=Math.max(1,Math.round((hi-lo)/.27))
 for(let i=0;i<count;i++){
  const h=(hi-lo)/count,z=lo+i*h
  const curve=near?[[0,.942],[.06,.954],[.11,.951],[.23,.966],[.49,.974],[.78,.966],[.92,.954],[1,.942]]:
   [[0,.942],[.5,.975],[1,.942]]
  const cloth=(i+Math.floor(phase??0))%4===0?'c2c4c2':'dcdcd8'
  sheet(curve.map(([t,r])=>row(z+t*h,r,t)),phase!=null?cloth:i%3===1?twill:cream)
  if(i){
   lathe([[z-.023,.949],[z-.022,.968],[z+.022,.968],[z+.023,.949]],phase!=null?'586574':web,n,start,end-start)
   if(near)lathe([[z-.011,.97],[z+.011,.97]],phase!=null?'c2c4c2':beige,n,start,end-start)
  }
 }
}

export function clothCrown(near,phase){
 const rows=[[2.27,.941],[2.34,.985],[2.416,.993],[2.502,.958],[2.585,.894],
  [2.673,.759],[2.724,.625],[2.763,.445],[2.776,.285],[2.777,.005]]
 const size=pi/8
 for(let j=0;j<16;j++){
  const n=near?8:4
  const gores=rows.map(([z,r],k)=>Array.from({length:n+1},(_,l)=>{
   // Cinched valleys between gores, with two small gathers at each hem.
   const f=l/n,a=(j+f)*size,s=Math.sin(f*pi)
   const fold=near?.009*Math.sin(6*pi*f):0
   const tuck=phase!=null?s*(.013*Math.sin(phase+4*j+k*.34)+.005*Math.cos(32*f+k+j)):0
   const d=r-(k<5?.042:.014)*(1-s)-fold+tuck
   return [d*Math.cos(a),d*Math.sin(a),z-(k>2?.048:.01)*(1-s)-fold+.55*tuck]
  }))
  sheet(gores,phase!=null?(j+Math.floor(phase))%5===0?'c2c4c2':'dcdcd8':j%2?twill:cream)
  // Every second seam carries a tension strap over the gathered cloth.
  const strap=phase!=null&&near&&j%2===0
  const line=rows.slice(0,8).map(([z,r],k)=>strap?
   [z+(k>2?.017:0),Math.min(.993,r+.008)]:[z-(k>2?.024:0),r-(k<5?.021:.001)])
  lathe(line,phase!=null?'586574':web,2,j*size-.044,.088)
  if(near)lathe(line.map(([z,r])=>[z+.003,r+.003]),phase!=null?'c2c4c2':beige,2,j*size-.026,.052)
  group([0,0,0],j*size,()=>{
   B(.966,0,2.272,.039,.108,.118,'bdc4c8')
   B(.988,0,2.272,.01,.073,.072,phase!=null?dark:web)
  })
 }
 stripe(2.24,.966,.074,phase!=null?'bdc4c8':'377c94')
 stripe(2.171,.978,.024,phase!=null?'586574':'e9ae42')
 C(0,0,2.75,.454,.064,web,32,.012)
 C(0,0,2.783,.348,.021,'bdc4c8',32)
 if(near){
  stripe(2.795,.311,.009,dark)
  C(0,0,2.785,.199,.018,cream,32)
  for(let j=0;j<12;j++)group([0,0,0],j*pi/6,()=>C(.389,0,2.788,.018,.019,'bdc4c8',6))
 }
}
