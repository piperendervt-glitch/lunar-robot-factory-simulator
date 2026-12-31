// Optical detail for the opening's cinematic Earth only. All positions rotate
// with the existing atlas. No extra maps or frame history are required.
export const cinematicOcean=`
#define RANGE_WAVES
uniform float uAltitude,uWaveTime;
uniform vec2 uRangeEye;

// Deep-water phase speed. Return the two slopes and crest height, filtering
// each wave by the pixel's projected footprint along its propagation axis.
vec3 swell(vec2 p,vec2 eastNorth,float wavelength,float amp,vec2 dx,vec2 dy){
 float k=6.2831853/wavelength;
 float phase=dot(eastNorth,p)*k-sqrt(9.81*k)*uWaveTime;
 float cycles=max(abs(dot(eastNorth,dx)),abs(dot(eastNorth,dy)))/wavelength;
 return vec3(eastNorth*cos(phase),sin(phase))*amp*(1.-smoothstep(.18,.60,cycles));
}
vec3 rangeSea(vec3 d,float metres){
 vec3 view=uSpin*d;
 vec2 dir=vec2(dot(view.xy,vec2(-launch.y,launch.x)),view.z);
 vec2 p=uRangeEye+metres*dir;
 vec2 dx=dFdx(p),dy=dFdy(p);
 // Wide swells, two crossing wind seas, then finer wind roughness.
 // The spatial bend breaks the long straight crests of a single sine.
 vec2 q=p+13.*vec2(texture2D(uWisps,p/405.).r,texture2D(uWisps,p/327.+.4).r);
 vec3 wave=swell(q,vec2(.8,.6),86.,.044,dx,dy)
          +swell(q,vec2(-.453,.892),39.,.052,dx,dy)
          +swell(q,vec2(.942,.336),23.,.079,dx,dy)
          +swell(q,vec2(.36,.933),12.6,.068,dx,dy)
          +swell(q,vec2(.767,-.642),8.4,.056,dx,dy)
          +swell(q,vec2(.642,.767),4.9,.061,dx,dy)
          +swell(q,vec2(-.568,.823),2.6,.041,dx,dy);
 vec2 chop=mat2(.8,.6,-.6,.8)*(p-vec2(1.6,.74)*uWaveTime);
 vec2 small=vec2(texture2D(uWisps,chop/13.).r,texture2D(uWisps,chop.yx/8.+.3).r)-.5;
 vec3 normal=normalize(vec3(-wave.xy-.28*small,1.));
 vec3 ray=vec3(dir,dot(view,launch));
 float incidence=clamp(dot(-ray,normal),0.,1.);
 vec3 mirror=reflect(ray,normal);
 float fresnel=.021+.979*pow(1.-incidence,5.);
 float crest=smoothstep(.015,.24,wave.z+.09*small.x);
 float horizon=exp(-max(mirror.z,0.)*4.);
 vec3 sky=mix(vec3(.0026,.006,.015),vec3(.016,.030,.056),horizon);
 vec3 water=vec3(.00047,.0026,.0043)*(.65+crest);
 vec3 colour=mix(water,sky,fresnel*smoothstep(-.06,.09,mirror.z));
 // Broken reflections of the illuminated tower and quay in facing facets.
 vec3 toTower=vec3(vec2(9.4,9.4)-p,45.);
 float shine=max(0.,dot(mirror,normalize(toTower)));
 colour+=vec3(.12,.073,.036)*pow(shine,155.)*fresnel/(1.+dot(p,p)/160000.);
 // Pale wind caps on the short, steep crests.
 colour+=vec3(.012,.019,.024)*smoothstep(.195,.33,wave.z+.18*small.x);
 return colour;
}

// Turbulent banks below the cirrus. The coarse weather stays aligned with
// its shadow on the globe. Warp the finer scales in the Earth frame; sample
// the rising sides towards the Sun to give the banks a sunlit rim.
float tufts(vec3 p){
 return .49*field(240.*p)+.31*field(960.*p+3.)+.20*field(3550.*p);
}
vec3 cloudBanks(vec3 scene,vec3 p,vec3 n,float path,float shade,inout float overcast){
 float cover=weather(p);
 vec3 wind=vec3(field(63.*p),field(54.*p+.6),field(72.*p+1.));
 vec3 q=p+.012*(wind-.5);
 float fibre=tufts(q);
 float a=smoothstep(.028,.82,cover+.82*(fibre-.49))*path;
 overcast=a;
 vec3 sun=uSpin*uSun;
 float edge=clamp(2.6*(fibre-tufts(q+.00165*(sun-p*dot(p,sun)))),-.62,.64);
 float depth=clamp(.12+.55*cover+.64*(fibre-.42),0.,1.);
 vec3 daylight=mix(vec3(.30,.43,.65),vec3(1.,.986,.94),depth)*max(.32,1.+edge);
 vec3 night=mix(vec3(.0014,.0033,.0067),vec3(.0095,.015,.022),depth)*(.88+.37*edge);
 return mix(scene*(1.-.64*shade),daylight*light(n)+night,a);
}
`
