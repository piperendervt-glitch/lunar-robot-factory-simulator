// What the headset shows while the base is still being made ready: one sign
// in the dark, hung where the visitor first looked, with a lamp that breathes
// so that nobody takes the wait for a fault.
import * as T from 'three'
import {xrPicture} from './xr-frames.mjs'

function sign(lines){
 const c=document.createElement('canvas');c.width=1024;c.height=300
 const g=c.getContext('2d')
 g.textAlign='center';g.textBaseline='middle'
 for(const [text,size,y,colour] of lines){g.fillStyle=colour;g.font='600 '+size+'px "Yu Gothic UI","Hiragino Sans",Arial,sans-serif';g.fillText(text,512,y,1000)}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.Mesh(new T.PlaneGeometry(1.5,.44),new T.MeshBasicMaterial({map,transparent:true,toneMapped:false}))
}
// part: how much is ready, 0 to 1.
export function waitingRoom(renderer,title,text,hint,status=()=>'',part){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.1,20),hung=new T.Group()
 const lamp=new T.Mesh(new T.CircleGeometry(.022,32),new T.MeshBasicMaterial({color:0xffb547,toneMapped:false}))
 const words=sign([[title,46,60,'#8fa3ad'],[text,64,160,'#e8edf0'],[hint,36,248,'#8fa3ad']])
 const strip=(w,colour,z)=>new T.Mesh(new T.PlaneGeometry(w,.012),new T.MeshBasicMaterial({color:colour,toneMapped:false}))
 const rail=strip(1,0x2a3238,0),bar=strip(1,0xffb547,.001)
 rail.position.y=bar.position.y=-.27;bar.position.z=.002;rail.visible=bar.visible=!!part
 lamp.position.set(0,.31,0);hung.add(words,lamp,rail,bar);scene.add(hung);scene.background=new T.Color(0)
 let placed=false,line='',below=null,preview
 const free=o=>{o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
 return {
  preview(fn){preview=fn},
  draw(frame,space,now){
   const pose=frame?.getViewerPose(space)
   if(!pose)return
   if(preview){preview(frame,space,now);preview=null}
   const {position:p,orientation:q}=pose.transform
   if(!placed){
    // Level with the eyes, 2.4 m ahead, upright however the head leans.
    const f=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w)),yaw=Math.atan2(-f.x,-f.z)
    hung.position.set(p.x-2.4*Math.sin(yaw),p.y-.05,p.z-2.4*Math.cos(yaw));hung.rotation.y=yaw;placed=true
   }
   const said=status()
   if(said!==line){
    if(below){hung.remove(below);free(below);below=null}
    line=said
    if(line){below=sign([[line,42,60,'#ffb547']]);below.position.set(0,-.36,0);hung.add(below)}
   }
   if(part){const p=Math.max(.01,part());bar.scale.x=p;bar.position.x=(p-1)/2}
   lamp.material.color.set(0xffb547).multiplyScalar(.35+.65*(.5-.5*Math.cos(now*.0026))**2)
   // The headset's own picture is the target when a frame begins.
   const clear=renderer.autoClear
   renderer.autoClear=true
   try{renderer.render(scene,camera)}finally{renderer.autoClear=clear}
   xrPicture(renderer,pose,'sign')
  },
  dispose(){for(const m of [words,lamp,rail,bar,below])if(m)free(m)}
 }
}
