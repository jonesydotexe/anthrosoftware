// Node 22+, stdio only. Default simulation. --observe reads Podman.
// --control enables changes. Stop requires the ID returned by status.
// Run node workstations/mcp.mjs --test for the offline regression suite.
import { createInterface } from 'node:readline'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const mode = process.argv.length===2 ? '--simulate' : process.argv[2]
if (process.argv.length > 3 || !['--simulate','--observe','--control','--test'].includes(mode)) process.exit(2)
const fake = ['--simulate','--test'].includes(mode)
if (!fake && (process.platform !== 'linux' || process.getuid() === 0)) throw Error('Use a non-root Linux login')
const script = fileURLToPath(new URL('./desktop.sh', import.meta.url))
const states = new Map()
let sequence = 0
const methods = {
  status: 'Inspect one slot and return its container ID.',
  start: 'Start a fresh offline desktop. Browser readiness is separate.',
  pause: 'Freeze the entire desktop, including remote viewing.',
  resume: 'Unfreeze a paused desktop.',
  stop: 'Permanently discard this session. Require user approval and current ID.'
}
const tools = Object.entries(methods).filter(([k]) => mode !== '--observe' || k === 'status')
  .map(([k,description]) => ({
    name:'desktop_'+k, description:mode+' '+description,
    inputSchema:{type:'object',additionalProperties:false,
      properties:{slot:{type:'integer',minimum:1,maximum:4},
        ...(k==='stop'?{id:{type:'string',pattern:'^[0-9a-f]{64}$'}}:{})},
      required:k==='stop'?['slot','id']:['slot']},
    annotations:{readOnlyHint:k==='status',destructiveHint:k==='stop',openWorldHint:false}
  }))
function run(bin,args) {
  return execFileSync(bin,args,{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']}).trim()
}
const pod = (...args) => run('/usr/bin/podman',args)
function inspect(slot) {
  const empty = {state:'absent'}
  if (fake) return states.get(slot) ?? empty
  const name = 'cw-desktop-'+slot
  try { pod('container','exists',name) }
  catch(e) { if(e.status===1) return empty; throw e }
  const [c] = JSON.parse(pod('container','inspect',name))
  if(c.Config.Image !== 'localhost/commonworks-desktop:dev' ||
     !/^[a-f0-9]{64}$/.test(c.Id) || c.Name.replace(/^\//,'')!==name) throw Error()
  return {state:c.State.Paused?'paused':c.State.Status,id:c.Id}
}
function action(op,{slot,id}) {
  const current=inspect(slot)
  const {state}=current
  if(op==='status') return current
  if(op==='start' && state==='absent') {
    if(fake) states.set(slot,{state:'running',id:String(++sequence).padStart(64,'0')})
    else run('/bin/sh',[script,'start',String(slot)])
  } else if((op==='pause' && state==='running') || (op==='resume' && state==='paused')) {
    if(fake) current.state=op==='pause'?'paused':'running'
    else pod(op==='pause'?'pause':'unpause',current.id)
  } else if(op==='stop' && current.id && current.id===id) {
    if(fake) states.delete(slot)
    else pod('rm','-f',id)
  } else throw Error()
  return inspect(slot)
}
let phase=0
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
function handle(m) {
  const error=(code,message)=>({error:{code,message}})
  if(!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string' ||
     ('id' in m && typeof m.id!=='string' && !Number.isSafeInteger(m.id)))
    return {jsonrpc:'2.0',id:null,...error(-32600,'Invalid request')}
  if(!('id' in m)) {
    if(m.method==='notifications/initialized' && phase===1) phase=2
    return
  }
  const reply=body=>({jsonrpc:'2.0',id:m.id,...body})
  const ok=result=>reply({result})
  const invalid=()=>reply(error(-32602,'Invalid parameters'))
  if(m.method==='ping') return ok({})
  const p=m.params
  if(m.method==='initialize' && phase===0) {
    if(typeof p?.protocolVersion!=='string'||!object(p.capabilities)||!object(p.clientInfo)) return invalid()
    phase=1
    return ok({protocolVersion:'2025-11-25',capabilities:{tools:{}},
      serverInfo:{name:'commonworks-desktops',version:'0.1.0'}})
  }
  if(phase!==2) return reply(error(-32002,'Not initialized'))
  if(m.method==='tools/list') return ok({tools})
  if(m.method!=='tools/call') return reply(error(-32601,'Unknown method'))
  const tool=tools.find(t=>t.name===p?.name)
  const a=p?.arguments
  if(!tool||!object(a)||![1,2,3,4].includes(a.slot)||
    Object.keys(a).some(k=>!tool.inputSchema.required.includes(k))||
    (tool.name==='desktop_stop' && (typeof a.id!=='string'||!/^[0-9a-f]{64}$/.test(a.id)))) return invalid()
  try {
    const data={mode,slot:a.slot,...action(tool.name.slice(8),a)}
    return ok({content:[{type:'text',text:JSON.stringify(data)}]})
  } catch {
    return ok({isError:true,content:[{type:'text',text:'Operation failed. Check status, ID and local Podman configuration before retrying.'}]})
  }
}
if(mode==='--test') {
  const {default:assert}=await import('node:assert/strict')
  const request=(method,params)=>handle({jsonrpc:'2.0',id:1,method,params})
  const call=(name,slot,extra={})=>request('tools/call',{name:'desktop_'+name,arguments:{slot,...extra}})
  const read=r=>JSON.parse(r.result.content[0].text)
  assert.equal(request('tools/list').error.code,-32002)
  request('initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'test',version:'1'},capabilities:{}})
  handle({jsonrpc:'2.0',method:'notifications/initialized'})
  assert.equal(request('tools/list').result.tools.length,5)
  for(const slot of [0,5,'1',1.5]) assert.ok(call('start',slot).error)
  assert.ok(call('start',1,{command:'x'}).error)
  assert.ok(call('shell',1).error)
  for(const slot of [1,2,3,4]) assert.equal(read(call('start',slot)).state,'running')
  assert.ok(call('start',1).result.isError)
  const {id}=read(call('status',1))
  assert.equal(read(call('pause',1)).state,'paused')
  assert.equal(read(call('status',2)).state,'running')
  assert.equal(read(call('resume',1)).state,'running')
  assert.ok(call('stop',1).error)
  assert.equal(read(call('stop',1,{id})).state,'absent')
  call('start',1)
  assert.ok(call('stop',1,{id}).result.isError)
  console.log('PASS simulated lifecycle, isolation, validation and stale IDs')
} else {
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
    let response
    try { response=handle(JSON.parse(line)) }
    catch { response={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}} }
    if(response) console.log(JSON.stringify(response))
  }
}
