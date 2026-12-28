"""Bakes the walls and low floors of the projected base for the trial on foot.
python tools/trial-ground.py      reads play/qa.html, writes src/tex/trial-ground.bin
20 cm cells in 12.8 m tiles. A bit says that something stands between knee and
helmet height there. A byte gives a low deck or kerb above the soil in 2 cm.
Run it again after a building, a machine or a road of that base has moved."""
import base64,gzip,struct,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
JS=r"""
async()=>{
 const {view,trial,walk,plan,futureGround:G}=lab.trial,{scene,ground}=view
 const X=140,Y=-2480,C=.2,NX=3840,NY=5696,S=64,TX=NX/S,TY=NY/S
 const f=trial.frame,a=plan.airlock
 const sheds=new Set([ground.terrain,...ground.terrain.children])
 const tiles=new Map(),tile=(i,j)=>{const k=(j>>6)*TX+(i>>6);let t=tiles.get(k);if(!t)tiles.set(k,t={g:new Float32Array(S*S).fill(NaN),d:new Float32Array(S*S),s:new Uint8Array(S*S)});return t}
 const base=(t,i,j)=>{const k=(j&63)*S+(i&63);let g=t.g[k];if(g!==g){const x=X+(i+.5)*C,y=Y+(j+.5)*C
  g=t.g[k]=Math.abs(x-a.x)<a.length/2&&Math.abs(y-a.y)<4.2?a.z:G(x,y)}return g}
 let count=0,meshes=0
 const P=new Float64Array(9),poly=[[],[]]
 function clip(n,axis,at,keep){const A=poly[0],B=poly[1];let m=0
  for(let i=0;i<n;i++){const p=i*3,q=((i+1)%n)*3,u=(A[p+axis]-at)*keep,v=(A[q+axis]-at)*keep
   if(u>=0){B[m*3]=A[p];B[m*3+1]=A[p+1];B[m*3+2]=A[p+2];m++}
   if(u>=0!==v>=0){const t=u/(u-v);B[m*3]=A[p]+(A[q]-A[p])*t;B[m*3+1]=A[p+1]+(A[q+1]-A[p+1])*t;B[m*3+2]=A[p+2]+(A[q+2]-A[p+2])*t;m++}}
  poly[0]=B;poly[1]=A;return m}
 function tri(pass){
  const x0=Math.min(P[0],P[3],P[6]),x1=Math.max(P[0],P[3],P[6]),y0=Math.min(P[1],P[4],P[7]),y1=Math.max(P[1],P[4],P[7])
  let i0=Math.floor((x0-X)/C),i1=Math.floor((x1-X)/C),j0=Math.floor((y0-Y)/C),j1=Math.floor((y1-Y)/C)
  if(i1<0||j1<0||i0>=NX||j0>=NY)return
  i0=Math.max(0,i0);j0=Math.max(0,j0);i1=Math.min(NX-1,i1);j1=Math.min(NY-1,j1)
  const z0=Math.min(P[2],P[5],P[8]),z1=Math.max(P[2],P[5],P[8])
  const cx=Math.min(NX-1,Math.max(0,(i0+i1)>>1)),cy=(j0+j1)>>1,g=G(X+cx*C,Y+cy*C),slack=(i1-i0+j1-j0)*C*.35+.3
  if(z0>g+2.1+slack||z1<g-.3-slack)return
  const ux=P[3]-P[0],uy=P[4]-P[1],uz=P[5]-P[2],vx=P[6]-P[0],vy=P[7]-P[1],vz=P[8]-P[2]
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz)
  if(!n)return
  const up=nz/n
  if(!pass&&up<.8)return
  count++
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   let m=3
   for(let q=0;q<9;q++)poly[0][q]=P[q]
   if(i0!==i1){m=clip(m,0,X+i*C,1);if(m)m=clip(m,0,X+(i+1)*C,-1)}
   if(m&&j0!==j1){m=clip(m,1,Y+j*C,1);if(m)m=clip(m,1,Y+(j+1)*C,-1)}
   if(!m)continue
   let lo=Infinity,hi=-Infinity;const A=poly[0]
   for(let q=0;q<m;q++){lo=Math.min(lo,A[q*3+2]);hi=Math.max(hi,A[q*3+2])}
   const t=tile(i,j),k=(j&63)*S+(i&63),b=base(t,i,j)
   if(!pass){
    let area=0;for(let q=0;q<m;q++){const r=(q+1)%m;area+=A[q*3]*A[r*3+1]-A[r*3]*A[q*3+1]}
    if(hi>b+.015&&hi<b+.34){t.n??=new Float32Array(S*S);t.n[k]+=Math.abs(area)/2/(C*C);if(t.n[k]>.25)t.d[k]=Math.max(t.d[k],hi-b)}
   }else{const s=b+t.d[k];if(hi>s+.42&&lo<s+1.88)t.s[k]=1}
  }
 }
 scene.updateMatrixWorld(true)
 const V=view.camera.position.constructor,v=new V(),M=scene.matrixWorld.constructor,mm=new M(),im=new M()
 const box=new (scene.children.find(o=>o.isMesh)?.geometry.boundingBox?.constructor||Object)()
 const jobs=[]
 scene.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes.position||o.isSkinnedMesh)return
  for(let p=o;p;p=p.parent)if(sheds.has(p)||p.userData.worn||['car','wearer','lit-grips','visitor','loose stones','ejecta'].includes(p.name)||[view.models.crew,view.models.train,view.models.haul,scene.userData.drive.lead,view.models.excavators].includes(p))return
  if(o.material?.transparent&&!o.material.userData?.hardware||o.material?.depthWrite===false||o.frustumCulled===false&&!o.isInstancedMesh&&!o.material?.userData?.hardware)return
  jobs.push(o)
 })
 // Parked excavators only. The returning ones are boxes in play.
 view.models.excavators.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position)jobs.push(o)})
 const names={}
 for(let pass=0;pass<2;pass++)for(const o of jobs){
  const g=o.geometry,p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count
  g.computeBoundingSphere?.call(g)
  const copies=o.isInstancedMesh?o.count:1,W=new Float64Array(p.count*3),before=count
  for(let c=0;c<copies;c++){
   mm.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(c,im);mm.multiply(im)}
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mm);W[3*i]=v.x;W[3*i+1]=v.y;W[3*i+2]=v.z}
   const start=g.drawRange.start||0,end=Math.min(n,start+(Number.isFinite(g.drawRange.count)?g.drawRange.count:n))
   for(let i=start;i+2<end;i+=3){
    for(let q=0;q<3;q++){const k=ix?ix.getX(i+q):i+q;P[q*3]=W[k*3];P[q*3+1]=W[k*3+1];P[q*3+2]=W[k*3+2]}
    tri(pass)
   }
  }
  if(pass){let r=o.name;for(let q=o.parent;q&&q!==scene;q=q.parent)r=q.name||r;names[r]=(names[r]||0)+count-before}
  meshes++
  if(meshes%60===0)await new Promise(r=>setTimeout(r))
 }
 // Wherever a moving machine stood while this was measured, leave the ground free.
 for(const b of window.moverBoxes()){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),r=Math.hypot(b.l,b.w)/2+.3
  for(let j=Math.floor((b.y-r-Y)/C);j<(b.y+r-Y)/C;j++)for(let i=Math.floor((b.x-r-X)/C);i<(b.x+r-X)/C;i++){
   if(i<0||j<0||i>=NX||j>=NY)continue
   const dx=X+(i+.5)*C-b.x,dy=Y+(j+.5)*C-b.y
   if(Math.abs(c*dx+s*dy)<b.l/2+.25&&Math.abs(-s*dx+c*dy)<b.w/2+.25){const t=tile(i,j);t.s[(j&63)*S+(i&63)]=0;t.d[(j&63)*S+(i&63)]=0}
  }
 }
 const out=[]
 for(const [k,t] of tiles){
  const bits=new Uint8Array(512),deck=new Uint8Array(4096);let a=0,b=0
  for(let i=0;i<4096;i++){if(t.s[i]){bits[i>>3]|=1<<(i&7);a++}const d=Math.min(255,Math.round(t.d[i]*50));if(d){deck[i]=d;b++}}
  if(a||b)out.push([k,a?btoa(String.fromCharCode(...bits)):'',b?btoa(String.fromCharCode(...deck)):''])
 }
 return {out,count,names,tiles:tiles.size}
}
"""
def bake(p):
    r=p.evaluate(JS)
    print('triangles',r['count'],'tiles',len(r['out']),dict(sorted(r['names'].items(),key=lambda q:-q[1])[:40]))
    data=bytearray(struct.pack('<I',len(r['out'])))
    body=bytearray()
    for k,a,b in sorted(r['out']):
        data+=struct.pack('<HBB',k,1 if a else 0,1 if b else 0)
        body+=base64.b64decode(a)+base64.b64decode(b)
    z=gzip.compress(bytes(data+body),9,mtime=0)
    (root/'src/tex/trial-ground.bin').write_bytes(z);print('bytes',len(z))
if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']);p=b.new_page(viewport=dict(width=640,height=360));p.set_default_timeout(280000)
        p.goto((root/'play/qa.html').resolve().as_uri());p.locator('[data-key="homePage:visit"]').click();p.locator('[data-key=trial]').click();p.wait_for_timeout(300)
        p.locator('[data-key="trial:flat"]').click();p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
        p.evaluate("""()=>{const t=lab.trial;t.u.freeze=true;t.trial.skip('lock')
         t.walk.put(t.u,{x:640,y:-2190,z:-200});t.u.freeze=false;t.step(.01);t.step(.01);t.u.freeze=true;window.moverBoxes=t.movers}""")
        bake(p);b.close()
