// How the visor display is drawn. NASA's concept for a display in the lunar
// suit (Joint AR, CTSD-ADV-1788 Rev A, 2023, figures 6.30 to 6.52) uses one
// yellow-green light at three strengths, capitals of one width, hairlines and
// open boxes, and leaves the rest of the view clear. Amber is kept for what
// has gone wrong. Only that manner is followed; the pages are our own.
export const ink={bright:'#cdff6e',mid:'#9fd348',dim:'#7aa53c',hair:'rgba(159,211,72,.55)',amber:'#ffbe5c',dark:'#0a1204'}
// Hidden materials only prepare vertex attributes. On the first preview
// eye, submit zero triangles to bind indices, programs and textures too.
export function drawSheets(renderer,scene,cam,prepare){
 const hidden=prepare&&prepare.filter(o=>!o.visible)
 if(hidden)for(const o of hidden){o.visible=true;o.geometry.setDrawRange(0,0)}
 const clear=renderer.autoClear
 renderer.autoClear=false
 try{renderer.render(scene,cam)}finally{
  renderer.autoClear=clear
  if(hidden)for(const o of hidden){o.visible=false;o.geometry.setDrawRange(0,Infinity)}
 }
}
const face='"Cascadia Mono",Consolas,"BIZ UDGothic","Yu Gothic",Meiryo,monospace'
export const type=(ctx,px,space=0,weight=700)=>{ctx.font=weight+' '+px+'px '+face;ctx.letterSpacing=space+'px'}
// Smoke behind the light: a real one would be read against the sun shade.
export function smoke(ctx,x,y,w,h,strength=.62,edge=36){
 ctx.save();ctx.shadowColor='rgba(3,9,5,'+strength+')';ctx.shadowBlur=edge
 // Drawn far outside the canvas, so that only its soft shadow lands on it.
 ctx.shadowOffsetX=4000;ctx.fillStyle='#000'
 ctx.beginPath();ctx.roundRect(x-4000+edge/2,y+edge/2,w-edge,h-edge,14);ctx.fill();ctx.restore()
}
// Every stroke has a dark rim for sunlit ground and then a little light.
export function lit(ctx,draw){
 ctx.save();ctx.shadowColor='rgba(2,8,3,.95)';ctx.shadowBlur=8;draw()
 ctx.shadowColor='rgba(170,255,70,.5)';ctx.shadowBlur=9;draw();ctx.restore()
}
export function put(ctx,text,x,y,color=ink.bright,align='left',max){
 ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillStyle=color;ctx.fillText(text,x,y,max)
}
export function hair(ctx,points,color=ink.hair,width=2.5){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath()
 points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()
}
export function box(ctx,x,y,w,h,color=ink.mid,width=3,r=9){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.stroke()
}
// The name of a key in its box. Returns where the next thing may begin.
export function cap(ctx,text,x,y,px=27){
 type(ctx,px,1);const w=Math.max(px*1.75,ctx.measureText(text).width+px*.9)
 box(ctx,x,y-px*1.12,w,px*1.56);put(ctx,text,x+w/2+.5,y,ink.bright,'center')
 return x+w
}
export function page(ctx,w,h,title,side=''){
 ctx.clearRect(0,0,w,h);smoke(ctx,0,0,w,h,.74,44)
 lit(ctx,()=>{
  type(ctx,29,4);put(ctx,title,54,70,ink.dim)
  if(side){type(ctx,27,2);put(ctx,side,w-54,70,ink.mid,'right')}
  hair(ctx,[[54,92],[w-54,92]])
 })
}
