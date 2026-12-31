// Run with the existing Playwright installation and an isolated local Think server.

import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
export async function benchmark(browser,base){
 const targets=new Map([[100,[250,75]],[500,[750,100]],[1500,[2000,150]]]);
 for(const width of [1440,390])for(const count of [100,500,1500]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042 vocabulary records'));
  const raw=fixture(count);
  const result=await page.evaluate(async graph=>{
   const {importCanvas,individualCanvas}=await import('./app.mjs');
   const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
   const start=performance.now();
   importCanvas(graph,'test.canvas',true);
   await frame();
   const ready=performance.now()-start;
   const card=document.querySelector('[data-node-id="import-0001"]');
   card.focus();
   const samples=[],initial=parseInt(card.style.left);
   // This card moves inside existing bounds. Never invalidate the SVG viewport.
   const viewport=new MutationObserver(records=>{writes+=records.length});
   let writes=0;
   viewport.observe(document.querySelector('.map-lines'),{attributes:true});
   let moved=true;
   for(let i=0;i<30;i++){
    const t=performance.now();
    card.dispatchEvent(new KeyboardEvent('keydown',{key:i%2?'ArrowLeft':'ArrowRight',altKey:true,bubbles:true,cancelable:true}));
    await frame();
    samples.push(performance.now()-t);
    moved &&= parseInt(card.style.left)===initial+(i%2?0:16);
   }
   viewport.disconnect();
   return {ready,samples,moved,writes,canvas:individualCanvas('root',false)};
  },raw);
  assert.deepEqual(result.canvas,raw);
  assert.deepEqual(errors,[]);
  assert.equal(result.writes,0,'Interior moves rewrote the SVG viewport');
  assert(result.moved,'Each keyboard movement must change the card position');
  const values=result.samples.sort((a,b)=>a-b);
  const p95=values[Math.ceil(values.length*.95)-1];
  const [readyLimit,moveLimit]=targets.get(count);
  const row={width,count,ready:result.ready,median:(values[14]+values[15])/2,p95,readyLimit,moveLimit};
  assert(Object.values(row).every(Number.isFinite));
  console.log('THINK006 '+JSON.stringify(row));
  if(result.ready>readyLimit||p95>moveLimit)console.warn('::warning::Think alpha timing target exceeded '+JSON.stringify(row));
  if(count===1500)await benchmarkDrag(page,width,raw);
  await page.close();
 }
}

// Use a real captured mouse away from the viewport's auto-scroll margins.
// Include driver dispatch and the same two animation frames as keyboard moves.
async function benchmarkDrag(page,width,raw){
 await page.locator(".map-viewport").evaluate(view=>view.scrollIntoView({block:"center",behavior:"instant"}));
 const target=await page.evaluate(()=>{
  const view=document.querySelector('.map-viewport');
  const v=view.getBoundingClientRect();
  for(const card of view.querySelectorAll('.map-card')){
   const r=card.getBoundingClientRect();
   const x=r.left+r.width/2,y=r.top+r.height/2;
   if(x<v.left+60||x>v.right-60||y<v.top+50||y>v.bottom-50)continue;
   if(card.contains(document.elementFromPoint(x,y)))return {x,y,left:card.style.left,id:card.dataset.nodeId};
  }
 });
 assert(target,'No visible card inside drag margins');
 const {x,y,id,left}=target;
 await page.mouse.move(x,y);
 await page.mouse.down();
 const samples=[];
 for(let i=0;i<30;i++){
  const start=performance.now();
  await page.mouse.move(x+(i%2?0:8),y);
  const position=await page.evaluate(id=>new Promise(resolve=>requestAnimationFrame(()=>
   requestAnimationFrame(()=>resolve(document.querySelector('[data-node-id="'+id+'"]').style.left)))),id);
  samples.push(performance.now()-start);
  assert.equal(position===left,Boolean(i%2),'Drag must move then restore the card');
 }
 await page.mouse.up();
 assert.deepEqual(await page.evaluate(async()=>(await import('./app.mjs')).individualCanvas('root',false)),raw);
 samples.sort((a,b)=>a-b);
 const p95=samples[Math.ceil(samples.length*.95)-1];
 console.log('THINK016 mouse '+JSON.stringify({width,p95}));
 if(p95>=100)console.warn('::warning::Think drag p95 reached 100 ms');
}
