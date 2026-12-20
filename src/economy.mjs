// All monetary assumptions live here. Quantities, energy, flight times
// and the mass eligible for a reuse discount come from the simulation.
import {vitaminFields} from './vitamins.mjs'
import {townFields} from './town-cargo.mjs'
const prices={
 ...townFields((kg,m3,cr)=>cr),
 ...vitaminFields((kg,m3,cr)=>cr),
 base:180,feed:.45,core:35,rover:110,film:25,mirror:35,reactor:200,solar:45,battery:40,
 sieve:50,furnace:120,rails:45,starter:12,builder:55,parts:80,science:30,cable:15,
 methane:7,extractor:95,tank:45,rack:65,parcel:2,spares:42,tie:4,mast:10,
 rfc:110,gasTank:35,sandBath:40,
 mre:78,extruder:44,ebm:96,lathe:33,anode:7,
 glassworks:52,coater:74,nozzle:8,crucible:5,dopant:9,controller:5,harness:2
}
const contracts={sieve:35,frame:45,robot:125,pad:65,oxygen:60,night:80,survey:18,parcel:5,
 ryLaunch:90,ryArrival:140,ryGrip:75,ryWater:110,ryReturn:180,
 proof:180,buried:250,deepYear:1400,division:350,
 foundry:55,iron:65,lunarTie:85,rolling:95,transmit:80,
 glass:40,fiber:45,firstWatt:65,lunarKW:125,iceLight:90,
 motor:50,triode:40,control:75,localRover:120,secondMre:160,closure:240,
 sense:30,trip:35,align:65,regulate:55,coldDrive:110,
 road:75,iceLine:145,waterLine:100,gridLink:160,autoTon:200,
 hangar:95,stockpile:125,airtight:160,town:185,ready:225,
 firstCrew:240,safeMonth:360,sheltered:260,suitService:320,rotation:1200,
 cleanPad:90,hydroReuse:180,driverTest:140,ballistic:260,orbital:900}
const service={landing:15,perKwh:.03,perGb:.025,perDay:1,perKg:.1,steel:.5}
const launch={fixed:10e6,perKg:350,usdPerCr:700000}
const compute=2/700000 // Cr per kWh, independent of any launch subsidy
const scaled=(table,factor)=>Object.fromEntries(Object.entries(table).map(([k,v])=>[k,v*factor]))
const reference={budget:1350,prices,contracts,service,compute,launch}
const schedules={
 intro:{budget:1450,prices:scaled(prices,.95),contracts:scaled(contracts,1.2),
  service:scaled(service,1.2),compute:compute*1.2,launch:{...launch,usdPerCr:800000}},
 standard:reference,
 realistic:{...reference,contracts:{...contracts,sense:36,trip:45,align:85,regulate:70,coldDrive:145,
  ryLaunch:112.5,ryArrival:175,ryGrip:93.75,ryWater:137.5,ryReturn:225,
  proof:225,buried:312.5,deepYear:1750,division:437.5,
  road:93.75,iceLine:181.25,waterLine:125,gridLink:200,autoTon:250,
  hangar:120,stockpile:155,airtight:200,town:230,ready:280,
  firstCrew:300,safeMonth:450,sheltered:325,suitService:400,rotation:1500,
  cleanPad:115,hydroReuse:225,driverTest:175,ballistic:325,orbital:1125},budget:1340,service:scaled(service,.8)}
}

export function multipliers(values){
 const read=key=>{
  const n=values?.[key]
  return Number.isFinite(n)&&n>=.1&&n<=3?n:1
 }
 return {budget:read('budget'),income:read('income'),price:read('price')}
}

// Snapshot the actual tariff at launch. Loading a mission never reprices
// receipts, metered work in progress, or future orders at a newer tariff.
export function economy(settings){
 const s=Object.hasOwn(schedules,settings?.preset)?schedules[settings.preset]:schedules.intro
 const m=multipliers(settings?.multipliers)
 return {budget:s.budget*m.budget,prices:scaled(s.prices,m.price),contracts:scaled(s.contracts,m.income),
  service:scaled(s.service,m.income),compute:s.compute*m.income,launch:{...s.launch},
  multipliers:m,adjusted:Object.values(m).some(x=>x!==1)}
}

// A returning vehicle only saves the variable part of the launch fee.
export function launchCost(vehicle,e,variableOnly=false){
 const {fixed,perKg,usdPerCr}=e.launch
 return ((variableOnly?0:fixed)+perKg*vehicle.booster)/usdPerCr*e.multipliers.price
}
