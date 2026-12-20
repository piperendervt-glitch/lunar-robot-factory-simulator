import {existsSync,readFileSync} from 'node:fs'
import {takeKey} from '../src/sound.mjs'

// Single Vorbis stream per local take. The last completed page gives the
// sample count after trimming. Missing metadata uses the subtitle fallback.
export function vorbisSeconds(bytes){
 const header=bytes.indexOf('vorbis'),last=bytes.lastIndexOf('OggS')
 if(header<0||last<=header+15||last+14>bytes.length)return
 const seconds=Number(bytes.readBigInt64LE(last+6))/bytes.readUInt32LE(header+11)
 if(Number.isFinite(seconds)&&seconds>0)return seconds
}
// A language is a separate media key. Never substitute the other language
// when the selected track is missing or lacks a readable Vorbis header.
export function localAudio(cues,voiceIds,load=path=>existsSync(path)?readFileSync(path):null){
 const sounds={},lengths={}
 function add(key,path,voice=false){
  const bytes=load('src/audio/'+path+'.ogg')
  if(!bytes)return
  const seconds=vorbisSeconds(bytes)
  if(!seconds&&voice)return
  sounds[key]='data:audio/ogg;base64,'+bytes.toString('base64')
  if(seconds)lengths[key]=seconds
 }
 for(const key of Object.keys(cues))add(key,key)
 for(const id of voiceIds)for(const language of ['ja','en']){
  const key=takeKey(id,language)
  add(key,'voice/'+key,true)
 }
 return {sounds,lengths}
}
