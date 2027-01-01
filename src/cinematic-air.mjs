import {EARTH} from './physics.mjs'

// Slant optical depth in scale heights. Approximate the one-sided
// Chapman integral by matching its value and slope at a tangent and
// its 1/cos limit at the zenith. This stays finite all the way from
// the launch island to lunar distances, without a sky mesh or a LUT.
// RGB depths, scattering colours and aerosol terms are visual assumptions.
export const atmosphere=`
float slantAir(float cosine,float scale){
 float curvature=scale*${(2/(Math.PI*EARTH.radius)).toPrecision(10)};
 return 1./(.63662*cosine+sqrt(.132045*cosine*cosine+curvature));
}

// Integrate each layer separately. A ray at sea level reaches an
// optically thick bank of aerosol long before the Rayleigh horizon.
float airPath(float scale,float h,float along,float b,float tangent,bool hit){
 const float R=${EARTH.radius.toFixed(1)};
 float z=h*R/scale,low=exp(-z);
 float eye=low*slantAir(abs(along)/(1.+h),scale);
 if(!hit)return along>0.?max(0.,2.*slantAir(0.,scale)*exp(-tangent/scale)-eye):eye;
 float delta=h*(2.+h);
 // In a distant telephoto view, subtracting two squared ranges loses
 // the horizon. Near the pad use the high-precision altitude instead.
 float ground=sqrt(max(0.,h<.002?along*along-delta:1.-b*b));
 float nearPath=delta/max(.000001,along+ground)*(R/scale)*max(0.,1.-.5*z);
 return mix(nearPath,max(0.,slantAir(ground,scale)-eye),smoothstep(.008,.08,z));
}

vec3 shotAir(vec3 c,vec3 d,float along,float b,float height,bool hit,vec3 n,float overcast){
 const float R=${EARTH.radius.toFixed(1)},H=${EARTH.scale.toFixed(1)};
 float h=height/R;
 // For skyward rays the closest point in front is the eye itself.
 float tangent=hit?0.:(along>0.?max(0.,b-1.)*R:height);
 float column=airPath(H,h,along,b,tangent,hit);
 float marine=airPath(860.,h,along,b,tangent,hit);
 if(!hit&&along>0.)n=normalize(d*along-uEarth);

 float sunCos=dot(n,uSun);
 float twilight=smoothstep(-.104,.082,sunCos);
 float angle=dot(d,uSun);
 float phase=.75*(1.+angle*angle);
 // The source ray reddens near the terminator. Loss of dense air at
 // high tangent altitudes narrows the blue edge against space.
 float sunPath=slantAir(max(0.,sunCos),H)/(1.+.74*tangent/H);
 vec3 transmitted=exp(-vec3(.029,.083,.188)*sunPath);
 float grazing=smoothstep(2.1,24.,column);
 float limb=exp(-.31*tangent/H);
 vec3 day=mix(vec3(.003,.011,.033),vec3(.104,.366,.96),grazing);
 day*=transmitted*phase*limb*(.54+.46*max(0.,sunCos));
 // Marine light dies out with distance above the pad. At orbital
 // altitude a grazing column still catches a faint blue night glow.
 vec3 night=mix(vec3(.00009,.00036,.00127),vec3(.00052,.00198,.0055),grazing);
 night*=limb*(1.+.55*exp(-height/H));
 // Cloud tops replace part of the column below the eye. Fade the
 // correction out at the limb where the low cloud itself is obscured.
 float cloud=overcast*(1.-grazing);
 column*=1.-.58*cloud;
 // Mask the distant cloud crossing on grazing rays. The strongest
 // source on the night side is the Moon. Forward scatter in cloud
 // droplets is nearly neutral there, avoiding yellow cloud edges.
 float cloudAir=overcast*(1.-twilight)*smoothstep(2.,13.,column);
 vec3 depth=mix(vec3(.042,.088,.186),vec3(.172,.168,.16),cloudAir)+grazing*.125;
 vec3 visible=exp(-depth*column);
 vec3 colour=c*visible+mix(night,day,twilight)*(1.-visible);

 // The marine layer hides the distant sea, but a ray to a cloud
 // above the island traverses less of it than the ray to the water.
 float coastal=exp(-height/2400.);
 float thickness=marine*.14*coastal*(1.-.76*cloud*smoothstep(250.,1600.,height));
 float silver=1.-exp(-.029*max(0.,marine-1.8));
 float moon=max(0.,dot(d,normalize(uMoon)));
 vec3 mist=mix(vec3(.00015,.00062,.0022),vec3(.008,.014,.026),silver);
 mist*=.86+.82*moon*moon;
 vec3 haze=mix(mist,transmitted*vec3(.41,.56,.74),twilight);
 return mix(haze,colour,exp(-thickness));
}
`
