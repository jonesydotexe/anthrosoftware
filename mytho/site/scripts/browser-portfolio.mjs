import {chromium,firefox,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import axe from 'axe-core';
const engine=process.argv[2]??'chromium';
const browsers={chromium,firefox,webkit};
assert(Object.hasOwn(browsers,engine) && process.argv.length<=3,
 'Usage: node scripts/browser-portfolio.mjs [chromium|firefox|webkit]');
const root=resolve('..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+sep))throw Error('path');res.setHeader('Content-Type',types[extname(p)]||'text/plain');res.end(await readFile(p))}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const projects=JSON.parse(await readFile('portfolio/projects.json','utf8'));
const {domains}=JSON.parse(await readFile('../../core/taxonomy.json','utf8'));
async function checkAccessibility(page, label) {
 // axe 4.11 re-fetches nested CSS imports via XHR relative to the document.
 // Resolve only those scanner requests against the importing stylesheet.
 const pattern=/\/site\/(core|components)\/[^/]+\.css$/;
 const resolveImport=route=>{
  const req=route.request();
  if(req.resourceType()!=='xhr')return route.continue();
  return route.continue({url:req.url().replace('/site/','/design/')});
 };
 await page.route(pattern,resolveImport);
 const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>({
  id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)
 }))).finally(()=>page.unroute(pattern,resolveImport));
 assert.deepEqual(result,[],label+' '+JSON.stringify(result));
}
let browser;
try{
browser=await browsers[engine].launch();
console.log(engine+' '+browser.version()+' / axe '+axe.version);
for(const [width,height] of [[360,800],[800,360],[768,1024],[1080,1920],[1920,1080]]){
const page=await browser.newPage({viewport:{width,height}});
console.log('Testing '+width+'x'+height);
const errors=[];
const styles=new Set();
page.on('response',r=>{
 if(r.request().resourceType()==='stylesheet' && r.ok())styles.add(new URL(r.url()).pathname);
});
page.on('pageerror',error=>errors.push(error.message));
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
page.on('requestfailed',r=>errors.push(r.url()));
await page.goto('http://127.0.0.1:'+server.address().port+'/site/index.html#devsecops');
for(const path of ['style','core/parameters','core/geometry','core/base','components/controls','components/panels']){
 assert(styles.has('/design/'+path+'.css'),'Missing shared stylesheet: '+path);
}
await page.locator('#audit-records > details').first().waitFor();
assert.equal(await page.locator('#audit-records > details').count(),projects.length);
assert.deepEqual(await page.locator('#audit-records > details > summary').allTextContents(),projects.map(p=>p.name+' · '+(p.version||'unverified')));
await page.locator('#audit-records > details > summary').first().click();
assert(await page.locator('#audit-records > details').first().evaluate(e=>e.open));
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'audit overflow '+width);
await page.locator('nav a[href="#changelog"]').click();
await page.locator('#change-records > details').first().waitFor();
assert.equal(await page.locator('#change-records').getAttribute('aria-live'),null);
assert.equal(await page.getByRole('status').getAttribute('aria-atomic'),'true');
await page.selectOption('#change-project','nlhe.poker');
assert((await page.locator('#change-records > details').count())>0);
await page.selectOption('#change-category','security');
assert.equal(await page.locator('#changelog [role=status]').innerText(),'0 entries');
assert.equal(await page.locator('#change-records > details').count(),0);
await page.selectOption('#change-category','');
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'changelog overflow '+width);
await page.addScriptTag({content:axe.source});
await checkAccessibility(page,'changelog');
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
for(const theme of ['dark','light']){
 if(theme==='light'){
  await page.locator('nav a[href="#options"]').click();
  const toggle=page.getByRole('button',{name:'light mode',exact:true});
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.press('Space');
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await page.locator('nav a[href="#development"]').click();
  await aide.waitFor({state:'visible'});
 }
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),theme);
 const rows=page.locator('#development .project');
 assert.equal(await rows.count(),domains.length);
 for(const [i,domain] of domains.entries()){
  const row=rows.nth(i);
  assert.equal(await row.locator('h2').innerText(),domain.product);
  const labels=row.locator('.tools-subheader span');
  assert.deepEqual(await labels.allInnerTexts(),domain.categories.map(c=>c.name));
  for(const label of await labels.all())assert(await label.isVisible());
 }
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),theme+' overflow '+width);
 await checkAccessibility(page,'development '+theme);
}
assert.deepEqual(errors,[]);
await page.close();console.log('Passed viewport '+width+'x'+height);
}
// Approximate the small CSS viewport of a zoomed desktop browser.
const zoom=await browser.newPage({viewport:{width:475,height:239}});
await zoom.goto('http://127.0.0.1:'+server.address().port+'/site/index.html#options');
async function checkFocus(id){
 await zoom.waitForFunction(id=>{
  const el=document.getElementById(id);
  const r=el.getBoundingClientRect();
  return document.activeElement===el && r.top>=0 && r.bottom<=innerHeight &&
   document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
 },id,{timeout:5000}).catch(async error=>{
  const actual=await zoom.evaluate(()=>[document.activeElement.id,document.activeElement.getBoundingClientRect().toJSON()]);
  throw new Error('Expected visible focus on '+id+', got '+JSON.stringify(actual),{cause:error});
 });
}
// Let the initial fragment and first control settle before pressing Tab.
await zoom.locator('#theme').focus();
await checkFocus('theme');
for(const [key,id] of [['Tab','scroll-on'],['Tab','scroll-off'],['Shift+Tab','scroll-on']]){
 await zoom.keyboard.press(key);
 await checkFocus(id);
}
// Reproduce a late fragment jump after focus has already been painted.
await zoom.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
 document.querySelector('#options').scrollIntoView({block:'start'});
 resolve();
}))));
await checkFocus('scroll-on');
await zoom.close();
console.log('Keyboard focus passed at 475x239');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
