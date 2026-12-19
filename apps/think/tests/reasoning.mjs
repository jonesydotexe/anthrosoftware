import fs from 'node:fs'; import assert from 'node:assert/strict';
const data=fs.readFileSync(new URL('../core/rose/vocabulary.json',import.meta.url),'utf8');
assert.equal(JSON.parse(data).entries.length,1042);
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(data)});
class E {
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.value='';this.events={};this.textContent='';this.classList={add(){},toggle(){},remove(){}};this.checked=false;this.selectionStart=0;this.selectionEnd=0;this.disabled=false;}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} addEventListener(n,f){this.events[n]=f} focus(){this.events.focus?.()} click(){this.onclick?.()} setAttribute(){} 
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
el('example').click();el('view-toggle').click();el('save').click();let saved=JSON.parse(store.get('think.reasoning.v1'));assert.equal(saved.alternatives.length,3);assert.equal(saved.evidence.length,2);
el('next').click();const add=el('step').find(n=>n.textContent==='+ Add alternative');add.click();const fields=el('step').querySelectorAll('textarea');assert.equal(fields.length,4);fields[3].value='A fourth alternative';fields[3].dispatchEvent({type:'input'});el('save').click();saved=JSON.parse(store.get('think.reasoning.v1'));assert.equal(saved.alternatives[3].text,'A fourth alternative');
el('next').click();el('next').click();assert.equal(el('step').querySelectorAll('textarea').length,2);el('next').click();el('next').click();assert.equal(el('step').querySelectorAll('textarea').length,3);
const conclusion=el('step').querySelector('textarea');conclusion.value='A provisional conclusion';conclusion.dispatchEvent({type:'input'});el('save').click();assert.equal(JSON.parse(store.get('think.reasoning.v1')).conclusion,'A provisional conclusion');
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
assert.equal(sub.parent,branch.id);el('save').click();const savedTree=JSON.parse(store.get('think.reasoning.v1'));assert.equal(savedTree.branches.length,2);assert.equal(savedTree.branches[1].parent,branch.id);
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
el('save').click();let session=JSON.parse(store.get('think.reasoning.v1'));assert(session.evidence.some(x=>x.text==='Direct observation'&&x.source==='Notebook'));assert.equal(session.question,'Directly edited question');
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
el('save').click();let persisted=JSON.parse(store.get('think.reasoning.v1'));assert.deepEqual(persisted.layout.index,moved);
openInvestigation('root',true);assert.equal(parseInt(el('mapview').find(n=>n.dataset.nodeId==='index').style.left),moved.x);
let exact=individualCanvas('root');let exported=exact.nodes.find(x=>x.id==='index');assert.equal(exported.x,moved.x);assert.equal(exported.y,moved.y);assert.equal(exported.width,224);
let overview=canvasGraph(fullGraph(),true);let exportedRoot=overview.nodes.find(x=>x.id==='index');assert.equal(exportedRoot.x,moved.x);assert.equal(exportedRoot.y,moved.y);
let first=persisted.branches[0];openInvestigation(first.id,true);let nestedCard=el('mapview').find(n=>n.dataset.nodeId==='index');const initialChild=parseInt(nestedCard.style.left);nestedCard.events.keydown({altKey:true,key:'ArrowRight',preventDefault(){}});let childCanvas=individualCanvas(first.id);assert.equal(childCanvas.nodes.find(n=>n.id==='b-'+first.id+'-index').x,initialChild+16);
el('save').click();persisted=JSON.parse(store.get('think.reasoning.v1'));assert.equal(persisted.branches[0].data.layout.index.x,initialChild+16);assert.deepEqual(persisted.layout.index,moved);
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
const subBranch=createBranch(importedNode,'What supports this?');assert(subBranch);el('save').click();const got=JSON.parse(store.get('think.reasoning.v1'));assert.equal(got.canvas.nodes.length,4);assert.equal(got.branches.length,1);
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
