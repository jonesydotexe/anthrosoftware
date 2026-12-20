import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium,firefox,webkit} from 'playwright';
import {rows} from './read-store.mjs';

const engine=process.argv[2];
const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1'],
 {cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:['ignore','pipe','inherit']});
let browser;
try{
 const port=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Preview server timeout')),10000);
  server.stdout.once('data',data=>{
   clearTimeout(timer);
   resolve(String(data).match(/port (\d+)/)?.[1]);
  });
 });
 assert(port);
 const base='http://127.0.0.1:'+port+'/';
 browser=await ({chromium,firefox,webkit})[engine].launch();
 console.log(engine,browser.version());
 const ctx=await browser.newContext();
 const errors=[];
 const key='think.reasoning.v1';
 const open=async()=>{
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.goto(base);
  await ready(p);
  return p;
 };
 const ready=p=>p.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042'));
 const editor=p=>p.getByLabel('Note · first line is the title',{exact:true});
 const save=async(p,prefix='Entire investigation')=>{
  await p.evaluate(()=>{document.querySelector('#status').textContent=''});
  await p.locator('#save').click();
  await p.waitForFunction(s=>document.querySelector('#status').textContent.startsWith(s),prefix);
 };
 const record=async p=>(await rows(p)).workspace;
 const first=await open();
 await first.getByRole('button',{name:'+ Note',exact:true}).click();
 await editor(first).fill('Seed');
 await save(first);
 const seed=(await record(first)).current;
 const id=JSON.parse(seed).notes[0].id;
 const edit=async(p,value)=>{
  await p.locator('[data-node-id="'+id+'"]').first().click();
  await editor(p).fill(value);
 };
 // Start with only legacy bytes in this disposable context.
 await first.evaluate(async ([key,seed])=>{
  await new Promise((resolve,reject)=>{
   const q=indexedDB.deleteDatabase('anthrosoftware.think.workspace');
   q.onsuccess=()=>resolve();q.onerror=()=>reject(q.error);
  });
  localStorage.setItem(key,seed);
 },[key,seed]);
 await first.reload();await ready(first);
 const other=await open();
 assert.equal(await record(first),undefined);
 await edit(first,'Winner');await edit(other,'Draft');
 await save(first);
 const winner=await record(first);
 assert.equal(winner.previous,seed);
 assert.equal(winner.legacy,seed);
 assert.equal(JSON.parse(winner.current).notes[0].text,'Winner');
 await save(other,'Browser save changed');
 assert.equal(await editor(other).inputValue(),'Draft');
 assert.deepEqual(await record(other),winner);
 await first.reload();await ready(first);
 await first.getByRole('button',{name:'Open previous save'}).click();
 await first.locator('#undo-restore').waitFor();
 assert.deepEqual(await record(first),winner);
 await save(first);
 const restored=await record(first);
 assert.equal(restored.previous,winner.current);
 assert.equal(JSON.parse(restored.current).notes[0].text,'Seed');
 assert.equal(await first.evaluate(k=>localStorage.getItem(k),key),seed);
 await first.locator('#check-storage').click();
 await first.waitForFunction(()=>document.querySelector('#status').textContent.includes('UTF-16'));
 assert.deepEqual(await record(first),restored);
 await edit(first,'Retry draft');
 for(const mode of ['quota','abort']){
  await first.evaluate(mode=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){
    IDBObjectStore.prototype.put=put;
    if(mode==='quota')throw new DOMException('Quota test','QuotaExceededError');
    const request=put.apply(this,args);
    request.onsuccess=()=>this.transaction.abort();
    return request;
   };
  },mode);
  await save(first,mode==='quota'?'Save failed. Browser storage limit reached':'Save unavailable');
  assert.deepEqual(await record(first),restored);
  assert.equal(await editor(first).inputValue(),'Retry draft');
 }
 await save(first);
 assert.equal((await record(first)).previous,restored.current);
 assert.deepEqual(errors,[]);
 console.log('PASS migration, conflict, draft, reload and rollback');
}finally{
 server.kill();
 await browser?.close();
}
