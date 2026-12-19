import assert from 'node:assert/strict'
import { inputGate } from './input-gate.mjs'

const log = []
const started = Promise.withResolvers()
const drain = Promise.withResolvers()
const gate = inputGate(async (role, event, signal) => {
  log.push([role, event])
  if (event === 'slow') {
    started.resolve(signal)
    await drain.promise
    signal.throwIfAborted()
  }
  if (event === 'fault') throw Error('sink failed')
})
assert.equal(gate.owner, 'locked')
const agent = await gate.resume()
const slow = agent('slow')
const queued = agent('queued')
const signal = await started.promise
const pending = gate.takeover()
assert.equal(signal.aborted, true)
await Promise.resolve()
assert.equal(gate.owner, 'locked')
drain.resolve()
const human = await pending
assert.equal(await slow, false)
assert.equal(await queued, false)
assert.equal(await agent('stale'), false)
assert.equal(await human('click'), true)
await gate.disconnect()
assert.equal(await human('late'), false)
assert.equal(gate.owner, 'locked')
assert.deepEqual(log, [['agent','slow'], ['human','click']])
const race = gate.resume()
await gate.disconnect()
assert.equal(await race, null)
const fresh = await gate.resume()
assert.equal(await agent('replay'), false)
assert.equal(await fresh('key'), true)
const failure = fresh('fault')
const next = fresh('blocked')
await assert.rejects(failure, /sink failed/)
assert.equal(await next, false)
assert.equal(gate.owner, 'locked')
console.log('Input gate tests passed')
