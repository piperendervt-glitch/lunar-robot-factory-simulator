import {digits,inset,spacing} from './panel-layout.mjs'

// Local signed distance and outward normal. Radius is applied to the
// outside dimensions so the flat and the corner meet tangentially.
export const tooling=`
 vec3 stamp(vec2 p,vec2 halfSpan,float radius){
  vec2 q=abs(p)-halfSpan+radius;
  vec2 corner=max(q,vec2(0.));
  float r=length(corner);
  vec2 n=r>1.e-7?corner/r:(q.x>q.y?vec2(1.,0.):vec2(0.,1.));
  return vec3(r+min(0.,max(q.x,q.y))-radius,n*sign(p));
 }
 float rectangle(vec2 p,vec2 halfSpan,float px){
  return lineArea(p.x,2.*halfSpan.x,px)*lineArea(p.y,2.*halfSpan.y,px);
 }
 // Distances to the nearest horizontal and vertical strokes. Two
 // separated horizontal segments leave a bridge to retain the counter.
 float stencil(vec2 p,float px,int digit){
  const int glyphs[10]=int[10](${digits.join(',')});
  int mask=glyphs[digit];
  int col=p.x<0.?(p.y>0.?32:16):(p.y>0.?2:4);
  int row=abs(p.y)<.215?64:(p.y>0.?1:8);
  p=abs(p);
  float v=rectangle(p-vec2(.242,.2435),vec2(.069,.1975),px);
  float h=rectangle(p-vec2(.1205,row==64?0.:.43),vec2(.0915,.069),px);
  return max((mask&col)!=0?v:0.,(mask&row)!=0?h:0.);
 }
`

// The offsets in the height profiles use metres. Keep their gradients
// analytic: screen derivatives of a nearest-feature selector would also
// include jumps from one panel, rib or bolt to its neighbour.
const press=`
 if(wide){
  // A square or 2:1 panel sits exactly on a step of the floor. The
  // margin keeps one form across the pixels of such a panel.
  float form=hatch||numbered?0.:mod(code+floor(max(size.x,size.y)/narrow+.001),3.);
  if(white&&label&&!numbered&&!hatch&&narrow>.32)form=1.;
  if(form==0.){
   float setback=.043+.006*stock.x;
   vec3 rim=stamp(p,halfPanel-setback,min(.046,narrow*.14));
   float px=length(rim.yz*footprint)+.00001;
   float ramp=lineArea(rim.x,.011,px);
   float insetFace=saturate(.5-rim.x/max(px,.011));
   float raised=stock.y>0.?1.:-1.;
   localSlope+=rim.yz*(.34*raised*ramp);
   pressLine=ramp;
   shade+=.96*lineArea(rim.x-.007*raised,.008,px)+.27*(raised<0.?insetFace:1.-insetFace);
   glint+=.85*lineArea(rim.x+.005*raised,.006,px);
   polish+=.065*insetFace-.18*ramp;
  }else if(form==1.){
   // A pressed rib is a capsule with a 3 mm crown and rounded stops.
   bool upright=size.y>size.x;
   vec2 q=upright?p.yx:p;
   float stepR=.115+.024*stock.y;
   float limit=floor((narrow-.107)/stepR);
   q.y-=stepR*(clamp(floor(q.y/stepR+.5*limit+.5),0.,limit)-.5*limit);
   q.x-=clamp(q.x,.066-max(halfPanel.x,halfPanel.y),max(halfPanel.x,halfPanel.y)-.066);
   if(upright)q=q.yx;
   float r=length(q),width=.0105+.0015*stock.x;
   float px=max(.00001,length(footprint*q)/max(.00001,r));
   float bandR=lineArea(r-.5*width,width,px);
   localSlope+=q/max(.5*px,r+.00001)*(.32*bandR);
   pressLine=bandR;
   polish-=.19*bandR;
   shade+=.91*lineArea(r-width,.006,px);
   glint+=.56*lineArea(r,.008,px);
  }else{
   // Four facets meet on the two folds of a shallow pyramid.
   vec2 a=abs(p)/halfPanel;
   float scale=length(1./halfPanel);
   float crease=(a.x-a.y)/scale;
   float px=length(footprint/halfPanel)/scale;
   float blend=saturate(.5+crease/max(.009,px));
   float extent=smoothstep(.028,.045,min(margin.x,margin.y));
   vec2 faceSlope=sign(p)*vec2(blend,1.-blend);
   localSlope+=extent*(.035+.008*stock.y)*faceSlope;
   pressLine=lineArea(crease,.012,px)*extent;
   shade+=.8*lineArea(crease,.006,px)*extent;
   polish+=.045*extent*faceSlope.x;
   glint+=.7*extent*lineArea(crease+.006,.006,px);
   polish+=.085*(blend-.5)-.17*pressLine;
  }
 }
`

const joints=`
 vec2 inner=step(.45*size,endDist)*step(vec2(1.5),count);
 vec2 d=mix(margin-.008,margin,inner);
 float gap=max(lineArea(d.x,.0038,footprint.x),lineArea(d.y,.0038,footprint.y));
 vec2 toe=vec2(lineArea(abs(d.x)-.0033,.0028,footprint.x),
               lineArea(abs(d.y)-.0033,.0028,footprint.y));
 // The high side has the 1.5 mm step. The low side is in its shadow.
 vec2 high=step(vec2(0.),side*sign(d));
 vec2 bright=toe*high,deep=toe-bright;
 localSlope+=side*sign(d)*(.21*toe+.536*bright);
 rolledRim=max(bright.x,bright.y);
 shade+=.94*gap+.63*max(deep.x,deep.y);
 polish+=.2*gap-.18*rolledRim;
 glint+=1.1*rolledRim;
 vec2 row=margin-${inset};
 vec2 run=size-${2*inset};
 vec2 interval=run/max(vec2(1.),floor(run/${spacing}+.50001));
 vec2 offset=row-interval*max(vec2(0.),floor(row/interval+.5));
 bolt=-side*(wide?(row.x<row.y?vec2(row.x,offset.y):vec2(offset.x,row.y)):row);
`

const shafts=`
 if(machinery&&printed==0.&&shortSide>=.1199){
  if(loop&&wh.x>=.2513274){
   float weld=uv.y-.038;
   float collar=wh.y-uv.y-min(wh.y*.3,.066);
   float bead=lineArea(weld,.007,footprint.y);
   float bandC=lineArea(collar,.035,footprint.y);
   float shoulder=lineArea(abs(collar)-.018,.005,footprint.y);
   localSlope.y+=.53*(bead*clamp(2.*weld/footprint.y,-1.,1.)-shoulder*sign(collar));
   shade+=.65*lineArea(abs(weld)-.005,.003,footprint.y)+.8*shoulder;
   glint+=.68*bead+.52*lineArea(abs(collar)-.014,.004,footprint.y)+.23*bandC;
   polish-=.18*bandC+.08*bead;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.39,.41),exposed*.81*bandC);
   metalnessFactor=mix(metalnessFactor,.91*exposed,bandC);
  }
  if(cap&&edge<.042){
   float radius=.5*shortSide-.02;
   float turns=max(3.,floor(6.2831853*radius/.12+.5));
   float angle=atan(centred.y,centred.x)/6.2831853;
   float radial=length(centred)-radius;
   bolt=vec2(radial,(fract(angle*turns+.5)-.5)*6.2831853*radius/turns);
   shade+=.78*lineArea(radial+.016,.004,pixel);
   glint+=.46*lineArea(radial+.012,.004,pixel);
  }
 }
`

const hatches=`
 if(hatch){
  vec2 halfLid=vec2(clamp(.51*s.x,.09,.16),min(.102,.368*s.y));
  vec2 q=t+vec2(0.,s.y-halfLid.y-.081);
  vec3 frame=stamp(q,halfLid,.024);
  float px=length(fp*frame.yz)+.00001;
  lidFace=saturate(.5-frame.x/px);
  float slot=lineArea(frame.x,.003,px);
  float roll=lineArea(frame.x+.006,.009,px);
  vec3 grip=stamp(q-vec2(0.,halfLid.y-.034),vec2(.041,.013),.012);
  float well=saturate(.5-grip.x/fp.y);
  float hinge=rectangle(q+vec2(0.,halfLid.y),vec2(halfLid.x*.52,.008),pixel);
  float pin=hinge*lineArea(q.y+halfLid.y,.004,fp.y);
  shade+=.99*slot+.43*roll+.98*well+.84*(hinge-pin);
  glint+=.58*roll+pin+.29*lineArea(grip.x-.003,.004,pixel);
  polish-=.12*lidFace+.18*hinge;
  localSlope+=oriented*(.35*frame.yz*roll-.62*grip.yz*lineArea(grip.x,.009,pixel)+lidFace*vec2(.026,-.019));
  diffuseColor.rgb*=1.+exposed*lidFace*(anod?.32:-.09);
  vec2 seat=abs(q)-halfLid+.021;
  if(length(seat)<.025)bolt=oriented*(seat*sign(q));
 }
`

const bolts=`
 if(max(abs(bolt.x),abs(bolt.y))<.013+pixel){
  float r=length(bolt);
  float seat=diskArea(r,.0095,pixel);
  float washer=diskArea(r,.008,pixel);
  float head=diskArea(r,.005,pixel);
  vec2 q=abs(bolt);
  float hex=max(q.x,dot(q,vec2(.5,.8660254)));
  float socket=diskArea(hex,.0025,pixel);
  float edgeH=head-diskArea(r,.0038,pixel);
  float gapH=diskArea(r,.0062,pixel)-head;
  vec2 n=bolt/max(.5*pixel,r);
  localSlope+=n*(.81*edgeH+.51*(seat-washer)-.45*socket);
  shade+=.96*(seat-washer+gapH+socket);
  glint+=.39*washer+.55*edgeH;
  polish-=.23*washer;
  vec3 steel=(anod||poly)?vec3(.19,.211,.24):vec3(.79,.825,.84);
  diffuseColor.rgb=mix(diffuseColor.rgb,steel,exposed*washer);
  metalnessFactor=mix(metalnessFactor,.94*exposed,washer);
 }
`

const paint=`
 if(rotation<0.){
  // 48 mm black and amber painted stripes along the roller guard.
  float slope=p.x+.72*p.y;
  float width=length(footprint*vec2(1.,.72));
  float warning=lineArea((fract(slope/.118+.5)-.5)*.118,.059,width);
  float ends=lineArea(p.x,.50,footprint.x);
  mark=ends*lineArea(p.y,.05,footprint.y);
  vec3 hazard=mix(vec3(.008,.009,.01),vec3(.98,.54,.018),warning);
  diffuseColor.rgb=mix(diffuseColor.rgb,hazard,exposed*mark);
  polish+=.13*mark;
 }
 if(wide&&label){
  bool pale=white||deck||(blast&&vColor.r>.4);
  vec3 ink=pale?vec3(.018,.024,.029):vec3(.86,.865,.78);
  float number=0.;
  if(numbered){
   float height=clamp(.49*s.y,.08,.14);
   vec2 text=(t-vec2(0.,s.y-.072-.5*height))/height;
   // The sheet coordinates of an inward-wound face are mirrored on screen.
   if(ux.x*uy.y-ux.y*uy.x<0.)text.x=-text.x;
   if(abs(text.x)<.84&&abs(text.y)<.64){
    int serial=int(floor(lane/16.));
    int digit=text.x<0.?serial/10:serial%10;
    text.x+=text.x<0.?.387:-.387;
    if(digit==1)text.x+=.242;
    number=stencil(text,pixel/height,digit);
   }
  }
  // A lifting triangle and a short alignment stripe at the return.
  vec2 arrow=t-vec2(.0,-s.y+.09);
  float flag=rectangle(arrow+vec2(.035,0.),vec2(min(.08,.38*s.x),.017),pixel);
  float tip=saturate(.5-max(abs(arrow.y)+.74*(arrow.x-.101),.045-arrow.x)/pixel);
  float stripe=hatch||code>64.||s.x<.19?0.:max(flag,tip);
  vec2 tag=t-vec2(-s.x+.104,s.y-.094);
  if(!numbered&&white&&narrow>.32&&!hatch)tag.y=t.y-.058;
  if(!numbered&&!white)tag=t-vec2(0.,s.y-.085);
  if(numbered)tag=t-vec2(s.x-.106,hatch?.025:-s.y+.097);
  float plaque=0.;
  if(max(abs(tag.x),abs(tag.y))<.05){
   plaque=rectangle(tag,vec2(.032,.021),pixel);
   float border=plaque-rectangle(tag,vec2(.029,.018),pixel);
   float rivet=diskArea(length(abs(tag)-vec2(.026,.015)),.0024,pixel);
   float rows=lineArea((fract(tag.y/.007+.5)-.5)*.007,.0024,pixel);
   float etch=rows*rectangle(tag,vec2(.019,.012),pixel);
   bool decal=code>52.;
   vec3 tint=decal?vec3(.92):vec3(.47,.5,.52);
   diffuseColor.rgb=mix(diffuseColor.rgb,tint,exposed*plaque);
   metalnessFactor=mix(metalnessFactor,exposed*(decal?.03:.92),plaque);
   shade+=.91*(border+etch+(decal?0.:rivet));
   polish-=(decal?.02:.25)*plaque;
  }
  stripe*=1.-plaque;
  vec3 accent=colour?vec3(.036,.042,.052):vec3(.94,.257,.034);
  diffuseColor.rgb=mix(diffuseColor.rgb,accent,exposed*stripe);
  diffuseColor.rgb=mix(diffuseColor.rgb,ink,exposed*number);
  metalnessFactor*=1.-max(number,stripe);
  mark=max(plaque,max(stripe,number));
 }
`

// QA stages 6..9 measure successive additions, 5 is the normal path.
export function sheetWork(stage){
 const level=stage>=6?stage:10
 return `
 float pressLine=0.,lidFace=0.,mark=0.,glint=0.,shade=0.;
 vec2 bolt=vec2(10.);
 bool rigid=poly&&vSurf.z==0.;
 bool machinery=plate||blast||cut||rigid;
 bool panelFace=(plate||blast||rigid)&&!loop&&(!cap||shortSide>.55);
 // Size gates carry a 0.1 mm margin: a part drawn at exactly 120, 220,
 // 400 or 450 mm must not change sides of a gate from pixel to pixel.
 if(panelFace&&shortSide>=.1199&&printed==0.){
  vec2 halfPanel=.5*size,p=(inPanel-.5)*size;
  float narrow=min(size.x,size.y);
  bool wide=narrow>=.2199;
  float code=mod(floor(seed*4096.+.5)+dot(index,vec2(31.+13.*index.y,47.+17.*index.y)),101.);
  // Orientation 1..4 plus 16 times the assembly's two digits, or 5..8
  // for a labelled sheet without the serial. -1 is the roller guard.
  float lane=kind==4.?0.:floor(vSheetInfo.w+.5);
  float rotation=lane<0.?lane:mod(lane,16.);
  bool plain=rotation>4.;
  if(plain)rotation-=4.;
  vec2 carrier=floor((count-1.)*.5);
  bool label=rotation>0.&&all(equal(index,carrier));
  bool numbered=label&&!plain&&narrow>=.4499;
  bool hatch=narrow>=.3999&&code<34.;
  localSlope+=.01396*stock.yz+.0524*(inPanel-.5);
  polish+=.08*stock.y;
  diffuseColor.rgb*=1.+.078*stock.x*exposed;
  metalnessFactor+=exposed*((anod||deck)?.16*stock.z:0.);
  ${level>=7?press:''}
  ${level>=8?joints:''}
  mat2 oriented=rotation>=3.?mat2(0.,1.,-1.,0.):mat2(1.);
  if(rotation==2.||rotation==4.)oriented=-oriented;
  vec2 t=p*oriented,s=abs(halfPanel*oriented),fp=abs(footprint*oriented);
  ${level>=9?hatches:''}
  ${level>=10?paint:''}
 }
 ${level>=8?shafts+bolts:''}
 shade=saturate(shade);
 cavity+=.91*shade;
 diffuseColor.rgb*=1.-exposed*.91*shade;
 `
}

export const returns=`
 #if NUM_HEMI_LIGHTS > 0
  vec3 upSheet=hemisphereLights[0].direction;
  float groundFacing=saturate(.5-.5*dot(reflect(-geometryViewDir,normal),upSheet));
  float rolled=glint+(.09+.78*fromBelow*fromBelow)*bevelWeight;
  // Broad, grazing reflection from the lower hemisphere on the
  // shallow slopes. Bare metal fittings have a much sharper lobe.
  if(machinery){
   float mask=1.-shade*exposed;
   float sky=smoothstep(.2,.82,dot(normal,upSheet));
   float facing=smoothstep(.19,.74,groundFacing);
   float oxide=anod||rigid?1.:0.;
   float spec=oxide*(.154+.297*stock.z);
   float lobe=spec*(.13+1.7*facing+grazing*grazing);
   float mirror=blast?.994:clamp(.46+.38*sky+.29*stock.z,0.,.96);
   reflectedLight.indirectDiffuse*=1.-exposed*(blast?.986:.38+.29*sky);
   reflectedLight.indirectSpecular*=1.-exposed*mirror;
   float crown=pow2(saturate(grazing+.12));
   if(anod||deck||rigid){
    // At grazing angles the rounded side of a pressing can see sunlit
    // soil even when the flat stock sees the sky.
    lobe+=crown*(.65+2.4*groundFacing)*(.09+pressLine+.68*lidFace);
    // Sealed flanges and cover plates reflect a much wider strip of
    // the horizon along their pressed edges than on their flats.
    if(anod&&cap){
     float roll=clamp(.5+.48*stock.z+.35*lidFace,0.,1.);
     float scatter=roll*roll*roll;
     reflectedLight.directSpecular*=mix(1.,mix(.015,3.65,scatter),exposed);
     reflectedLight.directDiffuse*=mix(1.,mix(.12,2.15,scatter),exposed);
     lobe+=scatter*(.24+1.5*facing);
    }
   }
   reflectedLight.indirectSpecular+=groundLight*vec3(.81,1.,1.46)*mask*max(0.,lobe);
   reflectedLight.indirectSpecular+=groundLight*vec3(.76,.9,1.05)*(1.2+4.2*groundFacing)*rolled;
   if(colour||white){
    float wrap=colour?0.:shortSide<.12?.52:.058;
    reflectedLight.directDiffuse*=1.-wrap*exposed*(.5+.5*grazing)*(1.-mark);
    reflectedLight.indirectDiffuse*=1.-(colour?.485:wrap)*exposed*(1.-mark);
   }
   if(loop&&(blast||cut)){
    // Brushed tubing, with the broad reflection following the curved shell.
    float strip=smoothstep(.38,.83,groundFacing);
    reflectedLight.indirectSpecular+=groundLight*vec3(.145,.21,.27)*strip*strip;
   }
   if(blast&&kind==1.){
    // Narrow channels retain the bright rolled shoulder of the bend.
    // Valley and crown follow the edges, even where a bolt row will not fit.
    float radius=min(.018,shortSide*.18);
    float shoulder=saturate(1.-edge/max(radius,pixel));
    float reflected=pow2(shoulder)*min(1.,radius/pixel);
    reflectedLight.indirectSpecular+=groundLight*vec3(.63,.7,.76)*reflected*(.38+.97*fromBelow);
   }
   if(loop&&shortSide>.4&&(blast||cut)){
    // A smooth, spun shell reflects a wide band below the horizon.
    reflectedLight.indirectSpecular+=groundLight*vec3(1.25,1.26,1.28)*smoothstep(.32,.91,groundFacing)*smoothstep(.0,.48,dot(geometryViewDir,upSheet));
   }
   if(deck||blast){
    float crownBand=deck?max(.0,.49+.65*stock.x):.09;
    lobe=crownBand*sky*(.3+2.8*grazing);
    reflectedLight.indirectSpecular+=groundLight*vec3(.97,.96,.94)*mask*lobe;
   }
   reflectedLight.directDiffuse*=1.-.64*shade*exposed;
   // The recess at the foot of a die masks direct light.
   float fillet=saturate(rolled+pressLine);
   reflectedLight.directSpecular*=1.-.58*fillet*exposed;
   reflectedLight.indirectDiffuse*=1.-.47*shade*exposed;
  }
 #endif
 // A groove masks the sky as well as the direct beam. Account for
 // it after the lobe evaluation too, especially on a polished sheet.
 reflectedLight.directSpecular*=1.-.85*shade*exposed;
`
