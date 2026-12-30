import assert from 'node:assert/strict'
import * as T from 'three'
import {debugKeyboard,debugLabels,debugType} from '../src/debug-keyboard.mjs'

let input={text:'',cursor:0}
function type(action,text){input=debugType(input,action,text)}
type('insert','はつ。')
type('left');type('small');type('left');type('voice')
assert.deepEqual(input,{text:'ばっ。',cursor:1})
type('half');type('insert','きや');type('small');type('right');type('back')
assert.deepEqual(input,{text:'ぱきゃ。',cursor:3})
type('insert','\nウ');type('voice')
assert.equal(input.text,'ぱきゃ\nヴ。')
type('insert','🛰');type('back')
assert.equal(input.text,'ぱきゃ\nヴ。')
type('clear');type('back');type('voice');type('left');type('right')
assert.deepEqual(input,{text:'',cursor:0})
type('insert','ア');type('small')
assert.equal(input.text,'ァ')
type('small')
assert.equal(input.text,'ア')

// Check the apparent size at each eye, even for keys far from the centre.
// The browser test checks the actual glyphs rendered in these type sizes.
const boxes=[],labels=[]
function angles(board,eye,head){
 const {width,height}=board.geometry.parameters
 for(const dx of [-.032,.032]){
  const from=eye.clone().add(new T.Vector3(dx,0,0).applyQuaternion(head))
  const point=(x,y)=>board.localToWorld(new T.Vector3(x/1000-width/2,height/2-y/1000,0)).sub(from)
  const rad=Math.PI/180
  for(const [x,y,w,h] of boxes){
   const p=point(x,y)
   assert.ok(p.angleTo(point(x+w,y))>=2*rad)
   assert.ok(p.angleTo(point(x,y+h))>=2*rad)
  }
  for(const [x,y,size] of labels)assert.ok(point(x,y-size/2).angleTo(point(x,y+size/2))>=rad)
 }
}

// Aim real three.js rays at the centres of the displayed keys, from either
// hand. Only the drawing context is a stub.
function check(ja){
 const scene=new T.Scene(),eye=new T.Vector3(3,-1,1.4)
 const head=new T.Quaternion().setFromEuler(new T.Euler(1.32,0,-1.05,'ZXY'))
 const tag={id:1,target:{name:{ja:'ローバー 1',en:'Rover 1'}},text:'',category:'other',priority:'normal',status:'open',note:''}
 let saved,deleted,edits=0,cancels=0,pulses=0
 const place={name:ja?'発着場':'Spaceport'}
 let destination
 const keyboard=debugKeyboard(scene,{ja,
  sameWorld:t=>t.id===1,places:()=>[place],
  warpTag(t){destination=t;keyboard.close()},
  visit(p){destination=p;keyboard.close()},
  save(t){saved=t;keyboard.close()},
  cancel(){cancels++;keyboard.close()},
  remove(t){deleted=t;keyboard.close()},
  edit(t){edits++;keyboard.open(t,false)}
 })
 const press=(key,side='right',pressed=true)=>{
  keyboard.place(eye,head)
  const centre=keyboard.qa()[key]
  assert.ok(centre,'visible key '+key)
  const hand=eye.clone().add(new T.Vector3(side==='left'?-.28:.28,-.35,-.31).applyQuaternion(head))
  const direction=new T.Vector3(...centre).sub(hand).normalize()
  const pad=side==='left'?{hapticActuators:[{pulse(){pulses++}}]}:{vibrationActuator:{playEffect(){pulses++}}}
  const hit=keyboard.point(side,new T.Ray(hand,direction),pressed,pad)
  assert.ok(hit.distanceTo(new T.Vector3(...centre))<1e-6)
 }
 boxes.length=labels.length=0
 keyboard.open(tag,true)
 assert.equal(keyboard.visible,true)
 keyboard.place(eye,head)
 angles(scene.children[0],eye,head)
 assert.equal(keyboard.point('left',new T.Ray(eye,new T.Vector3(0,0,1).applyQuaternion(head)),true),null)
 assert.ok(debugLabels(ja).phrases.every(s=>s in keyboard.qa()))
 if(ja){
  press('カタカナ','left')
  press('ロ','right',false)
  press('ロ')
  assert.equal(pulses,2)
  press('ー');press('ハ');press('゛')
  const centre=new T.Vector3(...keyboard.qa()['ー'])
  const delta=new T.Vector3(-.05,.03,.04)
  const next=eye.clone().add(delta)
  keyboard.place(next,head)
  assert.deepEqual(keyboard.qa()['ー'],centre.toArray(),'normal head movement leaves the board in place')
  keyboard.recenter(eye,next)
  eye.copy(next)
  assert.ok(centre.add(delta).distanceTo(new T.Vector3(...keyboard.qa()['ー']))<1e-9)
  press('ー')
  press('ひらがな');press('か');press('゛')
  for(const ch of 'ういている')press(ch,'left')
  press('改行');press('動きが変')
  assert.equal(keyboard.draft.text,'ローバーがういている\n動きが変')
  press('急ぎ');press('動き')
  press('やめる')
  assert.deepEqual(Object.keys(keyboard.qa()),['編集を続ける','取り消す'])
  press('編集を続ける')
  press('保存')
  assert.equal(saved.text,'ローバーがういている\n動きが変')
  assert.equal(saved.category,'motion')
  assert.equal(saved.priority,'urgent')
  assert.equal(tag.text,'')
  assert.equal(keyboard.visible,false)
  assert.equal(keyboard.draft,null)
  keyboard.list([saved])
  assert.equal(keyboard.draft,null)
  press('#1')
  assert.equal(edits,1)
  press('未対応');press('覚え書き');press('ローバー 1');press('保存')
  assert.equal(saved.note,'ローバー 1')
  assert.equal(saved.status,'done')
  keyboard.list([saved]);press('未対応')
  assert.ok(!('#1' in keyboard.qa()))
  press('全部');press('#1')
  press('削除');press('削除する')
  assert.equal(deleted,saved)
  keyboard.open(tag,true);press('見た目');press('保存')
  assert.equal(saved.text,'')
  assert.equal(saved.category,'appearance')
  keyboard.open(tag,true);press('あ');press('やめる');press('取り消す')
  keyboard.open(tag,true);press('やめる')
  assert.equal(cancels,2)
 }else{
  assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(JSON.stringify(keyboard.qa())))
  press('ABC');press('A');press('abc');press('b')
  press('Space');press('3');press('←');press('1');press('→');press('Erase')
  press('Enter');press('Rover 1');press('Space');press('Floating')
  press('Save')
  assert.equal(saved.text,'Ab 1\nRover 1 Floating')
 }
 boxes.length=labels.length=0
 keyboard.list([tag,{...tag,id:2}])
 keyboard.place(eye,head)
 angles(scene.children[0],eye,head)
 assert.ok('#2' in keyboard.qa()&&!('warp#2' in keyboard.qa()))
 press('warp#1','left')
 assert.equal(destination,tag)
 keyboard.list([])
 press(ja?'場所':'Places')
 press(place.name)
 assert.equal(destination,place)
 keyboard.message(ja?'PC に保存しました':'Saved to PC')
 keyboard.place(eye,head)
 assert.equal(scene.children.filter(o=>o.visible).length,1)
 keyboard.dispose()
 assert.equal(scene.children.length,0)
}
const old=globalThis.document
try{
 const ctx={scale(){},fillRect(){},beginPath(){},stroke(){},fill(){},measureText:()=>({width:36}),
  fillText(text,x,y){labels.push([x,y,Number(this.font.match(/(\d+)px/)[1])])},
  roundRect(x,y,w,h){boxes.push([x,y,w,h])}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 check(true)
 check(false)
}finally{
 if(old===undefined)delete globalThis.document
 else globalThis.document=old
}
console.log('PASS 66 · VR keyboard, kana, two pointers, haptics, edit, list and deletion')
