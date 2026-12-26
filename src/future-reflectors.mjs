// Diffuse quadrature surfaces in the sprung frame. The coordinates and
// exposed areas come from the tread, fittings and seated poses. Use only
// the diffuse fraction of the dusty wires, metal, paint and cloth. The
// broad steel floor has its own near-field strip integral.
export function reflectors(spec){
 const samples=[]
 function add(x,y,z,nx,ny,nz,area,rho){
  const length=Math.hypot(nx,ny,nz)
  samples.push({position:[x,y,z,area],normal:[nx/length,ny/length,nz/length,rho]})
 }
 for(const [x,y,r] of spec.wheels){
  // Hub and about a quarter of the open annulus. Two exposed sectors
  // of tread below the guard. Use the mean stance over one revolution.
  const s=Math.sign(y)
  add(x,y+s*(spec.tread/2+.03),r,0,s,0,Math.PI*(.24**2+.25*(r*r-.24**2)),.022)
  for(const e of [-1,1])add(x+r*.84*e,y,r*.46,e*.84,0,-.54,spec.tread*r*1.12,.036)
 }
 for(const s of [-1,1]){
  add(-2.114,.369*s,.849,-1,0,0,.69*.421,.43)
  add(2.063,.364*s,.867,1,0,0,.716*.619-.471*.22,.31)
  for(const end of [-1,1]){
   const h=end>0?.36:.92/3
   add(.403*end,1.174*s,h-.054,0,0,-1,.661*.24,.265)
   add(.403*end,1.294*s,h-.03,0,s,0,.661*.046,.265)
  }
 }
 for(const i of [0,3]){
  const [x,y,z]=spec.seats[i]
  for(const s of [-1,1])add(x-.12,y+s*.28,z-.27,.085,s*.988,-.13,.25*.32,.465)
 }
 return samples
}

// The trailing row of the same ground survey stores outgoing diffuse
// flux per unit area. Each light path is computed once for both eyes.
export const sampleUniforms=`
 uniform mat4 reflectorFrame;
 uniform vec4 patchPosition[PATCH_COUNT],patchNormal[PATCH_COUNT];
`
export const collectFlux=sampleUniforms+`
 uniform vec3 solarDirection;
 float reflectedFlux(int i){
  vec3 p=patchPosition[i].xyz,n=patchNormal[i].xyz;
  vec3 world=(reflectorFrame*vec4(p,1.)).xyz;
  vec3 N=mat3(reflectorFrame)*n;
  float incident=max(0.,dot(solarDirection,N))*sunAt(world+.026*N);
  // The mean projected angle of a flat lower hemisphere is (1-Nz)/2.
  // Sample four quadrants of its pool, displaced towards the normal.
  float soil=0.;
  for(int j=0;j<4;j++){
   vec2 quadrant=vec2(float(j%2),float(j/2))-.5;
   vec2 xy=world.xy+p.z*(1.5*N.xy+quadrant);
   vec3 q=sampleSoil(xy);
   soil+=q.y*sunAt(vec3(xy,q.x+.064))+q.z;
  }
  return (incident+.125*(1.-n.z)*soil)*patchNormal[i].w;
 }`

// A moving 12 m square on the contact plane. At a 64 sample resolution
// one site spans 18.75 cm. Keep the map aligned with the source to avoid
// aliasing against the world grid as the tender rolls.
export const integrateFlux=sampleUniforms+`
 uniform float contactHeight;
 float exchanged(vec2 uv){
  vec3 p=vec3((uv-.5)*12.,contactHeight);
  float sum=0.;
  for(int i=0;i<PATCH_COUNT;i++){
   vec4 emitter=patchPosition[i];
   vec3 d=emitter.xyz-p;
   float projected=-dot(patchNormal[i].xyz,d)*d.z;
   if(projected<=0.)continue;
   // Overlap with the opaque lower plate, integrated over one cell.
   vec2 crossing=p.xy+d.xy*((.382-p.z)/d.z);
   vec2 edge=abs(crossing)-vec2(1.994,.66);
   float visible=emitter.z<.382?1.:smoothstep(-.1,.1,max(edge.x,edge.y));
   float distance2=dot(d,d);
   float flux=texelFetch(groundFlux,ivec2(i,int(cells)*2),0).r;
   sum+=visible*flux*projected*emitter.w/(distance2*(3.141593*distance2+emitter.w));
  }
  return sum*(1.-smoothstep(16.,34.,dot(p.xy,p.xy)));
 }`
