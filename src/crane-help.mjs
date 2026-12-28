// What a parked crane changes for a crew working within its reach. The
// crew still fastens every joint. The hook does the lifting and holding.
export const craneTop=25
export const craneFor=(w,key,id)=>w.heavy?.find(t=>t.kind==='crane'&&t.ready&&!t.fault&&t.phase==='assist'&&t.helping?.[key]===id)
export const helpers=w=>w.heavy?.some(t=>t.phase==='assist')
// Three members are joined on the ground and go up in one stroke.
export const craneStroke=(height,arm)=>(4*arm+2*height/.25+60)/3
