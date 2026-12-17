import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import axe from 'axe-core';
const root=resolve('..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+sep))throw Error('path');res.setHeader('Content-Type',types[extname(p)]||'text/plain');res.end(await readFile(p))}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const projects=JSON.parse(await readFile('portfolio/projects.json','utf8'));
let browser;
try{
browser=await chromium.launch();
for(const [width,height] of [[360,800],[800,360],[768,1024],[1080,1920],[1920,1080]]){
const page=await browser.newPage({viewport:{width,height}});
await page.goto('http://127.0.0.1:'+server.address().port+'/site/index.html#devsecops');
await page.locator('#audit-records > details').first().waitFor();
assert.equal(await page.locator('#audit-records > details').count(),projects.length);
assert.deepEqual(await page.locator('#audit-records > details > summary').allTextContents(),projects.map(p=>p.name+' · '+(p.version||'unverified')));
await page.locator('#audit-records > details > summary').first().click();
assert(await page.locator('#audit-records > details').first().evaluate(e=>e.open));
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'audit overflow '+width);
await page.locator('nav a[href="#changelog"]').click();
await page.locator('#change-records > details').first().waitFor();
await page.selectOption('#change-project','nlhe.poker');
assert((await page.locator('#change-records > details').count())>0);
await page.selectOption('#change-category','security');
assert.equal(await page.locator('#change-records > details').count(),0);
await page.selectOption('#change-category','');
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'changelog overflow '+width);
await page.addScriptTag({content:axe.source});
const result=await page.evaluate(async()=>await window.axe.run());
assert.equal(result.violations.length,0,JSON.stringify(result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
await page.locator('nav a[href="#development"]').click();
const aide=page.locator('#development .aide');
await page.waitForURL(url=>url.hash==='#development',{timeout:5000});
await aide.waitFor({state:'visible',timeout:5000});
assert(await aide.isVisible(),'aide section hidden');
assert.deepEqual(await page.locator('#development .project h2').allTextContents(),['choice','adventure','desk','knowledge','tools']);
assert.deepEqual(await page.locator('#development .project-subheader').allTextContents(),['decision and uncertainty','interactive worlds','personal computing','relational understanding','personal agency']);
assert.deepEqual(await page.locator('.project-p .tools-subheader span').allTextContents(),['recall','speak','plan','learn','think']);
const definitions=[
 ['logos','reason',['circle:cx=30,cy=30,r=20','path:d=M10 30H50M30 10V50']],
 ['telos','purpose',['path:d=M30 8L8 48H52ZM30 8V48']],
 ['eidos','form',['rect:x=10,y=10,width=40,height=40','rect:x=20,y=20,width=20,height=20']],
 ['kosmos','world',['circle:cx=30,cy=30,r=21','ellipse:cx=30,cy=30,rx=10,ry=21','path:d=M9 30H51']],
 ['aion','continuity',['path:d=M30 30C3-8 3 68 30 30C57-8 57 68 30 30Z']],
 ['ousia','being',['circle:cx=30,cy=30,r=21','circle:cx=30,cy=30,r=10','circle:cx=30,cy=30,r=2,fill=currentColor']]
];
assert.equal(await page.locator('#development .tools-subheader span').count(),25);
assert.equal(await aide.locator('.cells .cell').count(),6);
for(let i=0;i<definitions.length;i++){
 const [name,meaning,shapes]=definitions[i],cell=aide.locator('.cell').nth(i),svg=cell.locator('svg');
 assert.equal(await cell.locator('span').innerText(),name);
 assert.equal(await cell.locator('small').innerText(),meaning);
 const actual=await svg.evaluate(el=>({
  viewBox:el.getAttribute('viewBox'),stroke:el.getAttribute('stroke'),
  strokeWidth:el.getAttribute('stroke-width'),fill:el.getAttribute('fill'),
  hidden:el.getAttribute('aria-hidden'),focusable:el.getAttribute('focusable'),
  shapes:Array.from(el.children).map(c=>c.tagName.toLowerCase()+':'+Array.from(c.attributes).map(a=>a.name+'='+a.value).join(','))
 }));
 assert.deepEqual(actual,{viewBox:'0 0 60 60',stroke:'currentColor',strokeWidth:'1.4',fill:'none',hidden:'true',focusable:'false',shapes},name+' geometry');
 const rect=await svg.boundingBox();
 assert.equal(Math.round(rect.width),64,name+' width');
 assert.equal(Math.round(rect.height),64,name+' height');
 const cellRect=await cell.boundingBox();
 assert(Math.abs((rect.x+rect.width/2)-(cellRect.x+cellRect.width/2))<1,name+' central alignment');
}
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'aide overflow '+width);
await page.close();console.log('Passed viewport '+width+'x'+height);
}
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
