// Single Vorbis stream per local take. The last completed page gives the
// sample count after trimming. Missing metadata uses the subtitle fallback.
export function vorbisSeconds(bytes){
 const header=bytes.indexOf('vorbis'),last=bytes.lastIndexOf('OggS')
 if(header<0||last<=header+15||last+14>bytes.length)return
 const seconds=Number(bytes.readBigInt64LE(last+6))/bytes.readUInt32LE(header+11)
 if(Number.isFinite(seconds)&&seconds>0)return seconds
}
