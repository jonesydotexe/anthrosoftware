import assert from 'node:assert/strict';
import {encode, decode, limit} from '../act/store/snapshot.mjs';
const bytes = text => new TextEncoder().encode(text);
const state = {items:{['__proto__']:'🌲', constructor:'<img>', a:'a\nb'}, archive:{a:'previous'}};
const raw = await encode(state);
assert.deepEqual(await decode(bytes(raw)), state);
for (const bad of [raw + ' ', raw.slice(0,-1), raw.replace('v1','v2'),
  raw.replace('previous','corrupt'), raw.replace('"items":','"items":{},"items":'),
  raw.replace('"archive":', '"extra":1,"archive":'), 'null', '{}'])
  await assert.rejects(decode(bytes(bad)));
for (const bad of [null, [], {...state, extra:true}, ...[[], null, {' ':''}, {'\u0085':''},
  {'x\ny':''}, {id:2}, {a:'\ud800'}, {a:'ø'.repeat(limit)}].map(items => ({items,archive:{}}))])
  await assert.rejects(encode(bad));
await assert.rejects(decode(new Uint8Array([255])));
await assert.rejects(decode(new Uint8Array(limit + 257)));
console.log('Store snapshot validation passed');
