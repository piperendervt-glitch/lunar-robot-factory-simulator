// Chainage starts inside the lock. Mileposts count from the outer sill,
// whereas the two green boards show the distance to the assembly stop.
export function roadside(plan,rideAt,ground){
 const {cos,sin,PI}=Math,boards=[]
 function place(key,s,side,offset,w,h,metres,post=false){
  const p=rideAt(s),yaw=p.yaw+PI+side*(key==='road70'?37:25)*PI/180
  const x=p.x-side*offset*sin(p.yaw),y=p.y+side*offset*cos(p.yaw)
  const z=ground(x,y)+(post?1.1-h/2:1+h/2)
  // Each strut has its own bearing in the sloping verge. u runs across
  // the panel to the reader's right, v towards the approaching vehicle.
  function foot(u,v){
   const a=x-u*sin(yaw)+v*cos(yaw),b=y+u*cos(yaw)+v*sin(yaw)
   return {x:a,y:b,z:ground(a,b),u,v}
  }
  const feet=post?[foot(0,0)]:[-.32*w,.32*w].flatMap(u=>[foot(u,.3),foot(u,-.3)])
  boards.push({key,x,y,z,yaw,w,h,feet,s,side,metres,pole:post?.055:.085})
 }
 place('road70',70,1,5,2.6,1,plan.length-70)
 place('road690',690,-1,5,3.2,1.4,plan.length-690)
 for(let m=100;m+plan.road.threshold<=plan.length;m+=100){
  for(const side of [-1,1])place('post'+m,m+plan.road.threshold,side,4.15,.3,.45,m,true)
 }
 return boards
}
