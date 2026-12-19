import assert from 'node:assert/strict';import {classify,colours} from '../core/rose/rcca.mjs';
assert.equal(Object.keys(colours).length,12);
for(const [s,c] of [['I work today.','ZVTP'],['This work is very good.','NEVDQP'],['Why can we learn?','YMZVP'],['Because we learn from experience.','CZVXEP']])assert.equal(classify(s).map(t=>t.class).join(''),c);
assert.equal(classify('work')[0].class,null);assert.equal(classify('xyzzy')[0].colour,null);assert.deepEqual(classify('work')[0].candidates,['V','E']);console.log('rcca tests passed');
