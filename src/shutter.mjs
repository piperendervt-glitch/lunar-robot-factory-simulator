import {Matrix3,Matrix4,Vector2,Vector3,Vector4} from 'three'
import {shutter,sweep} from './optical-scale.mjs'

// Project the instantaneous rigid-body velocity over a centred exposure.
// The camera can ride on the vehicle or stand by the road. Never integrate
// a camera rotation, a cut, or time between two render calls.
export function exposureMotion(){
 const matrix=new Matrix4()
 const axes={value:new Matrix3()},origin={value:new Vector3()}
 const leadAxes={value:new Matrix3()},leadOrigin={value:new Vector3()}
 const leadTravel={value:new Vector2()}
 const lens={value:new Vector2()},travel={value:new Vector4()}
 function update(view,scene,enabled){
  const move=scene.userData.drive
  if(!enabled||!(move?.speed||move?.leadSpeed)){
   leadTravel.value.set(0,0)
   travel.value.set(0,0,0,0)
   return
  }
  matrix.multiplyMatrices(view.matrixWorldInverse,move.root.matrixWorld)
  axes.value.setFromMatrix4(matrix)
  origin.value.setFromMatrixPosition(matrix)
  matrix.multiplyMatrices(view.matrixWorldInverse,move.lead.matrixWorld)
  leadAxes.value.setFromMatrix4(matrix)
  leadOrigin.value.setFromMatrixPosition(matrix)
  leadTravel.value.set(move.leadSpeed*shutter,2*Math.sin(.5*sweep(move.leadSpeed,move.radius)))
  const m=view.projectionMatrix.elements
  lens.value.set(m[0]/2,m[5]/2)
  const step=move.speed*shutter
  travel.value.set(step,move.onboard?step:0,2*Math.sin(.5*sweep(move.speed,move.radius)),move.radius)
 }
 return {update,uniforms:{leadAxes,leadOrigin,leadTravel,driveAxes:axes,driveOrigin:origin,driveLens:lens,driveTravel:travel}}
}

export const motionShader=`
uniform mat3 driveAxes,leadAxes;
uniform vec2 leadTravel;
uniform vec3 leadOrigin;
uniform vec3 driveOrigin;
uniform vec2 driveLens;
uniform vec4 driveTravel;
// Project the same 1/48 s translation for painted roadside plates.
// A fixed plane cannot be carried by the car or by its rolling wheels.
vec2 roadTrack(vec2 p){
 vec3 velocity=-driveAxes[0]*driveTravel.y;
 return driveLens*(velocity.xy+(p-centre)/driveLens*velocity.z)/rangeAt(p);
}
// Integral of the linear interpolant's basis function max(0,1-|x|).
float shutterArea(float x){
 float d=max(0.,1.-abs(x));
 return x<0.?.5*d*d:1.-.5*d*d;
}
vec3 integrateMotion(vec2 p,vec3 base){
 if(driveTravel.x==0.&&leadTravel.x==0.)return base;
 float depth=rangeAt(p);
 if(depth>125.)return base;
 vec2 ray=(p-centre)/driveLens;
 vec3 at=vec3(ray,-1.)*depth;
 bool ahead=abs(at.z-leadOrigin.z)<4.&&distance(at,leadOrigin)<4.;
 mat3 axes=ahead?leadAxes:driveAxes;
 vec2 advance=ahead?leadTravel:driveTravel.xz;
 vec3 part=(at-(ahead?leadOrigin:driveOrigin))*axes;
 float r=driveTravel.w;
 vec3 hub=vec3(abs(part.x)-1.55,abs(part.y)-1.075,part.z-r);
 bool wheel=abs(hub.y)<.218&&dot(hub.xz,hub.xz)<r*r&&part.z>.001;
 bool body=part.z>.26&&part.z<3.1&&abs(part.x)<2.2&&abs(part.y)<1.32;
 vec3 delta=vec3(body||wheel?advance.x:0.,0.,0.);
 if(wheel)delta.xz+=advance.y*vec2(hub.z,-sign(part.x)*hub.x);
 vec3 speed=axes*delta-driveAxes[0]*driveTravel.y;
 vec2 track=driveLens*(speed.xy+ray*speed.z)/depth;
 float span=length(track/pitch);
 if(span<.65)return base;
 // Reject samples on different surfaces so that the sky and structures
 // seen past the moving silhouette stay sharp.
 float count=1.;
 int steps=int(clamp(ceil(.42*span),1.,7.));
 for(int i=1;i<=7;i++){
  if(i>steps)break;
  vec2 offset=track*(float(i)/(2.*float(steps)+1.));
  for(int j=-1;j<=1;j+=2){
   vec2 q=p+float(j)*offset;
   float w=1.-smoothstep(.09,.39,abs(rangeAt(q)-depth));
   base+=w*sampleAt(q);
   count+=w;
  }
 }
 return base/count;
}
`
