import './shell.mjs';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',root)));
assert.equal(manifest.start_url,'./');
assert.equal(manifest.scope,'./');
assert.equal(manifest.display,'standalone');
for(const icon of manifest.icons){
 const png=await readFile(new URL(icon.src,root));
 assert.equal(png.readUInt32BE(1),0x504e470d);
 assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
}
const scope='https://example.test/sub/apps/think/';
const source=await readFile(new URL('sw.js',root),'utf8');
const stores=new Map([['unrelated',new Map()],['anthro-think:other:1',new Map()]]);
let failure='',network=true;
const caches={
 async open(name){
  if(!stores.has(name))stores.set(name,new Map());
  return {put:async(url,r)=>{
   if(failure==='quota'&&url.endsWith('style.css'))throw Error('quota');
   stores.get(name).set(url,r);
  }};
 },
 keys:async()=>[...stores.keys()],
 delete:async name=>stores.delete(name),
 match:async(url,{cacheName})=>stores.get(cacheName)?.get(url)?.clone()
};
async function fetch(url,options){
 if(!network)throw Error('offline');
 assert(url.startsWith(scope));assert.equal(options.credentials,'omit');
 const path=url.slice(scope.length)||'index.html';
 if(path==='app.mjs'&&failure==='mixed')return new Response('old JS');
 if(path==='notes.mjs'&&failure==='missing')return new Response('',{status:404});
 return new Response(await readFile(new URL(path,root)));
}
function worker(code){
 const handlers={};
 vm.runInNewContext(code,{crypto,URL,caches,fetch,self:{
  registration:{scope},addEventListener(type,callback){handlers[type]=callback}
 }});
 return (type,path='',mode='navigate',method='GET')=>{
  let task;
  const set=p=>{task=p};
  handlers[type]({waitUntil:set,respondWith:set,request:{url:new URL(path,scope).href,mode,method,headers:new Headers()}});
  return task;
 };
}
const old=worker(source);
await old('install');await old('activate');
const original=[...stores.keys()].at(-1);
assert.equal(stores.get(original).size,16);
network=false;
for(const path of ['', 'index.html','?launch=1'])assert.match(await (await old('fetch',path)).text(),/<title>think/);
for(const url of stores.get(original).keys())assert.equal((await old('fetch',url,'cors')).status,200);
for(const path of ['backup.think.json','tests/browser.mjs','../finance/','https://other.test/app.mjs','app.mjs?private'])assert.equal(old('fetch',path,'cors'),undefined);
assert.equal(old('fetch','app.mjs','cors','POST'),undefined);
const next=worker(source.replace(/const version='[^']+';/,"const version='next';"));
for(failure of ['missing','mixed','quota']){
 network=true;
 await assert.rejects(next('install'));
 network=false;
 assert.equal((await old('fetch','app.mjs','cors')).status,200);
}
failure='';network=true;
await next('install');
assert(stores.has(original));
await next('activate');
assert(!stores.has(original));
assert(stores.has('unrelated')&&stores.has('anthro-think:other:1'));
network=false;
assert.equal((await next('fetch','core/rose/vocabulary.json','cors')).status,200);
console.log('PASS simulated offline navigation, assets, isolation, interrupted upgrades and activation');
