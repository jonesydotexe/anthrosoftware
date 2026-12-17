// Phase 06A executable policy. Inputs must come from trusted server adapters.
// No HTTP routes, session authentication or browser controls are provided.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const validSlot=n=>Number.isInteger(n)&&n>=1&&n<=4
const states=new Set(['running','paused','exited','absent'])
const validTime=n=>Number.isSafeInteger(n)&&n>0

export function snapshot(grant, sample, now=Date.now()){
  if(!validTime(now)||!grant||grant.role!=='observer'||grant.active!==true||
     typeof grant.tenant!=='string'||!/^[a-z0-9-]{1,40}$/.test(grant.tenant)||
     typeof grant.subject!=='string'||!grant.subject.trim()||
     !validSlot(grant.slot)||!validTime(grant.expires)||grant.expires<=now||
     !sample||sample.tenant!==grant.tenant||sample.slot!==grant.slot)
    throw Error('Denied')
  const slot=grant.slot
  if(!validTime(sample.at)||sample.at>now||now-sample.at>=15000||
     !states.has(sample.state)) return {slot,state:'unknown'}
  return {slot,state:sample.state,at:sample.at}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const now=20000
  const grant={tenant:'demo',subject:'alex',role:'observer',slot:1,active:true,expires:now+1}
  const row={tenant:'demo',slot:1,state:'running',at:now,id:'secret',task:'private',logs:['private']}
  assert.deepEqual(snapshot(grant,row,now),{slot:1,state:'running',at:now})
  for(const patch of [{active:false},{tenant:''},{role:'operator'},{subject:''},{expires:now},{slot:0},{slot:'1'}])
    assert.throws(()=>snapshot({...grant,...patch},row,now),/Denied/)
  for(const patch of [{tenant:'other'},{slot:2},{slot:null}])
    assert.throws(()=>snapshot(grant,{...row,...patch},now),/Denied/)
  for(const patch of [{at:5000},{at:now+1},{at:NaN},{state:'unexpected'}])
    assert.deepEqual(snapshot(grant,{...row,...patch},now),{slot:1,state:'unknown'})
  assert.equal(snapshot(grant,{...row,at:5001},now).state,'running')
  assert.throws(()=>snapshot(grant,row,now+1),/Denied/)
  console.log('PASS snapshot allowlist, scope, expiry, revocation and freshness')
}
