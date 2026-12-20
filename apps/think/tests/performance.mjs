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
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} addEventListener(n,f){this.events[n]=f} focus(){this.events.focus?.()} click(){return this.onclick?.()} setAttribute(k,v){if(k==="d")writes++;(this.attrs??={})[k]=v}
 find(fn){for(const child of this.children){if(!(child instanceof E))continue;if(fn(child))return child;const x=child.find(fn);if(x)return x}}
 querySelector(s){return this.find(x=>s.startsWith('[data-id=')?x.dataset.id===s.split('"')[1]:x.tag===s)}
 querySelectorAll(s){const results=[];const scan=n=>{for(const x of n.children)if(x instanceof E){if(x.tag===s)results.push(x);scan(x)}};scan(this);return results}
 setRangeText(v,a,b){this.value=this.value.slice(0,a)+v+this.value.slice(b);this.selectionStart=this.selectionEnd=a+v.length}
 dispatchEvent(e){this.events[e.type]?.(e)}
}
const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};el('rose-data').textContent=data;el('stage').value='1024';
globalThis.document={body:new E('body'),getElementById:el,createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:x=>x,addEventListener(){}};
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};globalThis.confirm=()=>true;
import {fixture} from './fixture.mjs';
let writes=0;
const {importCanvas,individualCanvas,localMapGraph,mapLayout}=await import('../app.mjs');
const n=Number(process.argv[2]||1500),raw=fixture(n);
assert(global.gc,'use node --expose-gc');
function measure(fn,count){
 const list=[];
 for(let i=0;i<count;i++){const start=performance.now();fn(i);list.push(performance.now()-start)}
 list.sort((a,b)=>a-b);
 return [0.5,0.95].map(p=>+list[Math.ceil(count*p)-1].toFixed(3));
}
const load=()=>importCanvas(raw,'synthetic.canvas',true);
global.gc();const initial=process.memoryUsage().heapUsed;
load();load();const build=measure(load,11);
global.gc();const heapMiB=+((process.memoryUsage().heapUsed-initial)/1048576).toFixed(2);
assert.deepEqual(individualCanvas('root',false),raw);
const graph=localMapGraph();
const layout=measure(()=>mapLayout(graph,{canvas:raw}),31);
const root=el('mapview'),card=root.find(c=>c.dataset.nodeId==='import-0001');
const key=i=>card.events.keydown({key:i%2?'ArrowLeft':'ArrowRight',altKey:true,preventDefault(){}});
for(let i=0;i<10;i++)key(i);
writes=0;
const move=measure(key,100);
const pathsPerMove=writes/100;
assert.deepEqual(individualCanvas('root',false),raw);
async function measureAsync(fn,count){
 const list=[];
 for(let i=0;i<count;i++){const start=performance.now();await fn(i);list.push(performance.now()-start)}
 list.sort((a,b)=>a-b);
 return [0.5,0.95].map(p=>+list[Math.ceil(count*p)-1].toFixed(3));
}
const save=await measureAsync(()=>el('save').click(),11);
assert.deepEqual(JSON.parse(store.get('think.reasoning.v1')).canvas,raw);
console.log(JSON.stringify({n,edges:raw.edges.length,build,layout,move,save,heapMiB,pathsPerMove}));
if(process.argv.includes('--check')){
 assert.equal(pathsPerMove,8);
 const paths=root.querySelectorAll('path').filter(p=>p.attrs?.stroke);
 assert.equal(paths.length,raw.edges.length);
 const labels=root.querySelectorAll('text').filter(t=>t.attrs?.class==='edge-label');
 assert.equal(labels.length,paths.length);
 const before=paths.map((p,i)=>[p.attrs.d,labels[i].attrs.x]);
 key(0);
 for(const [i,e] of raw.edges.entries()){
  const touches=e.fromNode==='n0'||e.toNode==='n0';
  assert.equal(paths[i].attrs.d!==before[i][0],touches);
  assert.equal(labels[i].attrs.x-before[i][1],touches?8:0);
 }
 key(1);
 assert.deepEqual(individualCanvas('root',false),raw);
 const svg=root.querySelector('svg')
 for(const [axis,size,out,back] of [['x','width','ArrowRight','ArrowLeft'],['y','height','ArrowDown','ArrowUp']]){
  const max=Math.max(...raw.nodes.map(n=>n[axis]))
  const id=raw.nodes.findIndex(n=>n[axis]===max)
  const edge=root.find(c=>c.dataset.nodeId==='import-'+String(id+1).padStart(4,'0'))
  const start=Number(svg.attrs[size])
  for(const [key,d] of [[out,16],[out,32],[back,16],[back,0],[back,0],[out,0]]){
   edge.events.keydown({key,altKey:true,preventDefault(){}})
   assert.equal(Number(svg.attrs[size]),start+d)
  }
 }
 assert.deepEqual(individualCanvas('root',false),raw)
 console.log('PASS growth, shrink, tied extrema and coordinate restoration')
}
