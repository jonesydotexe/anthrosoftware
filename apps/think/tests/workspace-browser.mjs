import {current as persisted,rows} from './read-store.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function mobileRestore(browser,base){
 for(const width of [360,390]){
  const page=await browser.newPage({viewport:{width,height:800},deviceScaleFactor:2,
   isMobile:true,hasTouch:true,acceptDownloads:true});
  page.setDefaultTimeout(10000);
  const errors=[],prompts=[];
  let accept=true;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',async dialog=>{
   prompts.push(dialog.message());
   if(accept)await dialog.accept();
   else await dialog.dismiss();
  });
  const saved=()=>persisted(page);
  const tap=id=>page.locator('#'+id).tap();
  const undo=page.locator('#undo-restore');
  const editor=page.getByLabel('Note · first line is the title',{exact:true});
  const status=prefix=>page.waitForFunction(p=>document.querySelector('#status').textContent.startsWith(p),prefix);
  async function pick(buffer){
   const [chooser]=await Promise.all([page.waitForEvent('filechooser'),tap('restore-workspace')]);
   await chooser.setFiles({name:'mobile.think.json',mimeType:'application/json',buffer});
  }
  try{
   await page.goto(base);
   await page.getByRole('button',{name:'+ Note',exact:true}).tap();
   await editor.fill('Original #mobile');
   await tap('save');
   await status('Entire investigation');
   const before=await saved();
   assert.equal(JSON.parse(before).notes[0].text,'Original #mobile');
   await editor.fill('Updated 🌱 #mobile');
   const [download]=await Promise.all([page.waitForEvent('download'),tap('workspace-backup')]);
   const bytes=await readFile(await download.path());
   const payload=JSON.parse(bytes);
   assert.equal(payload.tree.notes[0].text,'Updated 🌱 #mobile');
   assert.equal(await saved(),before);
   await editor.fill('Local unsaved draft');
   await pick(Buffer.from(bytes.toString().replace('Updated','Damaged')));
   await status('Restore failed');
   assert.equal(await editor.inputValue(),'Local unsaved draft');
   assert.equal(await saved(),before);
   accept=false;
   await pick(bytes);
   await status('Restore cancelled');
   assert.match(prompts.at(-1),/checksum verified/);
   assert.equal(await editor.inputValue(),'Local unsaved draft');
   assert.equal(await saved(),before);
   accept=true;
   await pick(bytes);
   await undo.waitFor();
   assert.equal(await saved(),before);
   await page.setViewportSize({width:800,height:width});
   await undo.tap();
   await status('Previous workspace');
   assert.equal(await editor.inputValue(),'Local unsaved draft');
   await pick(bytes);
   await undo.waitFor();
   accept=false;
   await tap('save');
   assert.match(prompts.at(-1),/end the undo period/);
   assert.equal(await saved(),before);
   assert(await undo.isVisible());
   accept=true;
   await tap('save');
   await undo.waitFor({state:'hidden'});
   await page.setViewportSize({width,height:800});
   await page.reload();
   await page.getByLabel('Browse notes and orphans').selectOption(payload.tree.notes[0].id);
   assert.equal(await editor.inputValue(),'Updated 🌱 #mobile');
   assert.deepEqual(JSON.parse(await saved()),payload.tree);
   assert.deepEqual(errors,[]);
   console.log('THINK011 touch restore passed',width,'portrait and landscape');
  }finally{await page.close()}
 }
}
