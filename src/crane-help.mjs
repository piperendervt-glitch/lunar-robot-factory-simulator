// What a parked crane changes for a crew working within its reach. The
// crew still fastens every joint. The hook does the lifting and holding.
export const craneFor=(w,key,id)=>w.heavy?.find(t=>t.kind==='crane'&&t.ready&&!t.fault&&t.kwh>0&&t.phase==='assist'&&t.helping?.[key]===id)
// Four arm cycles for a 20 kg member are one of positioning, two of
// propping it and one of fastening. Only the last is left for the crew.
export const craneShare=(w,id)=>craneFor(w,'heavy',id)?.25:1
// Three 2 m mast members are joined on the ground and go up in one stroke
// at 0.25 m/s, with a minute to hitch and release.
export const craneTop=25
export const craneStroke=(height,arm)=>(4*arm+2*height/.25+60)/3
