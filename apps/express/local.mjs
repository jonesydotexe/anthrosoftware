// Shared by the four loopback workspaces. Think's offline shell stays independent.
export async function runLocal(request) {
  const body = JSON.stringify(request);
  if (new Blob([body]).size > 32768) throw new RangeError('Local request exceeds 32 KiB');
  const options = {mode:'same-origin', redirect:'error', cache:'no-store'};
  const session = await fetch('/demos/session', options);
  if (!session.ok) throw Error('Session unavailable');
  const {token} = await session.json();
  if (typeof token !== 'string' || !token) throw Error('Invalid session');
  const response = await fetch('/demos/run', {
    ...options, method:'POST', body,
    headers:{'Content-Type':'application/json','X-Demo-Token':token}
  });
  if (!response.ok) throw Error('Runner unavailable');
  const {result} = await response.json();
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw Error('Invalid result');
  return result;
}

export function downloadFile(filename, content, type='application/json') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content],{type}));
  link.download = filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

// Disabling a fieldset can drop keyboard focus onto the page body.
// Respect any deliberate move the user made while the request was pending.
export function pauseControls(group) {
  const previous = document.activeElement;
  group.disabled = true;
  return (target = previous) => {
    group.disabled = false;
    if (document.activeElement === document.body || document.activeElement === previous) {
      target?.focus();
    }
  };
}
