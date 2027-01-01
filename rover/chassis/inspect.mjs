// Offline viewer. Coordinates in the GLB are metres, +Y up, -Z forward.
import {WebGLRenderer,Scene,OrthographicCamera,HemisphereLight,DirectionalLight,Vector3,EdgesGeometry,LineBasicMaterial,LineSegments} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const get=id=>document.getElementById(id)
async function show(){
 const host=get('scene'),renderer=new WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(window.devicePixelRatio)
 host.prepend(renderer.domElement)
 const world=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.001,10)
 const control=new OrbitControls(camera,renderer.domElement)
 control.enablePan=false
 control.minZoom=.5
 control.maxZoom=8
 const sky=new HemisphereLight(0xf6fcff,0xd9e1ed,1.55)
 const key=new DirectionalLight(0xfff6e4,2.25),rim=new DirectionalLight(0xe1f5ff,1.55)
 key.position.set(2,4,1);rim.position.set(-3,1,-2)
 world.add(sky,key,rim)
 const data=Uint8Array.from(atob(get('model').textContent),c=>c.charCodeAt(0))
 const gltf=await new GLTFLoader().parseAsync(data.buffer,'')
 world.add(gltf.scene)
 const parts=[]
 gltf.scene.traverse(o=>{
  if(!o.isMesh)return
  const name=o.userData.name||o.name
  if(name==='Deck'||name==='Base'){
   const outline=new LineBasicMaterial({color:0x334e5b,transparent:true,opacity:.55})
   o.add(new LineSegments(new EdgesGeometry(o.geometry,24),outline))
  }
  const layer=/^(Front|Rear)/.test(name)?0:/^(Base|Spacers|Bracket)/.test(name)?1:/^(Deck|Fasteners|Insulating)/.test(name)?2:3
  parts.push({o,layer,side:name.includes('right')?1:-1})
 })
 const layers=[...document.querySelectorAll('[data-layer]')]
 const render=()=>renderer.render(world,camera)
 const spread=()=>Number(get('spread').value)/100
 function size(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),aspect=w/h
  const m=(.157+.05*spread())/Math.min(aspect,1)
  renderer.setSize(w,h,false)
  Object.assign(camera,{left:-m*aspect,right:m*aspect,top:m,bottom:-m})
  camera.updateProjectionMatrix()
  render()
 }
 function arrange(){
  const t=spread(),visible=Object.fromEntries(layers.map(n=>[n.dataset.layer,n.checked]))
  const y=.052+.045*t
  camera.position.y+=y-control.target.y
  control.target.y=y
  for(const {o,layer,side} of parts){
   o.visible=visible[layer]
   o.position.set(layer?0:t*side*.018,t*[-.026,0,.056,.118][layer],0)
  }
  size()
 }
 function face(dir){
  camera.zoom=1
  camera.position.copy(control.target).add(new Vector3(...dir).normalize())
  camera.updateProjectionMatrix()
  control.update()
  render()
 }
 control.addEventListener('change',render)
 for(const n of layers)n.onchange=arrange
 get('spread').oninput=arrange
 get('top').onclick=()=>face([0,1,.0001])
 get('bottom').onclick=()=>face([0,-1,.0001])
 get('front').onclick=()=>face([0,0,-1])
 get('reset').onclick=()=>{
  layers.forEach(n=>n.checked=true)
  get('spread').value=0
  arrange()
  face([.69,.68,1])
 }
 get('reset').click()
 new ResizeObserver(size).observe(host)
 get('status').textContent='ドラッグで回転　／　ホイール・ピンチで拡大'
}
show().catch(e=>{
 get('status').textContent='3D表示を開始できません。PDFの1・3・4ページに組立図があります。'
 console.error(e)
})
