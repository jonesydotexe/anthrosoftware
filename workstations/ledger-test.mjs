import {ledger,plan} from './ledger.mjs'
import assert from 'node:assert/strict'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
let now=Date.UTC(2026,11,10)
if(!isMainThread){
  const {path,slot,gate}=workerData
  const l=ledger(path,()=>now)
  const a=new Int32Array(gate)
  parentPort.postMessage('ready')
  Atomics.wait(a,0,0,5000)
  try {l.reserve('race'+slot,slot,100);parentPort.postMessage(slot)}
  catch(e){assert.equal(e.message,'budget unavailable');parentPort.postMessage(0)}
  finally{l.close()}
}else{
  const dir=mkdtempSync(join(tmpdir(),'cw-'))
  const path=join(dir,'test.db')
  let l=ledger(path,()=>now)
  assert.equal(l.status().available,3000)
  for(const price of [0,-1,1.2,NaN,Infinity,undefined]) assert.throws(()=>l.reserve('bad',1,price))
  assert.throws(()=>l.reserve('bad',5,1))
  for(let i=1;i<=4;i++) l.reserve('slot'+i,i,1)
  assert.throws(()=>l.reserve('busy',1,1),/busy/)
  for(let i=1;i<=4;i++) l.settle('slot'+i,0)
  let calls=0
  const send=async()=>{calls++;return {actual:2900,value:'ok'}}
  assert.equal(await l.dispatch('seed',1,2999,send),'ok')
  await assert.rejects(l.dispatch('seed',1,1,send))
  await assert.rejects(l.dispatch('over',1,101,send))
  assert.equal(calls,1)
  const gate=new SharedArrayBuffer(4)
  let ready=0
  const results=await Promise.all([1,2].map(slot=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{path,slot,gate}})
    w.on('error',reject)
    let result
    w.on('message',v=>{
      if(v!=='ready') result=v
      else if(++ready===2){const a=new Int32Array(gate);Atomics.store(a,0,1);Atomics.notify(a,0)}
    })
    w.on('exit',code=>code?reject(Error('worker failed')):resolve(result))
  })))
  assert.equal(results.filter(Boolean).length,1)
  assert.equal(l.status().available,0)
  l.close();l=ledger(path,()=>now)
  assert.equal(l.status().used,3000)
  now+=plan.timeout
  assert.ok(l.status().blocked)
  now=Date.UTC(2027,0,1)
  assert.ok(l.status().blocked)
  l.settle('race'+results.find(Boolean),100)
  assert.equal(l.status().available,3000)
  await assert.rejects(l.dispatch('failure',1,50,async()=>{throw Error('offline')}))
  assert.throws(()=>l.reserve('later',2,1))
  l.settle('failure',0)
  l.reserve('unclear',1,10)
  assert.equal(l.settle('unclear',11),false)
  assert.ok(l.status().blocked)
  l.close();unlinkSync(path);rmdirSync(dir)
  console.log('PASS limits, duplicate jobs, concurrent last pound, restart, expiry, rollover and billing uncertainty')
}
