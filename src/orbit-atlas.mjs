import * as T from 'three'

// The orbital views share one set of samplers across camera cuts and
// quality changes. Longitude wraps, the north pole is the first row.
const files={uWeather:'clouds.webp',uLights:'lights.webp',uTerra:'earth.webp',uLroc:'lroc.webp',uLola:'lola.png'}
export const orbitUniforms=Object.fromEntries(Object.keys(files).map(key=>{
 const map=new T.Texture()
 map.flipY=false
 map.wrapS=T.RepeatWrapping
 map.wrapT=T.ClampToEdgeWrapping
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 // The shader interprets each layer separately, including elevation.
 map.colorSpace=T.NoColorSpace
 return [key,{value:map}]
}))

export let orbitAvailable=true
async function decode(){
 if(typeof __ORBIT_MAPS__==='undefined')return
 // Publish the set together. A failed layer must not leave a half-loaded
 // planet or prevent the title and its existing fallback from starting.
 const layers=await Promise.all(Object.entries(files).map(async ([key,file])=>{
  const source=__ORBIT_MAPS__[file]
  if(!source?.startsWith('data:image/'))throw Error('Missing orbital map '+file)
  const image=new Image()
  image.src=source
  await image.decode()
  return [key,image]
 }))
 for(const [key,image] of layers){
  const map=orbitUniforms[key].value
  map.image=image
  map.needsUpdate=true
 }
}
export const orbitReady=decode().catch(error=>{
 orbitAvailable=false
 console.warn('Orbital maps unavailable',error)
})
