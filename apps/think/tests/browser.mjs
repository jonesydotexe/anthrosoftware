import {benchmark} from './performance-browser.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base='http://127.0.0.1:8765/';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'ignore'});
let browser;
try {
  for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break}catch{}if(i===49)throw Error('Preview server unavailable');await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(base);await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042 vocabulary records'));
  await page.locator('#example').click();
  const map=page.locator('#mapview');await map.waitFor({state:'visible'});
  const card=map.locator('[data-node-id="index"]');
  const editor=map.locator('.map-inspector textarea').first();
  await card.focus();
  const current=map.locator('.map-card[tabindex="0"]');
  assert.equal(await current.count(),1);
  await page.keyboard.press('PageDown');
  assert(await current.evaluate(c=>c===document.activeElement&&c.dataset.nodeId!=='index'));
  await page.keyboard.press('Home');
  assert(await card.evaluate(c=>c===document.activeElement&&c.getAttribute('aria-pressed')==='true'));
  await page.keyboard.press('Enter');
  assert(await editor.evaluate(t=>t===document.activeElement));
  await page.keyboard.press('Escape');
  assert(await card.evaluate(c=>c===document.activeElement&&getComputedStyle(c).outlineStyle!=='none'));
  await page.keyboard.press('Space');
  assert(await editor.evaluate(t=>t===document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await map.getByRole('button',{name:'Zoom in',exact:true}).count(),1);
  assert.equal(await map.getByRole('button',{name:'Zoom out',exact:true}).count(),1);
  assert.equal(await map.getByRole('region',{name:/^Inspector for /}).count(),1);
  assert.equal(await map.getByRole('group',{name:'Scrollable reasoning mind map'}).count(),1);
  assert.equal(await card.getAttribute('aria-controls'),'map-inspector');
  await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'});
  assert(await card.evaluate(c=>getComputedStyle(c).transitionDuration==='0s'&&getComputedStyle(c).outlineStyle!=='none'));
  await page.emulateMedia({reducedMotion:'no-preference',forcedColors:'none'});
  console.log('THINK006 accessibility passed');
  await editor.fill('Test the map-first application');
  assert.match(await card.innerText(),/Test the map-first application/);
  const before=await card.evaluate(e=>({x:parseInt(e.style.left),y:parseInt(e.style.top)}));
  await card.focus();await card.press('Alt+ArrowRight');
  assert.equal(await card.evaluate(e=>parseInt(e.style.left)),before.x+16);
  await card.scrollIntoViewIfNeeded();const bb=await card.boundingBox();
  await page.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await page.mouse.down();
  await page.mouse.move(bb.x+bb.width/2+42,bb.y+bb.height/2+35,{steps:8});await page.mouse.up();
  await page.locator('#save').click();
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('think.reasoning.v1')));
  assert(stored.layout.index.x>before.x+16);
  const canvas=await (async()=>{await page.locator('#export-format').selectOption('canvas');const downloaded=page.waitForEvent('download');await page.locator('#export').click();return JSON.parse(await readFile(await (await downloaded).path(),'utf8'))})();
  assert.deepEqual([canvas.nodes.find(n=>n.id==='index').x,canvas.nodes.find(n=>n.id==='index').y],[stored.layout.index.x,stored.layout.index.y]);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#rose-status')?.textContent.includes('1042 vocabulary records'));
  assert.match(await page.locator('#mapview [data-node-id="index"]').innerText(),/Test the map-first application/);
  await page.locator('#mapview [data-node-id="index"]').click();await page.locator('#map-question').fill('What must be verified?');await page.getByRole('button',{name:'Investigate',exact:true}).click();
  assert.match(await page.locator('#mapview [data-node-id="index"]').innerText(),/What must be verified/);
  await page.getByRole('button',{name:'Parent',exact:true}).click();
  const raw={nodes:[{id:'custom-a',type:'text',text:'Original node',x:-120,y:-40,width:320,height:160},{id:'custom-b',type:'text',text:'Other node',x:300,y:100,width:240,height:100}],edges:[{id:'e',fromNode:'custom-a',toNode:'custom-b',fromSide:'right',toSide:'left',label:'supports',toEnd:'arrow'}]};
  await page.locator('#canvas-file').setInputFiles({name:'example.canvas',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Imported 2 nodes'));
  // The view frame is independent of the imported coordinates. Centre the actual
  // occupied bounds on both large and narrow viewports; preserve exact export data.
  for (const [width,height,explicit] of [[1440,900],[390,844],[844,390],[320,640],[1440,900,true],[390,900,true]]) {
    await page.setViewportSize({width,height});
    if(explicit)await page.getByRole('button',{name:'Fit map',exact:true}).click();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const centre=await page.locator('.map-viewport').evaluate(v=>{
      const r=v.getBoundingClientRect(),cards=[...v.querySelectorAll('.map-card')].map(c=>c.getBoundingClientRect());
      const l=Math.min(...cards.map(c=>c.left)),t=Math.min(...cards.map(c=>c.top)),rr=Math.max(...cards.map(c=>c.right)),b=Math.max(...cards.map(c=>c.bottom));
      return {dx:(l+rr)/2-(r.left+r.right)/2,dy:(t+b)/2-(r.top+r.bottom)/2,inside:l>=r.left&&rr<=r.right&&t>=r.top&&b<=r.bottom};
    });
    assert(centre.inside&&Math.abs(centre.dx)<3&&Math.abs(centre.dy)<3,JSON.stringify(centre));
  }

  await page.locator('#export-format').selectOption('canvas');const result=page.waitForEvent('download');await page.locator('#export').click();const restored=JSON.parse(await readFile(await (await result).path(),'utf8'));
  assert.deepEqual(restored,raw);
  await page.locator('#canvas-file').setInputFiles({name:'bad.canvas',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({nodes:raw.nodes,edges:[{id:'bad',fromNode:'custom-a',toNode:'missing'}]}))});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Import failed'));assert.equal(await page.locator('#mapview .map-card').count(),2);
  await page.evaluate(()=>localStorage.setItem('think.reasoning.v1','{broken'));
  await page.reload();
  const warning=page.getByRole('alert').filter({hasText:'original is protected'});
  await warning.waitFor({state:'visible'});
  await page.keyboard.press('Control+s');
  await page.locator('#save').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('think.reasoning.v1')),'{broken');
  const original=page.waitForEvent('download');
  await warning.getByText('Download original save').click();
  assert.equal(await readFile(await (await original).path(),'utf8'),'{broken');
  await page.locator('#example').click();
  await warning.getByText('Back up original and save current workspace').click();
  await warning.waitFor({state:'detached'});
  assert(await page.evaluate(()=>Object.keys(localStorage).some(key=>
    key.startsWith('think.reasoning.v1.recovery.')&&localStorage.getItem(key)==='{broken')));
  await page.reload();
  assert.equal(await page.getByRole('alert').count(),0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('think.reasoning.v1')).alternatives.length),3);
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed: editing, drag, persistence, nested inquiry, Canvas import/export, invalid input and runtime errors.');
  await page.close();
  await benchmark(browser,base);
} finally {
  await browser?.close();
  if(server.exitCode===null){server.kill();await once(server,'exit').catch(()=>{})}
}
