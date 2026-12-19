// Node 22+, stdio only. Default simulation. --observe reads Podman.
// One trusted launcher and dedicated Unix account per tenant. No network listener.
// node workstations/mcp.mjs --observe 1   (or --control 1), one hour per launch.
// Pause/resume/stop require current ID. Each live stop also requires a private
// controlling terminal. Headless and ordinary simulation stops fail closed.
// Direct shell/Podman/viewer access remains outside this MCP boundary.
// Run node workstations/mcp.mjs --test for the offline regression suite.
import * as fs from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const mode = process.argv.length===2 ? '--simulate' : process.argv[2]
if (!['--simulate','--observe','--control','--test'].includes(mode)) process.exit(2)
const fake = ['--simulate','--test'].includes(mode)
if (!fake && (process.platform !== 'linux' || process.getuid() === 0)) throw Error('Use a non-root Linux login')
const boundSlot = process.argv[3]
if (fake ? process.argv.length>3 : process.argv.length!==4 || !/^[1-4]$/.test(boundSlot)) process.exit(2)
const scope = Object.freeze({
  uid:fake?'simulation':process.getuid(), role:mode==='--observe'?'observer':'operator',
  slot:fake?null:Number(boundSlot), until:performance.now()+3600000
})
// Only allow trusted launcher metadata and server-derived identifiers.
const tenant=fake?'simulation':process.env.CW_TENANT
if(!tenant || !/^[a-z0-9-]{1,40}$/.test(tenant)) throw Error('Set CW_TENANT to the dedicated account alias')
const digest=id=>id?createHash('sha256').update(id).digest('hex'):null
function journal(dir) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const privatePath=s=>process.platform!=='linux'||(s.uid===process.getuid() && !(s.mode&0o077))
  const parent=fs.lstatSync(dir)
  if(!parent.isDirectory()||!privatePath(parent)) throw Error('Unsafe audit directory')
  const c=fs.constants
  const path=join(dir,'events.jsonl')
  return event=>{
    const fd=fs.openSync(path,c.O_APPEND|c.O_CREAT|c.O_WRONLY|c.O_NOFOLLOW|c.O_NONBLOCK,0o600)
    try {
      const stat=fs.fstatSync(fd)
      if(!stat.isFile()||stat.nlink!==1||!privatePath(stat)) throw Error()
      const line=Buffer.from(JSON.stringify(event)+'\n')
      if(fs.writeSync(fd,line)!==line.length) throw Error()
      fs.fsyncSync(fd)
    } finally { fs.closeSync(fd) }
  }
}
const records=[]
let sink=fake?(event=>{if(mode==='--test') records.push(event)}):journal(join(homedir(),'.cw-audit'))
let fault=false
function record(ctx,outcome) {
  if(fault) throw Error()
  try { sink({...ctx,outcome,time:new Date().toISOString()}) }
  catch { fault=true; throw Error() }
}
function allowed(s,op,slot,now=performance.now()) {
  return now<s.until && (s.slot===null || s.slot===slot) &&
    (s.role==='operator' || (s.role==='observer' && op==='status'))
}
function terminal(question) {
  execFileSync('/bin/bash',['--noprofile','--norc','-c',`
    exec </dev/tty >/dev/tty 2>/dev/tty || exit 1
    printf '\\n%s\\n> ' "$1"
    IFS= read -r -t 30 answer && [[ "$answer" == "$2" ]]
  `,'confirm',question.prompt,question.code],{
    timeout:32000,env:{PATH:'/usr/bin:/bin'},stdio:'ignore'
  })
  return question.code
}
function confirmStop(s,slot,id,ask) {
  const deadline=Math.min(performance.now()+30000,s.until)
  const code=randomBytes(8).toString('hex')
  const prompt='DELETE all session data for UID '+s.uid+', slot '+slot+', ID '+id+
    '. Type '+code+' within 30 seconds to confirm. Enter cancels.'
  const answer=ask({prompt,code})
  if(answer!==code || performance.now()>=deadline) throw Error()
}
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
        ...(['pause','resume','stop'].includes(k)?{id:{type:'string',pattern:'^[0-9a-f]{64}$'}}:{})},
      required:['pause','resume','stop'].includes(k)?['slot','id']:['slot']},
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
let ask = fake ? ()=>null : terminal
function checkMemory(info) {
  const kb=Number(/^MemAvailable:\s+(\d+)\s+kB$/m.exec(info)?.[1])
  if(!Number.isSafeInteger(kb)||kb*1024<4500000000) throw Error('Insufficient available memory')
}
function action(op,{slot,id},ctx) {
  function dispatch() {
    if(!allowed(scope,op,slot)) throw Error()
    record(ctx,'dispatch')
    ctx.dispatched=true
  }
  if(!allowed(scope,op,slot)) throw Error()
  ctx.reading=true
  const current=inspect(slot)
  delete ctx.reading
  ctx.session=digest(current.id)
  const {state}=current
  if(!allowed(scope,op,slot) || (id!==undefined && current.id!==id)) throw Error()
  if(op==='status') return current
  if(op==='start' && state==='absent') {
    if(!fake) checkMemory(fs.readFileSync('/proc/meminfo','utf8'))
    dispatch()
    if(fake) states.set(slot,{state:'running',id:String(++sequence).padStart(64,'0')})
    else run('/bin/sh',[script,'start',String(slot)])
  } else if((op==='pause' && state==='running') || (op==='resume' && state==='paused')) {
    dispatch()
    if(fake) current.state=op==='pause'?'paused':'running'
    else pod(op==='pause'?'pause':'unpause',current.id)
  } else if(op==='stop' && current.id && current.id===id) {
    confirmStop(scope,slot,id,ask)
    ctx.approval=randomUUID()
    dispatch()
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
      serverInfo:{name:'commonworks-desktops',version:'0.4.0'}})
  }
  if(phase!==2) return reply(error(-32002,'Not initialized'))
  if(m.method==='tools/list') return ok({tools})
  if(m.method!=='tools/call') return reply(error(-32601,'Unknown method'))
  const tool=tools.find(t=>t.name===p?.name)
  const a=p?.arguments
  const ctx={request:randomUUID(),tenant,actor:scope.uid,role:scope.role,
    slot:[1,2,3,4].includes(a?.slot)?a.slot:null,action:tool?.name??'unknown',
    session:null,approval:null}
  const failed=()=>ok({isError:true,content:[{type:'text',text:fault?
    'Audit unavailable. Halt operations and reconcile state before restarting.':
    'Denied or incomplete. Check current state before retrying.'}]})
  try {
    if(!tool||!object(a)||!ctx.slot||
      Object.keys(a).some(k=>!tool.inputSchema.required.includes(k))||
      (tool.inputSchema.required.includes('id') && (typeof a.id!=='string'||!/^[0-9a-f]{64}$/.test(a.id)))) {
      record(ctx,'denied')
      return invalid()
    }
    record(ctx,'requested')
    const data={mode,slot:a.slot,...action(tool.name.slice(8),a,ctx)}
    ctx.session??=digest(data.id)
    record(ctx,'completed')
    return ok({content:[{type:'text',text:JSON.stringify(data)}]})
  } catch {
    try { record(ctx,ctx.dispatched||ctx.reading?'uncertain':'denied') } catch {}
    return failed()
  }
}
if(mode==='--test') {
  const {default:assert}=await import('node:assert/strict')
  const request=(method,params)=>handle({jsonrpc:'2.0',id:1,method,params})
  const call=(name,slot,extra={})=>request('tools/call',{name:'desktop_'+name,arguments:{slot,...extra}})
  const read=r=>JSON.parse(r.result.content[0].text)
  assert.throws(()=>checkMemory(''))
  assert.throws(()=>checkMemory('MemAvailable: 4394531 kB'))
  checkMemory('MemAvailable: 4394532 kB')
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
  const observer={role:'observer',slot:1,until:10}
  assert.ok(allowed(observer,'status',1,9))
  assert.ok(!allowed(observer,'status',2,9))
  assert.ok(!allowed(observer,'status',1,10))
  assert.ok(!allowed(observer,'start',1,9))
  assert.ok(call('start',1,{role:'operator'}).error)
  assert.ok(call('pause',1).error)
  assert.ok(call('pause',1,{id:read(call('status',2)).id}).result.isError)
  assert.equal(read(call('pause',1,{id})).state,'paused')
  assert.equal(read(call('status',2)).state,'running')
  assert.equal(read(call('resume',1,{id})).state,'running')
  assert.ok(call('stop',1).error)
  assert.ok(call('stop',1,{id}).result.isError)
  let previous
  ask=q=>{previous=q.code;return 'denied'}
  assert.ok(call('stop',1,{id}).result.isError)
  ask=()=>previous
  assert.ok(call('stop',1,{id}).result.isError)
  assert.equal(read(call('status',1)).state,'running')
  assert.throws(()=>confirmStop({...scope,until:0},1,id,q=>q.code))
  ask=q=>q.code
  assert.equal(read(call('stop',1,{id})).state,'absent')
  call('start',1)
  assert.ok(call('stop',1,{id}).result.isError)
  ask=()=>{throw Error()}
  assert.ok(call('stop',1,{id:read(call('status',1)).id}).result.isError)
  const secret='synthetic-secret-123'
  call(secret,2,{password:secret})
  assert.equal(records.at(-1).outcome,'denied')
  assert.ok(!JSON.stringify(records).includes(secret))
  assert.ok(!JSON.stringify(records).includes(id))
  const removed=records.find(e=>e.action==='desktop_stop' && e.outcome==='completed')
  assert.ok(removed.approval && removed.session===digest(id))
  assert.deepEqual(records.filter(e=>e.request===removed.request).map(e=>e.outcome),
    ['requested','dispatch','completed'])
  const dir=fs.mkdtempSync(join(tmpdir(),'cw-test-'))
  const path=join(dir,'events.jsonl')
  try {
    const write=journal(dir)
    write(removed)
    write(records.at(-1))
    assert.deepEqual(fs.readFileSync(path,'utf8').trim().split('\n').map(x=>JSON.parse(x)),[removed,records.at(-1)])
  } finally { if(fs.existsSync(path)) fs.unlinkSync(path); fs.rmdirSync(dir) }
  sink=e=>{if(e.outcome==='dispatch') throw Error()}
  assert.ok(call('pause',2,{id:states.get(2).id}).result.isError)
  assert.equal(states.get(2).state,'running')
  assert.ok(fault)
  fault=false
  sink=e=>{if(e.outcome==='completed') throw Error()}
  assert.ok(call('pause',2,{id:states.get(2).id}).result.isError)
  assert.equal(states.get(2).state,'paused')
  assert.ok(call('resume',2,{id:states.get(2).id}).result.isError)
  assert.equal(states.get(2).state,'paused')
  console.log('PASS JSONL round trip, redaction, approval correlation and audit failure handling')
  console.log('PASS scope, expiry, refusal, fresh confirmation and missing terminal')
  console.log('PASS simulated lifecycle, isolation, validation and stale IDs')
} else {
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
    let response
    try { response=handle(JSON.parse(line)) }
    catch { response={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}} }
    if(response) console.log(JSON.stringify(response))
  }
}
