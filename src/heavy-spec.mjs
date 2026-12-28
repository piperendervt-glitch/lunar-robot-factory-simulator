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
 sections:[...row([0,-2.2,2.2],3.3),...row([-3.9],2)],boxes:[[-.35,0,5.1,3.1]],size:[10.2,6.2,8.8],cab:[1.3,0,3.6]}
// The load rides on its own 900 kg deck. The two three-legged halves
// weigh 3.1 t and clamp that deck from both sides.
export const DECK=900
export const CARRIER={...common,...carrierSpec,mass:carrierSpec.mass-DECK,axle:3.7,ballast:0,limit:20000,pack:48,speed:.4,drive:21000,brake:4200,
 low:2.5,high:8,cruise:3.4,inner:3.1,thigh:3.321,shank:4.19,hip:2.5,widest:6.4,
 sections:[...row([0,-1.85,1.85,-3.7,3.7],1,5.5),...row([0,-1.85,1.85,-3.7,3.7],1,-5.5),...row([0],.9,3.35),...row([0],.9,-3.35),{u:0,v:0,r:4.4,tall:true}],
 boxes:[[0,5.5,4.7,.95],[0,-5.5,4.7,.95]],size:[9.4,12.9,8],cab:[4.2,2.46,8.3]}
export const PAVER={...common,...paverSpec,axle:2.4,pack:24,speed:.25,drive:36000,brake:7200,
 blade:4.4,shoe:-4.61,reel:500,
 sections:[...row([0,-1.65,1.65],2.35),...row([-3.4,3.4],2.2)],boxes:[[0,0,5.2,2.4]],size:[10.4,4.8,4.5],cab:[1.5,0,3.2]}
const kinds={excavator:EXCAVATOR,crane:CRANE,carrier:CARRIER,paver:PAVER}
export const machine=t=>Object.hasOwn(kinds,t.kind)?kinds[t.kind]:undefined
export const shopBox=[[0,0,9,6]]
export const footprintOf=t=>t.kind==='shop'?shopBox:(machine(t)||EXCAVATOR).boxes
// Half length and half width of the plot a machine is assembled on.
export const plot=kind=>kind==='shop'?[9,6]:kind==='excavator'?[5,2.25]:
 [kinds[kind].size[0]/2,kinds[kind].size[1]/2]
export const sweepOf=t=>Math.max(...(machine(t)||EXCAVATOR).sections.map(({u,v,r})=>Math.hypot(u,v)+r))
