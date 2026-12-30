// What years of use do to the surfaces of the rooms. Every number belongs
// to a finish of tools/rooms/kit.mjs, by its name: how far its edges are
// worn, how much dirt it holds, the spacing of its sheets in metres, and
// what kind of stock it is. The patterns are the scans the base outdoors
// uses. Distances are metres on the face itself.
import {layers} from './scan-assets.mjs'
import {cabinWear} from './cabin-finish.mjs'

export const kind={paint:1,mineral:2,floor:3,metal:4,wood:5,cloth:6,plastic:7,glaze:8,glass:9}
const {paint,mineral,floor,metal,wood,cloth,plastic,glaze,glass}=kind
const table={
 enamel:[.55,.75,1.22,paint],enamelGrey:[.75,.85,1.22,paint],sand:[.8,.8,1.22,paint],whiteSoft:[.25,.5,0,paint],
 charcoal:[.8,.6,0,paint],orange:[1,.6,0,paint],green:[.8,.7,0,paint],blue:[.8,.6,0,paint],red:[.7,.5,0,paint],yellow:[1,.9,0,paint],
 panelBlue:[.4,.5,0,paint],panelMoss:[.4,.5,0,paint],panelRust:[.4,.5,0,paint],panelOat:[.4,.5,0,paint],
 ceramic:[.5,1,0,mineral],ceramicWhite:[.3,.5,0,mineral],basalt:[.35,.35,0,mineral],brick:[.7,.8,0,mineral],fire:[.8,1,0,mineral],clay:[.3,.4,0,mineral],
 floor:[.5,.65,0,floor],floorWorks:[.7,1,0,floor],floorDark:[.7,.8,0,plastic],rubber:[.6,.8,0,plastic],
 steel:[.5,.45,0,metal],steelDark:[.7,.7,0,metal],alloy:[.6,.6,0,metal],copper:[.6,.8,0,metal],iron:[.6,.9,0,metal],grating:[.8,.9,0,metal],lagging:[.4,.6,0,metal],brightCopper:[.3,.55,0,metal],visor:[.1,.3,0,glaze],gloss:[.35,.4,0,glaze],glossBlack:[.35,.5,0,glaze],
 chrome:[.2,.3,0,metal],stainless:[.35,.5,0,metal],duct:[.4,.6,0,metal],
 black:[.6,.6,0,plastic],dim:[.1,.5,0,glaze],glaze:[.15,.25,0,glaze],glazeBlue:[.15,.25,0,glaze],glazeRust:[.15,.25,0,glaze],
 bamboo:[.6,.55,0,wood],bambooDark:[.6,.55,0,wood],laminate:[.5,.55,0,plastic],
 oat:[.3,.6,0,cloth],navy:[.3,.5,0,cloth],moss:[.3,.7,0,cloth],rust:[.3,.5,0,cloth],linen:[.2,.4,0,cloth],quilt:[.3,.5,0,cloth],carpet:[.5,.5,0,cloth],acoustic:[0,.4,0,cloth],
 glass:[0,.3,0,glass],glassDark:[0,.3,0,glass],glassClear:[0,.15,0,glass]
}
// The second argument is how hard the room is used, 1 for a workshop.
export const useOf=(name,k=1)=>{const [a,b,c,d]=table[name]||[0,0,0,0];return [a*k,b*Math.min(1,.35+.65*k),c,d]}
const at=(name,i=1)=>String(layers.indexOf(name)*2+i)+'.'
export const wearFunctions=`
 vec3 stockAt(float layer,vec2 uv,vec2 dx,vec2 dy){return textureGrad(stockMaps,vec3(uv,layer),dx,dy).rgb;}
 vec4 h4(vec2 p){vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
 // Share of a pixel that a strip of width w covers, d metres from its rim.
 float strip(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)-clamp(.5-d/px,0.,1.);}
`
// Runs after the scan of the stock itself. In: use, face (place on the face
// and its size, zero where it has no straight rim), cove (how closed in the
// spot is). Changes albedo, rough, metal and slope.
export const wearCode=`
 float film=0.,polish=0.;
 if(worn&&use.w>0.){
  float K=use.w,feet=vP.z>storey-.02?vP.z-storey:vP.z;
  bool wall=abs(n0.z)<.35,upper=n0.z>.8;
  float far=1.-smoothstep(.02,.12,px);
  mat2 t1=mat2(.31,.05,-.05,.31),t2=mat2(.051,.017,-.017,.051);
  vec2 ph=vec2(.37,.71)*float(id);
  // Three sizes of the same grime, none a multiple of the other.
  vec3 fine=stockAt(${at('SurfaceImperfections015')},m*1.7+ph,mx*1.7,my*1.7);
  vec3 mid=stockAt(${at('SurfaceImperfections015')},t1*m+ph,t1*mx,t1*my);
  vec3 broad=stockAt(${at('SurfaceImperfections015')},t2*m+ph,t2*mx,t2*my);
  vec3 hits=stockAt(${at('PaintedMetal001')},m*1.31+ph,mx*1.31,my*1.31);
  float hair=stockAt(${at('Scratches005')},m*1.9+ph.yx,mx*1.9,my*1.9).g;
  float soil=clamp(.5+1.3*(mid.r-.5)+.9*(broad.r-.5)+.5*(fine.r-.5),0.,1.);
  // Sheets, their joints, a screw in each corner.
  float edge=1e3,lim=0.,joint=0.,below=1e3;vec2 out2=vec2(0.);
  if(face.z>0.){
   vec2 size=face.zw,p=face.xy;
   bool laid=use.z>0.&&min(size.x,size.y)>.5&&max(size.x,size.y)>1.5*use.z;
   if(laid){
    vec2 n=max(vec2(1.),floor(size/vec2(use.z)+.5)),cell=size/n,c=min(floor(p/cell),n-1.);
    p-=c*cell;size=cell;
    vec4 lot=h4(c+vec2(float(id)*3.1,7.));
    albedo*=.95+.10*lot.x;rough+=.09*(lot.y-.5);slope+=(lot.zw-.5)*.010;
   }
   vec2 d=min(p,size-p);edge=min(d.x,d.y);lim=min(size.x,size.y);below=size.y-p.y;
   out2=d.x<d.y?vec2(sign(p.x-.5*size.x),0.):vec2(0.,sign(p.y-.5*size.y));
   if(laid){
    joint=strip(edge,.0022,px);
    float r=length(d-vec2(.034)),head=clamp((.0085-r)/px+.5,0.,1.);
    float slot=head*clamp((.0032-r)/px+.5,0.,1.);
    float seat=clamp((.0105-r)/px+.5,0.,1.)-head;
    albedo=mix(albedo,vec3(.45,.45,.44),head*.9);metal=mix(metal,.95,head*.9);rough=mix(rough,.34,head);
    albedo*=1.-.8*max(slot,seat);
   }
  }
  float band=min(.006,lim*.12);
  // The rim is rounded: a line of light along it, facing half outwards.
  float rim=face.z>0.?strip(edge-(joint>0.?.0022:0.),min(.0024,band),px):0.;
  if(K!=6.&&K!=3.)slope-=out2*rim*.55*far;
  float knock=.55*hits.g+.45*smoothstep(.25,.75,mid.g*1.9);
  float reach=face.z>0.?1.-smoothstep(0.,max(px,.0025+.020*knock*knock),edge):0.;
  float busy=(feet<1.9?1.:.35)*use.x;
  if(K==1.){
   // Paint: chipped to bright metal at the rim, primer round the chip,
   // hairlines in the open, polish where hands and hips pass.
   float chip=smoothstep(.80-.42*busy,.92-.34*busy,knock*reach+.10*reach)*step(.0,lim-.012);
   float nick=busy*smoothstep(.965,.995,hits.g+.30*(mid.r-.5))*(feet<1.3?1.:.25)*.8;
   chip=clamp(max(chip,nick),0.,1.);
   albedo=mix(albedo,vec3(.36,.355,.34),chip);metal=mix(metal,.85,chip);rough=mix(rough,.40,chip);
   float line=busy*smoothstep(.10,.30,hair)*.5;
   albedo*=1.+.25*line*(1.-chip);rough+=.18*line;
   polish=busy*.10*smoothstep(.45,.75,broad.r);
  }else if(K==5.){
   // Oiled wood: rims rubbed pale, rings and spills on what lies flat.
   albedo=mix(albedo,albedo*1.28+.02,reach*busy*.55);
   float line=smoothstep(.08,.28,hair);
   albedo*=1.-.20*line*use.x;rough+=.16*line;
   if(upper&&feet>.3){
    vec2 c=floor(m*2.6),o=fract(m*2.6)-.5;vec4 h=h4(c+11.);
    float r=length(o-(h.xy-.5)*.5)/2.6,ring=strip(abs(r-.037),.0022,px)*step(.80,h.z)*smoothstep(.2,.6,fine.r+.3*h.w);
    albedo*=1.-.35*ring;rough+=.10*ring;
   }
   albedo*=1.-.20*use.y*smoothstep(.35,.85,soil)*(.4+cove);
  }else if(K==4.){
   // Bare metal: wiped in arcs, hairlines, a dull skin where nobody goes.
   float skin=use.y*smoothstep(.35,.80,soil);
   rough=clamp(rough+.20*skin-.10*reach*use.x+.22*smoothstep(.06,.30,hair)*use.x,.06,1.);
   albedo*=mix(vec3(1.),vec3(.74,.70,.64),skin*.8);
   albedo=mix(albedo,albedo*1.25,reach*.5*use.x);
  }else if(K==7.||K==9.){
   float line=smoothstep(.08,.30,hair)*use.x;
   albedo+=.035*line+.05*reach*use.x*smoothstep(.4,.8,knock);rough+=.10*line-.12*reach*use.x;
  }else if(K==2.){
   // Fired blocks lose their corners and drink the dirt.
   float lost=reach*use.x*smoothstep(.35,.75,knock);
   albedo=mix(albedo,albedo*1.22+.015,lost);
   albedo*=1.-.30*use.y*smoothstep(.45,.95,soil);
   slope+=vec2(mid.r-broad.r,fine.g-mid.g)*.05*far;
  }else if(K==6.){
   albedo*=1.-.28*use.y*smoothstep(.45,.95,soil);
  }
${cabinWear}
  albedo*=1.-.80*joint;rough=mix(rough,.9,joint);
  // Dirt gathers in corners and under ledges, where no cloth gets to.
  float corner=smoothstep(.16,.75,cove+.42*(soil-.5))*use.y;
  albedo*=mix(vec3(1.),vec3(.47,.43,.38),corner*(K==6.?.5:.85));
  rough=mix(rough,max(rough,.78),corner);film=max(film,corner);
  if(wall){
   // Boots, brooms and carts: dark arcs up to the shin, dust on the foot.
   vec2 k=vec2(1.1,5.2);
   float kick=stockAt(${at('PaintedMetal001')},m*k+ph.yx,mx*k,my*k).g;
   float low=1.-smoothstep(.02,.34,feet);
   float mark=low*use.y*smoothstep(.72,.94,kick+.25*(mid.r-.5));
   albedo*=1.-.55*mark;
   float foot=(1.-smoothstep(0.,.16+.10*mid.r,feet))*use.y*(.35+.65*soil);
   albedo=mix(albedo,vec3(.17,.162,.15),foot*.50);rough=mix(rough,.9,foot*.7);film=max(film,foot);
   // What runs down from a joint, a screw or a ledge.
   if(K<2.5){
    vec2 s=vec2(2.3,.11);
    float run=stockAt(${at('SurfaceImperfections015')},m*s+ph,mx*s,my*s).r;
    float len=.10+.55*h1(floor(m.x*9.)+float(id));
    float drip=use.y*smoothstep(.60,.80,run)*(face.z>0.?1.-smoothstep(0.,len,below):.25);
    albedo*=mix(vec3(1.),vec3(.60,.55,.48),drip*.65);rough+=.12*drip;
   }
  }
  // Hands. Grease shows in the mirror image more than in the colour.
  if((K==1.||K==4.||K>6.5)&&(wall?feet>.7&&feet<1.75:feet>.5&&feet<1.4)){
   for(int j=0;j<2;j++){
    float sc=j==0?3.1:5.3;
    vec2 w=m*sc+float(j)*vec2(.37,.61)+ph,c=floor(w);vec4 h=h4(c+float(j)*19.);
    if(h.x>.38)continue;
    float a=6.2832*h.y,ca=cos(a),sa=sin(a);mat2 R=mat2(ca,sa,-sa,ca);
    vec2 q=R*(fract(w)-.5-(h.zw-.5)*.2)*1.35+.5;
    if(max(abs(q.x-.5),abs(q.y-.5))>.49)continue;
    float g=stockAt(${at('Smear001')},q,R*mx*sc*1.35,R*my*sc*1.35).g;
    film=max(film,g*(j==0?.55:.8)*use.y);
   }
   rough=mix(rough,max(rough,K==8.||K==9.?.24:.46),min(1.,film*.8));
  }
  // Dust lies on what faces up and is not used: high, or in a corner.
  if(upper&&K!=3.){
   float still=max(smoothstep(1.55,2.1,feet),smoothstep(.10,.55,cove+.3*(mid.r-.5)));
   float dust=use.y*still*(.30+.55*soil);
   albedo=mix(albedo,vec3(.27,.26,.245),dust*.75);rough=mix(rough,.93,dust);metal*=1.-dust*.8;
  }
  if(K==3.){
   // The floor: lanes trodden dull or bright, mop trails, heel marks and
   // grey powder that the boots bring in and leave.
   vec2 sw=vec2(.83,.83);
   float mop=stockAt(${at('Smear001')},m*.61+.13*broad.rg,mx*.61,my*.61).g;
   vec2 k1=vec2(.9,.9);
   float heel=stockAt(${at('PaintedMetal001')},t1*m*2.1+.4,t1*mx*2.1,t1*my*2.1).g;
   float marks=smoothstep(.86,.98,heel+.35*(broad.r-.5))*use.x;
   albedo*=1.-.42*marks*smoothstep(.40,.62,mid.r);
   float powder=use.y*(.10+.55*smoothstep(.42,.72,broad.r+.35*(mid.r-.5)));
   albedo=mix(albedo,vec3(.205,.198,.187),powder*.62);
   albedo*=1.-.16*(1.-fine.g*2.)*use.y;
   rough=clamp(rough-.18+.32*powder+.12*(fine.r-.5)+.09*mop-.05*smoothstep(.5,.2,mid.r),.17,.95);
   rough=mix(rough,max(rough,.7),corner);
   rough+=.10*smoothstep(.06,.24,hair)*use.x;
   slope+=(vec2(broad.r,mid.r)-.5)*.004;
  }
  albedo=clamp(albedo,.003,.95);rough=clamp(rough-polish,.05,1.);
 }
`
