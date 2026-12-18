// Run on a fresh hosted desktop only. Never record a personal session.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {screenReader as reader} from '@guidepup/guidepup';

assert.equal(process.env.TEST_DESKTOP, 'github-hosted');
assert(['win32','darwin'].includes(process.platform));
const server=spawn(process.platform==='win32'?'python':'python3', ['-u','-m','http.server','0','--bind','127.0.0.1','--directory','..'],
 {stdio:['ignore','pipe','inherit']});
let browser;
const failures=[];
async function hear(label, action, expected){
 // Allow VoiceOver's delayed usage hint to finish before moving focus again.
 if(process.platform==='darwin')await delay(2500);
 const {spokenPhrase}=await reader.capture(action,{capture:true,timeout:10000});
 console.log(JSON.stringify({label,spokenPhrase}));
 if(!expected.test(spokenPhrase))failures.push(label);
}
try{
 const [banner]=await once(server.stdout,'data');
 const port=/port (\d+)/.exec(String(banner))[1];
 browser=await chromium.launch({headless:false,args:['--force-renderer-accessibility']});
 console.log(process.platform==='win32'?'NVDA':'macOS VoiceOver','Chromium',browser.version());
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+port+'/site/#options');
 await reader.start();
 try{
  await page.bringToFront();
  const focus=selector=>()=>page.locator(selector).focus();
  const press=key=>()=>page.keyboard.press(key);
  // Establish a known position after reader startup, then test a real Tab.
  const options=page.locator('nav a[href="#options"]');
  await reader.capture(()=>options.focus(),{capture:true,timeout:10000});
  assert(await options.evaluate(el=>el===document.activeElement));
  await hear('theme',press('Tab'),/light mode/i);
  assert(await page.locator('#theme').evaluate(el=>el===document.activeElement));
  await hear('activate theme',press('Space'),/^(?!.*\bnot (pressed|selected)\b).*\b(pressed|selected)\b/is);
  assert.equal(await page.locator('#theme').getAttribute('aria-pressed'),'true');
  await hear('forward',press('Tab'),/continuous/i);
  await hear('next',press('Tab'),/discrete.*\b(pressed|selected)\b/is);
  await hear('reverse',press('Shift+Tab'),/continuous/i);
  assert(await page.locator('#scroll-on').evaluate(el=>el===document.activeElement));
  await page.locator('nav a[href="#changelog"]').click();
  await page.locator('#change-project option[value="nlhe.poker"]').waitFor({state:'attached'});
  await hear('project',focus('#change-project'),/project/i);
  await hear('category',focus('#change-category'),/category/i);
  await page.selectOption('#change-project','nlhe.poker');
  await page.locator('#change-category').focus();
  await hear('empty results',()=>page.selectOption('#change-category','security'),/\b(0|zero) entries/i);
  assert.equal(await page.getByRole('status').innerText(),'0 entries');
  assert.deepEqual(failures,[]);
 }finally{
  await reader.stop();
 }
}finally{
 server.kill();
 await browser?.close();
}
