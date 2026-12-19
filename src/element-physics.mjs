// Nameplate model shared by the workshop and isolated bench experiments.
// All voltages are rms, signed by phase for inductive position pickups.
import {clamp} from './physics.mjs'

export const pickup={hz:400,primary:400,secondary:200,excitation:5,range:5}
function excitation({hz=pickup.hz,primary=pickup.primary,secondary=pickup.secondary,
 temperature=300,iron=0,calibration=0,calibratedAt=300}){
 const shift=iron-calibration,delta=temperature-calibratedAt
 const volts=pickup.excitation*(hz/pickup.hz)*secondary/primary
 return {volts,gain:1+.04*shift-.0005*delta,offset:.10*shift+.001*delta}
}
export function lvdt(mm,settings={}){
 const {range=pickup.range}=settings
 const ac=excitation(settings),sensitivity=settings.sensitivity??ac.volts*.02
 const displacement=clamp(mm,-range,range)
 const volts=sensitivity*(displacement*ac.gain+ac.offset)
 // The stand reads the nameplate scale, even if a substituted pickup
 // has a different slope. Clipped values cannot identify a position.
 const reading=volts/.05
 return {volts,mm:reading,linear:mm===displacement,sensitivity:sensitivity*ac.gain,error:reading-mm}
}
export function resolver(angle,settings={}){
 const {volts,gain,offset}=excitation(settings)
 const sin=volts*gain*Math.sin(angle+.15*offset),cos=volts*Math.cos(angle+.15*offset)
 const radians=Math.atan2(sin,cos),delta=radians-angle
 return {sin,cos,radians,error:Math.atan2(Math.sin(delta),Math.cos(delta))}
}

// A rectangular pulse at the measured pickup or reset voltage. Mechanical
// bistability keeps both coils open between commands. No holding power.
export function relayPulse({volts=5,resetVolts=5,ms=16,reset=false,ohms=200}={}){
 const v=reset?resetVolts:volts,amps=v/ohms,seconds=ms/1000
 return {joules:v*amps*seconds,seconds,amps}
}
export function relaySpec(id='relayFe',seed=1){
 const local=id==='relayFe',life=local?100000:1000000,sticking=local?2e-5:1e-7
 // Invert the geometric CDF once per serial number. A million contact
 // operations have the same outcome whether solved in one span or not.
 let x=Math.imul(seed^0x45d9f3b,0x9e3779b1)
 x=Math.imul(x^(x>>>16),0x85ebca6b)
 const u=((x>>>0)+.5)/4294967296
 const jamAt=1+Math.floor(Math.log1p(-u)/Math.log1p(-sticking))
 const amps=.267,seconds=.016,response=.005704
 const joules=amps**2*(1.698*seconds+.000223)
 return {life,sticking,jamAt,amps,seconds,response,joules}
}

// One ring. The 100-turn drive sets H, the sense winding integrates dΦ.
// A failed switch never emits a fictitious complete reversal pulse.
export function corePulse({hc=40,mm=1.2,rho=5e-7,squareness=.8,current=.044,
 ferrite=false,threshold,integral}={}){
 const length=Math.PI*.024,area=12.8e-6,N=100,Ns=ferrite?60:20
 const currentLimit=threshold??(ferrite?25:hc)*length/N
 const field=N*current/length,margin=N*(current-currentLimit)/length
 const flux=integral==null?area*(ferrite?.6:2*squareness):integral/(Ns*1000)
 const beta=(mm*.001)**2/(12*rho)
 const seconds=margin<=0?0:ferrite?.001:flux/area*beta/margin
 const volts=seconds>0?Ns*flux/seconds:0
 const measured=volts*seconds*1000
 const grade=seconds<=0||seconds>.05||measured<.30||!ferrite&&squareness<.6?'fail':
  volts>=.08?'pulse':'integral'
 const resistance=4e-8*5/(Math.PI*.0001**2)
 const joules=seconds?current**2*resistance*seconds+N*current*flux:0
 return {grade,seconds,volts,integral:measured,threshold:currentLimit,field,
  flux:seconds?flux:0,joules}
}

// Validate the redundant sign bit before latching three magnetic bits.
// Destructive read drives three output wires with the LSB grounded.
export function coreCommand(error,prior={bits:0,output:0},grade='pulse'){
 if(!Number.isInteger(error)||error< -4||error>3||grade==='fail')
  return {ok:false,bits:prior.bits,output:prior.output}
 const bits=error&7,wires=bits<<1
 return {ok:true,bits,output:wires>=8?wires-16:wires}
}

// Parameterised saturable reactor characteristic. Conversion, bridge and
// bias winding losses all leave as heat outside the controlled load.
export function magAmp(watts,{source='inverter',current=.1,full=.1,ratio,pair}={}){
 const rotary=source==='rotary',efficiency=rotary?pair?.efficiency??.60:.92
 const limit=rotary?pair?.limit??350:8000
 const control=clamp(current,0,full)
 const fraction=clamp(ratio??(control/full)**2)
 const output=clamp(watts,0,limit)*fraction
 const bias=control**2*20,reactor=output/.94-output
 const input=(output+reactor+bias)/efficiency
 return {input,output,ratio:fraction,loss:input-output,efficiency,limit,
  conversion:input*(1-efficiency),bias,reactor}
}
