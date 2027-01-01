// Optical detail for the opening's cinematic Earth only. All positions rotate
// with the existing atlas. No extra maps or frame history are required.
export const cinematicOcean=`
uniform float uAltitude,uWaveTime;
uniform vec2 uRangeEye;

// Slanted cuts through the shared 64³ noise field break up long crests
// without repeating a height tile on the water. Stretch each cut across
// the wind, then filter the projected pixel footprint in that same basis.
vec2 seaBand(vec2 p,vec2 dx,vec2 dy,vec2 heading,vec2 cell,float speed,vec3 offset){
 mat2 basis=mat2(heading,vec2(-heading.y,heading.x));
 mat2x3 slice=mat2x3(vec3(.781,.526,-.337)/cell.x,vec3(-.306,.792,.527)/cell.y);
 mat2x3 uvw=(slice*transpose(basis))*(1./64.);
 vec3 q=uvw*(p-heading*(speed*uWaveTime))+offset;
 vec3 a=uvw*dx,b=uvw*dy;
 return vec2(textureGrad(uNoise,q,a,b).r,
             textureGrad(uNoise,q.yzx+vec3(.31,.74,.19),a.yzx,b.yzx).r)-.5;
}
vec3 rangeSea(vec3 d,float metres){
 vec3 view=uSpin*d;
 vec2 dir=vec2(dot(view.xy,vec2(-launch.y,launch.x)),view.z);
 vec2 p=uRangeEye+metres*dir;
 vec2 dx=dFdx(p),dy=dFdy(p);
 float footprint=max(length(dx),length(dy));
 // Slow changes in wind strength break the surface into rougher and
 // calmer patches. Longer swells advect the shorter wind waves.
 vec2 gust=seaBand(p,dx,dy,vec2(.61,.792),vec2(132.,79.),4.,vec3(.02,.61,.14));
 vec2 swell=seaBand(p+63.*gust,dx,dy,vec2(.51,.86),vec2(18.3,44.),8.1,vec3(.47,.22,.91));
 vec2 crossSea=seaBand(p-11.*swell,dx,dy,vec2(-.67,.742),vec2(6.2,11.3),4.9,vec3(.72,.89,.43));
 vec2 chop=seaBand(p+3.6*crossSea,dx,dy,vec2(.29,.957),vec2(1.84,5.1),2.65,vec3(.26,.03,.42));
 vec2 ripple=seaBand(p+1.2*chop,dx,dy,vec2(.78,.626),vec2(.46,1.03),1.22,vec3(.87,.64,.28));
 float gusting=smoothstep(-.26,.31,gust.x+.42*gust.y);
 vec2 slope=.18*swell+.21*crossSea+(.25*chop+.33*ripple)*(.58+.83*gusting);
 vec3 normal=normalize(vec3(-slope,1.));
 vec3 ray=vec3(dir,dot(view,launch));
 vec3 mirror=reflect(ray,normal);
 // Unresolved facets broaden the dark reflection. Crests hide facets
 // facing away from the sky, especially at shallow viewing angles.
 float rough=.022+.055*smoothstep(.55,8.,footprint);
 float incidence=clamp(max(-dot(ray,normal),-.55*ray.z)+rough,0.,1.);
 float fresnel=.021+.979*pow(1.-incidence,5.);
 float facing=smoothstep(-.053-rough,.024+rough,mirror.z);
 float horizon=exp(-6.8*max(mirror.z,0.));
 vec3 sky=mix(vec3(.00042,.0014,.0042),vec3(.0041,.0092,.018),horizon);
 float crest=chop.y+.72*ripple.x+.48*crossSea.y;
 float gleam=smoothstep(.12,.43,crest)*exp(-26.*abs(mirror.z-.056));
 sky+=vec3(.027,.039,.052)*gleam;
 vec3 water=vec3(.00013,.00061,.00152)*(.72+.54*gusting+.52*swell.y);
 vec3 colour=mix(water,sky,fresnel*mix(.13,1.,facing));
 // The platform's work lights and road markers break up over water.
 // Positions use the same local frame as the deck lights in launcher.mjs.
 vec3 toTower=normalize(vec3(vec2(9.4,4.86)-p,42.));
 vec3 toQuay=normalize(vec3(vec2(clamp(p.x,-126.,126.),86.3)-p,.29));
 float tower=pow(max(0.,dot(mirror,toTower)),165.);
 float quay=pow(max(0.,dot(mirror,toQuay)),245.);
 colour+=fresnel*(vec3(.095,.054,.022)*tower+vec3(.026,.049,.075)*quay)/(1.+dot(p,p)/43000.);
 // Spray follows the revetment and projecting delivery quay. Only
 // isolated, steep crests in the rough patches produce whitecaps.
 vec2 quayEdge=abs(p-vec2(0.,174.))-vec2(27.,15.);
 float shore=min(length(p)-181.,max(quayEdge.x,quayEdge.y));
 float surf=(1.-smoothstep(0.,6.,abs(shore-2.2+6.*chop.x+3.*crossSea.y)))
            *smoothstep(-.07,.33,chop.y+ripple.x+.2*swell.x);
 float foam=smoothstep(.39,.69,crest+.26*chop.x)*gusting;
 colour+=vec3(.014,.022,.034)*(foam+.54*surf);
 return colour;
}

`
