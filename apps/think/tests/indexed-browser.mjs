import assert from 'node:assert/strict';
import {rows} from './read-store.mjs';

export async function storageChecks(browser,base){
 await crashRecovery(browser.browserType(),base);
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

import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

async function crashRecovery(chromium,base){
 const profile=await mkdtemp(join(tmpdir(),'think22-'));
 const launch=()=>chromium.launchPersistentContext(profile,{serviceWorkers:'block',viewport:{width:390,height:840}});
 let ctx;
 try{
  ctx=await launch();
  const open=async()=>{
   const page=await ctx.newPage();
   await page.goto(base);
   await page.waitForFunction(()=>document.querySelector('#rose-status').textContent.includes('1042'));
   return page;
  };
  const save=p=>p.evaluate(()=>document.querySelector('#save').onclick());
  const write=async(p,value)=>{
   await p.locator('#new').click();
   await p.getByRole('button',{name:'+ Note',exact:true}).click();
   await p.getByLabel('Note · first line is the title',{exact:true}).fill(value);
  };
  const a=await open(),b=await open();
  await write(a,'Alpha draft');
  await write(b,'Beta draft');
  await a.evaluate(()=>{navigator.locks.request('think.reasoning.v1',()=>new Promise(resolve=>window.release=resolve))});
  await a.waitForFunction(()=>!!window.release);
  const commits=Promise.all([save(a),save(b)]);
  await a.waitForFunction(async()=> (await navigator.locks.query()).pending.filter(l=>l.name==='think.reasoning.v1').length===2);
  await a.evaluate(()=>window.release());
  await commits;
  const before=await rows(a);
  const drafts=Object.keys(before).filter(k=>k.startsWith('draft:'));
  assert.equal(drafts.length,1);
  const draft=before[drafts[0]];
  assert.deepEqual([draft,before.workspace.current].map(s=>JSON.parse(s).notes[0].text).sort(),['Alpha draft','Beta draft']);
  const session=await ctx.newCDPSession(a);
  const closed=new Promise(resolve=>ctx.once('close',resolve));
  await session.send('Browser.crash').catch(()=>{});
  await closed;
  ctx=await launch();
  const p=await open(),other=await open();
  assert.deepEqual(await rows(p),before);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  await click('Conflict drafts');
  await p.locator(".conflict-columns pre").nth(1).waitFor();
  const columns=await p.locator('.conflict-columns pre').allTextContents();
  assert.equal(columns.length,2);
  assert(columns[1].includes(JSON.parse(draft).notes[0].text));
  p.once('dialog',d=>d.dismiss());
  await click('Replace saved workspace');
  assert.deepEqual(await rows(p),before);
  other.on('dialog',d=>d.accept());
  await write(other,'Third save');
  await save(other);
  const latest=await rows(other);
  assert.equal(latest.workspace.rev,2);
  p.on('dialog',d=>d.accept());
  await click('Replace saved workspace');
  await p.locator('.conflict-review [role=status]').filter({hasText:'could not be confirmed'}).waitFor();
  assert.deepEqual(await rows(p),latest);
  await click('Close');
  await click('Conflict drafts');
  await Promise.all([p.waitForEvent('load'),click('Replace saved workspace')]);
  const result=await rows(p);
  assert.equal(result.workspace.current,draft);
  assert.equal(result.workspace.previous,latest.workspace.current);
  assert.equal(result[drafts[0]],undefined);
  console.log('THINK022 concurrent drafts, browser crash, consent, stale review and replacement passed');
 }finally{
  await ctx?.close().catch(()=>{});
  await rm(profile,{recursive:true,force:true,maxRetries:5});
 }
}
