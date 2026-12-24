// UI strings can also be built in the Node tests, without a WebGL context.
let enabled=true
export function enableIcons(on){enabled=on}
export const escapeHTML=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function icon(key,label,design){
 if(!enabled||!key)return ''
 // Keep the cache key independent of price, language, stock and location.
 const spec=design?JSON.stringify(design):''
 return '<img class="objectIcon" draggable="false" alt="'+escapeHTML(label)+'" data-icon="'+escapeHTML(key)+'"'+
  (spec?' data-design="'+escapeHTML(spec)+'"':'')+'>'
}

export function townIcon(w,p,label){
 const {kind,material,shell,window,insulated,sand,method,depth,rot,entryFace,support,use,index}=p
 if(kind==='yard')return icon('shape:frame',label,{h:p.h||1,structure:w.realism.structure})
 const pieces=kind==='blueprint'?w.blueprints[index]?.pieces:undefined
 if(kind==='blueprint'&&!pieces)return ''
 return icon('town:'+kind,label,{kind,material,shell,window,insulated,sand,method,depth,rot,entryFace,support,use,pieces})
}
export function vehicleIcon(w,kind,i,label){
 if(kind==='builder')return icon(w.metal.builders?.[i]?'metal:lBuilder':'cargo:builder',label,{index:i})
 const r=w.rovers[i]
 return icon(r?.machine?'metal:lRover':'cargo:rover',label,r?.metal?.wheel?{spec:r.spec,wheel:true}:r?.spec)
}
