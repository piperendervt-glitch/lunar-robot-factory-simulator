// Live cabin only. Use the fabric already in the common upload, since the
// strap-only scan can still be pending on entry. Grains 8–12 reuse the
// opaque program and the baked plating.
// In particular, don't run the old 6 mm embossed dot pattern over the cloth.
import {substrates} from './scan-assets.mjs'
const upholstery=substrates.indexOf('Fabric048')
const trim={
 navy:{scan:upholstery,grain:8,rgb:[.053,.088,.149],rough:.85,relief:.64},
 rust:{scan:upholstery,grain:12,rgb:[.334,.104,.035],rough:.83,relief:.6},
 moss:{scan:upholstery,grain:0,relief:.68},
 oat:{scan:upholstery,grain:0,rgb:[.60,.584,.536],relief:.48},
 carpet:{scan:upholstery,grain:0,rough:.91,relief:.8},
 sand:{grain:9,rgb:[.598,.575,.516],rough:.39,relief:.62},
 enamel:{grain:10,rough:.37,relief:.64},
 enamelGrey:{grain:10,rough:.43,relief:.72},
 blue:{metal:.46,rgb:[.058,.165,.338],rough:.34,relief:.43},
 steelDark:{rough:.36,relief:.55},
 floorDark:{grain:11,rough:.76,relief:.88}
}
export function cabinSurface(f){
 const change=trim[f.name]
 return change?{...f,...change}:f
}

// Distances in cabin metres. Work on the same samples as the other rooms.
// A thin line integrates over the pixel footprint; repeated thread marks
// converge to their mean before the spacing approaches two pixels.
export const cabinWear=`
  if(grain==8.){
   sheen=1.;
   // Fold each of the eight seating bays on its centre line. Independent
   // of camera pose, including on the curved portion of the head cushion.
   vec2 xy=abs(vP.xy);
   float u=min(min(xy.x,xy.y),abs(xy.x-xy.y)*.70710678);
   float r=max(max(xy.x,xy.y),(xy.x+xy.y)*.70710678);
   if(r>2.65&&r<3.54&&u<.265){
    bool bottom=vP.z<.50&&r>3.02,head=vP.z>1.116;
    float centre=head?1.235:(vP.z>.755?.905:.60);
    vec2 uv=vec2(u,bottom?r-3.24:vP.z-centre);
    vec2 halfPad=bottom?vec2(.228,.231):(head?vec2(.129,.070):vec2(.196,.118));
    vec2 d=abs(uv)-halfPad+.027;
    float inset=.027-length(max(d,0.))-min(max(d.x,d.y),0.);
    float aa=max(.00015,px*1.25);
    float channel=strip(inset+.004,.008,aa);
    float cord=strip(inset+.0015,.003,aa);
    float thread=strip(inset-.006,.0019,aa);
    float along=d.x>d.y?uv.y:uv.x;
    float dash=.66+.32*cos(628.3185*along)*(1.-smoothstep(.0015,.004,aa));
    float piping=1.-smoothstep(.004,.027,abs(inset));
    albedo*=1.-.54*channel+.32*cord-.12*piping;
    albedo+=vec3(.21,.244,.25)*thread*dash;
    // Compression along the sewn edge, then a softer centre insert.
    float edgeFold=clamp(inset*108.,-1.,1.)*piping;
    slope.y+=.18*edgeFold*sign(uv.y)*smoothstep(d.x-.01,d.x+.01,d.y);
    albedo*=1.+.16*smoothstep(.013,.026,inset)+.10*piping*(mid.g-.5);
    rough-=.09*piping;
   }
  }else if(grain==9.){
   // Recessed pressure door skin. The three structural bars run at
   // z=.35, 1.02 and 1.70, with the inspection port in the middle bay.
   vec2 p=vec2(abs(vP.y),vP.z);
   float aa=max(.00025,px);
   bool endCap=p.y<.35||p.y>1.7;
   float z=p.y-(p.y<.35?.19:p.y<1.02?.685:p.y<1.70?1.36:1.869);
   vec2 d=abs(vec2(p.x,z))-vec2(.552,endCap?.047:.204);
   float inset=.042-length(max(d,0.))-min(max(d.x,d.y),0.);
   float rim=strip(inset+.006,.012,aa);
   float bead=strip(inset-.007,.005,aa);
   float band=1.-smoothstep(.008,.029+aa,abs(inset));
   albedo*=1.-.52*rim+.15*bead-.08*smoothstep(-.008,.024,inset);
   slope-=vec2(sign(vP.y)*step(d.y,d.x),sign(z)*step(d.x,d.y))*.23*band*clamp(inset*94.,-1.,1.);
   // Captive washers on the outer lip.
   float radial=length(vec2(p.x-.622,abs(z)-(endCap?.057:.186)));
   float washer=strip(radial+.02,.034,aa);
   float centre=strip(radial+.02,.025,aa);
   albedo=mix(albedo,vec3(.35,.36,.37),washer)*(1.-.68*centre);
   metal=mix(metal,.92,washer);rough=mix(rough,.32,washer);
   // Printed ring beneath the red equalisation handle.
   float valve=length(vec2(vP.y+.435,vP.z-1.36));
   float red=strip(valve-.083,.014,aa);
   albedo=mix(albedo,vec3(.39,.046,.023),red);
  }else if(grain==10.&&lim>.18&&lim<1.3){
   // Sealant and folded return on the actual outline of each locker lid.
   float line=strip(edge-.018,.004,px),returnLip=strip(edge-.023,.003,px);
   albedo*=1.-.48*line+.1*returnLip;
   rough+=.14*line;slope+=.14*out2*(returnLip-line);
  }else if(grain==11.){
   // Resilient moulded floor tiles. A broad matte field with sparse
   // bevels in place of high-contrast parallel ribs at grazing angles.
   vec2 dist=abs(fract(vP.xy/.57+.5)-.5)*.57;
   float gap=strip(min(dist.x,dist.y)+.003,.006,max(px,.0002));
   albedo*=1.-.35*gap;rough+=.08*gap;
  }else if(grain==12.&&vP.z>.48){
   // A pair of light selvages follow the change in harness width and
   // direction down each cushion. Exclude the bag beneath the other seat.
   vec2 xy=abs(vP.xy);
   float u=min(min(xy.x,xy.y),abs(xy.x-xy.y)*.70710678);
   float r=max(max(xy.x,xy.y),(xy.x+xy.y)*.70710678);
   float z=vP.z;
   float centre=r>3.08?mix(.13,.17,clamp((r-3.08)/.18,0.,1.)):
     z>.90?mix(.11,.10,(z-.90)/.22):z>.64?mix(.10,.11,(z-.64)/.26):mix(.13,.10,(z-.49)/.15);
   float stitching=strip(abs(u-centre)-.015,.003,max(.00015,px*1.25));
   albedo+=vec3(.18,.15,.105)*stitching;
  }
`
