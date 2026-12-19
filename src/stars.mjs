// Equatorial directions refer to J2000. Angles in radians, time in seconds
// from the same epoch as physics.sky(). No precession or proper motion.
import {MOON,START_HOUR,localDirection} from './physics.mjs'

const {PI,sin,cos}=Math,deg=PI/180
export const SIDEREAL_MONTH=1/(1/MOON.synodic+1/MOON.year)
const obliquity=23.4393*deg-MOON.tilt

export function equatorial(ra,dec){
 return [cos(dec)*cos(ra),cos(dec)*sin(ra),sin(dec)]
}

// At southern solstice the Sun is at lunar RA −90°, declination −tilt.
// The columns are the local directions of the J2000 basis vectors. Rotate
// Y and Z about X to the lunar equator, then apply the local hour angle.
// Row-major J2000 → east, north, up. The inverse is the transpose.
export function skyMatrix(t){
 const meridian=START_HOUR-PI/2+2*PI*t/SIDEREAL_MONTH
 const x=localDirection(meridian,0)
 const y=localDirection(meridian-PI/2,-obliquity)
 const z=localDirection(meridian-PI/2,PI/2-obliquity)
 return [x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]
}

// Relative V-band irradiance. Multiply by ZERO_FLUX for solar units.
export const starFlux=mag=>10**(-.4*mag)
export const ZERO_FLUX=1/starFlux(-26.74)
export const starTemperature=bv=>4600*(1/(.92*bv+1.7)+1/(.92*bv+.62))

// Sample Planck's law through three narrow bands. Division by the white
// reference at each wavelength cancels the common λ⁻⁵ factor.
export function starRGB(kelvin){
 const [r,g,b]=[640,545,445].map(nm=>Math.expm1(14387769/(nm*6500))/Math.expm1(14387769/(nm*kelvin)))
 const Y=.2126*r+.7152*g+.0722*b
 return [r/Y,g/Y,b/Y]
}

// Build only. Preserve the original precision in two big-endian words.
// Each uses 20 bits for an angle and 12 for a biased hundredth of a mag.
export function packCatalogue(source){
 const rows=source.split(/\r?\n/).filter(line=>line.slice(102,107).trim())
 if(rows.length!==9096)throw Error('Expected 9096 stars with V in tools/stars/bsc5.dat')
 const data=new DataView(new ArrayBuffer(rows.length*8))
 rows.forEach((line,i)=>{
  const coord=line.slice(75,90)
  const ra=36000*coord.slice(0,2)+600*coord.slice(2,4)+Math.round(10*coord.slice(4,8))
  const arcsec=3600*coord.slice(9,11)+60*coord.slice(11,13)+Number(coord.slice(13,15))
  const dec=324000+(coord[8]==='-'?-arcsec:arcsec)
  const mag=512+Math.round(100*line.slice(102,107))
  const colour=line.slice(109,114).trim(),bv=colour?512+Math.round(100*colour):0
  if(!/^\d{6}\.\d[+-]\d{6}$/.test(coord)||ra>=864000||arcsec>324000||
    !(mag>0&&mag<4096)||colour&&!(bv>0&&bv<4096))throw Error('Invalid star HR '+line.slice(0,4))
  data.setUint32(8*i,ra*4096+mag)
  data.setUint32(8*i+4,dec*4096+bv)
 })
 return new Uint8Array(data.buffer)
}

export function catalogue(base64=__STARS__){
 const data=new DataView(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer)
 const stars=[]
 for(let i=0;i<data.byteLength;i+=8){
  const a=data.getUint32(i),b=data.getUint32(i+4)
  const ra=(a>>>12)*PI/432000,dec=((b>>>12)-324000)*deg/3600
  const mag=((a&4095)-512)/100,bv=(b&4095)?((b&4095)-512)/100:null
  const rgb=bv===null?[1,1,1]:starRGB(starTemperature(bv))
  stars.push({ra,dec,mag,bv,dir:equatorial(ra,dec),rgb,flux:starFlux(mag)})
 }
 return stars
}
