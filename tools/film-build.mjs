import {resolve} from 'node:path'

// Only the offline page gets a second camera. Keep the game's own
// tracking, walking, suit rig and frame scheduler, down to the same imports.
// No source rewriting and no dependency from either game build on the tools.
export const cinema={
 entryPoints:['tools/film-camera.mjs'],
 plugins:[{name:'visit-camera',setup(build){
  build.onResolve({filter:/^\.\/visor-hud\.mjs$/},({importer})=>{
   if(/[/\\]helmet\.mjs$/.test(importer))return {path:resolve('tools/film-visor.mjs')}
  })
  build.onResolve({filter:/^\.\/(helmet|trial-suit|suit-model)\.mjs$/},({path,importer})=>{
   const owner=path.endsWith('/suit-model.mjs')?'trial-suit':'(?:future-view|room-view)'
   if(new RegExp('[/\\\\]'+owner+'\\.mjs$').test(importer))return {path:resolve('tools/film-rig.mjs')}
  })
 }}]
}
