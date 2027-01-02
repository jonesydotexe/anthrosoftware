import {catalogue} from './discovery.mjs';
import {indexNotes,noteName,linkNotes,removeNote,appendNotes} from './notes.mjs';
import {loadRose} from './core/rose/index.mjs';
import {classify,colours} from './core/rose/rcca.mjs';
import {createComplete} from './core/complete/index.mjs';
const $=id=>document.getElementById(id);
const steps=['Frame · 5W1H','Alternatives','Assumptions','Evidence','Tests','Review'];
const prompts=[['who','Who','Who is involved, affected or responsible?'],['what','What','What problem or decision are you addressing?'],['where','Where','Where is it relevant? Which context or boundary?'],['when','When','What time horizon or deadline matters?'],['why','Why','Why is this worth addressing? What matters?'],['how','How','How could the problem be approached?']];
const names={X:'Relation',Y:'5W1H',Z:'Pronoun',V:'Verb',T:'Time',P:'Logic / punctuation',Q:'Quality',M:'Modality',N:'Determination',E:'Entity',C:'Connection',D:'Degree'};
const uid=()=>globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2));
function blank(){return {version:1,question:'',frame:Object.fromEntries(prompts.map(([k])=>[k,''])),alternatives:[],assumptions:[],evidence:[],tests:[],conclusion:'',uncertainty:'',nextAction:''}}
function example(){const a=uid(),b=uid(),c=uid();return {version:1,question:'Should I improve existing software demos or start a new application?',frame:{who:'I am the solo engineer. Potential users need usable software.',what:'Choose a development priority.',where:'AnthroSoftware applications and local prototypes.',when:'Over the next development week.',why:'I want to test whether the software serves a real purpose.',how:'Compare alternatives against observable user needs and available time.'},alternatives:[{id:a,text:'Improve existing demos'},{id:b,text:'Build a new application'},{id:c,text:'Pause development and interview potential users'}],assumptions:[{id:uid(),text:'Existing engines are sufficiently stable to support usable demos.',state:'unverified'},{id:uid(),text:'User feedback can help determine which applications serve a purpose.',state:'unverified'}],evidence:[{id:uid(),text:'The recovered think editor loads a vocabulary and suggests words.',source:'Example observation from the recovered prototype',target:a,stance:'supports'},{id:uid(),text:'The editor does not yet show a clear reasoning workflow.',source:'Example observation',target:a,stance:'challenges'}],tests:[{id:uid(),text:'Ask someone to complete a decision using a structured demo.',criterion:'Observe whether they can identify a next action without assistance.',state:'planned'}],conclusion:'',uncertainty:'',nextAction:''}}
let state=blank(), index=0, active=null, rose=null, complete=null, roseEnabled=false, currentId='root', branches=[], rootState, mapMode=true, selectedMap='index', zoom=0.85;
import {session} from './storage.mjs';
const writer=typeof window==='undefined'?globalThis.thinkNodeFixture():session();
const commitTree=writer.commit;
let previous,diverged=false;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function validateInvestigation(d){
 if(d?.notes!==undefined){
  if(d.canvas)throw Error('Unexpected notes in imported Canvas');
  indexNotes(d.notes);
 }
 const strings=(o,keys)=>record(o)&&keys.every(k=>typeof o[k]==='string');
 if(!strings(d,['question','conclusion','uncertainty','nextAction'])||d.version!==1||
    !strings(d.frame,prompts.map(([key])=>key)))throw Error('Unsupported investigation');
 for(const [key,extra] of Object.entries({alternatives:[],assumptions:['state'],evidence:['source','target','stance'],tests:['criterion','state']})){
  const rows=d[key];
  if(!Array.isArray(rows)||!rows.every(row=>strings(row,['id','text',...extra])&&row.id)||
     new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Invalid records');
 }
 if(d.layout!==undefined&&(!record(d.layout)||!Object.values(d.layout).every(p=>
    record(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y))))throw Error('Invalid positions');
 if(d.canvas!==undefined){
  if(!Array.isArray(d.canvas?.edges))throw Error('Missing edges');
  parseCanvas(d.canvas);
 }
}
function readTree(raw){
 const tree=JSON.parse(raw);
 validateInvestigation(tree);
 const children=tree.branches===undefined?[]:tree.branches;
 if(!Array.isArray(children))throw Error('Invalid branches');
 const parents=new Map();
 for(const b of children){
  if(!record(b)||typeof b.id!=='string'||!b.id||b.id==='root'||parents.has(b.id)||
     typeof b.anchor!=='string'||b.data?.branches!==undefined)throw Error('Invalid branch');
  validateInvestigation(b.data);
  parents.set(b.id,b.parent);
 }
 const resolved=new Set(['root']);
 for(let id of parents.keys()){
  const path=new Set();
  while(!resolved.has(id)){
   if(path.has(id)||!parents.has(id))throw Error('Broken ancestry');
   path.add(id);
   id=parents.get(id);
  }
  for(const item of path)resolved.add(item);
 }
 return tree;
}
let snapshot,blocked=false,recoveryPanel;
try{
 ({raw:snapshot,previous,diverged}=await writer.load());
 if(snapshot!=null)state=readTree(snapshot);
}catch{
 blocked=true;
 recoveryPanel=node('section','panel');
 recoveryPanel.setAttribute('role','alert');
 const available=typeof snapshot==='string';
 recoveryPanel.append(node('p','',available?
  'Think could not load this save. The original is protected. This workspace started empty. Download the original before attempting repair.':
  'Think cannot read browser storage. Saving is blocked. Export your work before reloading.'));
 if(available)recoveryPanel.append(
  button('Download original save',()=>download('think-original.json',new Blob([snapshot],{type:'application/octet-stream'}))),
  button('Back up original and save current workspace',()=>{
   if(blocked&&confirm('Replace the unreadable save with the current workspace, even if empty? A local backup will be kept in this browser.'))return save(true);
  }));
 document.getElementById('mapview').before(recoveryPanel);
}
if(diverged){
 const notice=node('section','panel','An older tab changed its save. Saving is paused. Export both copies before reconciling.');
 notice.setAttribute('role','alert');
 const other=localStorage.getItem('think.reasoning.v1');
 if(other!==null)notice.append(button('Download legacy copy',()=>download('think-legacy.json',new Blob([other]))));
 document.getElementById('mapview').before(notice);
}
rootState=state;
branches=rootState.branches??[];
delete rootState.branches;
function currentBranch(){return branches.find(b=>b.id===currentId)}
function dataFor(id){return id==='root'?rootState:branches.find(b=>b.id===id)?.data}
function openInvestigation(id,mode=mapMode){const d=dataFor(id);if(!d)return;currentId=id;state=d;index=0;mapMode=mode;selectedMap='index';render()}
function ancestry(id){const chain=[];const seen=new Set();while(id!=='root'&&!seen.has(id)){seen.add(id);const b=branches.find(x=>x.id===id);if(!b)break;chain.unshift(b);id=b.parent}return chain}
function updateBranchbar(){const bar=$('branchbar');bar.replaceChildren();const sel=node('select');sel.setAttribute('aria-label','Choose investigation');const rt=node('option','','Root · '+(rootState.question||'Untitled question'));rt.value='root';sel.append(rt);for(const b of branches){const opt=node('option','','  '.repeat(ancestry(b.id).length)+'↳ '+(b.data.question||'Untitled question'));opt.value=b.id;sel.append(opt)}sel.value=currentId;sel.onchange=()=>openInvestigation(sel.value);bar.append(sel);if(currentId!=='root'){const b=currentBranch();bar.append(button('Parent',()=>openInvestigation(b.parent)));bar.append(node('p','hint','Questioned node: '+b.originTitle+' — '+b.originText))}}
function createBranch(target,question){if(!question.trim())return null;const id=uid(),child=blank();child.question=question.trim();const b={id,parent:currentId,anchor:target.anchor,originTitle:target.title,originText:target.body,data:child};branches.push(b);openInvestigation(id,true);$('status').textContent='Nested investigation created. Save locally to retain the tree.';return b}

function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function button(txt,fn,cls=''){const b=node('button',cls,txt);b.type='button';b.onclick=fn;return b}
function panel(){return node('section','panel')}
function field(parent,label,value,setter,placeholder='',opts={}){const wrap=node('div','field'),l=node('label','',label),t=node(opts.input?'input':'textarea');t.id='f-'+uid();l.htmlFor=t.id;t.value=value??'';t.placeholder=placeholder;if(opts.input)t.type='text';else t.rows=opts.rows??3;wrap.append(l,t);if(opts.hint)wrap.append(node('span','hint',opts.hint));parent.append(wrap);t.addEventListener('focus',()=>{active={el:t,label,wrap};placeRose();updateRose()});t.addEventListener('input',()=>{setter(t.value);updateNav();if(active?.el===t)updateRose()});return t}
function select(parent,label,options,value,setter){const wrap=node('div','field'),l=node('label','',label),s=node('select');s.id='f-'+uid();l.htmlFor=s.id;for(const [v,txt] of options){const o=node('option','',txt);o.value=v;s.append(o)}s.value=value;s.onchange=()=>{setter(s.value);updateNav()};wrap.append(l,s);parent.append(wrap);return s}
function heading(parent,title,sub){parent.append(node('div','eyebrow','Stage '+(index+1)+' of '+steps.length),node('h1','',title),node('p','subtitle',sub))}
function counts(){return [prompts.filter(([k])=>state.frame[k].trim()).length+'/6',state.alternatives.filter(x=>x.text.trim()).length,state.assumptions.filter(x=>x.text.trim()).length,state.evidence.filter(x=>x.text.trim()).length,state.tests.filter(x=>x.text.trim()).length,state.conclusion.trim()?'Draft':'—']}
function updateNav(){const nav=$('nav');nav.replaceChildren();const cc=counts();steps.forEach((s,i)=>{const b=button(s,()=>go(i));b.append(node('span','',String(cc[i])));if(i===index)b.setAttribute('aria-current','step');nav.append(b)});nav.append(node('small','','No automatic verdict. You remain responsible for each claim.'))}
function go(i){mapMode=false;index=Math.max(0,Math.min(steps.length-1,i));render()}
function remove(arr,id){state[arr]=state[arr].filter(x=>x.id!==id);if(arr==='alternatives')state.evidence.forEach(e=>{if(e.target===id)e.target=''});render()}
function add(arr){const item={id:uid(),text:''};if(arr==='assumptions')item.state='unverified';if(arr==='evidence')Object.assign(item,{source:'',target:'',stance:'neutral'});if(arr==='tests')Object.assign(item,{criterion:'',state:'planned'});state[arr].push(item);render();const inputs=$('step').querySelectorAll('textarea');if(inputs.length){const card=$('step').querySelector('[data-id="'+item.id+'"]');card?.querySelector('textarea')?.focus()}}
function listCard(arr,item,i,body){const p=panel();p.dataset.id=item.id;const row=node('div','row');row.append(node('span','cardtitle',arr.slice(0,-1).replace('alternativ','Alternativ').replace('assumption','Assumption').replace('test','Test').replace('evidenc','Evidence')+' '+(i+1)),button('Remove',()=>remove(arr,item.id),'ghost danger'));p.append(row);body(p);return p}
function showList(root,arr,empty,body){if(!state[arr].length)root.append(node('div','empty',empty));state[arr].forEach((item,i)=>root.append(listCard(arr,item,i,p=>body(p,item))));root.append(button('+ Add '+({alternatives:'alternative',assumptions:'assumption',evidence:'evidence',tests:'test'}[arr]),()=>add(arr),'primary'))}
function review(root){const gaps=[];
const missing=prompts.filter(([k])=>!state.frame[k].trim()).map(([,l])=>l);
if(!state.question.trim())gaps.push('No central question recorded.');
if(missing.length)gaps.push('Unspecified 5W1H: '+missing.join(', ')+'.');
if(state.alternatives.filter(x=>x.text.trim()).length<2)gaps.push('Fewer than two alternatives recorded.');
for(const a of state.alternatives.filter(x=>x.text.trim())){const evidence=state.evidence.filter(e=>e.target===a.id&&e.text.trim());if(!evidence.some(e=>e.stance==='supports'||e.stance==='challenges'))gaps.push('No supporting or challenging evidence linked to “'+a.text+'”.')}
const noSource=state.evidence.filter(e=>e.text.trim()&&!e.source.trim()).length;if(noSource)gaps.push(noSource+' evidence item(s) lack a recorded source.');
const noCriterion=state.tests.filter(t=>t.text.trim()&&!t.criterion.trim()).length;if(noCriterion)gaps.push(noCriterion+' test(s) lack an observable criterion.');
if(!state.tests.some(t=>t.text.trim()))gaps.push('No tests recorded.');
if(gaps.length){const check=panel();check.append(node('h2','','Review prompts'));const ul=node('ul','checklist');for(const g of gaps)ul.append(node('li','',g));check.append(ul,node('p','hint','These checks describe missing fields or links, not the accuracy of your reasoning.'));root.append(check)}
const p=panel();p.append(node('h2','','Issue'),node('p','',state.question||'No question recorded.'));const ul=node('ul','review-list');for(const [k,l] of prompts)ul.append(node('li','',l+': '+(state.frame[k]||'Not specified')));p.append(ul);root.append(p);const a=panel();a.append(node('h2','','Alternatives and evidence'));if(!state.alternatives.length)a.append(node('p','hint','No alternatives recorded.'));for(const item of state.alternatives){const supports=state.evidence.filter(e=>e.target===item.id&&e.stance==='supports'&&e.text.trim()),challenges=state.evidence.filter(e=>e.target===item.id&&e.stance==='challenges'&&e.text.trim());const box=node('div','field');box.append(node('h3','',item.text||'Untitled alternative'),node('p','hint',supports.length+' supporting · '+challenges.length+' challenging evidence items'));for(const e of [...supports,...challenges])box.append(node('p','', (e.stance==='supports'?'Supports: ':'Challenges: ')+e.text+(e.source?' — '+e.source:' (source not recorded)')));a.append(box)}const unlinked=state.evidence.filter(e=>!e.target||e.stance==='neutral');if(unlinked.length){a.append(node('h3','','Unlinked or neutral evidence'));for(const e of unlinked)a.append(node('p','',e.text+(e.source?' — '+e.source:' (source not recorded)')))}root.append(a);const t=panel();t.append(node('h2','','Unresolved assumptions and planned tests'));const unresolved=state.assumptions.filter(x=>x.state!=='supported'&&x.state!=='refuted'&&x.text.trim());const pending=state.tests.filter(x=>x.state!=='completed'&&x.text.trim());if(!unresolved.length&&!pending.length)t.append(node('p','hint','No unresolved items recorded. This does not establish that the reasoning is complete.'));for(const x of unresolved)t.append(node('p','','Assumption: '+x.text));for(const x of pending)t.append(node('p','','Test: '+x.text+(x.criterion?' — '+x.criterion:'')));root.append(t);const r=panel();field(r,'Working conclusion',state.conclusion,v=>state.conclusion=v,'What do you provisionally conclude?');field(r,'Remaining uncertainty',state.uncertainty,v=>state.uncertainty=v,'What could change your mind?');field(r,'Next action',state.nextAction,v=>state.nextAction=v,'What will you do next?');root.append(r)}
function render(){$('rose-inline').hidden=true;document.body.append($('rose-inline'));active=null;const root=$('step');if(state.canvas)mapMode=true;$('view-toggle').disabled=Boolean(state.canvas);root.hidden=mapMode;document.body.classList.toggle('map-primary',mapMode);$('nav').hidden=mapMode;$('mapview').hidden=!mapMode;$('editor-footer').hidden=mapMode;$('view-toggle').textContent=mapMode?'Structured form':'Mind map';$('view-toggle').setAttribute('aria-pressed',String(mapMode));updateBranchbar();updateNav();if(mapMode){renderMap();return}stopViewport();root.replaceChildren();$('back').disabled=index===0;$('next').textContent=index===steps.length-1?'Export':'Next: '+steps[index+1].split(' ·')[0];if(index===0){heading(root,'Frame the question','Start with 5W1H. Define the scope before choosing an answer.');const p=panel();field(p,'Central question',state.question,v=>state.question=v,'What are you trying to understand or decide?',{rows:2});root.append(p);const grid=node('div','framegrid');for(const [k,l,h] of prompts){const p=panel();field(p,l,state.frame[k],v=>state.frame[k]=v,h,{rows:3});p.querySelector('label').style.color=colours.Y;grid.append(p)}root.append(grid)}else if(index===1){heading(root,'Consider alternatives','Record competing explanations or options, including doing nothing if appropriate.');showList(root,'alternatives','Add at least two meaningful alternatives.',(p,x)=>field(p,'Alternative',x.text,v=>x.text=v,'What might be true, or what could you do?'))}else if(index===2){heading(root,'Identify assumptions','Separate what you are taking for granted from what you can establish.');showList(root,'assumptions','What needs to be true for your reasoning to hold?',(p,x)=>{field(p,'Assumption',x.text,v=>x.text=v,'State one assumption.');select(p,'Status',[['unverified','Unverified'],['supported','Supported'],['refuted','Refuted']],x.state,v=>x.state=v)})}else if(index===3){heading(root,'Collect evidence','Record the observation, its source and whether it supports or challenges an alternative.');showList(root,'evidence','No observations yet. Add evidence rather than another opinion.',(p,x)=>{field(p,'Observation',x.text,v=>x.text=v,'What did you observe?');field(p,'Source',x.source,v=>x.source=v,'Where did this come from?',{input:true});select(p,'Related alternative',[['','Not linked'],...state.alternatives.map(a=>[a.id,a.text||'Untitled alternative'])],x.target,v=>x.target=v);select(p,'Relationship',[['neutral','Neutral / unclear'],['supports','Supports'],['challenges','Challenges']],x.stance,v=>x.stance=v)})}else if(index===4){heading(root,'Design tests','Specify what observation would reduce uncertainty or change your mind.');showList(root,'tests','What experiment or check could you perform?',(p,x)=>{field(p,'Test or action',x.text,v=>x.text=v,'What will you check?');field(p,'Observable criterion',x.criterion,v=>x.criterion=v,'What outcome would matter?');select(p,'Status',[['planned','Planned'],['completed','Completed']],x.state,v=>x.state=v)})}else{heading(root,'Review your reasoning','Inspect what you have recorded. Counts are not scores; conflicting or missing evidence needs interpretation.');review(root)}updateRose()}


const canvasColours={'1':'#ef9999','2':'#e6a38c','3':'#d4d49a','4':'#a8ce91','5':'#83c5be','6':'#c2afd6'};
function validCanvasColour(v){return typeof v==='string'&&(/^[1-6]$/.test(v)||/^#[0-9a-fA-F]{6}$/.test(v))}
function displayColour(v){return canvasColours[v]||(validCanvasColour(v)?v:colours.E)}
function parseCanvas(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Canvas must contain an object.');
 const nodes=raw.nodes??[],edges=raw.edges??[];
 if(!Array.isArray(nodes)||!Array.isArray(edges))throw Error('Canvas nodes and edges must be arrays.');
 if(!nodes.length)throw Error('This Canvas has no nodes to import.');
 if(nodes.length>1500||edges.length>6000)throw Error('Canvas exceeds this demo’s size limit (1,500 nodes / 6,000 edges).');
 const ids=new Set(),edgeIds=new Set();
 const str=(o,k,optional=false)=>{if(optional&&o[k]===undefined)return;if(typeof o[k]!=='string')throw Error('Invalid '+k+' on '+(o.id||'record'))};
 for(const n of nodes){
  if(!n||typeof n!=='object'||typeof n.id!=='string'||!n.id||ids.has(n.id))throw Error('Missing or duplicate node ID.');ids.add(n.id);
  if(!['text','file','link','group'].includes(n.type))throw Error('Unsupported node type: '+n.type);
  for(const k of ['x','y','width','height'])if(!Number.isSafeInteger(n[k])||Math.abs(n[k])>1000000||(['width','height'].includes(k)&&n[k]<=0))throw Error('Invalid '+k+' on '+n.id);
  if(n.color!==undefined&&!validCanvasColour(n.color))throw Error('Invalid color on '+n.id);
  if(n.type==='text')str(n,'text');if(n.type==='file'){str(n,'file');str(n,'subpath',true)}if(n.type==='link')str(n,'url');if(n.type==='group'){str(n,'label',true);str(n,'background',true);str(n,'backgroundStyle',true)}
 }
 for(const e of edges){
  if(!e||typeof e!=='object'||typeof e.id!=='string'||!e.id||edgeIds.has(e.id))throw Error('Missing or duplicate edge ID.');edgeIds.add(e.id);
  if(!ids.has(e.fromNode)||!ids.has(e.toNode))throw Error('Edge '+e.id+' references a missing node.');
  for(const k of ['fromSide','toSide'])if(e[k]!==undefined&&!['top','right','bottom','left'].includes(e[k]))throw Error('Invalid edge side.');
  for(const k of ['fromEnd','toEnd'])if(e[k]!==undefined&&!['none','arrow'].includes(e[k]))throw Error('Invalid edge end.');
  if(e.color!==undefined&&!validCanvasColour(e.color))throw Error('Invalid edge color.');
  str(e,'label',true);
 }
 return {nodes:JSON.parse(JSON.stringify(nodes)),edges:JSON.parse(JSON.stringify(edges))};
}
function importedGraph(data,includeIndex=false){
 const notes=new Map(),relations=[],ids=new Map();
 if(includeIndex)notes.set('index',{id:'index',title:'Imported Canvas',body:data.question||'Imported Canvas',color:colours.Y,group:'root',anchor:'index',links:[]});
 data.canvas.nodes.forEach((raw,i)=>{
   const id='import-'+String(i+1).padStart(4,'0'),title=({text:'Text',file:'File reference',link:'Link',group:'Group'})[raw.type];ids.set(raw.id,id);
   const body=raw.type==='text'?raw.text:raw.type==='file'?raw.file+(raw.subpath||''):raw.type==='link'?raw.url:raw.label||'Untitled group';
   notes.set(id,{id,title,body,color:displayColour(raw.color),group:'imported',anchor:'canvas:'+raw.id,raw,links:[]});
   if(includeIndex){notes.get('index').links.push([id,title]);notes.get(id).links.push(['index','Canvas index'])}
 });
 for(const raw of data.canvas.edges){const from=ids.get(raw.fromNode),to=ids.get(raw.toNode);if(!from||!to)continue;const label=raw.label??'';relations.push({from,to,label,raw});notes.get(from).links.push([to,label||'Connection']);notes.get(to).links.push([from,'Incoming connection'])}
 return {notes,relations};
}
function importCanvas(raw,name='Imported Canvas',approved=false){
 const canvas=parseCanvas(raw);
 if(!approved&&(JSON.stringify({...rootState,layout:undefined})!==JSON.stringify(blank())||branches.length)&&!confirm('Replace the current investigation tree with this Canvas? Export existing work first if needed.'))return false;
 const next=blank();next.question=name.replace(/\.(canvas|json)$/i,'');next.canvas=canvas;rootState=next;branches=[];currentId='root';state=next;index=0;mapMode=true;selectedMap='';render();
 $('status').textContent='Imported '+canvas.nodes.length+' nodes and '+canvas.edges.length+' connections. Original coordinates and references retained. Save locally to keep the import.';return true;
}
$('import').onclick=()=>$('canvas-file').click();
$('canvas-file').addEventListener('change',async()=>{const f=$('canvas-file').files?.[0];if(!f)return;try{if(f.size>10*1024*1024)throw Error('File exceeds 10 MB.');importCanvas(JSON.parse(await f.text()),f.name)}catch(e){$('status').textContent='Import failed: '+e.message+' Your existing work was not changed.'}finally{$('canvas-file').value=''}});
function addImportedNode(){const c=state.canvas;const map=mapLayout(localMapGraph(),state);const y=Math.max(0,...[...map.positions.values()].map(p=>p.y+p.h))+60;const raw={id:uid(),type:'text',text:'',x:28,y,width:224,height:104};c.nodes.push(raw);selectedMap=[...localMapGraph().notes.values()].find(n=>n.raw?.id===raw.id).id;render();$('mapview').querySelector('textarea')?.focus()}
function localMapGraph(id=currentId){
 const d=dataFor(id),g=d.canvas?importedGraph(d):wikiGraph(d);
 for(const b of branches.filter(x=>x.parent===id)){
  const id='child-'+b.id,anchor=[...g.notes.values()].find(n=>n.anchor===b.anchor);
  g.notes.set(id,{id,title:'Nested question',body:b.data.question||'Untitled question',color:colours.Y,group:'children',branchId:b.id,anchor:id,links:[]});
  g.relations.push({from:anchor?.id||(g.notes.has('index')?'index':g.notes.keys().next().value),to:id,label:anchor?'Questions':'Questions removed node'});
 }
 return g;
}
// Coordinates belong to stable reasoning anchors, not display numbers or zoom.
function layoutStore(data){if(!data)return null;if(!data.layout||typeof data.layout!=='object'||Array.isArray(data.layout))data.layout={};return data.layout}
function writePosition(data,anchor,x,y){const p={x:data.canvas?Math.round(x):Math.max(0,Math.round(x)),y:data.canvas?Math.round(y):Math.max(0,Math.round(y))};layoutStore(data)[anchor]=p;return p}
function mapLayout(graph,data=null){
 const W=224,H=104,GX=32,GY=53,cols=3,groups=[...new Set([...graph.notes.values()].map(n=>n.group))],store=layoutStore(data);
 const positions=new Map(),defaults=new Map();let y=22,worldW=3*W+2*GX+44;
 for(const group of groups){const items=[...graph.notes.values()].filter(n=>n.group===group);
  for(let offset=0;offset<items.length;offset+=cols){const row=items.slice(offset,offset+cols);
   row.forEach((n,i)=>defaults.set(n.id,{x:Math.round((worldW-row.length*W-(row.length-1)*GX)/2+i*(W+GX)),y,w:W,h:H}));y+=H+GY;
  }
 }
 // First restore every positioned node. Then place missing/new nodes without moving existing ones.
 for(const n of graph.notes.values()){const saved=store?.[n.anchor]||n.raw;if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))positions.set(n.id,{x:data?.canvas?Math.round(saved.x):Math.max(0,Math.round(saved.x)),y:data?.canvas?Math.round(saved.y):Math.max(0,Math.round(saved.y)),w:n.raw?.width??W,h:n.raw?.height??H})}
 const overlaps=(p,q)=>p.x<q.x+q.w+12&&p.x+p.w+12>q.x&&p.y<q.y+q.h+12&&p.y+p.h+12>q.y;
 for(const n of graph.notes.values()){if(positions.has(n.id))continue;let p={...defaults.get(n.id)};while([...positions.values()].some(q=>overlaps(p,q)))p.y+=H+GY;positions.set(n.id,p);if(data)writePosition(data,n.anchor,p.x,p.y)}
 const layout={positions,width:worldW,height:y+12,ox:Math.max(0,-Math.min(0,...[...positions.values()].map(p=>p.x))),oy:Math.max(0,-Math.min(0,...[...positions.values()].map(p=>p.y)))};resizeMapLayout(layout);return layout
}
function resizeMapLayout(layout){layout.width=Math.max(780,...[...layout.positions.values()].map(p=>p.x+p.w+140+(layout.ox||0)));layout.height=Math.max(390,...[...layout.positions.values()].map(p=>p.y+p.h+140+(layout.oy||0)));}
// Presentation-only bounds. Keep logical layout coordinates and Canvas exports unchanged.
function mapDisplayFrame(layout,previous=null){
 const pad=48,points=[...layout.positions.values()];
 const left=Math.min(...points.map(p=>p.x+layout.ox))-pad,top=Math.min(...points.map(p=>p.y+layout.oy))-pad;
 const right=Math.max(...points.map(p=>p.x+p.w+layout.ox))+pad,bottom=Math.max(...points.map(p=>p.y+p.h+layout.oy))+pad;
 return {left:previous?Math.min(left,previous.left):left,top:previous?Math.min(top,previous.top):top,right:previous?Math.max(right,previous.right):right,bottom:previous?Math.max(bottom,previous.bottom):bottom};
}
function importedEdgePath(a,b,raw){const pt=(p,side)=>({top:[p.x+p.w/2,p.y],bottom:[p.x+p.w/2,p.y+p.h],left:[p.x,p.y+p.h/2],right:[p.x+p.w,p.y+p.h/2]})[side];const A=pt(a,raw.fromSide),B=pt(b,raw.toSide);if(!A||!B)return edgePath(a,b);const delta={top:[0,-45],bottom:[0,45],left:[-45,0],right:[45,0]};const d1=delta[raw.fromSide],d2=delta[raw.toSide];return 'M '+A.join(' ')+' C '+(A[0]+d1[0])+' '+(A[1]+d1[1])+' '+(B[0]+d2[0])+' '+(B[1]+d2[1])+' '+B.join(' ')}
function edgePath(a,b){const ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2;const dx=bx-ax,dy=by-ay;
 if(Math.abs(dx)>Math.abs(dy)){const x1=dx>0?a.x+a.w:a.x,x2=dx>0?b.x:b.x+b.w,mid=(x1+x2)/2;return 'M '+x1+' '+ay+' C '+mid+' '+ay+' '+mid+' '+by+' '+x2+' '+by}
 const y1=dy>=0?a.y+a.h:a.y,y2=dy>=0?b.y:b.y+b.h,mid=(y1+y2)/2;return 'M '+ax+' '+y1+' C '+ax+' '+mid+' '+bx+' '+mid+' '+bx+' '+y2;
}
function recordByAnchor(anchor){const i=anchor.indexOf(':');if(i<0)return null;const arr=anchor.slice(0,i),id=anchor.slice(i+1);if(!['alternatives','assumptions','evidence','tests'].includes(arr))return null;const item=state[arr].find(x=>x.id===id);return item?{arr,item}:null}
function mapNodeBinding(n){
 if(n.zettel)return {label:'Note · first line is the title',get:()=>n.zettel.text,set:v=>n.zettel.text=v};
 if(n.raw){const r=n.raw,key={text:'text',file:'file',link:'url',group:'label'}[r.type];return {label:n.title,get:()=>r[key]||'',set:v=>r[key]=v}}
 if(n.branchId){const b=branches.find(x=>x.id===n.branchId);return {label:'Nested question',get:()=>b.data.question,set:v=>b.data.question=v}}
 if(n.anchor==='index')return {label:'Central question',get:()=>state.question,set:v=>state.question=v};
 if(n.anchor.startsWith('frame-')){const key=n.anchor.slice(6);return {label:n.title,get:()=>state.frame[key],set:v=>state.frame[key]=v}}
 const key={'conclusion':'conclusion','uncertainty':'uncertainty','next-action':'nextAction'}[n.anchor];
 if(key)return {label:n.title,get:()=>state[key],set:v=>state[key]=v};
 const record=recordByAnchor(n.anchor);if(record)return {label:n.title,get:()=>record.item.text,set:v=>record.item.text=v,record};
 return null;
}
function addMapRecord(arr){const item={id:uid(),text:''};if(arr==='assumptions')item.state='unverified';if(arr==='evidence')Object.assign(item,{source:'',target:'',stance:'neutral'});if(arr==='tests')Object.assign(item,{criterion:'',state:'planned'});state[arr].push(item);selectedMap=[...localMapGraph().notes.values()].find(n=>n.anchor===arr+':'+item.id).id;render();const vp=$('mapview').querySelector('.map-viewport'),card=$('mapview').querySelector('[data-node-id="'+selectedMap+'"]');if(vp&&card){const v=vp.getBoundingClientRect?.(),c=card.getBoundingClientRect?.();if(v&&c){vp.scrollTop+=c.top-v.top-vp.clientHeight/3;vp.scrollLeft+=c.left-v.left-vp.clientWidth/3}else{vp.scrollTop=Math.max(0,parseInt(card.style.top,10)*zoom-vp.clientHeight/3);vp.scrollLeft=Math.max(0,parseInt(card.style.left,10)*zoom-vp.clientWidth/3)}}$('mapview').querySelector('textarea')?.focus();return item}
function removeMapRecord(n){const rec=recordByAnchor(n.anchor);if(!rec)return;if(!confirm('Remove this reasoning record? Nested questions will be retained with their original source snapshot.'))return;state[rec.arr]=state[rec.arr].filter(x=>x.id!==rec.item.id);if(rec.arr==='alternatives')state.evidence.forEach(e=>{if(e.target===rec.item.id)e.target=''});selectedMap='index';render();$('mapview').querySelector('.map-card[aria-pressed=true]')?.focus()}
function detachRose(){const p=$('rose-inline');p.hidden=true;document.body.append(p);active=null}
let stopViewport=()=>{}, viewportOwner, fitMode='map';
function renderMap(){
 stopViewport();
 if(viewportOwner!==state){
  viewportOwner=state;
  fitMode='map';
 }
 const root=$('mapview');
 const prior=document.activeElement;
 const restoreCard=root.contains?.(prior)&&prior?.classList.contains('map-card');
 const priorSelect=prior?.closest?.('.map-inspector select');
 const selectIndex=priorSelect?[...root.querySelectorAll('.map-inspector select')].indexOf(priorSelect):-1;
 const oldView=root.querySelector('.map-viewport'),oldBranch=root.dataset.branch,oldScroll=oldView&&oldBranch===currentId?[oldView.scrollLeft,oldView.scrollTop]:[0,0];detachRose();root.replaceChildren();root.dataset.branch=currentId;const graph=localMapGraph(),layout=mapLayout(graph,state);
 if(!graph.notes.has(selectedMap))selectedMap=graph.notes.keys().next().value;
 root.append(node('h1','',state.canvas?'Imported Canvas':'Mind map'));if(state.canvas)root.append(node('p','hint','File and link nodes retain references only; referenced files are not opened or bundled. Imported nodes keep their original types.'));
 const top=node('div','maptop'),toolbar=node('div','map-zoom'),read=node('span','hint'),view=node('div','map-viewport'),extent=node('div','map-extent'),world=node('div','map-world'),inspector=panel();
 inspector.classList?.add('map-inspector');view.setAttribute('aria-label','Scrollable reasoning mind map');view.tabIndex=0;
 view.setAttribute('role','group');
 const keys=node('p','hint map-keys','Arrows navigate. Page Up and Page Down step through all cards. Home and End jump to the first and last. Enter or Space opens the editor. Escape returns to the card. Alt + arrows move a card.');
 keys.id='map-keys';
 view.setAttribute('aria-describedby',keys.id);
 read.setAttribute('role','status');
 read.setAttribute('aria-label','Map zoom');
 view.setAttribute('aria-description','Drag a card to move it. Swipe the background to pan. Pinch or use the zoom buttons. Alt and arrow keys move a focused card.');
 let frame=mapDisplayFrame(layout);
 // Keep every focusable card in document order. Cull only decorative geometry.
 const dense=graph.notes.size>=500 && typeof requestAnimationFrame==='function';
 const edges=[];
 let clip=null,paint=0;
 function updateEdgeVisibility(edge,a,b){
  if(!clip)return;
  // Include both endpoints and the 45-unit Bezier handles. A connection may
  // cross the view even when neither endpoint is visible.
  const outside=Math.max(a.x+a.w,b.x+b.w)<clip.left || Math.min(a.x,b.x)>clip.right ||
   Math.max(a.y+a.h,b.y+b.h)<clip.top || Math.min(a.y,b.y)>clip.bottom;
  if(outside===!!edge.culled)return;
  edge.culled=outside;
  edge.p.style.display=outside?'none':'';
  if(edge.t)edge.t.style.display=outside?'none':'';
 }
 function scheduleClip(){
  if(!dense||paint||!active)return;
  paint=requestAnimationFrame(()=>{
   paint=0;
   if(!active)return;
   const width=view.clientWidth,height=view.clientHeight;
   if(!width||!height)return;
   const x=frame.left+view.scrollLeft/zoom-layout.ox;
   const y=frame.top+view.scrollTop/zoom-layout.oy;
   const pad=64+96/zoom;
   clip={left:x-pad,top:y-pad,right:x+width/zoom+pad,bottom:y+height/zoom+pad};
   for(const edge of edges)updateEdgeVisibility(edge,layout.positions.get(edge.rel.from),layout.positions.get(edge.rel.to));
  });
 }
 if(dense){
  world.classList.add('dense-map');
  view.addEventListener('scroll',scheduleClip,{passive:true});
 }
 const applyZoom=()=>{extent.style.width=Math.ceil((frame.right-frame.left)*zoom)+'px';extent.style.height=Math.ceil((frame.bottom-frame.top)*zoom)+'px';world.style.left=(-frame.left*zoom)+'px';world.style.top=(-frame.top*zoom)+'px';world.style.transform='scale('+zoom+')';read.textContent=Math.round(zoom*100)+'%';
  if(dense){
   world.classList.toggle('map-overview',zoom<.3);
   scheduleClip();
  }
 };
 // Only the display frame changes. Layout coordinates remain in world units.
 let active=true, pointers=0, pending=false, lastWidth, lastHeight;
 const refit=(force=false)=>{
  if(!active||fitMode==='manual')return;
  if(pointers){pending=true;return}
  const width=view.clientWidth,height=view.clientHeight;
  if(!(width>6&&height>6)){lastWidth=lastHeight=undefined;return}
  if(!force&&width===lastWidth&&height===lastHeight)return;
  lastWidth=width;
  lastHeight=height;
  frame=mapDisplayFrame(layout);
  const w=(width-6)/(frame.right-frame.left);
  const h=(height-6)/(frame.bottom-frame.top);
  zoom=Math.max(.05,Math.min(1.2,w,fitMode==='map'?h:Infinity));
  applyZoom();
  view.scrollLeft=view.scrollTop=0;
 };
 const chooseFit=mode=>{fitMode=mode;refit(true)};
 const adjustZoom=delta=>{
  fitMode='manual';
  zoom=Math.min(1.5,Math.max(.05,+(zoom+delta).toFixed(2)));
  applyZoom();
 };
 const watchViewport=()=>{
  const resize=()=>{refit();scheduleClip()};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  if(observer)observer.observe(view);
  else globalThis.addEventListener?.('resize',resize);
  stopViewport=()=>{
   active=false;
   if(paint)cancelAnimationFrame(paint);
   if(observer)observer.disconnect();
   else globalThis.removeEventListener?.('resize',resize);
  };
  refit(true);
 };
 toolbar.append(button('−',()=>adjustZoom(-.15)),read,button('+',()=>adjustZoom(.15)),
  button('Fit width',()=>chooseFit('width')),button('Fit map',()=>chooseFit('map')),
  button('Reset layout',()=>{if(confirm('Reset positions in this investigation only?')){delete state.layout;fitMode='map';renderMap()}}));
 toolbar.children[0].setAttribute('aria-label','Zoom out');
 toolbar.children[2].setAttribute('aria-label','Zoom in');
 const touchHelp=node('p','hint touch-help','Drag a card to move it. Swipe empty space to pan. Pinch to zoom.');
 const addBar=node('div','map-add'),kind=node('select');kind.setAttribute('aria-label','Type of new node');for(const [value,title] of [['alternatives','Alternative'],['assumptions','Assumption'],['evidence','Evidence'],['tests','Test']]){const option=node('option','',title);option.value=value;kind.append(option)}kind.value='alternatives';addBar.append(kind,button('+ Add node',()=>addMapRecord(kind.value),'primary'),button('Review',()=>go(5)));if(state.canvas){addBar.replaceChildren(button('+ Add text node',addImportedNode,'primary'))}top.append(addBar,toolbar);root.append(top,node('p','hint','Drag nodes to arrange the map. Alt + arrow keys move a focused node. Select Save locally to retain positions.'));
 world.style.width=layout.width+'px';world.style.height=layout.height+'px';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','map-lines');svg.setAttribute('width',layout.width);svg.setAttribute('height',layout.height);svg.setAttribute('viewBox','0 0 '+layout.width+' '+layout.height);svg.setAttribute('aria-hidden','true');const lineGroup=document.createElementNS('http://www.w3.org/2000/svg','g');lineGroup.setAttribute('transform','translate('+layout.ox+' '+layout.oy+')');const defs=document.createElementNS('http://www.w3.org/2000/svg','defs'),marker=document.createElementNS('http://www.w3.org/2000/svg','marker'),tri=document.createElementNS('http://www.w3.org/2000/svg','path');marker.setAttribute('id','map-arrow');marker.setAttribute('viewBox','0 0 10 10');marker.setAttribute('refX','9');marker.setAttribute('refY','5');marker.setAttribute('markerWidth','7');marker.setAttribute('markerHeight','7');marker.setAttribute('orient','auto-start-reverse');tri.setAttribute('d','M 0 0 L 10 5 L 0 10 z');tri.setAttribute('fill','#9ca3af');marker.append(tri);defs.append(marker);svg.append(defs,lineGroup);
 // Keep this index local to the rendered map. Both endpoints share one SVG entry.
 const incident=new Map();
 function trackEdge(id,edge){
  if(!incident.has(id))incident.set(id,[]);
  incident.get(id).push(edge);
 }
 for(const rel of graph.relations){const a=layout.positions.get(rel.from),b=layout.positions.get(rel.to);if(!a||!b)continue;const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',rel.raw?importedEdgePath(a,b,rel.raw):edgePath(a,b));p.setAttribute('fill','none');p.setAttribute('stroke',rel.raw?.color?displayColour(rel.raw.color):rel.label==='supports'?colours.Q:rel.label==='challenges'?colours.P:rel.label.startsWith('Questions')?colours.Y:'#56616e');p.setAttribute('stroke-width',rel.label.startsWith('Questions')?'2':'1.3');if(rel.label.startsWith('Questions'))p.setAttribute('stroke-dasharray','5 4');if(rel.raw){if(rel.raw.toEnd!=='none')p.setAttribute('marker-end','url(#map-arrow)');if(rel.raw.fromEnd==='arrow')p.setAttribute('marker-start','url(#map-arrow)')}lineGroup.append(p);const edge={rel,p};
  if(dense)edges.push(edge);
  trackEdge(rel.from,edge);
  if(rel.from!==rel.to)trackEdge(rel.to,edge);
  if(rel.label){const t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('class','edge-label');t.setAttribute('text-anchor','middle');t.setAttribute('x',(a.x+a.w/2+b.x+b.w/2)/2);t.setAttribute('y',(a.y+a.h/2+b.y+b.h/2)/2-5);t.textContent=rel.label;lineGroup.append(t);edge.t=t}}
 // Only a card on the outer boundary can shrink the world. Avoid resetting
 // the SVG viewport on every move, which invalidates even unrelated edges.
 const redraw=(id,oldRight,oldBottom)=>{
  const pos=layout.positions.get(id);
  const x=pos.x+layout.ox,y=pos.y+layout.oy;
  const right=x+pos.w,bottom=y+pos.h;
  const {width,height}=layout;
  if((oldRight===width && right+140<width)||(oldBottom===height && bottom+140<height)){
   resizeMapLayout(layout);
  }else{
   layout.width=Math.max(width,right+140);
   layout.height=Math.max(height,bottom+140);
  }
  if(width!==layout.width||height!==layout.height){
   world.style.width=layout.width+'px';
   world.style.height=layout.height+'px';
   svg.setAttribute('width',layout.width);
   svg.setAttribute('height',layout.height);
   svg.setAttribute('viewBox','0 0 '+layout.width+' '+layout.height);
  }
  for(const edge of incident.get(id)??[]){
   const {rel,p,t}=edge,a=layout.positions.get(rel.from),b=layout.positions.get(rel.to);
   updateEdgeVisibility(edge,a,b);
   p.setAttribute('d',rel.raw?importedEdgePath(a,b,rel.raw):edgePath(a,b));if(t){t.setAttribute('x',(a.x+a.w/2+b.x+b.w/2)/2);t.setAttribute('y',(a.y+a.h/2+b.y+b.h/2)/2-5)}}
  // The display frame grows monotonically between refits.
  if(x-48<frame.left||y-48<frame.top||right+48>frame.right||bottom+48>frame.bottom){
   frame=mapDisplayFrame(layout,frame);
   applyZoom();
  }
 };
 world.append(svg);const cards=new Map();
 const noteIndex=indexNotes(state.notes??[]);
 const noteOptions=new Map();
 const noteLabel=note=>noteName(note)+' · '+note.id.slice(-8);
 function changedNotes(message,edit=false){
  renderMap();
  $('status').textContent=message+' Save locally to keep changes.';
  const target=edit?root.querySelector('textarea'):root.querySelector('.map-card[aria-pressed=true]');
  target?.focus();
 }
 if(!state.canvas){
  addBar.append(button('+ Note',()=>{
   const note={id:'z-'+uid(),text:'',links:[]};
   (state.notes??=[]).push(note);
   selectedMap=note.id;
   changedNotes('Note created.',true);
  }));
  if(noteIndex.byId.size){
   const picker=node('select');
   picker.setAttribute('aria-label','Browse notes and orphans');
   const populate=()=>{
    picker.replaceChildren();
    const add=(label,value)=>{const option=node('option','',label);option.value=value;picker.append(option);if(value)noteOptions.set(value,option)};
    add('Notes ('+noteIndex.byId.size+') · Orphans ('+noteIndex.orphans.length+')','');
    const isolated=new Set(noteIndex.orphans);
    for(const note of [...isolated,...state.notes.filter(n=>!isolated.has(n))])
     add((isolated.has(note)?'Orphan · ':'')+noteLabel(note),note.id);
    picker.value='';
   };
   populate();

   picker.onchange=()=>{if(picker.value)focusCard(picker.value);picker.value=''};
   addBar.append(picker);
  }
 }
 function resetHighlight(){
  for(const card of cards.values())delete card.dataset.near;
  clearHighlights.hidden=true;
 }
 const clearHighlights=button('Clear neighbourhood',()=>{
  resetHighlight();
  focusCard(selectedMap);
 });
 clearHighlights.hidden=true;
 function openDiscovery(mode='all',source=selectedMap){
  const db=catalogue(state.notes??[]);
  const origin=noteIndex.byId.get(source);
  const dialog=node('dialog','discovery');
  dialog.id='note-search';
  dialog.setAttribute('aria-labelledby','search-heading');
  const title=node('h2','',origin?'Explore from '+noteName(origin):'Find notes');
  title.id='search-heading';
  const query=node('input');
  query.type='search';query.placeholder='Title, text, ID or #tag';
  query.setAttribute('aria-label','Search notes');
  const selectBox=(label,items)=>{
   const box=node('select');box.setAttribute('aria-label',label);
   for(const [value,name] of items){
    const option=node('option','',name);option.value=value;box.append(option);
   }
   box.value=items[0][0];return box;
  };
  const modes=[['all','All notes'],['orphans','Orphans']];
  if(origin)modes.push(['related','Related notes'],['mentions','Unlinked mentions'],['near','Neighbourhood']);
  const filter=selectBox('Discovery mode',modes);
  filter.value=mode;
  const tag=selectBox('Filter by tag',[['','All tags'],...db.tags.map(t=>[t,'#'+t])]);
  const depth=selectBox('Maximum distance',[['1','1 hop'],['2','2 hops'],['3','3 hops']]);
  depth.value='2';
  const count=node('p','hint'),list=node('div','search-results');
  count.setAttribute('role','status');
  const close=()=>{dialog.close();dialog.remove()};
  dialog.addEventListener('close',()=>dialog.remove());
  const controls=node('div','row');controls.append(filter,tag,depth);
  const highlight=button('Highlight on map',()=>{
   for(const card of cards.values())delete card.dataset.near;
   for(const hit of hits)cards.get(hit.id).dataset.near='neighbour';
   cards.get(source).dataset.near='origin';
   clearHighlights.hidden=false;
   close();focusCard(source);
   $('status').textContent=hits.length+' nearby notes highlighted.';
  });
  dialog.append(title,button('Close',close),query,controls,highlight,count,list);
  root.append(dialog);
  let hits=[],cursor=0;
  function select(i){
   if(!hits.length)return;
   list.children[cursor]?.removeAttribute('aria-current');
   cursor=(i+hits.length)%hits.length;
   const item=list.children[cursor];
   item.setAttribute('aria-current','true');
   item.scrollIntoView?.({block:'nearest'});
   count.textContent=(cursor+1)+' of '+hits.length+' · '+hits[cursor].name;
  }
  function go(id){close();focusCard(id)}
  function update(){
   highlight.hidden=depth.hidden=filter.value!=='near';
   hits=db.search(query.value,{source,mode:filter.value,tag:tag.value,depth:Number(depth.value)});
   list.replaceChildren();cursor=0;
   for(const hit of hits){
    const item=button(hit.name+' · '+hit.id.slice(-8),()=>go(hit.id));
    const detail=hit.reason||hit.tags.map(t=>'#'+t).join(' ');
    if(detail)item.append(node('small','',detail));
    list.append(item);
   }
   if(hits.length)select(0);
   else count.textContent='No matching notes';
  }
  for(const box of [filter,tag,depth])box.onchange=update;
  query.addEventListener('input',update);
  query.addEventListener('keydown',e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'&&hits.length){e.preventDefault();go(hits[cursor].id)}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(cursor+(e.key==='ArrowDown'?1:-1))}
  });
  dialog.showModal();query.focus();update();
 }
 if(!state.canvas){
  const find=button('Find notes',()=>openDiscovery());
  find.id='find-notes';
  find.setAttribute('aria-keyshortcuts','Control+k Meta+k');
  find.title='Quick open (Ctrl or Command + K)';
  addBar.append(find,clearHighlights);
 }
 function showLinks(note){
  const section=node('div','note-links');
  section.append(node('small','hint',note.id),node('p','hint','Add #tags in the note text. Ctrl or Command + K opens search.'));
  for(const [mode,label] of [['related','Related notes'],['mentions','Unlinked mentions'],['near','Neighbourhood']])
   section.append(button(label,()=>openDiscovery(mode,note.id)));
  if(!note.links.length&&!noteIndex.backlinks.get(note.id).length)
   section.append(node('p','hint','Orphan note. No incoming or outgoing note links.'));
  const target=node('select');
  target.setAttribute('aria-label','Link to note');
  for(const other of state.notes){
   if(other===note||note.links.includes(other.id))continue;
   const option=node('option','',noteLabel(other));option.value=other.id;target.append(option);
  }
  if(target.children.length){
   const connect=both=>{
    linkNotes(state.notes,note.id,target.value,both);
    changedNotes('Link added.');
   };
   section.append(target,button('Link',()=>connect(false)),button('Link both ways',()=>connect(true)));
  }
  for(const [heading,ids] of [['Outgoing',note.links],['Backlinks',noteIndex.backlinks.get(note.id)]]){
   section.append(node('h3','',heading+' ('+ids.length+')'));
   for(const id of ids){
    const other=noteIndex.byId.get(id),row=node('div','row');
    row.append(button(noteLabel(other),()=>focusCard(id)));
    if(heading==='Outgoing'){
     const unlink=button('Unlink',()=>{
      note.links=note.links.filter(x=>x!==id);
      changedNotes('Outgoing link removed.');
     });
     unlink.setAttribute('aria-label','Unlink '+noteLabel(other));
     row.append(unlink);
    }
    section.append(row);
   }
  }
  section.append(button('Delete note',()=>{
   if(!confirm('Delete this note and all its links? Nested investigations keep their original snapshot.'))return;
   removeNote(state,note.id);
   selectedMap='index';
   changedNotes('Note deleted.');
  },'ghost danger'));
  inspector.append(section);
 }
 const refresh=(n)=>{
  if(n.zettel){
   if(!clearHighlights.hidden)resetHighlight();
   n.title=noteName(n.zettel);
   n.body=n.zettel.text;
   const option=noteOptions.get(n.id);
   if(option)option.textContent=(noteIndex.orphans.includes(n.zettel)?'Orphan · ':'')+noteLabel(n.zettel);
   const card=cards.get(n.id);
   card.querySelector('b').textContent=n.title;
   card.querySelector('span').textContent=n.body;
   inspector.querySelector('h2').textContent=n.title;
   inspector.setAttribute('aria-label','Inspector for '+n.title);
   return;
  }
  const next=localMapGraph().notes.get(n.id);if(!next)return;Object.assign(n,next);
  const card=cards.get(n.id);if(card){const span=card.querySelector('span');if(span)span.textContent=n.body;}
 };
 const show=()=>{
   detachRose();
   for(const [id,c] of cards){
    c.tabIndex=id===selectedMap?0:-1;
    c.setAttribute('aria-pressed',String(id===selectedMap));
   }
   const n=graph.notes.get(selectedMap),bind=mapNodeBinding(n);inspector.replaceChildren();
   inspector.setAttribute('aria-label','Inspector for '+n.title);
   const header=node('div','row');header.append(node('h2','',n.title));if(bind?.record)header.append(button('Remove',()=>removeMapRecord(n),'ghost danger'));inspector.append(header);
   if(bind){
    field(inspector,bind.label,bind.get(),v=>{bind.set(v);refresh(n)},'Write here…',{rows:4});
    const rec=bind.record;
    if(rec?.arr==='assumptions')select(inspector,'Status',[['unverified','Unverified'],['supported','Supported'],['refuted','Refuted']],rec.item.state,v=>{rec.item.state=v;refresh(n)});
    if(rec?.arr==='evidence'){
      field(inspector,'Source',rec.item.source,v=>{rec.item.source=v;refresh(n)},'Where did you observe this?',{input:true});
      select(inspector,'Related alternative',[['','Not linked'],...state.alternatives.map(a=>[a.id,a.text||'Untitled alternative'])],rec.item.target,v=>{rec.item.target=v;renderMap()});
      select(inspector,'Relationship',[['neutral','Neutral / unclear'],['supports','Supports'],['challenges','Challenges']],rec.item.stance,v=>{rec.item.stance=v;renderMap()});
    }
    if(rec?.arr==='tests'){
      field(inspector,'Observable criterion',rec.item.criterion,v=>{rec.item.criterion=v;refresh(n)},'What observation would matter?');
      select(inspector,'Status',[['planned','Planned'],['completed','Completed']],rec.item.state,v=>{rec.item.state=v;refresh(n)});
    }
   }else inspector.append(node('div','node-body',n.body));
   if(n.zettel)showLinks(n.zettel);
   if(n.branchId)inspector.append(button('Open nested investigation',()=>openInvestigation(n.branchId,true),'primary'));
   else{
     const kids=branches.filter(b=>b.parent===currentId&&b.anchor===n.anchor);
     if(kids.length){const row=node('div','branch-list');for(const b of kids)row.append(button('↳ '+b.data.question,()=>openInvestigation(b.id,true)));inspector.append(row)}
   }
   if(n.raw){const rels=graph.relations.filter(e=>e.from===n.id||e.to===n.id);if(rels.length)inspector.append(node('p','hint',rels.map(e=>(e.from===n.id?'To ':'From ')+(graph.notes.get(e.from===n.id?e.to:e.from)?.title||'node')+(e.label?' · '+e.label:'')).join(' | ')))}
   const question=node('div','question-block'),l=node('label','','Question this node'),input=node('input'),ask=node('div','ask'),id='map-question';l.htmlFor=id;input.id=id;input.placeholder='What remains unclear?';input.type='text';
   const create=button('Investigate',()=>{if(!input.value.trim()){input.focus();return}if(n.branchId){const q=input.value;openInvestigation(n.branchId,true);createBranch(localMapGraph().notes.get('index'),q)}else{refresh(n);createBranch(n,input.value)}},'primary');input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();create.click()}});
   question.append(l,ask);ask.append(input,create);inspector.append(question);
 };
 const order=[...graph.notes.keys()];
 const directions=new Map([['ArrowLeft',[-1,0]],['ArrowRight',[1,0]],['ArrowUp',[0,-1]],['ArrowDown',[0,1]]]);
 function neighbour(id,key){
  if(key==='Home')return order[0];
  if(key==='End')return order.at(-1);
  // A linear route also reaches overlapping and coincident cards.
  if(key==='PageDown'||key==='PageUp')return order[order.indexOf(id)+(key==='PageDown'?1:-1)];
  const [dx,dy]=directions.get(key),p=layout.positions.get(id);
  let best=Infinity,target;
  for(const [other,q] of layout.positions){
   const x=q.x-p.x+(q.w-p.w)/2,y=q.y-p.y+(q.h-p.h)/2;
   const forward=x*dx+y*dy,side=Math.abs(x*dy-y*dx);
   if(forward<=0)continue;
   const score=Math.hypot(x,y)+side*2;
   if(score<best){best=score;target=other}
  }
  return target;
 }
 function focusCard(id){
  const card=cards.get(id);
  if(!card)return;
  if(selectedMap!==id){selectedMap=id;show()}
  card.focus();
  card.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
 }
 inspector.id='map-inspector';
 inspector.setAttribute('role','region');
 inspector.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.isComposing||e.defaultPrevented)return;
  e.preventDefault();
  focusCard(selectedMap);
 });
 // Touch belongs to the viewport so fingers on different cards form one gesture.
 const touchCards=new WeakMap(), contacts=new Map();
 let single=null, pinch=null, suppressUntil=0;
 const pair=()=>{
  const [a,b]=contacts.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 };
 const point=e=>({x:e.clientX,y:e.clientY});
 const clearSingle=()=>{
  if(single?.card&&single.moved){
   single.card.classList.remove('dragging');
   $('status').textContent='Node moved. Save locally to preserve the layout.';
  }
  single=null;
 };
 view.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||contacts.has(e.pointerId))return;
  const card=e.target.closest?.('.map-card');
  (card||view).setPointerCapture?.(e.pointerId);
  contacts.set(e.pointerId,point(e));
  pointers++;
  if(contacts.size===1){
   const item=touchCards.get(card);
   single={...point(e),card,item,left:item?.pos.x,top:item?.pos.y,
    origin:world.getBoundingClientRect(),sx:view.scrollLeft,sy:view.scrollTop,moved:false};
  }else if(contacts.size===2){
   clearSingle();
   const start=pair(),r=extent.getBoundingClientRect();
   pinch={start,scale:zoom,x:(start.x-r.left)/zoom,y:(start.y-r.top)/zoom};
  }else pinch=null; // Ignore ambiguous input until all contacts lift.
 });
 view.addEventListener('pointermove',e=>{
  if(!contacts.has(e.pointerId))return;
  contacts.set(e.pointerId,point(e));
  if(pinch){
   e.preventDefault();
   const now=pair();
   fitMode='manual';
   zoom=Math.max(.05,Math.min(1.5,pinch.scale*now.d/pinch.start.d));
   applyZoom();
   // Account for automatic margins when the map is smaller than the viewport.
   const r=extent.getBoundingClientRect();
   view.scrollLeft+=r.left+pinch.x*zoom-now.x;
   view.scrollTop+=r.top+pinch.y*zoom-now.y;
   return;
  }
  if(!single)return;
  const dx=e.clientX-single.x,dy=e.clientY-single.y;
  if(!single.moved&&Math.hypot(dx,dy)<10)return;
  e.preventDefault();
  single.moved=true;
  if(single.item){
   single.card.classList.add('dragging');
   const origin=world.getBoundingClientRect();
   single.item.move(single.left+(dx+single.origin.left-origin.left)/zoom,
                    single.top+(dy+single.origin.top-origin.top)/zoom);
  }else{
   view.scrollLeft=single.sx-dx;
   view.scrollTop=single.sy-dy;
  }
 },{passive:false});
 const releaseTouch=e=>{
  if(!contacts.delete(e.pointerId))return;
  if(!single||single.moved||e.type!=='pointerup')suppressUntil=Date.now()+400;
  else suppressUntil=0;
  clearSingle();
  pinch=null;
  pointers--;
  if(!pointers&&pending){pending=false;refit(true)}
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,releaseTouch);
 view.addEventListener('click',e=>{
  if(e.detail&&e.pointerType!=='mouse'&&Date.now()<suppressUntil){
   e.preventDefault();
   e.stopPropagation();
  }
 },true);
 for(const n of graph.notes.values()){
  const pos=layout.positions.get(n.id);let ignoreClickUntil=0,drag=null;
  const c=button('',event=>{
   if(event?.detail!==0&&Date.now()<ignoreClickUntil)return;
   selectedMap=n.id;
   show();
   if(event?.detail===0)(inspector.querySelector('textarea')??inspector.querySelector('button')??inspector.querySelector('input'))?.focus();
  },'map-card');
  c.dataset.nodeId=n.id;c.style.left=(pos.x+layout.ox)+'px';c.style.top=(pos.y+layout.oy)+'px';if(n.raw?.type==='group')c.classList?.add('import-group');c.style.width=pos.w+'px';c.style.height=pos.h+'px';c.style.setProperty('--node-color',n.color);c.title='Click to edit · Drag to move · Alt + arrow keys to move';c.append(node('b','',n.title),node('span','',n.body));
  const count=branches.filter(b=>b.parent===currentId&&b.anchor===n.anchor).length;if(count)c.append(node('small','',count+' nested question'+(count===1?'':'s')));
  const move=(x,y)=>{
   const oldRight=pos.x+pos.w+140+layout.ox,oldBottom=pos.y+pos.h+140+layout.oy;
   const updated=writePosition(state,n.anchor,Math.max(-layout.ox,x),Math.max(-layout.oy,y));Object.assign(pos,updated);c.style.left=(pos.x+layout.ox)+'px';c.style.top=(pos.y+layout.oy)+'px';if(n.raw?.type==='group')c.classList?.add('import-group');redraw(n.id,oldRight,oldBottom)};
  touchCards.set(c,{pos,move});
  c.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||drag)return;pointers++;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:pos.x,top:pos.y,sx:view.scrollLeft||0,sy:view.scrollTop||0,origin:world.getBoundingClientRect?.(),moved:false};c.setPointerCapture?.(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;if(!drag.moved){drag.moved=true;c.classList?.add('dragging')}e.preventDefault();const r=view.getBoundingClientRect?.();if(r){if(e.clientX>r.right-35)view.scrollLeft+=14;else if(e.clientX<r.left+35)view.scrollLeft-=14;if(e.clientY>r.bottom-35)view.scrollTop+=14;else if(e.clientY<r.top+35)view.scrollTop-=14}const origin=world.getBoundingClientRect?.(),shiftX=origin&&drag.origin?drag.origin.left-origin.left:(view.scrollLeft||0)-drag.sx,shiftY=origin&&drag.origin?drag.origin.top-origin.top:(view.scrollTop||0)-drag.sy;move(drag.left+(dx+shiftX)/zoom,drag.top+(dy+shiftY)/zoom)});
  const finish=e=>{if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;pointers--;if(!pointers&&pending){pending=false;refit(true)}if(moved){c.classList?.remove('dragging');ignoreClickUntil=Date.now()+350;$('status').textContent='Node moved. Save locally to preserve the layout.';selectedMap=n.id;show()}};
  c.addEventListener('pointerup',finish);c.addEventListener('pointercancel',finish);c.addEventListener('lostpointercapture',finish);
  c.setAttribute('aria-controls','map-inspector');
  c.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown');
  c.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
   const d=directions.get(e.key);
   if(e.altKey){
    if(!d)return;
    e.preventDefault();
    move(pos.x+d[0]*16,pos.y+d[1]*16);
    c.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
    $('status').textContent=n.title+' moved to '+pos.x+', '+pos.y+'. Save locally to preserve the layout.';
    return;
   }
   if(!d&&!['Home','End','PageUp','PageDown'].includes(e.key))return;
   e.preventDefault();
   focusCard(neighbour(n.id,e.key));
  });
  c.ondblclick=()=>inspector.querySelector('textarea')?.focus();cards.set(n.id,c);world.append(c)
 }
 extent.append(world);view.append(extent);const board=node('div','map-board');board.append(view,inspector);root.append(keys,touchHelp,board);applyZoom();view.scrollLeft=oldScroll[0]||0;view.scrollTop=oldScroll[1]||0;show();watchViewport();
 if(restoreCard)focusCard(selectedMap);
 if(selectIndex>=0)inspector.querySelectorAll('select')[selectIndex]?.focus();
}
$('view-toggle').onclick=()=>{mapMode=!mapMode;render()};
function placeRose(){const p=$('rose-inline');p.hidden=!roseEnabled||!active;if(roseEnabled&&active)active.wrap.append(p);else document.body.append(p)}
function toggleRose(){roseEnabled=!roseEnabled;$('rose-toggle').textContent='ROSE: '+(roseEnabled?'on':'off');$('rose-toggle').setAttribute('aria-pressed',String(roseEnabled));placeRose();updateRose()}
$('rose-toggle').onclick=toggleRose;$('rose-close').onclick=toggleRose;
function updateRose(){if(!roseEnabled)return;const target=active?.el, text=target?.value??'', preview=$('rose-preview');$('focus-label').textContent=active?active.label:'Select a writing field';preview.replaceChildren();if(!target)preview.append(node('span','hint','The active field will appear here.'));else{let offset=0;for(const tok of classify(text)){preview.append(document.createTextNode(text.slice(offset,tok.offset)));const s=node('span',tok.colour?'':'unresolved',tok.word);if(tok.colour)s.style.color=tok.colour;s.title=tok.class?names[tok.class]:'Unresolved'+(tok.candidates.length?' · '+tok.candidates.join('/'):'');preview.append(s);offset=tok.offset+tok.word.length}preview.append(document.createTextNode(text.slice(offset)))}const root=$('suggestions');root.replaceChildren();if(!target||!complete||!roseEnabled)return;const cursor=typeof target.selectionStart==='number'?target.selectionStart:text.length;for(const item of complete.suggest({prefix:$('prefix').value,text:text.slice(0,cursor),stage:Number($('stage').value),unrestricted:$('unrestricted').checked,limit:12})){const b=button(item.word,()=>{const from=target.selectionStart??target.value.length,to=target.selectionEnd??from;const before=target.value.slice(0,from),after=target.value.slice(to);const value=(before&&!/\s$/.test(before)?' ':'')+item.word+(after&&!/^\s|^[.,!?;:]/.test(after)?' ':'');target.setRangeText(value,from,to,'end');target.dispatchEvent(new Event('input',{bubbles:true}));$('prefix').value='';target.focus();updateRose()});b.title=item.reasons.join(' · ');const t=classify(text.slice(0,cursor)+' '+item.word).at(-1);if(t?.colour)b.style.color=t.colour;root.append(b)}}
function markdown(state){if(state.canvas){const g=importedGraph(state,true);return [...g.notes.values()].map(n=>'# '+n.title+'\n\n'+n.body+'\n\n'+n.links.map(([id,label])=>'- '+label+': '+g.notes.get(id).title).join('\n')).join('\n\n')}const l=['# '+(state.question||'Untitled question'),'','## 5W1H',...prompts.map(([k,v])=>'- **'+v+':** '+(state.frame[k]||'Not recorded'))];for(const [label,arr] of [['Alternatives','alternatives'],['Assumptions','assumptions'],['Evidence','evidence'],['Tests','tests']]){l.push('','## '+label);for(const x of state[arr]){l.push('- '+x.text);if(arr==='assumptions')l.push('  - Status: '+x.state);if(arr==='evidence')l.push('  - Source: '+(x.source||'Not recorded'),'  - Alternative: '+(state.alternatives.find(a=>a.id===x.target)?.text||'Not linked'),'  - Relationship: '+x.stance);if(arr==='tests')l.push('  - Criterion: '+x.criterion,'  - Status: '+x.state)}}l.push('','## Working conclusion',state.conclusion||'Not recorded','','## Remaining uncertainty',state.uncertainty||'Not recorded','','## Next action',state.nextAction||'Not recorded');
 if(state.notes?.length){
  const graph=wikiGraph(state);
  for(const note of state.notes){
   const n=graph.notes.get(note.id);
   l.push('','## '+n.title+' ('+n.id+')',n.body,...n.links.map(([id,label])=>'- '+label+' [['+id+']]'));
  }
 }
 return l.join('\n')}
const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0};
// A portable envelope around the existing v1 tree. CRC detects accidental damage only.
const maxBackupBytes=16*1024*1024;
const checksum=tree=>crc32(new TextEncoder().encode(JSON.stringify(tree)));
function inspectWorkspace(tree){
 const maps=[tree,...(tree.branches??[]).map(b=>b.data)];
 let notes=0,links=0,records=0,canvasNodes=0;
 for(const b of tree.branches??[]){
  if(!/^[A-Za-z0-9_-]+$/.test(b.id)||typeof b.originTitle!=='string'||typeof b.originText!=='string')
   throw Error('Invalid branch metadata');
 }
 for(const d of maps){
  if(d.canvas&&!d.canvas.nodes.length)throw Error('Empty Canvas');
  canvasNodes+=d.canvas?.nodes.length??0;
  for(const n of d.notes??[]){notes++;links+=n.links.length}
  for(const group of ['alternatives','assumptions','evidence','tests'])records+=d[group].length;
 }
 return {maps:maps.length,notes,links,records,canvasNodes};
}
function workspaceBackup(){
 const tree=readTree(JSON.stringify({...rootState,branches}));
 inspectWorkspace(tree);
 const raw=JSON.stringify({format:'think.workspace',version:2,crc32:checksum(tree),tree});
 if(new Blob([raw]).size>maxBackupBytes)throw Error('Workspace exceeds the 16 MiB backup limit.');
 return raw;
}
function decodeWorkspace(raw){
 if(typeof raw!=='string'||new Blob([raw]).size>maxBackupBytes)throw Error('Invalid file size');
 const source=JSON.parse(raw);
 const legacy=record(source)&&source.version===1&&!Object.hasOwn(source,'format');
 if(!legacy){
  if(source?.format!=='think.workspace'||source.version!==2||!record(source.tree))
   throw Error('Unsupported backup format');
  if(source.crc32!==checksum(source.tree))throw Error('Checksum mismatch');
 }
 const tree=readTree(legacy?raw:JSON.stringify(source.tree));
 tree.branches??=[];
 return {tree,legacy,counts:inspectWorkspace(tree)};
}
let priorWorkspace=null,readingBackup=false;
function swapWorkspace(next){
 const prior={rootState,branches,currentId,state,index,mapMode,selectedMap,zoom,fitMode};
 const apply=workspace=>{
  ({rootState,branches,currentId,state,index,mapMode,selectedMap,zoom,fitMode}=workspace);
  viewportOwner=state;
  render();
 };
 try{apply(next)}catch(error){apply(prior);throw error}
 return prior;
}
function restoreWorkspace(raw){
 if(priorWorkspace)throw Error('Restore already pending');
 const {tree,legacy,counts:c}=decodeWorkspace(raw);
 const summary=[legacy?'Legacy v1 save (no checksum)':'Think workspace v2 · checksum verified',
  c.maps+' investigations · '+c.records+' reasoning records',
  c.notes+' notes · '+c.links+' note links · '+c.canvasNodes+' Canvas nodes',
  'Open this backup in memory? Your browser save will stay unchanged until you save locally.'].join('\n');
 if(!confirm(summary))return false;
 const children=tree.branches;
 delete tree.branches;
 priorWorkspace=swapWorkspace({rootState:tree,state:tree,branches:children,currentId:'root',
  index:0,mapMode:true,selectedMap:'index',zoom:.85,fitMode:'map'});
 $('undo-restore').hidden=false;
 $('status').textContent='Backup opened in memory. Save locally to keep it or undo restore before leaving.';
 return true;
}
let historyButton;
if(typeof window!=='undefined'){
 historyButton=button('Open previous save',()=>{
  try{restoreWorkspace(previous)}
  catch{$('status').textContent='Previous save unavailable. Current workspace unchanged.'}
 });
 historyButton.hidden=typeof previous!=='string';
 $('workspace-backup').before(historyButton);
}
$('workspace-backup').onclick=()=>{
 try{
  const raw=workspaceBackup();
  download('think-'+new Date().toISOString().replace(/[:.]/g,'-')+'.think.json',new Blob([raw],{type:'application/json'}));
  $('status').textContent='Unencrypted workspace backup prepared. Store the file privately.';
 }catch{$('status').textContent='Backup failed. Check the workspace and the 16 MiB limit. Your existing save is unchanged.'}
};
$('restore-workspace').onclick=()=>{
 if(priorWorkspace){$('status').textContent='Save locally or undo the pending restore first.';return}
 if(!readingBackup)$('workspace-file').click();
};
$('workspace-file').addEventListener('change',async()=>{
 const input=$('workspace-file'),file=input.files?.[0];
 if(!file||readingBackup)return;
 input.value='';
 readingBackup=true;
 try{
  if(file.size>maxBackupBytes)throw Error('Too large');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(!restoreWorkspace(raw))$('status').textContent='Restore cancelled. Workspace unchanged.';
 }catch{$('status').textContent='Restore failed. Check the file format, integrity and 16 MiB limit. Browser save unchanged.'}
 finally{readingBackup=false}
});
$('undo-restore').onclick=()=>{
 if(!priorWorkspace||!confirm('Discard changes since restore and return to your previous workspace?'))return;
 swapWorkspace(priorWorkspace);
 priorWorkspace=null;
 $('undo-restore').hidden=true;
 $('status').textContent='Previous workspace restored in memory. Browser save unchanged.';
};
// Origin-wide storage estimates cannot predict a localStorage write.
// Measure only this workspace and never probe capacity by writing filler.

const storageSize=raw=>((raw?.length??0)*2/1048576).toFixed(2)+' MiB';
$('check-storage').onclick=()=>{
 const status=$('status');
 let current;
 try{current=snapshot}
 catch{status.textContent='Browser storage unavailable. Back up workspace before leaving.';return}
 const next=JSON.stringify({...rootState,branches});
 const sizes='Estimated UTF-16 size of workspace '+storageSize(next)+
  ', loaded save '+storageSize(current)+'. ';
 let advice='Available space depends on this browser. Only a save confirms capacity.';
 if(diverged)advice='Another session changed the save. Back up workspace before reloading.';
 else if(blocked)advice='Saving is blocked. Download the original save before recovery.';
 else if(next.length>=2*1024*1024)advice='Large workspace. Back up workspace before saving. Browser limits vary.';
 let portability;
 try{
  const bytes=new Blob([workspaceBackup()]).size;
  portability='Backup '+(bytes/1048576).toFixed(2)+' MiB of 16 MiB.';
 }catch{portability='Backup unavailable. Check workspace validity and the 16 MiB file limit.'}
 status.textContent=sizes+portability+' '+advice;
};
async function save(recover=false){
 const status=$('status');
 if(blocked&&(recover!==true||typeof snapshot!=='string')){
  status.textContent='Save blocked. Export your work or use the recovery controls.';
  return;
 }
 if(priorWorkspace&&!confirm('Save the restored workspace and end the undo period? This replaces your browser save and discards the previous in-memory workspace.'))return;
 let next;
 try{
  for(const id of ['root',...branches.map(b=>b.id)])mapLayout(localMapGraph(id),dataFor(id));
  next=JSON.stringify({...rootState,branches});
  readTree(next);
 }catch{
  status.textContent='Investigation failed validation. Nothing saved. Export your work.';
  return;
 }
 try{
  const original=rootState,undo=priorWorkspace;
  const unchanged=()=>rootState===original && priorWorkspace===undo &&
    JSON.stringify({...rootState,branches})===next;
  const {status:result,backup}=await commitTree({expected:snapshot,next,
    repair:blocked&&recover===true,validate:readTree,unchanged,uid});
  if(result!=='committed'){
   const messages={
    quota:'Save failed. Browser storage limit reached. Previous save unchanged. Use Back up workspace now. Keep this tab open and retry after freeing space.',
    diverged:'Saved in IndexedDB, but the legacy copy changed. Export and reload before saving again.',
    timeout:'Save cancelled while waiting for storage. Your draft is still open. Try again or export.',
    preserved:'Browser save changed. Your attempted save is stored separately. Open Conflict drafts to compare.',
    conflict:'Browser save changed. Export your work before reloading. Nothing overwritten.',
    changed:'Workspace changed while waiting. Save again.',
    unsupported:'Unsupported version. Original preserved. Download it before proceeding.',
    unavailable:'Save unavailable. Check storage and browser locks. Export your work.',
    invalid:'Save blocked. Export your work.'
   };
   status.textContent=messages[result]??'Save outcome unknown. Export and reopen before retrying.';
   return;
  }
  if(!unchanged()){
   status.textContent='Earlier snapshot saved. Export current edits and reopen.';
   return;
  }
  if(!blocked)previous=snapshot;
  if(historyButton)historyButton.hidden=typeof previous!=='string';
  snapshot=next;
  priorWorkspace=null;
  $('undo-restore').hidden=true;
  blocked=false;
  recoveryPanel?.remove();
  recoveryPanel=undefined;
  status.textContent=backup?'Saved. Original retained in browser storage under '+backup:
   'Entire investigation tree saved in this browser.';
 }catch{
  status.textContent='Save failed. Check browser storage and export your work before leaving.';
 }
}


function download(name,blob){const u=URL.createObjectURL(blob),a=node('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function wikiGraph(s){if(s.canvas)return importedGraph(s,true);
 const notes=new Map(),relations=[];
 const make=(id,title,body,color,group,anchor=id)=>{notes.set(id,{id,title,body,color,group,anchor,links:[]});return id};
 const connect=(from,to,label)=>{relations.push({from,to,label});notes.get(from).links.push([to,label]);notes.get(to).links.push([from,'Related'])};
 const text=v=>v?.trim()||'Not recorded';
 make('index','Investigation',text(s.question),colours.Y,'root');
 for(const [key,title] of prompts){const id='frame-'+key;make(id,title,text(s.frame[key]),colours.Y,'frame');connect('index',id,title);}
 const alternatives=new Map();
 const types=[['alternatives','alternative','Alternative',colours.M],['assumptions','assumption','Assumption',colours.Q],['evidence','evidence','Evidence',colours.E],['tests','test','Test',colours.V]];
 for(const [arr,prefix,label,color] of types){
   s[arr].forEach((x,i)=>{
     const id=prefix+'-'+String(i+1).padStart(3,'0');let body=text(x.text);
     if(arr==='alternatives')alternatives.set(x.id,id);
     if(arr==='assumptions')body+='\n\nStatus: '+x.state;
     if(arr==='evidence')body+='\n\nSource: '+text(x.source)+'\n\nRelationship: '+x.stance;
     if(arr==='tests')body+='\n\nObservable criterion: '+text(x.criterion)+'\n\nStatus: '+x.state;
     make(id,label+' '+(i+1),body,color,arr,arr+':'+x.id);
     if(arr==='evidence'&&alternatives.has(x.target))connect(id,alternatives.get(x.target),x.stance==='neutral'?'Relates to':x.stance);
     else connect('index',id,label);
   });
 }
 make('conclusion','Working conclusion',text(s.conclusion),colours.T,'review');
 make('uncertainty','Remaining uncertainty',text(s.uncertainty),colours.Q,'review');
 make('next-action','Next action',text(s.nextAction),colours.V,'review');
 connect('index','conclusion','Conclusion');connect('conclusion','uncertainty','Uncertainty');connect('conclusion','next-action','Next action');
 appendNotes(s.notes??[],notes,relations,colours.E);
 return {notes,relations};
}

function fullGraph(){
 const notes=new Map(),relations=[],lookup=new Map();
 const ids=['root',...branches.map(b=>b.id)];
 const prefix=id=>id==='root'?'':'b-'+id+'-';
 for(const id of ids){
  const d=dataFor(id);if(!d)continue;const g=wikiGraph(d),p=prefix(id),b=branches.find(x=>x.id===id);
  for(const n of g.notes.values()){
   const nid=p+n.id;const newNote={...n,id:nid,group:id+'/'+n.group,links:n.links.map(([to,l])=>[p+to,l])};
   if(n.id==='index'&&b){newNote.title='Investigation: '+(d.question||'Untitled');newNote.body+='\n\nQuestioned node: '+b.originTitle+'\n\nOriginal content: '+b.originText}
   notes.set(nid,newNote);lookup.set(id+'|'+n.anchor,nid);
  }
  for(const e of g.relations)relations.push({from:p+e.from,to:p+e.to,label:e.label});
 }
 for(const b of branches){const from=lookup.get(b.parent+'|'+b.anchor)||prefix(b.parent)+'index',to=prefix(b.id)+'index';if(!notes.has(from)||!notes.has(to))continue;const label=lookup.has(b.parent+'|'+b.anchor)?'Questions':'Questions removed node';relations.push({from,to,label});notes.get(from).links.push([to,label]);notes.get(to).links.push([from,'Parent investigation']);}
 return {notes,relations,isFull:true};
}
function fullMarkdown(){return [markdown(rootState),...branches.map(b=>'---\n\n# Nested investigation\n\nParent investigation: '+(dataFor(b.parent)?.question||'Untitled question')+'\n\nParent node: '+b.originTitle+'\n\nOriginal content: '+b.originText+'\n\n'+markdown(b.data))].join('\n\n')}
function noteMarkdown(n,graph){return '# '+n.title+'\n\n'+n.body+'\n\n## Connections\n\n'+n.links.map(([id,label])=>'- '+label+': [['+id+'|'+(graph.notes.get(id).zettel?graph.notes.get(id).title.replace(/[|\[\]]/g,' '):graph.notes.get(id).title)+']]').join('\n')+'\n'}

function canvasEdges(relations,nodes){const pos=new Map(nodes.map(n=>[n.id,n])),used=new Set(relations.filter(e=>e.raw).map(e=>e.raw.id));return relations.filter(e=>pos.has(e.from)&&pos.has(e.to)).map((e,i)=>{if(e.raw)return {...e.raw,fromNode:e.from,toNode:e.to};let eid='edge-'+(i+1);while(used.has(eid))eid+='-new';used.add(eid);const a=pos.get(e.from),b=pos.get(e.to),dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2,h=Math.abs(dx)>Math.abs(dy);return {id:eid,fromNode:e.from,toNode:e.to,fromSide:h?(dx>0?'right':'left'):(dy>=0?'bottom':'top'),toSide:h?(dx>0?'left':'right'):(dy>=0?'top':'bottom'),toEnd:'arrow',label:e.label}})}
function canvasPrefix(id){return id==='root'?'':'b-'+id+'-'}
function localCanvas(id,files=false,offsetX=0,offsetY=0){
 const graph=localMapGraph(id),layout=mapLayout(graph,dataFor(id)),prefix=canvasPrefix(id);
 const nodeId=new Map();
 const reserved=new Set([...graph.notes.values()].filter(n=>n.raw).map(n=>prefix+n.raw.id));
 for(const n of graph.notes.values()){let nid=prefix+(n.raw?n.raw.id:n.id);if(!n.raw){while(reserved.has(nid))nid+='-new';reserved.add(nid)}nodeId.set(n.id,nid)}
 const nodes=[...graph.notes.values()].map(n=>{const p=layout.positions.get(n.id);const base={id:nodeId.get(n.id),x:p.x+offsetX,y:p.y+offsetY,width:p.w,height:p.h,color:n.color};if(n.raw){const raw={...n.raw,...base};if(n.raw.color===undefined)delete raw.color;else raw.color=n.raw.color;return raw}return files?{...base,type:'file',file:(n.branchId?canvasPrefix(n.branchId)+'index':prefix+n.id)+'.md'}:{...base,type:'text',text:'# '+n.title+'\n\n'+n.body}});
 const relations=graph.relations.map(e=>({from:nodeId.get(e.from),to:nodeId.get(e.to),label:e.label,...(e.raw?{raw:{...e.raw,id:prefix+e.raw.id}}:{})}));
 return {nodes,relations,width:layout.width,height:layout.height,nodeId};
}
function canvasGraph(graph,files=false){
 if(graph.isFull){
  const nodes=[],relations=[],maps=new Map();let x=0;
  for(const id of ['root',...branches.map(b=>b.id)]){const c=localCanvas(id,files,x,0);maps.set(id,c.nodeId);nodes.push(...c.nodes);relations.push(...c.relations);x+=c.width+200}
  for(const b of branches)relations.push({from:maps.get(b.parent)?.get('child-'+b.id),to:maps.get(b.id)?.get('index'),label:'Open investigation'});
  return {nodes,edges:canvasEdges(relations,nodes)};
 }
 const layout=mapLayout(graph),nodes=[...graph.notes.values()].map(n=>{const p=layout.positions.get(n.id),base={id:n.id,x:p.x,y:p.y,width:p.w,height:p.h,color:n.color};return files?{...base,type:'file',file:n.id+'.md'}:{...base,type:'text',text:'# '+n.title+'\n\n'+n.body}});
 return {nodes,edges:canvasEdges(graph.relations,nodes)};
}
function individualCanvas(id,files=true){const c=localCanvas(id,files);return {nodes:c.nodes,edges:canvasEdges(c.relations,c.nodes)}}
// Store-only ZIP (UTF-8 names, CRC32, no external dependency).
function zipFiles(entries){
 const enc=new TextEncoder(),parts=[],central=[];let offset=0,centralSize=0;
 const record=(length,write)=>{const a=new Uint8Array(length),d=new DataView(a.buffer);write((o,v)=>d.setUint16(o,v,true),(o,v)=>d.setUint32(o,v,true));return a};
 for(const [filename,value] of entries){
  const name=enc.encode(filename),bytes=enc.encode(value),crc=crc32(bytes);
  const local=record(30,(u16,u32)=>{u32(0,0x04034b50);u16(4,20);u16(6,0x0800);u16(10,0);u16(12,33);u32(14,crc);u32(18,bytes.length);u32(22,bytes.length);u16(26,name.length)});
  const c=record(46,(u16,u32)=>{u32(0,0x02014b50);u16(4,20);u16(6,20);u16(8,0x0800);u16(12,0);u16(14,33);u32(16,crc);u32(20,bytes.length);u32(24,bytes.length);u16(28,name.length);u32(42,offset)});
  parts.push(local,name,bytes);central.push(c,name);offset+=local.length+name.length+bytes.length;centralSize+=c.length+name.length;
 }
 const end=record(22,(u16,u32)=>{u32(0,0x06054b50);u16(8,entries.length);u16(10,entries.length);u32(12,centralSize);u32(16,offset)});
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
function exportNotes(){
 const format=$('export-format').value;
 if(format==='notes'){download('think-notes.md',new Blob([fullMarkdown()],{type:'text/markdown'}));}
 else{const graph=fullGraph();
 if(format==='canvas'){download('think-mindmap.canvas',new Blob([JSON.stringify(canvasGraph(graph),null,2)],{type:'application/json'}));}
 else{const entries=[...graph.notes.values()].map(n=>[n.id+'.md',noteMarkdown(n,graph)]);
 entries.push(['mindmap.canvas',JSON.stringify(canvasGraph(graph,true),null,2)]);for(const id of ['root',...branches.map(b=>b.id)])entries.push([(id==='root'?'root-map':canvasPrefix(id)+'map')+'.canvas',JSON.stringify(individualCanvas(id),null,2)]);
 entries.push(['README.md','# Think investigation\n\nExtract this ZIP to a new empty folder. Open that folder as an Obsidian vault, then open **index.md** or **mindmap.canvas**. In Vimwiki configure a wiki at this folder using Markdown syntax and the .md extension; open index.md. Markdown notes are the source of truth; Canvas references the notes. Canvas is optional in Vimwiki. The overview preserves each map\'s arrangement, with nested investigations translated into separate regions. Individual *-map.canvas files preserve exact local coordinates. Nested investigations are linked to the nodes they question. Imported file and link references are retained; external files are not included in this archive. Edits made outside Think are not imported automatically.\n']);
 download('think-investigation.zip',zipFiles(entries));}}
 $('status').textContent='Export prepared for download.';
}
function replace(s){if((JSON.stringify({...rootState,layout:undefined})!==JSON.stringify(blank())||branches.length)&&!confirm('Replace the entire investigation tree? Export it first if you need to keep it.'))return;rootState=s;branches=[];currentId='root';state=s;index=0;mapMode=true;selectedMap='index';render();$('status').textContent='New session loaded. Save locally to retain it.'}
$('new').onclick=()=>replace(blank());$('example').onclick=()=>replace(example());$('save').onclick=save;$('export').onclick=exportNotes;$('back').onclick=()=>go(index-1);$('next').onclick=()=>index===steps.length-1?exportNotes():go(index+1);
for(const [c,color] of Object.entries(colours)){const n=node('span','',c+' · '+names[c]);n.style.color=color;$('legend').append(n)}
$('prefix').addEventListener('input',updateRose);$('stage').addEventListener('change',updateRose);$('unrestricted').addEventListener('change',updateRose);
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&!e.isComposing&&e.key.toLowerCase()==='k'&&mapMode&&!state.canvas){
  e.preventDefault();
  if(!document.querySelector?.('#note-search[open]'))$('find-notes')?.click();
  return;
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save()}});
const workspaceBytes=()=>JSON.stringify({...rootState,branches});
let openedBytes;
function differences(left,right){
 const lines=[[],[]];
 function compare(a,b,path){
  if(a===b)return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
   for(const k of new Set([...Object.keys(a),...Object.keys(b)]))
    compare(Object.hasOwn(a,k)?a[k]:undefined,Object.hasOwn(b,k)?b[k]:undefined,path+'/'+k);
   return;
  }
  for(const [i,value] of [a,b].entries())lines[i].push(path+'  '+(JSON.stringify(value)??'(missing)'));
 }
 compare(left,right,'');
 return lines.map(list=>list.join('\n')||'No differences');
}
async function reviewDrafts(){
 const status=$('status');
 try{
  const {stored,items}=await writer.conflicts();
  if(!items.length){status.textContent='No conflict drafts in this browser.';return}
  const saved=readTree(stored.current);
  const dialog=node('dialog','conflict-review');
  dialog.setAttribute('aria-label','Conflict drafts');
  dialog.onclose=()=>dialog.remove();
  const picker=node('select');
  picker.setAttribute('aria-label','Choose draft');
  items.forEach((item,i)=>picker.append(node('option','', 'Draft '+(i+1)+' · '+item.key.slice(-8))));
  const preview=node('div','conflict-columns'),feedback=node('p');
  feedback.setAttribute('role','status');
  const selected=()=>items[picker.selectedIndex];
  const replace=button('Replace saved workspace',async()=>{
   const item=selected(),before=workspaceBytes();
   if(priorWorkspace||blocked||diverged||(before!==openedBytes&&before!==item.raw)){
    feedback.textContent='Back up current edits and reload before replacing.';return;
   }
   if(!confirm('Replace the entire saved workspace with this draft? The saved version becomes the previous save.'))return;
   dialog.inert=true;
   try{
    const outcome=await commitTree({expected:stored.current,next:item.raw,review:{stored,key:item.key},
     validate:readTree,unchanged:()=>before===workspaceBytes(),uid});
    if(outcome.status==='committed'){
     dialog.close();
     if(before===workspaceBytes())location.reload();
     else status.textContent='Draft saved. Back up newer edits before reloading.';
    }else feedback.textContent='Replacement could not be confirmed. Close and reopen Conflict drafts to check the latest save.';
   }catch{feedback.textContent='Check storage and reopen Conflict drafts.'}
   finally{dialog.inert=false}
  });
  function show(){
   preview.replaceChildren();
   feedback.textContent='';
   replace.disabled=true;
   try{
    const texts=differences(saved,readTree(selected().raw));
    for(const [i,title] of ['Saved revision '+stored.rev,'Conflict draft'].entries()){
     const column=node('section'),body=node('pre','',texts[i]);
     body.tabIndex=0;
     column.append(node('h3','',title),body);
     preview.append(column);
    }
    replace.disabled=false;
   }catch{feedback.textContent='Unreadable draft. Download a copy for recovery.'}
  }
  picker.onchange=show;
  dialog.append(node('h2','','Conflict drafts'),button('Close',()=>dialog.close()),picker,
   node('p','','Changed fields in each workspace. Drafts stay on this device until replaced or discarded.'),
   preview,feedback,button('Download draft',()=>download('think-draft.json',new Blob([selected().raw]))),
   replace,button('Discard draft',async()=>{
    const item=selected();
    if(!confirm('Permanently delete this conflict draft?'))return;
    try{await writer.discard(item.key);dialog.close();status.textContent='Draft discarded. Saved workspace unchanged.'}
    catch{feedback.textContent='Could not discard draft.'}
   }));
  document.body.append(dialog);
  show();
  dialog.showModal();
 }catch{status.textContent='Conflict drafts unavailable. Back up your work before leaving.'}
}
if(writer.conflicts)$('workspace-backup').before(button('Conflict drafts',reviewDrafts));
render();openedBytes=workspaceBytes();try{rose=await loadRose();complete=createComplete(rose);$('rose-status').textContent=rose.size+' vocabulary records · candidate ROSE dataset';updateRose()}catch{$('rose-status').textContent='ROSE unavailable; structured editor remains usable.'}


export {wikiGraph,canvasGraph,noteMarkdown,zipFiles,example,fullGraph,createBranch,localMapGraph,openInvestigation,fullMarkdown,addMapRecord,mapNodeBinding,mapLayout,individualCanvas,localCanvas,writePosition,parseCanvas,importCanvas};
