import './node-storage.mjs';
import fs from 'node:fs'; import assert from 'node:assert/strict';
// Simulate asynchronous acquisition. Browser tests exercise real contention.
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
 locks:{request:async (key,options,fn)=>{await Promise.resolve();return fn()}}
}});
const data=fs.readFileSync(new URL('../core/rose/vocabulary.json',import.meta.url),'utf8');
assert.equal(JSON.parse(data).entries.length,1042);
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(data)});
class E {
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.value='';this.events={};this.textContent='';this.classList={add(){},toggle(){},remove(){}};this.checked=false;this.selectionStart=0;this.selectionEnd=0;this.disabled=false;}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} addEventListener(n,f){this.events[n]=f} focus(){this.events.focus?.()} click(){return this.onclick?.()} setAttribute(){}
 find(fn){for(const child of this.children){if(!(child instanceof E))continue;if(fn(child))return child;const x=child.find(fn);if(x)return x}}
 querySelector(s){return this.find(x=>s.startsWith('[data-id=')?x.dataset.id===s.split('"')[1]:x.tag===s)}
 querySelectorAll(s){const results=[];const scan=n=>{for(const x of n.children)if(x instanceof E){if(x.tag===s)results.push(x);scan(x)}};scan(this);return results}
 setRangeText(v,a,b){this.value=this.value.slice(0,a)+v+this.value.slice(b);this.selectionStart=this.selectionEnd=a+v.length}
 dispatchEvent(e){this.events[e.type]?.(e)}
}
const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};el('rose-data').textContent=data;el('stage').value='1024';
globalThis.document={body:new E('body'),getElementById:el,createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),createTextNode:x=>x,addEventListener(){}};
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};globalThis.confirm=()=>true;
const {wikiGraph,canvasGraph,noteMarkdown,zipFiles,example,fullGraph,createBranch,localMapGraph,openInvestigation,fullMarkdown,addMapRecord,mapNodeBinding,mapLayout,individualCanvas,localCanvas,writePosition,parseCanvas,importCanvas}=await import('../app.mjs');
assert.match(el('rose-status').textContent,/1042 vocabulary records/);assert.equal(el('mapview').hidden,false);assert(el('mapview').find(x=>x.className==='map-card'));el('view-toggle').click();
assert.equal(el('step').querySelectorAll('textarea').length,7);
let q=el('step').querySelector('textarea');q.value='I can';q.selectionStart=q.selectionEnd=q.value.length;q.focus();el('rose-toggle').click();q.dispatchEvent({type:'input'});
assert.equal(el('suggestions').children[0].textContent,'be');el('suggestions').children[0].click();assert.equal(q.value,'I can be');
el('example').click();el('view-toggle').click();await el('save').click();let saved=JSON.parse(store.get('think.reasoning.v1'));assert.equal(saved.alternatives.length,3);assert.equal(saved.evidence.length,2);
el('next').click();const add=el('step').find(n=>n.textContent==='+ Add alternative');add.click();const fields=el('step').querySelectorAll('textarea');assert.equal(fields.length,4);fields[3].value='A fourth alternative';fields[3].dispatchEvent({type:'input'});await el('save').click();saved=JSON.parse(store.get('think.reasoning.v1'));assert.equal(saved.alternatives[3].text,'A fourth alternative');
el('next').click();el('next').click();assert.equal(el('step').querySelectorAll('textarea').length,2);el('next').click();el('next').click();assert.equal(el('step').querySelectorAll('textarea').length,3);
const conclusion=el('step').querySelector('textarea');conclusion.value='A provisional conclusion';conclusion.dispatchEvent({type:'input'});await el('save').click();assert.equal(JSON.parse(store.get('think.reasoning.v1')).conclusion,'A provisional conclusion');
el('new').click();el('view-toggle').click();assert.equal(el('step').querySelectorAll('textarea').length,7);assert.equal(el('step').querySelector('textarea').value,'');
console.log('PASS: exact ROSE data, 5W1H fields, contextual insertion, example, alternatives, navigation, evidence, review, save and reset. Simulated DOM, not real browser.');

const graph=wikiGraph(example()),cf=canvasGraph(graph,true),ct=canvasGraph(graph,false);
assert.equal(cf.nodes.length,graph.notes.size);assert(cf.nodes.every(x=>x.type==='file'));assert(ct.nodes.every(x=>x.type==='text'));
assert(cf.edges.some(x=>x.label==='supports'));assert(cf.edges.some(x=>x.label==='challenges'));
const entries=[...graph.notes.values()].map(n=>[n.id+'.md',noteMarkdown(n,graph)]);
entries.push(['mindmap.canvas',JSON.stringify(cf,null,2)]);
assert((await zipFiles(entries).arrayBuffer()).byteLength>0);
assert(ct.nodes.length);
console.log('PASS: generated file-linked and standalone canvas and ZIP.')

el('example').click();const map=el('mapview');assert(map.find(x=>x.className==='map-card'));let g=localMapGraph();const a=[...g.notes.values()].find(n=>n.group==='alternatives');
assert(a);const branch=createBranch(a,'What would establish whether this is useful?');assert(branch);
const frame=localMapGraph().notes.get('frame-why');const sub=createBranch(frame,'Why is that important?');
assert.equal(sub.parent,branch.id);await el('save').click();const savedTree=JSON.parse(store.get('think.reasoning.v1'));assert.equal(savedTree.branches.length,2);assert.equal(savedTree.branches[1].parent,branch.id);
openInvestigation('root',true);g=localMapGraph();assert(g.notes.has('child-'+branch.id));assert(g.relations.some(e=>e.to==='child-'+branch.id&&e.from===a.id));
const full=fullGraph();assert(full.notes.has('b-'+branch.id+'-index'));assert(full.notes.has('b-'+sub.id+'-index'));assert(full.relations.some(e=>e.to==='b-'+sub.id+'-index'&&e.from==='b-'+branch.id+'-frame-why'));assert(fullMarkdown().includes('Why is that important?'));
const allEntries=[...full.notes.values()].map(n=>[n.id+'.md',noteMarkdown(n,full)]);
allEntries.push(['mindmap.canvas',JSON.stringify(canvasGraph(full,true),null,2)]);
assert((await zipFiles(allEntries).arrayBuffer()).byteLength>0);
console.log('PASS: recursive creation, parent-child anchors, root navigation, persistent tree payload, graph and Markdown exports.');

openInvestigation('root',true);
let current=el('mapview').querySelector('textarea');assert(current);current.value='Directly edited question';current.dispatchEvent({type:'input'});assert.equal(localMapGraph().notes.get('index').body,'Directly edited question');
let newRec=addMapRecord('evidence');let editor=el('mapview').querySelector('textarea');editor.value='Direct observation';editor.dispatchEvent({type:'input'});
let ev=[...localMapGraph().notes.values()].find(n=>n.anchor==='evidence:'+newRec.id);assert(ev.body.includes('Direct observation'));
let bind=mapNodeBinding(ev);bind.record.item.source='Notebook';bind.record.item.stance='supports';bind.record.item.target=example().alternatives[0].id;
await el('save').click();let session=JSON.parse(store.get('think.reasoning.v1'));assert(session.evidence.some(x=>x.text==='Direct observation'&&x.source==='Notebook'));assert.equal(session.question,'Directly edited question');
console.log('PASS map-first initial state, direct root editing, add evidence, direct record editing, persistence');

openInvestigation('root',true);
const rootMap=el('mapview');const rootCard=rootMap.find(n=>n.dataset.nodeId==='index');assert(rootCard);
const initial={x:parseInt(rootCard.style.left),y:parseInt(rootCard.style.top)};
rootCard.events.pointerdown({button:0,pointerId:1,clientX:100,clientY:100});
rootCard.events.pointermove({pointerId:1,clientX:185,clientY:151,preventDefault(){}});
rootCard.events.pointerup({pointerId:1});
const moved={x:parseInt(rootCard.style.left),y:parseInt(rootCard.style.top)};
assert.equal(moved.x,initial.x+100);assert.equal(moved.y,initial.y+60);
rootCard.events.keydown({altKey:true,key:'ArrowRight',preventDefault(){}});
moved.x+=16;assert.equal(parseInt(rootCard.style.left),moved.x);
await el('save').click();let persisted=JSON.parse(store.get('think.reasoning.v1'));assert.deepEqual(persisted.layout.index,moved);
openInvestigation('root',true);assert.equal(parseInt(el('mapview').find(n=>n.dataset.nodeId==='index').style.left),moved.x);
let exact=individualCanvas('root');let exported=exact.nodes.find(x=>x.id==='index');assert.equal(exported.x,moved.x);assert.equal(exported.y,moved.y);assert.equal(exported.width,224);
let overview=canvasGraph(fullGraph(),true);let exportedRoot=overview.nodes.find(x=>x.id==='index');assert.equal(exportedRoot.x,moved.x);assert.equal(exportedRoot.y,moved.y);
let first=persisted.branches[0];openInvestigation(first.id,true);let nestedCard=el('mapview').find(n=>n.dataset.nodeId==='index');const initialChild=parseInt(nestedCard.style.left);nestedCard.events.keydown({altKey:true,key:'ArrowRight',preventDefault(){}});let childCanvas=individualCanvas(first.id);assert.equal(childCanvas.nodes.find(n=>n.id==='b-'+first.id+'-index').x,initialChild+16);
await el('save').click();persisted=JSON.parse(store.get('think.reasoning.v1'));assert.equal(persisted.branches[0].data.layout.index.x,initialChild+16);assert.deepEqual(persisted.layout.index,moved);
const before=individualCanvas('root').nodes.find(n=>n.id==='index');openInvestigation('root',true);addMapRecord('alternatives');const after=individualCanvas('root').nodes.find(n=>n.id==='index');assert.deepEqual([before.x,before.y],[after.x,after.y]);
console.log('PASS actual pointer handlers at 85% zoom, keyboard nudge, save payload, restored map, exact per-map Canvas coords, combined coordinates and preservation when adding nodes');
let exportBlob;
URL.createObjectURL=b=>{exportBlob=b;return 'blob:test'};URL.revokeObjectURL=()=>{};
el('export-format').value='wiki';el('export').click();
assert(exportBlob instanceof Blob);assert((await exportBlob.arrayBuffer()).byteLength>0);console.log('PASS actual export button generated ZIP');

const raw={nodes:[{id:'a',type:'text',text:'What is evidence?',x:-450,y:-125,width:280,height:160,color:'4'},{id:'b',type:'file',file:'folder/My note.md',subpath:'#Heading',x:35,y:30,width:300,height:150},{id:'c',type:'link',url:'https://example.org',x:370,y:80,width:220,height:130},{id:'d',type:'group',label:'Topic',background:'image.png',backgroundStyle:'cover',x:-600,y:-200,width:1300,height:450}],edges:[{id:'e1',fromNode:'a',toNode:'b',label:'supports',fromSide:'right',toSide:'left',fromEnd:'none',toEnd:'arrow',color:'4'},{id:'e2',fromNode:'b',toNode:'c',label:'related',toEnd:'none'}]};
assert.throws(()=>parseCanvas({nodes:raw.nodes,edges:[{id:'bad',fromNode:'a',toNode:'MISSING'}]}),/missing node/);
assert(importCanvas(raw,'test.canvas',true));const actual=individualCanvas('root',false);
assert.deepEqual(actual.nodes,raw.nodes);assert.deepEqual(actual.edges,raw.edges);
const rootGraph=localMapGraph();const importedNode=[...rootGraph.notes.values()].find(n=>n.raw?.id==='a');assert(importedNode);
const importedCard=el('mapview').find(n=>n.dataset.nodeId===importedNode.id);assert(importedCard);importedCard.click();const importedEditor=el('mapview').querySelector('textarea');importedEditor.value='Edited text';importedEditor.dispatchEvent({type:'input'});
importedCard.events.keydown({altKey:true,key:'ArrowRight',preventDefault(){}});
const edited=individualCanvas('root',false);assert.equal(edited.nodes.find(n=>n.id==='a').x,-434);assert.equal(edited.nodes.find(n=>n.id==='a').text,'Edited text');assert.deepEqual(edited.edges,raw.edges);
const subBranch=createBranch(importedNode,'What supports this?');assert(subBranch);await el('save').click();const got=JSON.parse(store.get('think.reasoning.v1'));assert.equal(got.canvas.nodes.length,4);assert.equal(got.branches.length,1);
const combined=canvasGraph(fullGraph(),false);assert(combined.nodes.some(n=>n.id==='a'&&n.x===-434));assert(combined.edges.some(e=>e.id==='e1'&&e.label==='supports'));
openInvestigation('root',true);el('export-format').value='wiki';el('export').click();assert((await exportBlob.arrayBuffer()).byteLength>0);
console.log('PASS imported text/file/link/group, signed coords, exact dimensions, edge IDs, endpoints, labels, direction, editing, keyboard move, questioning, persistence and re-export');

// The actual import/export action generates a store-only ZIP. Validate its contents,
// not merely the Blob length. No disk or external unzip dependency.
const bytes=new DataView(await exportBlob.arrayBuffer());
const decoder=new TextDecoder(),members=new Map();
let offset=0;
while(bytes.getUint32(offset,true)===0x04034b50){
  const size=bytes.getUint32(offset+18,true),nameLength=bytes.getUint16(offset+26,true),extraLength=bytes.getUint16(offset+28,true);
  const name=decoder.decode(new Uint8Array(bytes.buffer,offset+30,nameLength));
  const start=offset+30+nameLength+extraLength;
  // Simulate asynchronous acquisition. Browser tests exercise real contention.
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
 locks:{request:async (key,options,fn)=>{await Promise.resolve();return fn()}}
}});
const data=new Uint8Array(bytes.buffer,start,size);
  let crc=0xffffffff;
  for(const b of data){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  assert.equal((crc^0xffffffff)>>>0,bytes.getUint32(offset+14,true));
  assert(!members.has(name));members.set(name,decoder.decode(data));offset=start+size;
}
assert(members.has('root-map.canvas'));assert(members.has('mindmap.canvas'));
for(const [name,content] of members){
  if(name.endsWith('.canvas')){
    const c=JSON.parse(content),ids=new Set(c.nodes.map(n=>n.id));
    assert.equal(ids.size,c.nodes.length);
    for(const edge of c.edges){assert(ids.has(edge.fromNode));assert(ids.has(edge.toNode))}
    for(const n of c.nodes)if(n.type==='file'&&!members.has(n.file))assert.equal(n.file,'folder/My note.md'); // expected retained external reference
  }else if(name.endsWith('.md')){
    for(const [,ref] of content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g))assert(members.has(ref+'.md'),name+': '+ref);
  }
}
assert.equal(JSON.parse(members.get('root-map.canvas')).nodes.find(n=>n.id==='a').x,-434);
console.log('PASS ZIP CRC, archive Wikilinks, Canvas endpoints and signed coordinates');

// Fit changes visual frame only, including negative imported coordinates.
assert(importCanvas(raw,'fit.canvas',true));
const fitRoot=el('mapview'),fitView=fitRoot.find(n=>n.className==='map-viewport'),fitExtent=fitRoot.find(n=>n.className==='map-extent');
fitView.clientWidth=380;fitView.clientHeight=300;
fitRoot.find(n=>n.textContent==='Fit map').click();
assert(parseInt(fitExtent.style.width)<=380);assert(parseInt(fitExtent.style.height)<=300);
assert.deepEqual(individualCanvas('root',false),raw);
console.log('PASS fit-map presentation dimensions leave imported Canvas unchanged');

// Simulate actual container measurements independently of the window size.
let watcher;
globalThis.ResizeObserver=class {
 constructor(fn){this.notify=fn;watcher=this}
 observe(view){this.view=view;view.clientWidth=1100;view.clientHeight=610}
 disconnect(){this.closed=true}
};
assert(importCanvas(raw,'responsive.canvas',true));
const observed=watcher, viewport=observed.view;
const extent=fitRoot.find(n=>n.className==='map-extent');
const world=fitRoot.find(n=>n.className==='map-world');
const scale=()=>Number(world.style.transform.slice(6,-1));
const resize=(width,height)=>{
 viewport.clientWidth=width;viewport.clientHeight=height;observed.notify();
};
const checkFit=(w,h)=>{
 // The group bounds enclose all nodes. Include 48px padding on each side.
 assert.equal(scale(),Math.min(1.2,(w-6)/1396,(h-6)/546));
 assert(parseInt(extent.style.width)<=w&&parseInt(extent.style.height)<=h);
 assert.equal(viewport.scrollLeft,0);assert.equal(viewport.scrollTop,0);
 assert.deepEqual(individualCanvas('root',false),raw);
};
checkFit(1100,610);
await el('save').click();
const savedBeforeResize=store.get('think.reasoning.v1');
for(const [w,h] of [[360,440],[812,280],[320,350],[1200,310],[2200,1100]]){
 resize(w,h);checkFit(w,h);
}
const beforeHide=scale();
resize(0,0);assert.equal(scale(),beforeHide);
resize(390,420);checkFit(390,420);
const grabbed=fitRoot.find(n=>n.dataset.nodeId);
grabbed.events.pointerdown({button:0,pointerId:7,clientX:50,clientY:40});
const held=scale();resize(750,280);assert.equal(scale(),held);
grabbed.events.pointercancel({pointerId:7});checkFit(750,280);
fitRoot.find(n=>n.textContent==='+').click();
const manual=scale();resize(1050,300);assert.equal(scale(),manual);
fitRoot.find(n=>n.textContent==='Fit width').click();
resize(1200,280);assert.equal(scale(),1194/1396);
fitRoot.find(n=>n.textContent==='Fit map').click();checkFit(1200,280);
await el('save').click();assert.equal(store.get('think.reasoning.v1'),savedBeforeResize);
openInvestigation('root',true);
assert(observed.closed);
const activeWorld=fitRoot.find(n=>n.className==='map-world');
const activeTransform=activeWorld.style.transform;
resize(300,300);assert.equal(activeWorld.style.transform,activeTransform);
assert.deepEqual(individualCanvas('root',false),raw);
console.log('PASS initial fit, rotation, hidden view, drag deferral, manual zoom, fit width, cleanup and saved coordinates');

// Send touch events through the card and viewport listeners in bubbling order.
const surface=watcher.view;
const bounds=surface.children[0];
const touchWorld=bounds.children[0];
const touchScale=()=>Number(touchWorld.style.transform.slice(6,-1));
const touchCard=fitRoot.find(n=>n.dataset.nodeId===importedNode.id);
const otherCard=fitRoot.find(n=>n.dataset.nodeId&&n!==touchCard);
bounds.getBoundingClientRect=()=>({left:-surface.scrollLeft,top:-surface.scrollTop});
touchWorld.getBoundingClientRect=bounds.getBoundingClientRect;
function finger(type,id,x,y,target=surface){
 const event={type,pointerType:'touch',pointerId:id,button:0,clientX:x,clientY:y,
  target:{closest:()=>target===surface?null:target},preventDefault(){}};
 if(target!==surface)target.events[type]?.(event);
 surface.events[type](event);
}
finger('pointerdown',1,200,200,touchCard);
finger('pointermove',1,206,205,touchCard);
finger('pointerup',1,206,205,touchCard);
assert.deepEqual(individualCanvas('root',false),raw);
finger('pointerdown',2,200,200,touchCard);
finger('pointerdown',3,400,200,otherCard);
const originalZoom=touchScale();
finger('pointermove',3,500,200,otherCard);
assert.equal(touchScale(),originalZoom*1.5);
assert(Math.abs((surface.scrollLeft+350)/touchScale()-300/originalZoom)<1e-6);
finger('pointerup',3,500,200,otherCard);
finger('pointermove',2,280,200,touchCard);
finger('pointerup',2,280,200,touchCard);
let stopped=false;
surface.events.click({detail:1,pointerType:'touch',preventDefault(){},stopPropagation(){stopped=true}});
assert(stopped);
surface.events.click({detail:0,stopPropagation(){assert.fail('keyboard click blocked')}});
const sx=surface.scrollLeft,sy=surface.scrollTop;
finger('pointerdown',4,200,200);
finger('pointermove',4,165,170);
assert.equal(surface.scrollLeft,sx+35);assert.equal(surface.scrollTop,sy+30);
finger('pointercancel',4,165,170);
finger('lostpointercapture',4,165,170);
finger('pointermove',4,20,10);
assert.equal(surface.scrollLeft,sx+35);
assert.deepEqual(individualCanvas('root',false),raw);
await el('save').click();assert.equal(store.get('think.reasoning.v1'),savedBeforeResize);
finger('pointerdown',5,200,200,touchCard);
finger('pointermove',5,200+40*touchScale(),200+20*touchScale(),touchCard);
finger('pointerup',5,250,230,touchCard);
const expected=structuredClone(raw);
expected.nodes[0].x+=40;expected.nodes[0].y+=20;
assert.deepEqual(individualCanvas('root',false),expected);
finger('pointerdown',6,100,100);
finger('pointerdown',7,200,100);
finger('pointermove',7,500,100);assert.equal(touchScale(),1.5);
finger('pointermove',7,101,100);assert.equal(touchScale(),.05);
finger('pointercancel',6,100,100);finger('pointerup',7,101,100);
fitRoot.find(n=>n.textContent==='Fit map').click();
surface.clientWidth=390;watcher.notify();assert.equal(touchScale(),384/1396);
assert.deepEqual(individualCanvas('root',false),expected);
console.log('PASS touch threshold, two-card pinch, anchor, click suppression, pan, cancellation, scaled drag, zoom limits and refit');
finger('pointerdown',8,100,100,touchCard);
finger('pointermove',8,125,100,touchCard);
const atHandoff=individualCanvas('root',false);
assert.notEqual(atHandoff.nodes[0].x,expected.nodes[0].x);
finger('pointerdown',9,225,100);
finger('pointermove',8,75,100,touchCard);
finger('pointerup',8,75,100,touchCard);
finger('pointermove',9,250,140);
finger('pointerup',9,250,140);
assert.deepEqual(individualCanvas('root',false),atHandoff);
console.log('PASS active drag hands off to pinch without additional node movement');

// Keyboard route includes overlapping nodes without writing layout coordinates.
let focused;
E.prototype.focus=function(){focused=this};
E.prototype.setAttribute=function(k,v){(this.attrs??={})[k]=v};
const accessible={nodes:[0,1,2,3].map((i)=>({type:'text',id:'k'+i,text:'Card '+i,
 x:i===0?0:400,y:i<2?0:300,width:200,height:120})),edges:[]};
assert(importCanvas(accessible,'keyboard.canvas',true));
const kbCards=fitRoot.querySelectorAll('button').filter(c=>c.className==='map-card');
assert.equal(kbCards.length,4);
const pressKey=(from,key,to)=>{
 let consumed=false;
 kbCards[from].events.keydown({key,preventDefault(){consumed=true}});
 assert(consumed);
 assert.equal(focused,kbCards[to]);
 assert.deepEqual(kbCards.map(c=>c.tabIndex),kbCards.map((_,i)=>i===to?0:-1));
 assert.equal(focused.attrs['aria-pressed'],'true');
};
pressKey(0,'ArrowRight',1);
pressKey(1,'ArrowDown',2);
pressKey(2,'PageDown',3);
pressKey(3,'PageUp',2);
pressKey(2,'ArrowUp',1);
pressKey(1,'ArrowLeft',0);
pressKey(0,'End',3);
pressKey(3,'Home',0);
kbCards[0].events.keydown({key:'ArrowRight',ctrlKey:true,preventDefault(){assert.fail()}});
assert.equal(focused,kbCards[0]);
kbCards[0].onclick({detail:0});
assert.equal(focused.tag,'textarea');
const kbInspector=fitRoot.find(n=>n.id==='map-inspector');
kbInspector.events.keydown({key:'Escape',preventDefault(){}});
assert.equal(focused,kbCards[0]);
assert.deepEqual(individualCanvas('root',false),accessible);
console.log('PASS keyboard spatial and linear navigation, overlap, roving focus, editor return and Canvas integrity');

// Exercise actual note controls, persistent IDs and graph projections.
el('new').click();
const view7=el('mapview');
const control7=label=>view7.find(x=>x.tag==='button'&&x.textContent===label);
const select7=label=>view7.find(x=>x.attrs?.['aria-label']===label);
const edit7=value=>{
 const t=view7.querySelector('textarea');t.value=value;t.dispatchEvent({type:'input'});
};
const create7=value=>{
 control7('+ Note').click();edit7(value);
 return view7.find(x=>x.dataset.nodeId?.startsWith('z-')&&x.tabIndex===0).dataset.nodeId;
};
const first7=create7('Alpha'),second7=create7('Beta'),third7=create7('Gamma');
assert.equal(new Set([first7,second7,third7]).size,3);
const picker7=()=>select7('Browse notes and orphans');
const go7=id=>{const pick=picker7();pick.value=id;pick.onchange()};
const link7=(to,both=false)=>{
 select7('Link to note').value=to;
 control7(both?'Link both ways':'Link').click();
};
assert.match(picker7().children[0].textContent,/Orphans \(3\)/);
link7(first7);
assert.match(picker7().children[0].textContent,/Orphans \(1\)/);
const jump7=id=>view7.find(x=>x.tag==='button'&&x.textContent.endsWith(' · '+id.slice(-8))).click();
jump7(first7);
assert(view7.find(x=>x.textContent==='Backlinks (1)'));
jump7(third7);
assert.equal(focused.dataset.nodeId,third7);
link7(second7,true);
assert.match(picker7().children[0].textContent,/Orphans \(0\)/);
go7(first7);edit7('Renamed | [[title]]');
const g7=fullGraph();
assert.equal(g7.notes.get(first7).title,'Renamed | [[title]]');
assert(noteMarkdown(g7.notes.get(third7),g7).includes('[['+first7+'|'));
assert(fullMarkdown().includes('Backlink [['+third7+']]'));
const canvas7=individualCanvas('root',true);
assert.equal(canvas7.edges.filter(e=>e.fromNode.startsWith('z-')).length,3);
assert(canvas7.nodes.some(n=>n.file===first7+'.md'));
await el('save').click();
const snapshot7=JSON.parse(store.get('think.reasoning.v1'));
const reboot7=await import('../app.mjs?reload-notes');
assert.deepEqual(reboot7.individualCanvas('root',true),canvas7);
assert.equal(reboot7.localMapGraph().notes.get(first7).title,'Renamed | [[title]]');
go7(second7);control7('Unlink').click();
assert(view7.find(x=>x.textContent==='Backlinks (1)'));
control7('Delete note').click();
await el('save').click();
const after7=JSON.parse(store.get('think.reasoning.v1'));
assert.deepEqual(after7.notes.map(n=>n.id),[first7,third7]);
assert.deepEqual(after7.notes[1].links,[first7]);
assert.deepEqual(after7.layout[first7],snapshot7.layout[first7]);
assert(!after7.layout[second7]);
const child7=reboot7.createBranch(reboot7.localMapGraph().notes.get(first7),'Follow-up');
const nested7=create7('Nested');
assert(!reboot7.localMapGraph().notes.has(first7));
assert(reboot7.fullGraph().notes.has('b-'+child7.id+'-'+nested7));
console.log('PASS notes, both link directions, orphan counts, graph jumps, stable exports, reload, rename, delete and branch isolation');

await import('./discovery.mjs');
let modal8;
E.prototype.showModal=function(){modal8=this};
E.prototype.close=function(){modal8=null};
E.prototype.remove=function(){};
E.prototype.removeAttribute=function(k){delete this.attrs?.[k]};
const result8=()=>modal8.find(x=>x.className==='search-results').children;
edit7('Nested\n#study');
const related8=create7('Research\nNested #study');
const other8=create7('Independent\n#music');
go7(nested7);
control7('Find notes').click();
const input8=focused;
assert.equal(input8.attrs['aria-label'],'Search notes');
assert.equal(result8().length,3);
input8.value='#study';input8.events.input();
assert.equal(result8().length,2);
input8.events.keydown({key:'ArrowDown',preventDefault(){}});
input8.events.keydown({key:'Enter',preventDefault(){}});
assert.equal(focused.dataset.nodeId,related8);
control7('Unlinked mentions').click();
assert.equal(result8().length,1);
result8()[0].click();
assert.equal(focused.dataset.nodeId,nested7);
control7('Related notes').click();
assert.equal(result8().length,1);
result8()[0].click();
link7(nested7);
const before8=reboot7.individualCanvas(child7.id,false);
control7('Neighbourhood').click();
assert.equal(result8().length,1);
modal8.find(x=>x.textContent==='Highlight on map').click();
const marker8=id=>view7.find(x=>x.dataset.nodeId===id).dataset.near;
assert.equal(marker8(related8),'origin');
assert.equal(marker8(nested7),'neighbour');
assert.equal(marker8(other8),undefined);
control7('Clear neighbourhood').click();
assert.equal(marker8(nested7),undefined);
assert.deepEqual(reboot7.individualCanvas(child7.id,false),before8);
assert(reboot7.fullMarkdown().includes('#study'));
await el('save').click();
assert(JSON.parse(store.get('think.reasoning.v1')).branches[0].data.notes[0].text.includes('#study'));
console.log('PASS discovery controls, keyboard selection, branch scope, highlight, saved tags and unchanged Canvas');
