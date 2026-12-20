import assert from 'node:assert/strict';
import {rows} from './read-store.mjs';

export async function storageChecks(browser,base){
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const page=await context.newPage();
  page.on('dialog',dialog=>dialog.accept());
  const ready=p=>p.waitForFunction(()=>document.querySelector('#rose-status').textContent.includes('1042'));
  const save=p=>p.evaluate(()=>document.querySelector('#save').onclick());
  const key='think.reasoning.v1';
  await page.goto(base);
  await ready(page);
  const legacy=await page.evaluate(async key=>{
   const raw=JSON.stringify({...((await import('./app.mjs')).example()),layout:{index:{x:120,y:64}},branches:[]});
   localStorage.setItem(key,raw);
   return raw;
  },key);
  await page.reload();
  await ready(page);
  assert.deepEqual(await rows(page),{});
  await page.locator('#new').click();
  await save(page);
  const first=(await rows(page)).workspace;
  assert.equal(first.previous,legacy);
  assert.equal(first.legacy,legacy);
  assert.equal(JSON.parse(first.current).question,'');
  const stale=await context.newPage();
  await stale.goto(base);
  await ready(stale);
  const previous=page.getByRole('button',{name:'Open previous save'});
  await previous.click();
  await page.locator('#undo-restore').click();
  assert.deepEqual((await rows(page)).workspace,first);
  await previous.click();
  // Abort after a successful request, before transaction completion.
  await page.evaluate(async()=>{
   const proto=IDBObjectStore.prototype,put=proto.put;
   proto.put=function(...args){
    const req=put.apply(this,args);
    req.onsuccess=()=>this.transaction.abort();
    return req;
   };
   try{await document.querySelector('#save').onclick()}finally{proto.put=put}
  });
  assert.match(await page.locator('#status').textContent(),/unavailable|failed/i);
  assert.deepEqual((await rows(page)).workspace,first);
  assert(await page.locator('#undo-restore').isVisible());
  await save(page);
  const second=(await rows(page)).workspace;
  assert.equal(second.rev,first.rev+1);
  assert.equal(second.previous,first.current);
  const restored=JSON.parse(second.current),seed=JSON.parse(legacy);
  assert.deepEqual(restored.layout.index,seed.layout.index);
  assert.deepEqual({...restored,layout:seed.layout},seed);
  await save(stale);
  assert.match(await stale.locator('#status').textContent(),/Browser save changed/);
  assert.deepEqual((await rows(page)).workspace,second);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),legacy);
  await page.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('anthrosoftware.think.workspace',1);
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('versions','readwrite');
    const store=tx.objectStore('versions'),read=store.get('workspace');
    read.onsuccess=()=>store.put({...read.result,current:'{broken'},'workspace');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    db.close();
   };
  }));
  await page.reload();
  await ready(page);
  await save(page);
  assert.equal((await rows(page)).workspace.current,'{broken');
  await previous.click();
  await page.getByRole('button',{name:'Back up original and save current workspace'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Saved. Original'));
  const repaired=await rows(page);
  assert(Object.values(repaired).includes('{broken'));
  assert.deepEqual(JSON.parse(repaired.workspace.current),JSON.parse(first.current));
  console.log('THINK020 damaged IndexedDB version quarantined and previous restored');
  console.log('THINK020 migration, rollback, transaction abort and stale tab passed');
 }finally{await context.close()}
}
