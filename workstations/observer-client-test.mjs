// Isolated client logic only. No browser, certificate or service required.
import assert from 'node:assert/strict'
import {client} from './observer.mjs'
const elements={form:{querySelector:s=>elements[s]},input:{},p:{},'#out':{}}
const events={},timers=new Map()
let count=0,ms=15000,code=200
const schedule=(fn,delay)=>{timers.set(++count,{fn,delay});return count}
async function fire(predicate){
  const [key,timer]=[...timers].find(([,t])=>predicate(t.delay))
  timers.delete(key)
  await timer.fn()
}
const fixture=async()=>new Response(JSON.stringify({slot:1,state:'running',at:Date.now()}),
  {status:code,headers:{'X-Remaining-Ms':String(ms)}})
const mount=new Function('document','window','fetch','setTimeout','clearTimeout','('+client.toString()+')()')
mount({querySelector:s=>elements[s]},{addEventListener:(k,v)=>events[k]=v},fixture,schedule,id=>timers.delete(id))
events.pageshow()
await new Promise(resolve=>setImmediate(resolve))
assert.match(elements.p.textContent,/WS-01/)
await fire(delay=>delay>5000)
assert.equal(elements.p.textContent,'Unknown')
ms=0
await fire(delay=>delay===5000)
assert.equal(elements.p.textContent,'Unknown')
ms=15000
await fire(delay=>delay===5000)
assert.match(elements.p.textContent,/running/)
code=401
await fire(delay=>delay===5000)
assert.equal(elements.form.hidden,false)
assert.equal(elements['#out'].hidden,true)
assert.equal(timers.size,0)
console.log('PASS client expiry, stale polling, recovery and access loss')
