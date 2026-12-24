import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRose} from '../core/lexical/index.mjs';
import {createLexicalService} from '../core/lexical/service.mjs';
const read = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const taxonomy = read('core/taxonomy.json');
const ordered = Array.from({length:512}, (_, i) => [
  'RV-'+String(i+1).padStart(3,'0'), 'fixture-'+i, 2**Math.ceil(Math.log2(i+1)),
  'synthetic', 'test-class', false
]);
const original = {
  entries:Array.from({length:1042},(_,i)=>({
    rank:i+1, stage:2048, canonical_id:ordered[i]?.[0] ?? null,
    word:ordered[i]?.[1] ?? 'extra-'+i
  })),
  operator_registry:Array.from({length:20},(_,i)=>'operator-'+i)
};
const candidate = createRose(original);
const input = structuredClone(ordered);
const {forThink,forCELS,forMytho,bindMatrix} = createLexicalService(input,'fixture');
input[0][1]='mutated';
assert.throws(()=>createLexicalService(),/source/);
assert.throws(()=>createLexicalService(ordered,''),/source/);
assert.throws(()=>createLexicalService(ordered.slice(1),'test'),/512/);
assert.throws(()=>createLexicalService([...ordered].reverse(),'test'),/mismatch/);
assert.throws(()=>createLexicalService(new Array(512),'test'),/row/);
assert.equal(forCELS().canonical.provenance.source,'fixture');
const pack = [{id:'sense',word:'fixture-0',meta:{label:'test'}}];
const cels = forCELS(pack), mytho = forMytho([{id:'sense',word:'synthetic-other'}]);
const think = forThink(candidate,pack);
pack[0].meta.label='changed';
assert.equal(cels.extensions.byId('cels:sense').source.meta.label,'test');
assert.equal(mytho.extensions.byId('cels:sense'),null);
assert.equal(think.candidate.size,1042);
assert.equal(think.candidate.operators.length,20);
for (const service of [think,cels,mytho]) {
  for (let stage=1;stage<=512;stage*=2) {
    assert.equal(service.search('',{stage}).length,stage);
    assert.equal(service.search('',{stage,includeExtensions:true}).length,stage+1);
  }
  assert.deepEqual(service.search().map(r=>r.word),think.search().map(r=>r.word));
}
assert.equal(cels.search('fixture-0',{stage:1,includeExtensions:true}).length,2);
assert.throws(()=>forCELS([...pack,...pack]),/Duplicate/);
assert.throws(()=>mytho.search('',{stage:3}),/stage/);
const apps=taxonomy.domains.flatMap(d=>d.categories);
const route=bindMatrix(taxonomy,Object.fromEntries(apps.map(a=>[a.name,[{id:'sample',word:a.name}]])));
let count=0;
for (const app of apps) for (const op of app.operations) {
  const service=route(app.name,op);
  assert.equal(service.extensions.byRank(1).word,app.name);
  assert.equal(service.canonical.size,512);
  assert.equal(service.extensions.size,1);
  count++;
}
assert.equal(count,125);
assert.throws(()=>route('think','missing'),/route/);
assert.throws(()=>bindMatrix(taxonomy,{missing:pack}),/application/);
taxonomy.domains.pop();
assert.throws(()=>bindMatrix(taxonomy),/dimension/);
console.log('PASS 25 apps, 125 routes, 3 consumers, isolated extensions and stages');

// Validate every cumulative prefix against the ordered snapshot, including IDs.


for (let n=1; n<=512; n*=2) {
  const expected = ordered.slice(0,n);
  for (const service of [think,cels,mytho]) {
    assert.deepEqual(service.search('',{stage:n}).map(r =>
      [r.canonical_id,r.word,r.stage,r.primary_sector,r.visual_class,r.svg_present]), expected);
  }
}
assert.deepEqual(original.entries.map(e=>candidate.byRank(e.rank)), original.entries);
assert.deepEqual(candidate.operators,original.operator_registry);
assert.deepEqual(forCELS().extensions.size,0);
assert.throws(()=>forCELS([{id:'RV-001',word:'fixture-0'}]),/Invalid extension/);
assert.throws(()=>forThink(createRose({entries:original.entries.slice(1)})),/mismatch/);
assert.throws(()=>{cels.extensions.byRank(1).source.meta.label='modified'},TypeError);
assert.equal(cels.extensions.byRank(1).source.meta.label,'test');
console.log('PASS ordered stage metadata, candidate preservation and extension isolation');
