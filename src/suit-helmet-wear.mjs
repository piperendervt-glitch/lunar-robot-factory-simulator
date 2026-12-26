// Only the crown and the aft pressing carry paint coordinates. All
// lengths below are millimetres in the hinge frame, including those
// used to break up the edge of the dust left by a passing glove.
export const coverWear=`
 if(vFold.y>0.){
  vec3 seed=fract(vRub.x*vec3(17.31,7.47,40.17)-vRub.y*vec3(24.23,91.75,68.5));
  vec3 q=p+seed*431.;
  float drift=grains(q*.019+q.zxy*.007);
  float grit=grains(q*.067+.56*drift);
  float broken=grit+.51*tuft+.28*grain;
  float veil=grains(q*.008+q.yzx*.004+vec3(drift,grit*.24,-drift));
  float film=.402+.05*seed.y+.405*veil+.29*drift+.22*grit+.15*tuft;
  float u=2.*vFold.x-1.;
  float cut=230.*(1.-abs(u));
  float seam=abs(p.z+.1525*p.y);
  float edgeDust=1.-smoothstep(1.,14.,cut+4.*broken);
  float damage=10.;
  float contrastLoss=1.;
  if(vFold.y>.2){
   // One broad, curved wipe over the crown. The palm lifts towards
   // the back. Drag the residue along the stroke, not across the UVs.
   float run=p.y+19.*drift;
   float across=p.x-.88*p.z+54.-74.*seed.x-.24*run+.0021*run*run;
   float drag=grains(vec3(across*.16,run*.018,q.z*.026));
   float width=34.+14.*seed.z+21.*drift+11.*drag+8.*broken;
   float wipe=(1.-smoothstep(.28*width,1.42*width,abs(across)))
              *smoothstep(-201.,-130.,run)*smoothstep(41.,92.,p.z);
   film=mix(film,.108+.16*drag+.13*broken,.92*wipe*(1.-smoothstep(74.,143.,run)));

   // Distance from the rolled brow tapers towards the hinges.
   float angle=4.*vFold.y-1.;
   float brow=angle*length(p.yz);
   // Fingers carry dust further up the two corners than at the centre.
   float grip=smoothstep(45.,108.,abs(p.x));
   float lip=1.-smoothstep(2.+3.*grip,25.+5.*grip,brow+6.*broken+4.*drift);
   film+=.079*grip*smoothstep(42.,102.,p.y);
   edgeDust=max(edgeDust,lip);
   if(p.y< -78.){
    float x=abs(p.x);
    float dx=min(x,min(abs(x-90.),abs(x-150.3)));
    float screw=length(vec2(dx,p.z+.212*p.y));
    edgeDust=max(edgeDust,1.-smoothstep(5.,16.,screw+3.8*broken));
    edgeDust=max(edgeDust,1.-smoothstep(3.,21.,seam+6.*broken));
    // The padded head restraint dulls the finish above the lap.
    vec2 pad=(p.xz-vec2(37.*seed.z+1.,55.+14.*seed.y))/vec2(59.,40.);
    float contact=length(pad)+.46*drift+.26*broken;
    seatRub=closeUp*(1.-smoothstep(.57,1.21,contact));
    film+=seatRub*(.062+.11*broken);
   }
   // Six or seven flakes along the brow and one or two on each
   // upper scallop. Vary each flake's position, size and inset.
   if(min(brow,cut)<4.){
    bool front=brow<cut;
    float count=front?6.+floor(2.*seed.y):1.+floor(2.*seed.z);
    float along=(front?vFold.x:angle/1.96)*count;
    float cell=floor(along)+(front?0.:u>0.?10.:16.);
    vec3 flake=fract((cell*cell+11.*vRub.x)*vec3(.7231,.3217,.5743)+seed);
    float mm=front?450.:1.96*length(p.yz);
    float x=(fract(along)-(.13+.66*flake.x))*mm/count;
    float y=(front?brow:cut)-.54*flake.z;
    if(along<count)damage=length(vec2(x,.93*y))-(.91+.94*flake.y)+.55*grain+.36*tuft;
   }
   // One short tap on the hatch frame. Separate chips span about
   // 16 mm along the stroke, with grey undercoat between bright lips.
   if(p.z>100.){
    vec2 a=p.xy-vec2(17.+57.*seed.x,87.+10.*seed.y);
    if(dot(a,a)<110.){
     a.y+=(.21+.28*seed.z)*a.x;
     vec2 chip=a*vec2(.67,1.);
     float hit=min(length(chip+vec2(4.4,.48))-.67,length(chip+vec2(1.36,-.19))-1.21);
     hit=min(hit,min(length(chip-vec2(.93,-.64))-.72,length(chip-vec2(3.85,.33))-.96));
     damage=hit+.78*grain+.47*tuft;
     contrastLoss=.55;
    }
   }
  }else{
   float port=length(vec2(p.x,.982*(p.z+30.)-.19*(p.y+198.)));
   edgeDust=max(edgeDust,1.-smoothstep(26.,42.,port+5.*broken));
   edgeDust=max(edgeDust,smoothstep(.125,.146,vFold.y+.006*broken));
   // One knock on each lower lip, close to the spring clips.
   float nick=vFold.y-(u>0.?.079+.041*seed.x:.064+.054*seed.z);
   damage=length(vec2(1370.*nick,cut-.48))-1.65+.64*grain+.35*tuft;
  }
  if(damage<1.4){
   float primer=1.-smoothstep(-.27,.22,damage);
   float burr=1.-smoothstep(.13,.85,damage);
   diffuseColor.rgb*=1.+scale*contrastLoss*(1.36*burr*(1.-primer)-.86*primer);
   coatLoss=scale*primer;
  }
  #if NUM_DIR_LIGHTS > 0
   // The sharpest difference between wiped and dusty paint is on
   // the light-facing surface. Keep the rim granular even in glare.
   float light=dot(normal,directionalLights[0].direction);
   float direct=smoothstep(.17,.84,light);
   float fines=film*(.47+.88*direct);
   float trapped=.414+.35*direct+.16*broken+.08*drift;
   trapped+=.083*smoothstep(0.,80.,-p.y);
   coverAsh=closeUp*clamp(mix(min(.74,fines),trapped,edgeDust),.07,.834);
   // Hairlines disturb the gloss alone and disappear under normal
   // incidence. Use a narrow grain with a slight change of direction.
   float oblique=smoothstep(.04,.27,light)*(1.-smoothstep(.57,.85,light));
   float hair=grains(vec3(q.x*1.47+.17*q.y+.23*q.z+drift,q.y*.051,q.z*.049));
   hairGloss=oblique*scale*smoothstep(.29,.46,hair+.15*drift);
  #endif
 }
`
