import assert from 'node:assert/strict';

export async function searchBenchmark(page){
 const rows=await page.evaluate(async()=>{
  const {catalogue}=await import('./discovery.mjs');
  const output=[];
  for(const size of [100,500,1500]){
   const notes=Array.from({length:size},(_,i)=>({
    id:'z-'+i,text:'Station '+i+'\nField observation on water quality #area'+(i%10),
    links:['z-'+((i+1)%size)]
   }));
   const start=performance.now(),db=catalogue(notes),build=performance.now()-start;
   for(const [kind,query] of [['typo','statoin #area3'],['tag','#area3'],['miss','xxxxxzzzz']]){
    const run=()=>{
     const t=performance.now(),hits=db.search(query),elapsed=performance.now()-t;
     if(hits.length!==(kind==='miss'?0:size/10)||hits.some(h=>!h.tags.includes('area3')))throw Error('Incorrect '+kind+' results');
     return elapsed;
    };
    for(let i=0;i<5;i++)run();
    const samples=Array.from({length:40},run).sort((a,b)=>a-b);
    output.push({size,kind,build,median:(samples[19]+samples[20])/2,p95:samples[37]});
   }
  }
  return output;
 });
 for(const row of rows){
  assert(Number.isFinite(row.p95));
  console.log('THINK009 search '+JSON.stringify(row));
 }
}

export async function mobileDiscovery(browser,base){
 for(const width of [360,390]){
  const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width,height:800}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(base);
   const btn=(label,root=page)=>root.getByRole('button',{name:label,exact:true});
   const dialog=page.getByRole('dialog');
   const query=dialog.getByRole('searchbox');
   const result=name=>dialog.locator('.search-results button').filter({hasText:name}).first();
   const selected=page.locator('.map-card[aria-pressed=true]');
   const open=async label=>{
    await btn(label).tap();
    await dialog.waitFor({state:'visible'});
    assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().right<=innerWidth+1));
    assert(await dialog.evaluate(d=>[...d.querySelectorAll('input,button,select')].filter(e=>e.getClientRects().length)
      .every(e=>e.offsetHeight>=44&&e.offsetWidth>=44)));
   };
   for(const text of ['Atlas\n#study','River\nAtlas #study','Delta\n#water']){
    await btn('+ Note').tap();
    await page.getByLabel('Note · first line is the title',{exact:true}).fill(text);
   }
   await page.locator('#save').tap();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Entire investigation'));
   await page.reload();
   await open('Find notes');
   await dialog.getByLabel('Filter by tag').selectOption('study');
   assert.equal(await dialog.locator('.search-results button').count(),2);
   await query.fill('rivver');
   await result('River').tap();
   assert.match(await selected.innerText(),/River/i);
   await open('Related notes');
   await result('Atlas').tap();
   await open('Unlinked mentions');
   await result('River').tap();
   await page.getByLabel('Link to note',{exact:true}).selectOption({index:0});
   await btn('Link').tap();
   await open('Neighbourhood');
   await dialog.getByLabel('Maximum distance').selectOption('1');
   await page.setViewportSize({width:800,height:width});
   await btn('Highlight on map',dialog).tap();
   assert.equal(await page.locator('[data-near=neighbour]').count(),1);
   await btn('Clear neighbourhood').tap();
   assert.equal(await page.locator('[data-near]').count(),0);
   await open('Find notes');
   await query.fill('zzzzzzz');
   await dialog.getByText('No matching notes',{exact:true}).waitFor();
   await btn('Close',dialog).tap();
   assert.deepEqual(errors,[]);
   console.log('THINK009 touch passed '+width+'x800 and landscape');
  }finally{await page.close()}
 }
}
