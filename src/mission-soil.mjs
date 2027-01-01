import {photoFlag} from './photo-light.mjs'

// Reuse the main landing survey. The future tour's embankments and its
// permanent road do not exist here. Keep the program keys in step with
// the visible stone field, including when a headset takes over the view.
export function missionSoil(ground,stones){
 return (active,desktop=active)=>{
  // The periodic survey slope is common to all desktop qualities.
  photoFlag(ground,'PHOTO_LANDING_SLOPE',!!desktop)
  photoFlag(ground,'PHOTO_MISSION',!!active)
  photoFlag(stones,'PHOTO_MISSION',!!active)
 }
}

// Assume exposed fractures in the loose ejecta. Keep the existing
// Surveyor population, cell, diameter and orientation on the actual bed.
// Neither surveyed heights nor the mass of excavated regolith change.
export function missionFacet(s,z,near,d){
 const roll=.39*Math.sin(s.turn+2.4*s.shape)
 const sunk=.48+.35*(s.sunk-.30)
 // Cap the exposed thickness of a scanned fracture at 20 mm. A larger
 // obstacle would need to be part of the mechanical wheel model.
 const flat=Math.min(.21+.48*s.flat,.020/(.83*d*(1-sunk)))
 return {...s,z,near,d,flat,sunk,roll,trail:true,lunarFracture:.078+.105*s.tone*s.tone}
}
