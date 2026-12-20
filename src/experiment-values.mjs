import {pages,translate} from './experiment-guides.mjs'

// Bounds concern the tabletop fixture and the units on its meters, not
// the range over which a given material is expected to work.
export function fields(id,ja){
 const d=translate(ja)
 switch(id){
 case 'lvdt':return [
  ['sensitivity',d('Sensitivity','感度'),'V/mm',.00001,.25],
  ['range',d('Linear half-span ±','線形範囲 ±'),'mm',.1,5],
  ['gain',d('Assumed gain','仮定の前段利得'),'×',1,100]]
 case 'relay':return [
  ['volts',d('Set','動作'),'V',.2,5],
  ['resetVolts',d('Reset','復帰'),'V',.2,5],
  ['ms',d('Switching time','切替時間'),'ms',.1,100],
  ['ohms',d('Coil resistance','巻線抵抗'),'Ω',200,2000]]
 case 'core':return [
  ['threshold',d('Reversal current','反転電流'),'mA',1,50],
  ['integral',d('Sense integral','検出電圧の積分'),'V·ms',0,2]]
 case 'amp':return [
  ['zero',d('Load at 0 mA','0 mA 時の負荷電圧'),'V',0,.5],
  ['current',d('Bias between endpoints','中間の制御電流'),'mA',1,19.99],
  ['middle',d('Load at this bias','中間の負荷電圧'),'V',0,.5],
  ['full',d('Load at 20 mA','20 mA 時の負荷電圧'),'V',0,.5]]
 default:return []
 }
}

export function validateMeasurements(id,raw,ja=true){
 const values={},errors={},d=translate(ja),schema=fields(id,ja)
 for(const [key,,unit,min,max] of schema){
  const v=raw?.[key]
  if(v==null||typeof v==='string'&&!v.trim())continue
  const s=typeof v==='string'?v.trim():v
  if(typeof s!=='number'&&(typeof s!=='string'||!/^(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/.test(s))){
   errors[key]=d('Number only, in ','数値だけを入力　単位 ')+unit
   continue
  }
  const n=Number(s)
  if(!Number.isFinite(n)||n<min||n>max)errors[key]=min+' – '+max+' '+unit
  else values[key]=n
 }
 if(id==='amp'&&Object.keys(values).length){
  for(const [key] of schema)if(values[key]==null&&!errors[key])errors[key]=d('Complete the three points','3 点すべて必要')
 }
 return {values,errors,ok:!!schema.length&&!Object.keys(errors).length}
}

// At a fixed 100 Ω and a regulated 0.50 V rms source, power as a
// fraction of the ideal load power equals (Vr / Vs)^2. Interpolate
// power, not voltage. Retain flat and falling curves.
export const loadFraction=volts=>(volts/.5)**2
export function halfPower({zero,current,middle,full}){
 if(current>=10)return loadFraction(zero)+(loadFraction(middle)-loadFraction(zero))*10/current
 return loadFraction(middle)+(loadFraction(full)-loadFraction(middle))*(10-current)/(20-current)
}

export function experimentOptions(id,values){
 const {ok,values:v}=validateMeasurements(id,values)
 if(!ok)throw new RangeError('Invalid measurement or unit')
 if(!Object.keys(v).length)return {}
 switch(id){
 case 'lvdt':{
  const {gain=1,range,sensitivity=.05}=v
  return {sensor:{sensitivity:sensitivity*gain,range}}
 }
 case 'relay':return {relay:v}
 case 'core':
  if(v.threshold!=null)v.threshold/=1000
  return {core:v}
 case 'amp':return {amp:{current:.05,ratio:halfPower(v)}}
 }
}

// Keep drafts out of mission persistence. Revalidate storage on each
// fresh session. Only the named fields and numeric measurements survive.
export const notesKey='lrfs.experiments.v1'
export function readNotes(storage){
 const loaded={pages:{}}
 try{
  const saved=JSON.parse((storage??globalThis.localStorage).getItem(notesKey))
  if(!saved)return loaded
  if(saved.version!==1)throw new Error('Unknown notebook')
  for(const id of pages){
   const r=saved.pages?.[id]
   if(!r)continue
   const {ok,values}=validateMeasurements(id,r.values)
   if(!ok){loaded.invalid=true;continue}
   loaded.pages[id]={values,memo:typeof r.memo==='string'?r.memo.slice(0,240):''}
  }
 }catch{loaded.invalid=true}
 return loaded
}
export function saveNotes(entries,storage){
 try{
  ;(storage??globalThis.localStorage).setItem(notesKey,JSON.stringify({version:1,pages:entries}))
  return true
 }catch{return false}
}
