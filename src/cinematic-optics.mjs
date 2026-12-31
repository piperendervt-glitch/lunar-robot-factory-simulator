// Desktop excursion only. These are the optical choices of the overlook
// film. They act on the measured image, never on illumination or metering.
import {SENSOR} from './exposure.mjs'

// Just above a white Lambertian surface in full Sun (1 / pi). Reuse the
// lamp pass at 1/8 resolution to collect specular highlights in linear HDR.
export const glintThreshold=.335*SENSOR

// Optical scatter in degrees around the real disc. The aperture and
// silhouette tests outside this function still gate the whole lobe.
export const solarGlass=`
  float a2=angle*angle;
  vec3 glass=vec3(1.,1.,.982)*(1.+spike)/max(.070225,a2);
  glass+=vec3(.93,.99,1.07)*(6.7/(1.+a2/3.3));
  glass+=vec3(.47,.69,.92)*(1.76*exp(-a2/117.)+.41*exp(-a2/415.)+.058*exp(-a2/1320.));
  return seen*glare*residualVeil(1.-cosine*cosine)*glass;`

// G2. Retain the small, sharp highlight from the original frame and
// compress the halo's energy separately to avoid bleaching adjacent ink.
export const highlightGlow=`
  if(bloom>0.){
   vec3 spill=max(vec3(0.),textureLod(glow,uvFrame,0.).rgb/${SENSOR.toFixed(1)});
   float energy=max(.0001,luminance(spill));
   vec3 aura=spill*(.156/(1.+energy*1.95));
   scatterLight=vec3(.997,.989,.983)*(aura+scatterLight/(1.+3.1*luminance(scatterLight)));
  }else scatterLight=vec3(0.);`

// One print response for the whole frame. Black stays black before dither.
export const printLatitude=`
 float negative=max(0.,luminance(colour));
 float white=.94+1.19/(1.+negative*36.);
 float shoulder=1.+.13*smoothstep(.23,.63,negative)-.089*smoothstep(.63,1.,negative);
 colour*=white*shoulder;`
