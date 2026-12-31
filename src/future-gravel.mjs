import {tourWorker} from './future-survey.mjs'
import {N} from './ground-grid.mjs'

// Dedicated lane of the existing survey bundle. Never wait for stones
// before requesting the next height grid. Drop late replies on a cut.
export function gravelLane(){
 if(typeof Worker==='undefined'||typeof __SURVEY_WORKER__==='undefined')return
 const ready=new Map()
 let worker,wave=0,owner,changes={}
 try{
  worker=tourWorker({name:'tour-gravel'})
 }catch{return}
 function stop(){
  worker?.terminate()
  worker=null
  ready.clear()
 }
 worker.onerror=worker.onmessageerror=stop
 worker.onmessage=({data})=>{if(data.wave===wave)ready.set(data.id,data)}
 return {
  close:stop,get active(){return !!worker},
  cancel(){wave++;ready.clear()},
  // A footprint touches only a few nodes. Transfer each overwrite once
  // instead of cloning the growing track history for every tile.
  tracks(pressure,writes){
   if(!worker)return
   if(owner===pressure)Object.assign(changes,writes)
  },
  submit(queue,field,ox,oy,w,density,view,scan,sun,size){
   if(!worker)return false
   const z=new Float32Array(N*N)
   for(let i=0;i<z.length;i++)z[i]=field.getZ(i)
   const work=[]
   for(let k=queue.length-1;k>=0;k--){
    const tile=queue[k],{i,j}=tile
    const lips=tile.lips??=w.treads.wheelLips(i,j,size)
    work.push({i,j,lips})
   }
   const reset=owner!==w.terrain.pressure
   owner=w.terrain.pressure
   const writes=reset?owner:changes
   changes={}
   try{worker.postMessage({wave,work,ox,oy,z,writes,reset,density,view,scan,sun},[z.buffer])}
   catch{stop();return false}
   return true
  },
  take({i,j}){
   const key=i+','+j,packet=ready.get(key)
   ready.delete(key)
   return packet
  }
 }
}
