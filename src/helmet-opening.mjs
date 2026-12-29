// Projection of the hard parts only. The wearer's own face, hood and
// microphone are not part of the opening. Glass and gold transmit light.
import * as T from 'three'
import {helmetParts} from './suit-helmet.mjs'

// Conservative slopes rounded towards the axis. The nearest points are
// the laminate at +63.09 degrees and the clasp at -60.13. Check every
// triangle against these planes in photoperf-f1-opening, in both positions.
// This rejects the whole Quest 3 frustum, regardless of pupil separation.
export const clearAbove=1.96,clearBelow=1.73
export const openView=m=>(1+m[9])/m[5]<=clearAbove&&(1-m[9])/m[5]<=clearBelow

// For a wider headset bake the view once, not a new set of projected
// vertices each time the head turns. Two-sided, reciprocal depth. Store
// linear reflectance with a square-root encoding for the dark rubber.
export function projectOpening(parts,m,pupil,width,height){
 const pixels=new Uint8Array(width*height*4),depth=new Float32Array(width*height)
 const sx=width*m[0]/2,sy=height*m[5]/2,x0=width*(1-m[8])/2-.5,y0=height*(1-m[9])/2-.5
 for(const [kind,g] of parts){
  if(kind==='gold'||kind==='glass')continue
  const {position,normal,color}=g.attributes
  const p=position.array,n=normal.array,c=color.array
  for(let i=0;i<p.length;i+=9){
   if(Math.max(p[i+1],p[i+4],p[i+7])<=0)continue
   // Clamp behind-eye vertices to the forward half-space. They are well
   // outside the lens, but a triangle crossing the plane can still enter it.
   const a=1/Math.max(.00001,p[i+1]),b=1/Math.max(.00001,p[i+4]),d=1/Math.max(.00001,p[i+7])
   const y=y0+sy*p[i+2]*a,v=y0+sy*p[i+5]*b,w=y0+sy*p[i+8]*d
   const low=Math.max(0,Math.ceil(Math.min(y,v,w))),high=Math.min(height-1,Math.floor(Math.max(y,v,w)))
   if(low>high)continue
   const x=x0+sx*(p[i]-pupil)*a,u=x0+sx*(p[i+3]-pupil)*b,t=x0+sx*(p[i+6]-pupil)*d
   const left=Math.max(0,Math.ceil(Math.min(x,u,t))),right=Math.min(width-1,Math.floor(Math.max(x,u,t)))
   const area=(u-x)*(w-y)-(t-x)*(v-y)
   if(left>right||Math.abs(area)<1e-9)continue
   const db=(w-y)/area,dd=(y-v)/area
   for(let j=low;j<=high;j++){
    let f=(left-x)*db+(j-y)*(x-t)/area,h=(left-x)*dd+(j-y)*(u-x)/area
    for(let k=j*width+left,end=j*width+right;k<=end;k++,f+=db,h+=dd){
     const l=1-f-h
     if(Math.min(l,f,h)<-1e-7)continue
     const z=l*a+f*b+h*d
     if(z<=depth[k])continue
     depth[k]=z
     // The rolled return sees less of the aperture at grazing incidence.
     // The cut edge of the laminate faces a graphite channel, not gold.
     const exposure=.18+.82*Math.abs((l*a*n[i+1]+f*b*n[i+4]+h*d*n[i+7])/z)
     for(let q=0;q<3;q++){
      const albedo=kind==='foil'?.02:(l*a*c[i+q]+f*b*c[i+3+q]+h*d*c[i+6+q])/z
      pixels[4*k+q]=Math.round(255*Math.sqrt(exposure*albedo))
     }
     pixels[4*k+3]=255
    }
   }
  }
 }
 return pixels
}

export function helmetOpening(renderer){
 const eyes=[]
 let parts,session
 function release(){
  for(const pair of eyes)for(const map of pair||[])map.dispose()
  eyes.length=0
  parts=session=null
 }
 return (m,{eye,pupil,width,height},visor)=>{
  // Pin the optical calibration of each eye at the session preview.
  // Even temporary changes of frustum must not trigger modelling in play.
  if(!session){
   session=renderer.xr.getSession()
   session.addEventListener('end',release,{once:true})
  }
  if(eyes[eye]===undefined&&openView(m))eyes[eye]=null
  if(eyes[eye]===null)return null
  // Both visor positions and both pupils are visited under the waiting
  // screen. Switching the visor later only selects a texture.
  parts??=[false,true].map(down=>helmetParts(false,down,true))
  eyes[eye]??=parts.map(model=>{
   const map=new T.DataTexture(projectOpening(model,m,pupil,width,height),width,height)
   map.magFilter=map.minFilter=T.LinearFilter
   map.needsUpdate=true
   renderer.initTexture(map)
   return map
  })
  return eyes[eye][visor>1?1:0]
 }
}
