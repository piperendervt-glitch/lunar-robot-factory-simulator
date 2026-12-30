() => {
 // Used with monitor.js only. Do not count inactive declarations or a
 // texture just because a JS uniform carries it. Include array lengths.
 const programs = new Map(), materials = new Map(), hud = {}, labels = new WeakMap()
 const warnings = {}, warn = console.warn
 let count = 0, last = 0
 console.warn = function (...args) {
  if (String(args[0]).includes('texture units')) count++
  return warn.apply(this,args)
 }
 const context = CanvasRenderingContext2D.prototype
 for (const key of ['clearRect','fillText']) {
  const fn = context[key]
  context[key] = function (...args) {
   const canvas = this.canvas
   if ((canvas.width===1320 && canvas.height===140)||(canvas.width===1700 && canvas.height===150)) {
    if (key==='clearRect') labels.set(canvas,new Set())
    else labels.get(canvas)?.add(args[0])
   }
   return fn.apply(this,args)
  }
 }
 function inspect(gl,id,program) {
  const names = new Map(), shared = [], unknown = [], samplers = []
  for (const shader of gl.getAttachedShaders(program)) {
   const stage = gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment'
   const source = gl.getShaderSource(shader).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'')
   const declaration=/\buniform\s+(?:(?:highp|mediump|lowp)\s+)?[iu]?sampler\w+\s+([^;]+);/g
   const code=source.replace(declaration,'')
   for (const [,fields] of source.matchAll(declaration)) {
    for (const s of fields.split(',')) {
     const name = s.trim().match(/^\w+/)?.[0]
     if (!new RegExp('\\b'+name+'\\b').test(code)) continue
     if (!names.has(name)) names.set(name,new Set())
     names.get(name).add(stage)
    }
   }
  }
  const types = new Set(['SAMPLER_2D','SAMPLER_3D','SAMPLER_CUBE','SAMPLER_2D_ARRAY']
   .flatMap(k=>[k,'INT_'+k,'UNSIGNED_INT_'+k,k+'_SHADOW']).map(k=>gl[k]).filter(Boolean))
  let vertex=0,fragment=0,total=0
  for (let i=0,n=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i<n;i++) {
   const {type,name,size} = gl.getActiveUniform(program,i)
   if (!types.has(type)) continue
   const stages = names.get(name.split('[')[0])||new Set()
   if (!stages.size) unknown.push(name)
   if (stages.size>1) shared.push(name)
   if (stages.has('vertex')) vertex+=size
   if (stages.has('fragment')) fragment+=size
   total+=size
   const unit = gl.getUniform(program,gl.getUniformLocation(program,name))
   samplers.push({name,size,stages:[...stages],unit})
  }
  return {id,vertex,fragment,total,samplers,shared,unknown}
 }
 function branch(o) {
  const path=[]
  for (let p=o;p;p=p.parent) path.unshift(p.name||p.type)
  return path.join('/')
 }
 window.p6Units = {
  draw(renderer,m,o) {
   const q = renderer.properties.get(m).currentProgram
   if (!q?.program) return
   const phase = window.T.entered?window.phase:'entry'
   if (!programs.has(q.id)) programs.set(q.id,inspect(renderer.getContext(),q.id,q.program))
   const key = m.id+'-'+q.id
   if (!materials.has(key)) {
    const k = m.customProgramCacheKey()
    materials.set(key,{id:m.id,program:q.id,type:m.type,name:m.name,defines:Object.keys(m.defines||{}),
     room:m.userData?.room,cache:k?.length<=120?k:undefined,example:branch(o),phases:{},draws:0})
   }
   const row = materials.get(key)
   row.draws++
   row.phases[phase]=(row.phases[phase]||0)+1
   if (count>last) {
    const event = warnings[key]??={count:0,phase,path:branch(o),object:o.id,xyz:o.matrixWorld.elements.slice(12,15)}
    event.count+=count-last
    last=count
   }
   const c = m.map?.image
   if (labels.has(c) && m.opacity>.01 && o.geometry.drawRange.count) {
    const page = hud[phase]??={}
    page[c.width]=[...labels.get(c)]
   }
  },
  result() {
   const gl = S.gl
   const limits = {vertex:gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
    fragment:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),combined:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)}
   // Include programs compiled in advance even if no draw needed them.
   for (const q of T.view.renderer.info.programs) {
    if (q.program&&!programs.has(q.id)) programs.set(q.id,inspect(gl,q.id,q.program))
   }
   return {limits,warnings:count,offenders:warnings,hud,programs:[...programs.values()],materials:[...materials.values()]}
  }
 }
}
