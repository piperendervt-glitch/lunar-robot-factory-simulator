// A request may outlive its card. Only its owner can show a warning or
// hand control to the next screen. The old session must end before retry.
import {xrDiagnosticsEnabled,xrReport,diagnosticButton} from './xr-diagnostics.mjs'
export function headsetEntry(D,loading,startXR,rayTracing){
 let current,closing,panel
 function dismiss(){panel?.remove();panel=null}
 function show(text,actions){
  dismiss()
  const box=panel=document.createElement('section')
  box.id='xrTrouble';box.setAttribute('role','alert')
  const p=document.createElement('p')
  p.textContent=text
  box.append(p)
  for(const [id,title,action] of actions){
   const button=document.createElement('button')
   button.id=id;button.textContent=title
   button.onclick=()=>{if(panel===box){dismiss();action()}}
   box.append(button)
  }
  document.body.append(box)
 }
 function options(text,retry,flat){
  show(text,[['xrRetry',D('Enter VR again','入り直す'),retry],
   ['xrFlat',D('Continue on this screen','この画面で続ける'),flat]])
 }
 async function open({title,scene,back,retry,flat,ended,failed,beforeSetup,prepare,reset,cleanup,started}){
  if(current||closing){
   failed(Error(D('A previous VR request is still pending.','前の VR 接続が終わるまでお待ちください。')))
   return false
  }
  // Both visits use their own smooth headset profile without traced lighting.
  const diagnostics=xrDiagnosticsEnabled?xrReport(performance,scene==='visit'?null:rayTracing):null
  if(diagnostics)queueMicrotask(()=>diagnosticButton(D,diagnostics.report))
  dismiss()
  const controller=new AbortController(),signal=controller.signal
  let connected=false,after,preparing=true
  const live=()=>current===entry&&!signal.aborted
  function finish(){
   if(current!==entry)return
   closing=null
   current=null
   dismiss()
   loading.close(true)
   cleanup?.()
   const next=after||ended
   next()
  }
  function leave(next){
   if(current!==entry||closing)return
   after=next
   dismiss()
   closing=entry
   if(connected){
    loading.open(D('Leaving VR','VR を終了しています'),{scene})
   }else{
    // requestSession has no cancel method. Give the PC back now, but
    // keep the request slot until a late session has been closed.
    current=null
    loading.close(true)
   }
   diagnostics?.mark('cancel')
   controller.abort()
   if(!connected){cleanup?.();next()}
  }
  const entry=current={
   back:()=>leave(back),fail:e=>leave(()=>failed(e)),
   get waiting(){return preparing&&!signal.aborted},
   get closing(){return closing===entry}
  }
  const way=D('Go back','戻る')
  started?.(entry)
  loading.open(D('Connecting to the headset','ヘッドセットに接続しています'),{scene,way,back:entry.back,connecting:true})
  try{
   await startXR({signal,diagnostics,waiting:()=>preparing,beforeSetup:beforeSetup&&(session=>beforeSetup(signal,session)),ended:finish,
    endFailed(error,retryEnd){
     // Even a cancelled request may acquire a session late. Keep its
     // slot until end, without replacing the PC screen it returned to.
     if(current!==entry&&closing!==entry)return
     closing=entry
     show(D('Could not leave VR. Please try again.','VR を終了できませんでした。もう一度お試しください。'),
      [['xrEndRetry',D('Try leaving VR again','もう一度 VR を終了する'),retryEnd]])
    },
    ready(){
     if(!live())return
     connected=true
     loading.open(title,{scene,way,back:entry.back,
      hint:D('Please keep the headset on.','ヘッドセットをかぶったままお待ちください。')})
    },
    warning(show){
     if(current!==entry||closing)return
     if(!show)return dismiss()
     options(D('No picture in the headset','ヘッドセットに映像が出ていません'),
      ()=>leave(()=>{
       reset()
       options(D('VR has ended. You can enter again.','VR を終了しました。もう一度入れます。'),retry,flat)
      }),()=>leave(flat))
    }})
   if(!live())return false
   diagnostics?.mark('prepare')
   await prepare(live)
   if(!live())return false
   diagnostics?.mark('prepared')
   preparing=false
   loading.close()
   return true
  }catch(error){
   diagnostics?.mark('entryRejected')
   if(signal.aborted){
    if(!connected&&closing===entry){closing=null;dismiss()}
    return false
   }
   if(!live())return false
   if(connected){entry.fail(error);return false}
   after=()=>failed(error)
   finish()
   return false
  }
 }
 return {open,get active(){return current},get prompt(){return !!panel}}
}
