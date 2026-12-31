import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function offlineCheck(browser,base){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  const page=await context.newPage();
  await page.goto(base);
  await page.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>r?.active?.state==='activated'),null,{timeout:20000});
  await page.getByRole('button',{name:'+ Note',exact:true}).tap();
  const editor=page.getByLabel('Note · first line is the title',{exact:true});
  await editor.fill('Offline test #local');
  await page.locator('#save').tap();
  const saved=await page.evaluate(()=>localStorage.getItem('think.reasoning.v1'));
  assert.equal(JSON.parse(saved).notes[0].text,'Offline test #local');
  await page.close();
  await context.setOffline(true);
  const cold=await context.newPage();
  const errors=[];
  cold.on('pageerror',e=>errors.push(e.message));
  const response=await cold.goto(base);
  assert(response.fromServiceWorker());
  await cold.waitForFunction(()=>document.querySelector('#rose-status').textContent.includes('1042 vocabulary records'));
  assert.equal(await cold.evaluate(()=>localStorage.getItem('think.reasoning.v1')),saved);
  await cold.getByRole('button',{name:'Find notes'}).tap();
  await cold.getByRole('searchbox').fill('#local');
  await cold.locator('.search-results button').first().tap();
  await cold.getByLabel('Note · first line is the title',{exact:true}).fill('Edited without a network');
  await cold.locator('#save').tap();
  await cold.reload();
  await cold.locator('.map-card').filter({hasText:'Edited without a network'}).first().waitFor();
  assert.equal(await cold.evaluate(async()=>{try{await fetch('tests/browser.mjs');return false}catch{return true}}),true);
  cold.on('dialog',d=>d.accept());
  const [download]=await Promise.all([cold.waitForEvent('download'),cold.locator('#workspace-backup').tap()]);
  const bytes=await readFile(await download.path());
  const backup=JSON.parse(bytes);
  assert.equal(backup.tree.notes[0].text,'Edited without a network');
  const storage=()=>cold.evaluate(()=>localStorage.getItem('think.reasoning.v1'));
  const previous=await storage();
  await cold.locator('#new').tap();
  const pick=async buffer=>{
   const [chooser]=await Promise.all([cold.waitForEvent('filechooser'),cold.locator('#restore-workspace').tap()]);
   await chooser.setFiles({name:'offline.think.json',mimeType:'application/json',buffer});
  };
  await pick(Buffer.from(bytes.toString().replace('Edited','Broken')));
  await cold.getByText(/Restore failed\./).waitFor();
  assert.equal(await storage(),previous);
  await cold.locator('#save').tap();
  const empty=await storage();
  assert(!JSON.parse(empty).notes?.length);
  await pick(bytes);
  await cold.locator('#undo-restore').waitFor();
  assert.equal(await storage(),empty);
  await cold.locator('#save').tap();
  assert.deepEqual(JSON.parse(await storage()),backup.tree);
  await cold.close();
  const reopened=await context.newPage();
  reopened.on('pageerror',e=>errors.push(e.message));
  assert((await reopened.goto(base)).fromServiceWorker());
  await reopened.locator('.map-card').filter({hasText:'Edited without a network'}).first().waitFor();
  assert.deepEqual(await reopened.evaluate(()=>JSON.parse(localStorage.getItem('think.reasoning.v1'))),backup.tree);
  assert.deepEqual(errors,[]);
  console.log('THINK013 offline cold tab, save, damaged backup rejection, restore and second offline open passed');
 }finally{await context.close()}
}
