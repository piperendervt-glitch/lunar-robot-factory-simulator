// Rolling stock of the yard. kg, m, m/s, N, stored kWh, kW at the plug.
// Wheel positions and pin centres of the last three are the ones already
// drawn for the tour (future-machine-spec.mjs), so one model serves both.
import {craneSpec,carrierSpec,paverSpec} from './future-machine-spec.mjs'

// u,v is a section centre in the chassis frame, r its radius. "tall"
// sections pass above rovers and crates and only meet high structures.
const row=(list,r,v=0)=>list.map(u=>({u,v,r}))
const common={skin:16,heater:true,charge:60,limit:0,ballast:0}
export const EXCAVATOR={mass:10002,skin:16,heater:true,D:2.2,b:.8,n:4,axle:1.65,track:1.85,axles:[-1.65,1.65],
 limit:12000,ballast:8000,pack:100.8,speed:.5,charge:60,reach:4.1,cut:60,work:2500,discharge:50,drive:24000,brake:4800,
 sections:[{u:0,v:0,r:2.3},...row([-1.65,1.65],2.3),...row([-3.3,3.3],1.78)],boxes:[[0,0,5,2.25]],size:[10,4.5,3.25],cab:[1.25,0,3.25]}
export const CRANE={...common,...craneSpec,axle:3.15,ballast:45000,pack:48,speed:.3,drive:48000,brake:9600,
 // Lower works, slewing deck with mast and winches, and the lattice jib.
 masses:{deck:7200,upper:3000,jib:1800},upperAt:-1,minReach:6.47,maxReach:24.9,
 slewRate:.05,luffRate:.2,hoist:.25,
 sections:[...row([0,-2.2,2.2],3.3),...row([-3.9],2)],boxes:[[-.35,0,5.1,3.1]],size:[10.2,6.2,8.8],cab:[1.75,1.64,5.24]}
// The load rides on its own 900 kg deck. The two three-legged halves
// weigh 3.1 t and clamp that deck from both sides.
export const DECK=900
export const CARRIER={...common,...carrierSpec,mass:carrierSpec.mass-DECK,axle:3.7,ballast:0,limit:20000,pack:48,speed:.4,drive:21000,brake:4200,
 low:2.5,high:8,cruise:3.4,inner:3.1,thigh:3.321,shank:4.19,hip:2.5,widest:6.4,
 sections:[...row([0,-1.85,1.85,-3.7,3.7],1,5.5),...row([0,-1.85,1.85,-3.7,3.7],1,-5.5),...row([0],.9,3.35),...row([0],.9,-3.35),{u:0,v:0,r:4.4,tall:true}],
 boxes:[[0,5.5,4.7,.95],[0,-5.5,4.7,.95]],size:[9.4,12.9,8],cab:[4.2,2.46,8.42]}
export const PAVER={...common,...paverSpec,axle:2.4,pack:24,speed:.25,drive:36000,brake:7200,
 blade:4.4,shoe:-4.61,reel:500,
 sections:[...row([0,-1.65,1.65],2.35),...row([-3.4,3.4],2.2)],boxes:[[0,0,5.2,2.4]],size:[10.4,4.8,4.7],cab:[2.62,-1.12,3.2]}
// The pressurised rover has the outside size JAXA published in 2024: 6.24 m
// long, 4.85 m wide and high. Its mass is not public. This is our bill.
export const CRUISER={...common,D:1.52,b:.57,n:6,axle:1.948,track:2.052,axles:[-1.948,0,1.948],mass:8838,pack:120,speed:1.5,drive:15000,brake:5000,
 sections:[...row([-1.5,0,1.5],2.45)],boxes:[[0,0,3.12,2.43]],size:[6.24,4.85,4.85],cab:[2.1,.55,3.05],aboard:2}
const kinds={excavator:EXCAVATOR,crane:CRANE,carrier:CARRIER,paver:PAVER,cruiser:CRUISER}
export const machine=t=>Object.hasOwn(kinds,t.kind)?kinds[t.kind]:undefined
// Works that stay where they were built. size is width, depth, height.
export const WORKS={shop:{size:[18,12,8]},depot:{size:[24,14,6.4]},tower:{size:[8.6,8.6,35]},passage:{size:[2.3,2.3,2.6]},lights:{size:[3,3,1.4]},home:{size:[7,20,8.6]},shelter:{size:[16,16,13]},nuclear:{size:[12,5,21]},
 fusionLab:{size:[10,7,5]},heliumMill:{size:[16,9,8]},fusionPlant:{size:[44,14,21]}}
// Tanks of the propellant plant: centre, radius and top of each.
export const DEPOT_TANKS=[[-9.2,2.6,1.5,4.9],[-5.8,2.6,1.5,4.9],[-2.9,2.6,1.15,4.1],[2.2,2.6,1.15,4.1]]
export const fixed=t=>Object.hasOwn(WORKS,t.kind)
// Twelve lamps stand around the rim of the pad they were ordered for.
export const LAMPS=12
export const lampAt=(t,i)=>[t.ring*Math.cos((i+.5)*Math.PI*2/LAMPS),t.ring*Math.sin((i+.5)*Math.PI*2/LAMPS)]
const ring=t=>Array.from({length:LAMPS},(_,i)=>[...lampAt(t,i),.45,.45])
const whole=Object.fromEntries(Object.entries(WORKS).map(([k,{size:[a,b]}])=>[k,[[0,0,a/2,b/2]]]))
// A row of homes 10 m apart, or the shell over them, runs along x.
export const shellSpan=t=>10*((t.units||1)-1)/2
const home=[[0,0,3.3,3.3],[0,-6.65,1.2,3.35]]
const hull=t=>{const L=shellSpan(t);return [[0,0,L+3.1,8],[0,0,L+5.7,7.4],[0,0,L+7.4,5.7],[0,0,L+8,3.1]]}
// A reactor stands along its heading, and its connection box, turned the same
// way, at the far end of the cable. t.box is the box in the frame of the plant.
// The hypothetical fusion plant has the same cable. Its vault lies in the heap.
export const cabled=t=>t.kind==='nuclear'||t.kind==='fusionPlant'
const plant=t=>t.box?[...whole[t.kind],[...t.box,1.5,.9]]:whole[t.kind]
export const reachOf=t=>t.boxes?t.reach:t.ring?t.ring+1:t.kind==='shelter'?shellSpan(t)+12:t.kind==='depot'?15:t.kind==='nuclear'?t.box?Math.hypot(...t.box)+2:7:t.kind==='fusionPlant'?Math.max(24,t.box?Math.hypot(...t.box)+2:0):11
export const footprintOf=t=>t.boxes?t.boxes:t.kind==='lights'?ring(t):t.kind==='home'?home:t.kind==='shelter'?hull(t):cabled(t)?plant(t):whole[t.kind]||(machine(t)||EXCAVATOR).boxes
// Half length and half width of the plot a machine is assembled on.
export const plot=(kind,units=1)=>kind==='shelter'?[5*units+3,8]:kind==='nuclear'?[6,6]:WORKS[kind]?WORKS[kind].size.slice(0,2).map(n=>n/2):kind==='excavator'?[5,2.25]:
 [kinds[kind].size[0]/2,kinds[kind].size[1]/2]
export const sweepOf=t=>Math.max(...(machine(t)||EXCAVATOR).sections.map(({u,v,r})=>Math.hypot(u,v)+r))
