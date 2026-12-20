// Native disclosures work with mouse, touch, Enter and Space. Keys belong
// to the open dialog only and never become part of a saved mission.
export const fold=(key,title,content)=>content?
 '<details class="panelFold" data-section="'+key+'"><summary>'+title+'</summary>'+content+'</details>':''
export const actions=(...items)=>'<div class="mainActions">'+items.join('')+'</div>'
export const overview=content=>'<div class="panelNow">'+content+'</div>'
export const expanded=root=>Array.from(root?.querySelectorAll('details[data-section][open]')||[],d=>d.dataset.section)
export function restoreSections(root,keys){
 if(!root||!keys?.length)return
 for(const d of root.querySelectorAll('details[data-section]'))if(keys.includes(d.dataset.section))d.open=true
}
