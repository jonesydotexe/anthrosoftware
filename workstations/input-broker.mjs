import { inputGate } from './input-gate.mjs'

// Trusted host only. One instance per immutable desktop generation.
// Only hand the agent the send function returned by an operator's resume.
export function inputBroker(sink) {
  const gate = inputGate(sink)
  let connected = false, retired = false, pending = 0

  function connect() {
    if (connected || retired) return null
    connected = true
    let closed = false, changing = false
    async function change(human) {
      if (closed || retired || (!human && changing)) return null
      const token = {}
      changing = token
      const send = await (human ? gate.takeover() : gate.resume())
      if (changing !== token || closed || retired) return null
      changing = false
      if (!send) return null
      let expected = 1
      return async (sequence, action, x, y) => {
        if (closed || retired || gate.owner !== (human ? 'human' : 'agent') ||
            !Number.isSafeInteger(sequence) || sequence !== expected ||
            pending >= 32) return false
        const click = action === 'click'
        if (click ? !(Number.isInteger(x) && x >= 0 && x < 1280 &&
                       Number.isInteger(y) && y >= 0 && y < 720)
                  : !(['Tab','Enter','Escape'].includes(action) &&
                      x === undefined && y === undefined)) return false
        expected++
        pending++
        try { return await send(Object.freeze(click ? {action,x,y} : {action})) }
        finally { pending-- }
      }
    }
    return Object.freeze({
      takeover: () => change(true),
      resume: () => change(false),
      disconnect() {
        if (closed) return
        closed = true
        connected = false
        return gate.disconnect()
      }
    })
  }
  return Object.freeze({
    connect,
    get owner() { return gate.owner },
    retire() { retired = true; return gate.disconnect() }
  })
}
