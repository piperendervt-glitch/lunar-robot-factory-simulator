const ink='#0b1a27',paper='#e6f2fc',aqua='#71e4d0',gold='#ffcb74',red='#ff867c'
const path=(d,c,w=2,f='none',dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'"'+
 (dash?' stroke-dasharray="'+dash+'"':'')+'/>'
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const at=(x,y,s)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const right=path('M0 0h24m-7-6 7 6-7 6',gold,3)
const frame=art=>'<svg viewBox="0 0 320 132" aria-hidden="true" width="100%" stroke-linejoin="round" stroke-linecap="round">'+
 '<rect width="320" height="132" rx="8" fill="'+ink+'"/>'+art+'</svg>'

function survey(){
 const car=path('M-4-4H4V4H-4Z',ink,1,paper)+path('M-2-5h4M-2 5h4','#89a8bb',2)
 const train=path('M-100 0H0',paper)+repeat(9,i=>at(-11*(i+1),0,car))+
  path('M-6-6H5L9 0 5 6H-6Z',ink,1,gold)+dot(1,0,3,ink)
 const sweep=path('M0 0L-15-21Q0-30 15-21ZM0 0L-15 21Q0 30 15 21Z','none',0,'#347768')+
  path('M0-25V25',aqua,2,'none','3 4')
 return frame(path('M64 6H209V126H64Z','none',0,'#193645')+
  repeat(3,i=>at(67,28+38*i,path('M0 0H239','#568292',1.5,'none','4 5')+
   at(129+i*6,0,sweep+train+at(50,0,right))))+
  path('M50 28H65M50 66H65M57 28V66M53 33L57 28 61 33M53 61L57 66 61 61',paper,1.5)+
  '<text x="8" y="52" fill="'+paper+'" font-size="15">10 m</text>')
}

function side(c,spikes=false){
 return path('M-11-9H11V4H-11Z',ink,1,c)+dot(0,4,7,ink)+dot(0,4,5,'#8daad0')+dot(0,4,2,ink)+
  (spikes?path('M-9 1V18M9 1V18',aqua,3):'')
}
function repair(){
 return frame(path('M160 12V120','#375269',1)+
  '<g transform="translate(12 93) rotate(-22)">'+
  path('M-7 11H145L116 43-7 20Z','#506474',1,'#304657')+
  path('M8 0H128',paper)+repeat(5,i=>at(10+29*i,0,i===2?side(gold)+at(-12,-23,right):side(paper,true)))+'</g>'+
  path('M182 71H308','#506474',1.5,'none','4 4')+
  path('M185 67H210M275 67H299',paper)+repeat(4,i=>at([185,211,275,301][i],66,side(paper)))+
  at(243,66,side(red))+path('M234 85L252 103M234 103L252 85',red,3)+
  path('M211 45C216 6 259 6 263 45M254 40L263 45 268 36',gold,3))
}

function tower(){
 const land=path('M15 85L81 46 212 71 150 119Z','#456179',1,'#1a3446')+
  repeat(4,i=>path('M'+(43+i*27)+' '+(92+i*6)+'l63-40','#385567',1))+
  repeat(3,i=>path('M'+(32+i*16)+' '+(75-i*9)+'l129 29','#385567',1))
 return frame(land+'<ellipse cx="114" cy="83" rx="90" ry="27" fill="#255d5a" fill-opacity=".58" stroke="'+aqua+'" stroke-width="1.5"/>'+
  path('M114 31L199 75Q209 86 195 95Z','none',0,'#449286')+path('M114 31L195 95',aqua,1.5)+
  path('M114 72L97 84M114 72L132 84M114 72V92',paper,4)+
  path('M107 33H121L123 76H105Z',ink,1,paper)+path('M111 42H118V68H111Z',ink,1,'#398199')+
  path('M101 32H127V21L114 14 101 21Z',ink,2,gold)+path('M102 21H126M100 34H128',paper,3)+
  path('M243 37A36 36 0 1 1 229 54M227 39L229 54 243 49',gold,3)+
  path('M263 43V65L277 72',paper,3)+dot(263,65,3,paper)+
  '<text x="251" y="92" fill="'+paper+'" font-size="16">1 h</text>')
}

export const surveyArt=D=>[
 {svg:survey(),text:D('Survey trains travel 10 m apart and scan both sides.','ミミズ型は 10 m おきに並んで進み、両側を測ります。')},
 {svg:repair(),text:D('On slopes, one car moves while the others hold fast with spikes. If a car breaks, the others go around it and reconnect.',
  '坂では 1 台ずつ進み、ほかの車はスパイクで踏ん張ります。壊れた車は外し、後ろの車がよけてつなぎ直します。')},
 {svg:tower(),text:D('Place a tower on surveyed ground. Every hour it scans for changes.','測った所に塔を立てると、1 時間ごとに見回って変化を探します。')}
]
