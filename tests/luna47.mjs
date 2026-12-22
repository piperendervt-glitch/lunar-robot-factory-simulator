// Adapted from the owner's verify-engine.cjs. The browser and tests expand
// the same packed examples. Only this test imports the reference powers.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {SAVE_VERSION} from '../src/sim.mjs'
import {loadLab} from '../src/luna-engine.mjs'
import answers from './luna47-reference.mjs'

assert.equal(SAVE_VERSION,40)
const {DB, Sim}=await loadLab()
assert.equal(DB.items.length,103)
assert.equal(Object.keys(DB.models).length,40)
assert.equal(new Set(Object.values(DB.models).map(m=>m.mode)).size,8)
for (const [key,model] of Object.entries(DB.models)){
  assert.equal(key,model.mode+'_'+model.seed)
  assert([11,12,13,14,15].includes(model.seed))
}
assert.deepEqual(Object.keys(DB.models).sort(),Object.keys(answers).sort())
const ref={}
for (const [key,encoded] of Object.entries(answers)){
  const data=Buffer.from(encoded,'base64')
  assert.equal(data.length,8*DB.items.length)
  ref[key]=DB.items.map((_,i)=>[data.readFloatLE(i*8),data.readFloatLE(i*8+4)])
}
const maxDiff = (a,b) => Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const energy = f => f.re.reduce((sum,x,i)=>sum + x*x + f.im[i]**2,0);
const ids = new Set();
// Original h and z fields in data.json, concatenated in example order.
// Inference never uses the 100 x 100 grid, so power checks alone cannot test it.
const heightsHash=createHash('sha256')
let maxAngle = 0, maxRough = 0, maxPower = 0, count = 0;
for (const [i,item] of DB.items.entries()) {
  ids.add(item.split + '/' + item.id);
  const { truth,obs } = Sim.heights(item);
  assert.equal(truth.length,10000); assert.equal(obs.length,400);
  const raw=Buffer.alloc(21600)
  truth.forEach((v,j)=>raw.writeInt16LE(Math.round(v*10000),j*2))
  obs.forEach((v,j)=>raw.writeFloatLE(v,20000+j*4))
  heightsHash.update(raw)
  assert.equal(item.cls !== 0, item.angle >= 5 || item.rough >= .3);
  for (const [key,model] of Object.entries(DB.models)) {
    const { input,layers,out,power,angle,rough } = Sim.calc(item,key);
    assert.equal(layers.length,3);
    assert(Math.abs(energy(input) - 400) < 1e-8);
    assert(power[0] > 0 && power[1] > 0 && power[0] + power[1] < 1);
    const reference = ref[key][i];
    maxAngle = Math.max(maxAngle,Math.abs(item.obsAngle - angle));
    maxRough = Math.max(maxRough,Math.abs(item.obsRough - rough));
    maxPower = Math.max(maxPower,maxDiff(power,reference));
    const score = p => Math.log((p[1] + 1e-9)/(p[0] + 1e-9));
    assert.equal(score(power) >= 0, score(reference) >= 0);
    assert.equal(power[1] > power[0], reference[1] > reference[0]);
    assert.equal(score(power) >= model.cut,score(reference) >= model.cut);
    ++count;
  }
}
assert.equal(count,4120);
assert.equal(heightsHash.digest('hex'),'54f001d9ffd4161d6dd6a214005bd5460176a448b05146e9301265791c0c58a1')
assert.equal(ids.size, DB.items.length);
assert(maxAngle < 1e-5 && maxRough < 1e-6 && maxPower < 1e-6);
const item = DB.items[0];
const linearGain = gain => Sim.calc(item,DB.models.linear_11,{gain});
assert(maxDiff(linearGain(.02).power,linearGain(25).power) < 1e-13);
const altered = Sim.calc(item,undefined,{edits:{'0:89':{phase:Math.PI*1.9,mask:1}},quant:4,enabled:[true,false,true],gain:3});
assert(Math.abs(energy(altered.input)-1200) < 1e-8);
assert(altered.layers[0].mask[89] === 1 && altered.layers[0].phase[89] === 0);
assert(altered.layers[1].trans.every(x=>x===1));
assert(maxDiff(altered.layers[1].re,Sim.slice(altered.layers[0],25,60).re)===0);
const off = Sim.calc(item,'full_11',{nonlinear:0});
assert(off.layers.every(l => l.trans.every(v=>v===.95)));
const defModel = 'boostsingle_11';
const baseline = Sim.calc(item,defModel);
for (const n of [0,1.5,9]) assert.throws(()=>Sim.calc(item,defModel,{count:n}),RangeError);
for (let n=1; n<=8; ++n) {
  const run = Sim.calc(item,defModel,{count:n});
  assert.equal(run.layers.length,n);
  for (let l=0;l<n;++l) {
    const plate = run.layers[l];
    if (l<3) assert.deepEqual(plate,baseline.layers[l]);
    else {
      const incoming = Sim.slice(run.layers[l-1],25,60);
      assert(plate.trans.every(x=>x===.95));
      assert(plate.mask.every(x=>x===0));
      assert(plate.phase.every(x=>x===0));
      assert(maxDiff(plate.re,incoming.re.map(x=>x*Math.sqrt(.95))) < 1e-13);
      assert(maxDiff(plate.im,incoming.im.map(x=>x*Math.sqrt(.95))) < 1e-13);
    }
    for(let j=0;j<400;++j) {
      const old = Sim.original(defModel,l,j);
      assert(old.phase>=0 && old.phase<2*Math.PI);
      assert.equal(old.phase,plate.phase[j]);
      assert.equal(old.mask,plate.mask[j]);
    }
  }
  assert.deepEqual(run.out,Sim.slice(run.layers[n-1],25,60));
  const gaps=Array.from({length:n+1},(_,j)=>17+3*j);
  const bypass=Sim.calc(item,defModel,{count:n,enabled:Array(n).fill(false),gaps,frequency:48});
  let field=bypass.input;
  for (let j=0;j<=n;++j) {
    field=Sim.slice(field,gaps[j],48);
    const actual=(j===n ? bypass.out : bypass.layers[j]);
    assert(maxDiff(field.re,actual.re)<1e-13 && maxDiff(field.im,actual.im)<1e-13);
  }
}
const edited8 = Sim.calc(item,defModel,{count:8,edits:{'7:399':{phase:1.1,mask:1}}});
const extra = edited8.layers[7];
assert(extra.mask[399] === 1 && Math.abs(extra.phase[399]-1.1)<1e-12 && extra.trans[399]<.95);
assert.deepEqual(Sim.original(defModel,7,399),{phase:0,mask:0});
assert.deepEqual(Sim.calc(item,defModel,{count:2,gap:32,gaps:[null,13]}).out,
  Sim.calc(item,defModel,{count:2,gaps:[32,13,32]}).out);
const src = { re:new Float64Array(400), im:new Float64Array(400) };
src.re[271] = 1;
for(const [d,f] of [[2.5,60],[13,55],[25,60],[27.5,10],[60,65]]) {
  const wave = Sim.slice(src,d,f);
  for (let i=0;i<400;++i) {
    const r = Math.hypot(d,2.5*(i%20-11),2.5*(Math.floor(i/20)-13));
    const kr = 2*Math.PI*r*f/299.792458, coef = 6.25*d/(2*Math.PI*r**3);
    assert(Math.abs(wave.re[i]-coef*(Math.cos(kr)+kr*Math.sin(kr))) < 1e-13);
    assert(Math.abs(wave.im[i]-coef*(Math.sin(kr)-kr*Math.cos(kr))) < 1e-13);
  }
}
assert.equal(item.id,1756)
assert.deepEqual(baseline.power.map(p=>(p*100).toFixed(3)),['0.333','1.649'])
const rock=DB.items.find(it=>it.id===139&&it.split==='fresh')
assert(rock.rough>=.3)
const miss=Sim.calc(rock)
assert(miss.power[0]>miss.power[1]&&miss.rough<.3&&miss.angle<5)
assert.deepEqual(Sim.calc(item,defModel,{boost:false}).input,linearGain(1).input)
assert.deepEqual(Sim.calc(item,'linear_11',{boost:true}).input,baseline.input)
assert.notDeepEqual(baseline.input,linearGain(1).input)
console.log('PASS 47 · wave lab',count,'model/example pairs. Max errors',maxAngle,maxRough,maxPower)
