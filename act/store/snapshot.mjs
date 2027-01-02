// Portable, exact-format snapshots. The digest detects accidental damage only.
const encoder = new TextEncoder();
export const limit = 12288;
const format = 'anthro.store.v1';

function requireValid(ok) {
  if (!ok) throw Error('Invalid or damaged Store snapshot. Choose the original exported file.');
}

export function validId(id) {
  return typeof id === 'string' && !/^[\s\x1c-\x1f\x85]*$/u.test(id) && !/[\r\n]/u.test(id)
    && !/[\uD800-\uDFFF]/u.test(id);
}

export function validate(state) {
  requireValid(state && Object.getPrototypeOf(state) === Object.prototype &&
    Object.keys(state).length === 2 && Object.hasOwn(state, 'items') && Object.hasOwn(state, 'archive'));
  for (const group of [state.items, state.archive]) {
    requireValid(group && Object.getPrototypeOf(group) === Object.prototype);
    for (const [id, value] of Object.entries(group)) {
      requireValid(validId(id) && typeof value === 'string' && !/[\uD800-\uDFFF]/u.test(value));
    }
  }
  if (encoder.encode(JSON.stringify(state)).length > limit)
    throw Error('Collection exceeds 12 KiB. Reduce the text before applying.');
  return state;
}

export async function encode(state) {
  const payload = {format, collection:validate(state)};
  const bytes = encoder.encode(JSON.stringify(payload));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const checksum = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2,'0')).join('');
  return JSON.stringify({...payload, checksum});
}

export async function decode(bytes) {
  requireValid(bytes.byteLength <= limit + 256);
  const raw = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes);
  const data = JSON.parse(raw);
  requireValid(data?.format === format);
  // Round-trip equality also rejects duplicate keys, extra fields and trailing data.
  requireValid(await encode(data.collection) === raw);
  return data.collection;
}
