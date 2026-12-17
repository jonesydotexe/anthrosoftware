// Node 24+. No paid requests. --live requires a disposable rootless Debian VM.
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash, randomUUID} from 'node:crypto'
import {execFileSync, spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {ledger,plan} from './ledger.mjs'

const self=fileURLToPath(import.meta.url)
const desktop=fileURLToPath(new URL('./desktop.sh',import.meta.url))
const hash=data=>createHash('sha256').update(data).digest('hex')
const epoch=Date.UTC(2026,11,16)
const mode=process.argv[2]
if(mode==='--interrupt'){
  const l=ledger(process.argv[3],()=>epoch)
  await l.dispatch('pending',1,80,async()=>{
    // Simulate an external receiver that accepted a request before the crash.
    fs.writeFileSync(process.argv[4],'accepted',{flag:'wx'})
    process.exit(73)
  })
}
assert.ok(!mode||mode==='--live','Expected --live or no arguments')
function restore(source,target,expected){
  const data=fs.readFileSync(source)
  assert.equal(hash(data),expected,'Corrupt export')
  fs.writeFileSync(target,data,{flag:'wx',mode:0o600})
  assert.equal(hash(fs.readFileSync(target)),expected)
}
const dir=fs.mkdtempSync(join(tmpdir(),'cw-recovery-'))
try {
  const db=join(dir,'ledger.db'),receipt=join(dir,'receipt')
  const crash=spawnSync(process.execPath,[self,'--interrupt',db,receipt],{timeout:10000})
  assert.equal(crash.status,73,crash.stderr?.toString())
  assert.equal(fs.readFileSync(receipt,'utf8'),'accepted')
  let now=epoch+1
  const l=ledger(db,()=>now)
  try {
    assert.equal(l.status().used,80)
    let sent=0
    const send=async()=>{sent++;return {actual:1}}
    await assert.rejects(l.dispatch('pending',2,1,send))
    await assert.rejects(l.dispatch('replacement',1,1,send))
    now+=plan.timeout
    assert.ok(l.status().blocked)
    await assert.rejects(l.dispatch('other',2,1,send))
    assert.equal(sent,0)
    assert.ok(l.settle('pending',64))
    assert.equal(l.status().available,2936)
    await assert.rejects(l.dispatch('pending',1,1,send))
    assert.equal(sent,0)
  } finally {l.close()}
  console.log('PASS process interruption, reservation recovery, duplicate suppression and reconciliation')
  const source=join(dir,'backup'),target=join(dir,'restored')
  const data=Buffer.from('synthetic export '+randomUUID()),expected=hash(data)
  fs.writeFileSync(source,data.subarray(0,8))
  assert.throws(()=>restore(source,target,expected),/Corrupt export/)
  assert.ok(!fs.existsSync(target))
  fs.writeFileSync(source,data)
  restore(source,target,expected)
  assert.throws(()=>restore(source,target,expected),{code:'EEXIST'})
  console.log('PASS local SHA-256 restore, corruption and overwrite rejection')
} finally {
  for(const file of fs.readdirSync(dir)) fs.unlinkSync(join(dir,file))
  fs.rmdirSync(dir)
}
if(!mode) console.log('SKIP Linux isolation. Use --live on a disposable host.')
else live()

function live(){
  assert.ok(process.platform==='linux' && process.getuid()!==0,'Requires non-root Linux')
  const run=(bin,...args)=>execFileSync(bin,args,{encoding:'utf8',timeout:45000}).trim()
  const pod=(...args)=>run('/usr/bin/podman',...args)
  assert.equal(pod('info','--format','{{.Host.Security.Rootless}}:{{.Host.CgroupsVersion}}'),'true:v2')
  const ids=[],prefix='cw-test-'+randomUUID()
  const inside=(cid,script,...args)=>pod('exec',cid,'sh','-ec',script,'sh',...args)
  const path='/tmp/cw-isolation-marker'
  try {
    for(const slot of ['1','2']){
      const words=run('/bin/sh',desktop,'plan',slot).split(/\s+/)
      assert.deepEqual(words.splice(0,2),['podman','run'])
      for(const flag of ['--network=none','--read-only','--ipc=private','--cap-drop=all','--user=1000:1000','--pull=never'])
        assert.ok(words.includes(flag),flag)
      const name=prefix+'-'+slot
      const args=words.map(x=>x.replaceAll('cw-desktop-'+slot,name))
      const cid=pod('run',...args)
      assert.match(cid,/^[a-f0-9]{64}$/)
      ids.push(cid)
      inside(cid,`test "$(id -u)" = 1000
        test "$(ls /sys/class/net)" = lo
        test "$(cat /sys/fs/cgroup/memory.max)" = 2000000000
        test "$(cat /sys/fs/cgroup/pids.max)" = 256
        test ! -e "$1"
        i=0
        until xdotool search --onlyvisible --name "^$MARKER " >/dev/null 2>&1; do
          i=$((i+1)); test "$i" -lt 30; sleep 1
        done`,path)
    }
    const marks=ids.map(()=>randomUUID())
    for(const [i,cid] of ids.entries()) inside(cid,'printf %s "$2" > "$1"',path,marks[i])
    const read=i=>inside(ids[i],'cat "$1"',path)
    for(const i of [0,1]) assert.equal(read(i),marks[i])
    pod('pause',ids[0])
    assert.equal(pod('inspect','--format','{{.State.Paused}}',ids[0]),'true')
    assert.equal(read(1),marks[1])
    pod('unpause',ids[0])
    assert.equal(hash(read(0)),hash(marks[0]))
    console.log('PASS live browser markers, private temporary files, resource checks and pause isolation')
  } finally {
    let failures=0
    for(const id of ids) try{pod('rm','-f',id)}catch{console.error('Check test container',id);failures++}
    assert.equal(failures,0,'Incomplete cleanup')
  }
}
