// Phase 08. Keep this controller in the trusted broker, one per desktop.
// Give writers only their send function. A sink must settle only after
// input has stopped, including on abort. Already delivered events persist.
export function inputGate(sink) {
  let epoch = 0, owner = 'locked', active
  let tail = Promise.resolve()

  function revoke() {
    owner = 'locked'
    const id = ++epoch
    active?.abort()
    return id
  }

  async function grant(role) {
    const id = revoke()
    await tail
    if (id !== epoch) return null
    owner = role
    return event => {
      if (id !== epoch) return Promise.resolve(false)
      const job = tail.then(async () => {
        if (id !== epoch) return false
        active = new AbortController()
        try {
          await sink(role, event, active.signal)
          return id === epoch
        } catch (error) {
          if (active.signal.aborted && error?.name === 'AbortError') return false
          revoke()
          throw error
        } finally {
          active = undefined
        }
      })
      tail = job.catch(() => {})
      return job
    }
  }

  return Object.freeze({
    get owner() { return owner },
    takeover: () => grant('human'),
    resume: () => grant('agent'),
    disconnect() { revoke(); return tail }
  })
}
