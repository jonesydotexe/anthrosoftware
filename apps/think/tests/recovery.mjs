import './node-storage.mjs';
import fs from 'node:fs'; import assert from 'node:assert/strict';
// Simulate asynchronous acquisition. Browser tests exercise real contention.
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
 locks:{request:async (key,options,fn)=>{await Promise.resolve();return fn()}}
}});
const data=fs.readFileSync(new URL('../core/rose/vocabulary.json',import.meta.url),'utf8');
assert.equal(JSON.parse(data).entries.length,1042);
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(data)});
class E {
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.value='';this.events={};this.textContent='';this.classList={add(){},toggle(){},remove(){}};this.checked=false;this.selectionStart=0;this.selectionEnd=0;this.disabled=false;}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} addEventListener(n,f){this.events[n]=f} focus(){this.events.focus?.()} click(){return this.onclick?.()} setAttribute(){}
 find(fn){for(const child of this.children){if(!(child instanceof E))continue;if(fn(child))return child;const x=child.find(fn);if(x)return x}}
 querySelector(s){return this.find(x=>s.startsWith('[data-id=')?x.dataset.id===s.split('"')[1]:x.tag===s)}
 querySelectorAll(s){const results=[];const scan=n=>{for(const x of n.children)if(x instanceof E){if(x.tag===s)results.push(x);scan(x)}};scan(this);return results}
 setRangeText(v,a,b){this.value=this.value.slice(0,a)+v+this.value.slice(b);this.selectionStart=this.selectionEnd=a+v.length}
 dispatchEvent(e){this.events[e.type]?.(e)}
}
const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};el('rose-data').textContent=data;el('stage').value='1024';
globalThis.document={body:new E('body'),getElementById:el,createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:x=>x,addEventListener(){}};
// Isolated browser storage and DOM fixture, based on tests/reasoning.mjs.
const key='think.reasoning.v1';
let panel,shortcut,sequence=0;
E.prototype.before=function(p){panel=p};
E.prototype.remove=function(){if(panel===this)panel=null};
document.addEventListener=(name,handler)=>{if(name==='keydown')shortcut=handler};
async function boot(raw,fail=''){
 nodes.clear();panel=null;shortcut=null;
 const db=new Map(raw===null?[]:[[key,raw]]);
 globalThis.confirm=()=>true;
 globalThis.localStorage={
  getItem(k){
   if(fail==='read')throw Error('denied');
   if(fail==='verify'&&k!==key&&db.has(k))return 'mismatch';
   return db.get(k)??null;
  },
  setItem(k,v){
   if(fail==='quota'||(fail==='primary'&&k===key))throw Error('quota');
   db.set(k,v);
  }
 };
 await import('../app.mjs?case='+sequence++);
 return db;
}
const save=()=>el('save').click();
const recover=()=>panel.find(e=>e.textContent.startsWith('Back up')).click();
const db=await boot(null);
el('example').click();await save();
const valid=db.get(key), tree=JSON.parse(valid);
assert.equal(tree.alternatives.length,3);
const restored=await boot(valid);assert(!panel);await save();
assert.deepEqual(JSON.parse(restored.get(key)),tree);
const branch={id:'a',parent:'root',anchor:'index',data:{...tree,branches:undefined}};
await boot(JSON.stringify({...tree,branches:[branch]}));assert(!panel);
console.log('PASS empty, existing and nested investigations');
for(const raw of ['', '{broken','null',...[
 {version:2},{frame:null},{layout:{index:{x:null,y:0}}},{evidence:[null]},
 {notes:null},{notes:[{id:"z-a",text:"A",links:["z-missing"]}]},{notes:[{id:"z-a",text:"A",links:["z-a"]}]},
 {notes:Array(2).fill({id:"z-a",text:"A",links:[]})},{notes:[{id:"../note",text:"A",links:[]}]},
 {canvas:{nodes:[],edges:[]}},{branches:[null]},{branches:[branch,branch]},
 {branches:[{...branch,parent:'a'}]},{branches:[{...branch,parent:'missing'}]}
].map(change=>JSON.stringify({...tree,...change}))]){
 const db=await boot(raw);
 assert(panel);await save();
 for(const ctrlKey of [true,false])shortcut({key:'s',ctrlKey,metaKey:!ctrlKey,preventDefault(){}});
 assert.deepEqual([...db],[[key,raw]]);
 assert.match(el('status').textContent,/blocked/);
 globalThis.confirm=()=>false;await recover();assert.deepEqual([...db],[[key,raw]]);
}
console.log('PASS malformed, unsupported and invalid nested saves blocked, including shortcuts and cancellation');
for(const mode of ['read','quota','verify','primary']){
 const db=await boot('{broken',mode);await save();
 if(mode!=='read')await recover();
 assert(panel);assert.equal(db.get(key),'{broken');
}
const conflict=await boot(valid);conflict.set(key,'changed');await save();assert.equal(conflict.get(key),'changed');
const stale=await boot('{broken');stale.set(key,valid);await recover();assert.equal(stale.get(key),valid);
console.log('PASS read, quota, backup verification, primary write and stale session failures');
const raw='{broken 🌱';
const repaired=await boot(raw);
let blob;
const original=URL.createObjectURL;
URL.createObjectURL=b=>{blob=b;return 'blob:test'};
panel.find(e=>e.textContent.startsWith('Download')).click();
URL.createObjectURL=original;
assert.equal(await blob.text(),raw);
el('example').click();await recover();assert(!panel);
assert.equal(repaired.size,2);
assert.equal([...repaired].find(([k])=>k.startsWith(key+'.recovery.'))[1],raw);
assert.equal(JSON.parse(repaired.get(key)).alternatives.length,3);
await save();await boot(repaired.get(key));assert(!panel);
console.log('PASS download, confirmed backup, replacement and reload');

// Use the actual download and file-input handlers with synthetic data.
async function restoreFile(raw){
 const input=el('workspace-file');
 input.files=[typeof raw==='string'?new Blob([raw]):raw];
 await input.events.change();
 return el('status').textContent;
}
async function backupFile(){
 let output;
 URL.createObjectURL=b=>{output=b;return 'blob:test'};
 try{el('workspace-backup').click();assert(output);return await output.text()}
 finally{URL.createObjectURL=original}
}
const fixture10={...tree,notes:[
 {id:'z-a',text:'Weather 🌱 #field',links:['z-b']},
 {id:'z-b',text:'Station',links:[]}
],branches:[{...branch,anchor:'z-a',originTitle:'Weather',originText:'Field',
 data:{...branch.data,canvas:{nodes:[{id:'test',type:'text',text:'雨',x:-98,y:-5,width:250,height:80}],edges:[]}}}]};
const start10=JSON.stringify(fixture10);
const first10=await boot(start10);
const portable10=await backupFile();
const payload10=JSON.parse(portable10);
assert.equal(payload10.version,2);
assert.deepEqual(payload10.tree.notes,fixture10.notes);
assert.deepEqual(payload10.tree.branches,JSON.parse(start10).branches);
assert.equal(first10.get(key),start10);
const target10=await boot(valid);
el('new').click();
const unsaved10=await backupFile();
globalThis.confirm=()=>false;
assert.match(await restoreFile(portable10),/cancelled/);
assert.equal(await backupFile(),unsaved10);
globalThis.confirm=()=>true;
for(const bad of ['{broken',portable10.replace('Weather','Forecast'),JSON.stringify({...payload10,version:3}),
 JSON.stringify({...fixture10,notes:[fixture10.notes[0]]}),JSON.stringify({...tree,branches:[{...branch,id:'../bad'}]}),
 new Blob([new Uint8Array([255])]),{size:16777217}]){
 assert.match(await restoreFile(bad),/failed/);
 assert.equal(await backupFile(),unsaved10);
 assert.equal(target10.get(key),valid);
}
assert.match(await restoreFile(portable10),/in memory/);
assert.equal(await backupFile(),portable10);
assert.equal(target10.get(key),valid);
globalThis.confirm=()=>false;await save();
assert.equal(target10.get(key),valid);
globalThis.confirm=()=>true;el('undo-restore').click();
assert.equal(await backupFile(),unsaved10);
assert.equal(target10.get(key),valid);
assert.match(await restoreFile(start10),/in memory/);
assert.equal(await backupFile(),portable10);
await save();assert(el('undo-restore').hidden);
const saved10=JSON.parse(target10.get(key));
assert.deepEqual(saved10.notes,fixture10.notes);
assert.deepEqual(saved10.branches[0].data.canvas,fixture10.branches[0].data.canvas);
await boot(target10.get(key));assert(!panel);
assert.deepEqual(JSON.parse(await backupFile()).tree,saved10);
for(const mode of ['quota','conflict']){
 const db=await boot(valid,mode);
 const before=await backupFile();
 await restoreFile(portable10);
 if(mode==='conflict')db.set(key,'another tab');
 await save();assert.equal(db.get(key),mode==='quota'?valid:'another tab');
 assert.equal(el('undo-restore').hidden,false);
 el('undo-restore').click();assert.equal(await backupFile(),before);
}
console.log('PASS native backup, Unicode, links, nested Canvas, legacy migration, integrity, preview cancellation, undo, quota and stale writes');

const retry=await boot('{damaged','primary');
await recover();await recover();
assert.equal(retry.size,2,'Repeated recovery consumed another backup slot');
assert.equal(retry.get(key),'{damaged');
const full=await boot(valid);
const beforeCheck=[...full];
await el('check-storage').click();
assert.match(el('status').textContent,/UTF-16.*Backup .*MiB/);
assert.deepEqual([...full],beforeCheck);
const write=localStorage.setItem;
localStorage.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
await save();
assert.match(el('status').textContent,/storage limit reached.*Back up workspace/);
assert.deepEqual([...full],beforeCheck);
localStorage.setItem=write;
await save();
assert.match(el('status').textContent,/saved in this browser/);
console.log('PASS read-only capacity check, quota detection, retry and recovery copy reuse');
