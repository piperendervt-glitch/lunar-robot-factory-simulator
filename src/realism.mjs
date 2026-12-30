// A preset is a set of defaults. Saves carry every effective flag so that
// extending the table never changes a player's existing choices.
import {E_SIEVE,E_ASSEMBLE,clamp} from './physics.mjs'
import {capacity,roverModel,vehicle,controlWatts,batteryKW,trackerWatts,DISCHARGE_EFF,CHARGE_EFF,RECEIVER} from './rover.mjs'
import {multipliers} from './economy.mjs'
import {driveWatts} from './switchboard.mjs'
import {roverActive,movingTool} from './machine-duty.mjs'

export const levels={intro:['Intro','入門'],standard:['Standard','標準'],realistic:['Realistic','現実']}
export const features={
 earthOnly:{name:['Earth observations only','地球から分かることだけを表示する'],standard:false,
  detail:['Use received telemetry for the scene, map and accounts. Unknown ground stays blank.','画面・地図・台帳は受信済みの情報から再構成します。未観測の地面は空白です。']},
 wear:{name:['Wear & servicing','摩耗と保守'],standard:true,
  detail:['Wear slows machinery and eventually stops it. Plan service before failure.','摩耗で効率が下がり、限界で停止。ロボットと予備品で保守します。']},
 radio:{name:['Radio outages','通信障害'],standard:false,
  detail:['Delayed commands, terrain masking and flares. Optional relay.','往復約2.6秒。地形やフレアで指示が送信待ちに。中継を契約可能。']},
 radiation:{name:['Radiation','宇宙放射線'],standard:false,
  detail:['Particle events can interrupt electronics. Shielding reduces dose.','銀河宇宙線と太陽粒子で劣化・誤動作。盛り土で線量を低減。']},
 meteor:{name:['Micrometeoroids','微小隕石'],standard:false,
  detail:['Exposed panels, films and radiators accumulate impact damage.','太陽電池・薄膜・放熱板に面積と時間に応じた衝突。']},
 charged:{name:['Charged dust','帯電する砂'],standard:false,
  detail:['Extra deposition near light boundaries (hypothesis).','明暗の境で砂の付着がわずかに増加（仮定）。']},
 life:{name:['Electronic life','電子部品の寿命'],standard:false,
  detail:['Power hours, thermal cycles and dose shorten core and rack life.','通電時間・温度変化・線量に応じてコアとラックの交換が必要。']},
 failures:{name:['Flight losses','補給便の失敗'],standard:false,
  detail:['Cargo and payment lost on failed launch or landing. First flight exempt.','打ち上げ・着陸に失敗すると貨物と費用を失います。初便は必ず成功。']},
 remote:{name:['Remote sites','遠隔配置'],standard:true,
  detail:['500 m suggested for cargo and fission. Intro uses a nearby field and omits reactor transport, cable losses and irradiation from the shielded onboard unit.',
   '補給・炉は500 m先を提案。入門では近くに補給し、船内炉の輸送・送電損失・被ばくを省略します。']},
 drive:{name:['Travel & grading','走行・整地'],standard:true,
  detail:['Wheel rim 0.18 m/s, blade 0.03 m/s. Intro speeds these up to 1.5 and 0.15 m/s.',
   '車輪周速 0.18 m/s、整地 0.03 m/s。入門では 1.5、0.15 m/s に加速。']},
 rough:{name:['Rough ground','不整地'],standard:false,extra:true,
  detail:['Beyond the base, craters and loose sand make climbing harder. Rovers and heavy machines stop at rocks too large for their wheels.',
   '基地を離れるとクレーターやゆるい砂があり、坂を登りにくくなります。ローバーや重機は、車輪で越えられない岩の手前で止まります。']},
 excavate:{name:['Excavation','掘削'],standard:true,
  detail:['The cut depends on ground contact and distance travelled. Intro speeds up bucket operation.',
   '刃の食い込みと進んだ距離で掘れる量が変わります。入門ではバケットの動作が速くなります。']},
 arm:{name:['Handling & rail','荷役・結合ロボット'],standard:true,
  detail:['80 s to tip the bin, rail 0.09 m/s. Intro tips in 4 s and runs at 0.6 m/s.',
   '荷台から砂を降ろすのに 80 秒、レール走行 0.09 m/s。入門では荷下ろし 4 秒、走行 0.6 m/s。']},
 structure:{name:['Member stress','部材の応力'],standard:true,
  detail:['Choose a shape. The builder seats tenons, drives wedges and can tension an imported tie rod. Intro uses a frame with a 3.6 kN·m joint.',
   '形状を選び、結合ロボットがほぞを差してくさびを打ちます。輸入タイロッドで補強できます。入門は立方体フレームと継手定格 3.6 kN·m を使います。']},
 scatter:{name:['Firing variation','焼き上がりのばらつき'],standard:false,
  detail:['With member stress enabled, strength and dimensions vary by part. Tenons may jam or fit loosely.',
   '「部材の応力」が有効なとき、焼結ごとに強度と寸法が変わります。ほぞが入らなかったり、がたついたりします。']},
 sieve:{name:['Beneficiation','ふるい分け'],standard:true,
  detail:['36 kJ/kg including recirculation. Intro skips the second pass and uses 30 kJ/kg.',
   '再処理込みで 36 kJ/kg。入門では再処理を省き 30 kJ/kg。']}
}
export function realism(preset='intro',overrides={}){
 if(!Object.hasOwn(levels,preset))preset='intro'
 const flags={preset,battery:true,multipliers:multipliers(overrides?.multipliers)}
 for(const [id,f] of Object.entries(features))flags[id]=typeof overrides?.[id]==='boolean'?
  overrides[id]:!f.extra&&(preset==='realistic'||preset==='standard'&&f.standard)
 return flags
}

export const ARM_SPEED=.03,BUCKET=5,TOOL_WATTS=100,PACK=1.2,CHARGER=.5,EFF=CHARGE_EFF
export const dock={x:-2.7,y:-2.38}
export const sieveWork=w=>E_SIEVE*(w.realism?.sieve?1.2:1)
// Split the original 48 MJ equally between making the 60 kg chassis
// kit and fitting 120 kg of imported hardware. Scale each by actual mass.
export function assemblyWork(w,kg){
 const m=roverModel(w.roverSpec)
 return E_ASSEMBLE*(kg/2+m.parts/4)+m.pack*3.6e6/EFF
}
// The animations use the original phase coordinates. One 4-unit grip
// represents 2.4 m of wrist travel at the rated end-effector speed.
export const armTime=w=>w.realism?.arm?2.4/ARM_SPEED/4:1
export const driveRates=(w,r)=>w.realism?.drive?{vmax:.18*(r?.scale||1),yaw:.18*(r?.scale||1)/.6,blade:ARM_SPEED}:
 {vmax:r.vmax,yaw:r.yaw,blade:r.scoop.v}
// swap is the rate of the wheel jacks, in rad of travel axis per second. A
// quarter turn is one full stroke, 1.6 s in Intro and 15.7 s otherwise.
export const railRates=(w,p)=>w.realism?.arm?{rail:.09,climb:ARM_SPEED,swap:ARM_SPEED/.3}:p
// Invert the wheel controller's slip=(rim-ground)/max(rim,0.15).
export const rimAtSlip=(speed,slip)=>Math.max(speed+slip*.15,speed/(1-slip))
// SI units. Hold is maximum available traction. Reduce the bite when the
// wheels cannot resist the cut. The wrist also lifts the bucket contents.
export function scoopRate(hold,force,watts,g){
 const payload=BUCKET*clamp(hold/force)
 const speed=Math.min(ARM_SPEED,.8*watts/(force+payload*g))
 return payload*speed/3
}

// A parked rover sleeps away from the base. At the intake a stationary
// arm runs on the dock supply. Charging uses the same scheduled circuit.
export const docked=r=>!r.jumpOut&&!r.goal&&!r.dig&&!r.grade&&!r.ramp&&(!r.service||r.service==='reactor'||r.service==='tower'||r.service==='line'||r.service==='haul'||r.service==='maintenance')&&!r.v&&!r.w&&
 Math.hypot(r.x-dock.x,r.y-dock.y)<=1.12
const supplied=r=>r.parkSocket||docked(r)
export const plugged=r=>supplied(r)&&!movingTool(r)&&!r.installing&&!r.unloading&&!r.fissionArm&&!r.towerArm&&(r.service!=='maintenance'||r.recharging)&&!(r.service==='line'&&r.watts>60)
export const tractionDraw=(r,aux=r.aux||0)=>r.machine?.relay&&roverActive(r)?aux+60+driveWatts(r.machine,r.watts-60+r.machine.watts):
 r.watts-60+controlWatts(vehicle(r))+aux+(r.machine&&roverActive(r)?r.machine.watts:0)
export const awake=r=>movingTool(r)||r.goal||r.dig||r.grade||r.service||r.loading||r.waitDock||r.ramp||r.v||r.w||r.hold||r.installing||r.unloading
// The mast camera uses the same 60 W electronics as the drive controller.
// A latched lamp alone needs only its driver, even on a sleeping vehicle.
export function mobileWatts(r,camera,aux,standby){
 if(r.jumpOut)return tractionDraw(r,aux)+CHARGER*1000
 if(standby||r.serviced||r.retreat==='wait')return (camera?controlWatts(vehicle(r)):RECEIVER)+aux
 return awake(r)||camera?tractionDraw(r,aux):aux+RECEIVER
}
export function roverDemand(w,r,aux=r.aux||0,camera=false){
 if(!supplied(r))return 0
 if(!plugged(r))return tractionDraw(r,aux)/1000
 return ((r.kwh??PACK)<capacity(r)?CHARGER:0)+mobileWatts(r,camera,aux,false)/1000
}
export function roverSupply(w,r,circuit,aux=r.aux||0,camera=false,standby=false,solar=0){
 if(supplied(r))return circuit.fraction
 const watts=mobileWatts(r,camera,aux,standby)
 return circuit.enabled?clamp(((r.kwh??PACK)*3.6e6*30*DISCHARGE_EFF+solar-trackerWatts(vehicle(r),solar))/watts):0
}
export function packPower(r,powerShare,camera=false,standby=false,charger=CHARGER,solar=0,backup=0){
 const pv=solar-trackerWatts(vehicle(r),solar)
 const full=(r.kwh??PACK)>=capacity(r)
 const watts=supplied(r)?(plugged(r)?-charger*1000:0):mobileWatts(r,camera,r.aux||0,standby)
 const kw=batteryKW(pv-watts*powerShare-backup)
 return full?Math.min(0,kw):kw
}
export const storedEnergy=(initial,kw,seconds,cap=PACK)=>clamp(initial+kw*seconds/3600,0,cap)

// Static wheel shear with the brakes holding the rims fixed.
export const holdsGrade=(force,rolling,wheels,Hmax)=>Math.abs(force)<=rolling+wheels*Hmax
