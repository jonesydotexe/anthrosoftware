import {current as persisted,rows} from './read-store.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture} from './fixture.mjs';

export async function scaleCheck(browser,base){
 const source=await readFile(new URL('../app.mjs',import.meta.url),'utf8');
 const guard='nodes.length>1500||edges.length>6000';
 assert.equal(source.split(guard).length,2);
 for(const width of [1440,390])for(const count of [1500,3000,5000,10000]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  try{
   // Only this disposable page receives a higher fixture ceiling.
   if(count>1500)await page.route(new URL('app.mjs',base).href,route=>route.fulfill({
    contentType:'text/javascript',body:source.replace(guard,'nodes.length>10000||edges.length>40000')
   }));
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);
   await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042 vocabulary records'));
   const cdp=await page.context().newCDPSession(page);
   async function heap(){
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
   }
   const before=await heap();
   const raw=fixture(count);
   const result=await page.evaluate(async graph=>{
    const {importCanvas,individualCanvas}=await import('./app.mjs');
    const frame=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    const start=performance.now();
    importCanvas(graph,'scale.canvas',true);
    await frame();
    const ready=performance.now()-start;
    if(graph.nodes.length===1500){
     for(const key of ['nodes','edges']){
      const tooBig={...graph,[key]:[...graph[key],{...graph[key][0],id:'extra'}]};
      let rejected=false;
      try{importCanvas(tooBig,'oversize.canvas',true)}catch(e){rejected=e.message.includes('size limit')}
      if(!rejected)throw Error('Missing production limit for '+key);
     }
    }
    const card=document.querySelector('[data-node-id="import-0001"]');
    card.focus();
    const left=parseFloat(card.style.left),samples=[];
    for(let i=0;i<30;i++){
     const t=performance.now();
     card.dispatchEvent(new KeyboardEvent('keydown',{key:i%2?'ArrowLeft':'ArrowRight',altKey:true,bubbles:true,cancelable:true}));
     await frame();
     samples.push(performance.now()-t);
     if(parseFloat(card.style.left)!==left+(i%2?0:16))throw Error('Incorrect movement');
    }
    samples.sort((a,b)=>a-b);
    if(graph.nodes.length===1500){
     const world=document.querySelector('.map-world');
     const label=world.querySelector('.edge-label');
     if(getComputedStyle(label).display!=='none')throw Error('Overview detail remained visible');
     const zoom=document.querySelector('[aria-label="Zoom in"]');
     zoom.click();
     zoom.click();
     await frame();
     const paths=world.querySelectorAll('path[stroke]');
     const last=paths[graph.nodes.length-2];
     if(last.style.display!=='none'||getComputedStyle(label).display==='none')throw Error('Incorrect zoom detail or culling');
     card.focus();
     card.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
     await frame();
     await frame();
     if(document.activeElement!==world.querySelector('.map-card:last-child')||last.style.display==='none')throw Error('End did not reveal final card and connection');
     document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));
     await frame();
     await frame();
     if(document.activeElement!==card||paths[0].style.display==='none')throw Error('Home did not restore first connection');
    }
    const canvas=individualCanvas('root',false);
    await document.querySelector('#save').onclick();

    return {ready,p95:samples[28],canvas,elements:document.querySelectorAll('.map-world *').length,
     status:document.querySelector('#status').textContent};
   },raw);
   const {canvas,...metrics}=result;
   metrics.savedChars=(await persisted(page))?.length??0;
   assert.deepEqual(canvas,raw);
   if(metrics.savedChars)assert.deepEqual(JSON.parse(await persisted(page)).canvas,raw);
   assert.deepEqual(errors,[]);
   if(count===1500)assert(metrics.savedChars>0);
   const heapMiB=((await heap())-before)/1048576;
   console.log('THINK017 '+JSON.stringify({width,count,heapMiB,...metrics}));
   if([1500,3000,5000].includes(count)){
    // The preceding checks use real IndexedDB. Replay the Web Storage
    // regression with the legacy writer and exactly the same saved bytes.
    const seed=await persisted(page);
    assert(seed);
    await page.evaluate(value=>localStorage.setItem('think.reasoning.v1',value),seed);
    await page.route(new URL('storage.mjs',base).href,route=>route.fulfill({
     contentType:'text/javascript',body:`
      import {openWriter,saveKey} from './tests/legacy-writer.mjs';
      export function session(){
       const current=()=>localStorage.getItem(saveKey);
       return {current,load:()=>({raw:current()}),commit:openWriter()};
      }`
    }));
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042'));
    await quotaRecovery(page,raw,width);
    assert.deepEqual(errors,[]);
   }
  }finally{await page.close()}
 }
}

// Each page has a disposable browser context. Exhaust its real Web Storage
// quota with synthetic data, then remove only our fixture keys.
async function quotaRecovery(page,raw,width){
 const key='think.reasoning.v1';
 const original=await page.evaluate(k=>localStorage.getItem(k),key);
 assert(original);
 const larger=structuredClone(raw);
 for(const node of larger.nodes)node.text+=' 知'.repeat(100);
 const blocks=await page.evaluate(async graph=>{
  const {importCanvas}=await import('./app.mjs');
  importCanvas(graph,'larger.canvas',true);
  for(let i=0;i<128;i++){
   try{localStorage.setItem('fixture-'+i,'x'.repeat(131072))}
   catch(e){if(e.name==='QuotaExceededError')return i;throw e}
  }
  throw Error('Quota not reached within test budget');
 },larger);
 const unchanged=async()=>assert(await page.evaluate(([k,value])=>localStorage.getItem(k)===value,[key,original]));
 const status=()=>page.locator('#status').textContent();
 await page.evaluate(()=>document.querySelector('#check-storage').onclick());
 assert.match(await status(),/UTF-16.*Backup .*MiB/);
 await page.evaluate(()=>document.querySelector('#save').onclick());
 assert.match(await status(),/storage limit reached/);
 await unchanged();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#workspace-backup').click()]);
 const file=await readFile(await download.path());
 assert.deepEqual(JSON.parse(file).tree.canvas,larger);
 const check=async expected=>{
  const actual=await page.evaluate(async()=>(await import('./app.mjs')).individualCanvas('root',false));
  assert.deepEqual(actual,expected);
 };
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042'));
 await check(raw);
 page.on('dialog',dialog=>dialog.accept());
 await page.locator('#workspace-file').setInputFiles({name:'recovery.think.json',mimeType:'application/json',buffer:file});
 await page.locator('#undo-restore').waitFor({state:'visible'});
 await check(larger);
 await page.evaluate(()=>document.querySelector('#save').onclick());
 assert.match(await status(),/storage limit reached/);
 await unchanged();
 assert(await page.locator('#undo-restore').isVisible());
 await page.evaluate(n=>{for(let i=0;i<n;i++)localStorage.removeItem('fixture-'+i)},blocks);
 await page.evaluate(()=>document.querySelector('#save').onclick());
 assert.match(await status(),/saved in this browser/);
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042'));
 await check(larger);
 console.log('THINK019 '+JSON.stringify({width,nodes:raw.nodes.length,backupBytes:file.length,blocks}));
}
