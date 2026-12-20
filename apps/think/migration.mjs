// The owner supplies all callbacks. No record, key, token or profile crosses this API.
export function migrate(policy, owner) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) return 'invalid';
  const {current, target, steps} = policy;
  const valid = n => Number.isSafeInteger(n) && n > 0;
  if (!valid(current) || !valid(target)) return 'invalid';
  if (current > target) return 'future';
  if (target - current > 64 || !Array.isArray(steps) ||
      steps.length > 64 || !Array.from(steps).every(valid) || new Set(steps).size !== steps.length) return 'invalid';
  const route = Array.from({length: target-current}, (_,i) => current+i);
  if (!route.every(n => steps.includes(n))) return 'gap';
  // All work runs synchronously on an isolated draft, inside the owner's boundary.
  const call = (method,...args) => {
    const result = owner[method](...args);
    if (result !== true && result !== false) throw Error('invalid response');
    return result;
  };
  let status = 'unknown';
  try {
    if (!call('authorized')) return 'denied';
    if (!call('validate',current)) return 'invalid';
    if (!route.length) return 'current';
    for (const n of route) {
      if (!call('advance',n) || !call('validate',n+1)) return 'invalid';
    }
    if (!call('authorized')) return 'denied';
    const result = owner.commit();
    if (['committed','conflict','denied','unavailable','unknown'].includes(result)) status=result;
    else status='unknown';
  } catch {
    // Commit may already have landed. Reopen and verify before retrying.
    status='unknown';
  }
  return status;
}
