"use strict";
const $=s=>document.querySelector(s), panel=$("#panel");
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,fn,cls)=>{const e=node("button",text,cls);e.type="button";e.addEventListener("click",fn);return e};
const labelled=(label,el)=>{const field=node("label",undefined,"field");field.append(node("span",label),el);return field};
const number=(value,min,max)=>{let e=node("input");e.type="number";e.value=value;e.min=min;e.max=max;e.step="1";return e};
const select=opts=>{let s=node("select");for(let [v,t] of opts){let o=node("option",t);o.value=v;s.append(o)}return s};
const pre=obj=>node("pre",JSON.stringify(obj,null,2));
let domains=[],fixtures={},token="",selection="choice",busy=false;
const local=document.body.dataset.mode==="local";
// The runner admits one CLI process at a time, including live previews.
let queue=Promise.resolve();
function run(app,operation,input){
  const pending=queue.then(()=>request(app,operation,input));
  queue=pending.catch(()=>{});
  return pending;
}
async function request(app,operation,input){
  if(!local)return browserRequest(app,operation,input);
  const response=await fetch("run",{method:"POST",headers:{"Content-Type":"application/json","X-Demo-Token":token},body:JSON.stringify({app,operation,input})});
  const payload=await response.json();if(!response.ok)throw Error(payload.error||"Engine request failed");return payload.result;
}
function appendThinkLaunch(c){
  if(c?.name!=="think")return;
  const box=node("section",undefined,"result");
  const link=node("a","Open structured thinking map");
  link.href="../apps/think/";link.target="_blank";link.rel="noopener";
  box.append(node("h3","Interactive browser prototype"),node("p","Frame questions with 5W1H, investigate nodes recursively, and import Obsidian Canvas or export Markdown and Canvas. Save work in this browser or export it."),link);
  panel.append(box);
}
// run() serializes requests, so the worker has one outstanding reply at a time.
let worker;
function exchange(message, timeout) {
  return new Promise((resolve,reject)=>{
    const active=worker;
    const fail=reason=>{
      clearTimeout(timer);
      active.terminate();
      worker=null;
      $("#connection").textContent="Python stopped · retry an action";
      reject(Error(reason));
    };
    const timer=setTimeout(()=>fail("Python timed out. Retry the action."),timeout);
    active.onerror=()=>fail("Python failed to load. Check your connection and retry.");
    active.onmessage=({data})=>{
      clearTimeout(timer);
      if(message===null && !data.ready) return fail(data.error);
      if(data.error) reject(Error(data.error));
      else resolve(data.result);
    };
    if(message!==null) active.postMessage(message);
  });
}
async function browserRequest(app,operation,input){
  const record=JSON.stringify(input);
  if(!input || typeof input!=="object" || Array.isArray(input) ||
     new TextEncoder().encode(record).length>32768) throw Error("Enter a JSON object up to 32 KiB.");
  if(!worker){
    $("#connection").textContent="Loading Python…";
    worker=new Worker("worker.js");
    await exchange(null,90000);
    $("#connection").textContent="Python ready · in browser";
    if("serviceWorker" in navigator){
      navigator.serviceWorker.register("offline.js").then(()=>navigator.serviceWorker.ready)
        .then(()=>{$("#offline").textContent="Demos available offline";})
        .catch(()=>{$("#offline").textContent="Offline storage unavailable";});
    }
  }
  return exchange({app,operation,record},5000);
}
function selectedApp(){
  const slug=location.hash.slice(1);
  return domains.flatMap(d=>d.categories).find(c=>c.name===slug);
}
let lastDemo="weigh", lastJourney="expedition";
let stopShowcase;
function showRoute(previous,example){
  stopShowcase?.();
  stopShowcase=null;
  const app=selectedApp();
  const journey=journeys.get(location.hash.slice(1));
  if(journey)lastJourney=journey.id;
  const stories=location.hash==="#showcase-journeys";
  const tour=stories || location.hash==="#showcase";
  document.body.classList.toggle("journey-mode",!!journey);
  document.body.classList.toggle("showcase-mode",tour);
  $("#showcase").setAttribute("aria-pressed",String(tour));
  $("#journey").setAttribute("aria-pressed",String(!!journey));
  $("#playground").setAttribute("aria-pressed",String(!journey&&!tour));
  selection=tour?"showcase":journey?journey.id:app?.name || (location.hash==="#choice"?"choice":"weigh");
  if(!journey&&!tour)lastDemo=selection;
  if(tour) stopShowcase=showcase(panel,domains,stories);
  else if(journey) journey.mount();
  else if(selection==="choice") renderChoice();
  else renderApp(app || domains.flatMap(d=>d.categories).find(c=>c.name===selection),previous,example);
  matrix();
}
function matrix(){
  const q=$("#search").value.trim().toLowerCase(),target=$("#matrix");target.replaceChildren();
  for(const d of domains){
    const match=d.categories.filter(c=>[c.name,c.purpose,d.product,d.name].join(" ").toLowerCase().includes(q));
    if(!match.length)continue;
    const section=node("section",undefined,"domain");section.dataset.domain=d.name;section.append(node("h3",d.product));const apps=node("div",undefined,"apps");
    for(const c of match){let b=btn(c.name,()=>openDemo(c.name));b.setAttribute("aria-pressed",String(selection===c.name));apps.append(b)}
    section.append(apps);target.append(section);
  }
  $("#workflow").setAttribute("aria-pressed",String(selection==="choice"));
}
// Consume Portray's coordinates directly. The list remains usable at small widths.
function drawPreview({lines,labels},source){
  const section=node("section",undefined,"map-preview");
  const shape=(tag,attrs)=>{
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
    return el;
  };
  const width=Math.max(...labels.map(l=>l.at[0]))+80;
  const height=Math.max(...labels.map(l=>l.at[1]))+40;
  const svg=shape("svg",{viewBox:`0 0 ${width} ${height}`,width,"aria-hidden":"true"});
  const index=new Map(labels.map(({at},i)=>[at.join(),i]));
  const exits=labels.map(()=>[]);
  for(const [a,b] of lines){
    const i=index.get(a.join()),j=index.get(b.join());
    exits[i].push(j+1);
    exits[j].push(i+1);
    svg.append(shape("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:"currentColor","stroke-width":3}));
  }
  const key=node("ol");
  labels.forEach(({at:[x,y],text},i)=>{
    const number=shape("text",{x,y:y+7,"text-anchor":"middle",fill:"#22262c","font-size":21});
    number.textContent=i+1;
    svg.append(shape("circle",{cx:x,cy:y,r:24,fill:"#e1b68c",stroke:"currentColor"}),number);
    const item=node("li");
    item.append(node("strong",text),exits[i].length?" · Links to "+exits[i].join(", "):" · Isolated");
    key.append(item);
  });
  const save=btn("Save input JSON",()=>{
    const link=node("a");
    link.href=URL.createObjectURL(new Blob([source,"\n"],{type:"application/json"}));
    link.download="portray-draw.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  section.append(node("h3","Scene map"),svg,key,save);
  return section;
}

function scenarioControls(){
  const box=node("fieldset"), grid=node("div",undefined,"grid2");
  box.append(node("legend","Experiment overrides"),node("p","Leave blank to use the JSON below. Overrides apply to a copy. Each delta uses the same sequence of seeds."),grid);
  const limit=1e12;
  const fields={
    initial:number("",-limit,limit), seed:number("",-limit,limit),
    steps:number("",1,256), runs:number("",1,32), noise:number("",0,limit)
  };
  for(const [key,input] of Object.entries(fields))grid.append(labelled(key,input));
  const rates=node("input");
  rates.placeholder="-1, 1";
  grid.append(labelled("Deltas (comma-separated)",rates));
  function apply(input){
    for(const [key,field] of Object.entries(fields)){
      if(!field.reportValidity())throw Error("Check "+key+" and enter a whole number in range.");
      if(field.value==="")continue;
      const target=key==="initial"?input.model:key==="seed"?input:(input.parameters??={});
      target[key]=field.valueAsNumber;
    }
    if(rates.value.trim()){
      const parts=rates.value.split(",").map(s=>s.trim());
      if(parts.length>16 || parts.some(s=>!/^[-+]?\d+$/.test(s)||Math.abs(Number(s))>limit)
          || new Set(parts.map(Number)).size<2)throw Error("Enter 2–16 integer deltas with at least two distinct values.");
      (input.parameters??={}).deltas=parts.map(Number);
    }
    return input;
  }
  return {box,apply};
}

function scenarioResult(operation,result,source,input){
  const section=node("section",undefined,"simulation");
  section.append(node("h3","Synthetic outcome · "+operation),node("p","Last successful run. These values are simulated, not observations."));
  if(result.state_history){
    const table=node("table"),row=table.insertRow();
    table.createCaption().textContent="Synthetic final values by delta";
    for(const title of ["Delta","Min","Max","Finals in seed order"])row.append(node("th",title));
    for(const item of result.outcome_summary){
      const line=table.insertRow();
      for(const value of [item.delta,item.min,item.max,item.finals.join(", ")])line.append(node("td",value));
    }
    const wrap=node("div",undefined,"tablewrap");
    wrap.tabIndex=0;
    wrap.append(table);
    const runs=result.outcome_summary[0].finals.length;
    section.append(node("p","Seeds · "+result.state_history.slice(0,runs).map(h=>h.seed).join(", ")),wrap);
  }
  const controls=node("div",undefined,"controls");
  function save(label,kind,text){
    return btn(label,()=>{
      const a=node("a");
      a.href=URL.createObjectURL(new Blob([text],{type:"application/json"}));
      a.download="simulate-"+operation+"-"+kind+".json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
  controls.append(save("Save original JSON","source",source),save("Save replay JSON","replay",JSON.stringify(input,null,2)));
  section.append(controls);
  return section;
}

function openDemo(name,previous,example="value"){
  if(busy)return;
  if(location.hash!=="#"+name)history.pushState(null,"","#"+name);
  showRoute(previous,example);
  const heading=panel.querySelector("h2");
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  if(matchMedia("(max-width:850px)").matches || heading.getBoundingClientRect().top<0)
    heading.scrollIntoView({block:"start"});
}
function renderApp(c,previous,example){
  panel.replaceChildren(node("h2",c.name),node("p",c.purpose));
  const handoff=c.name==="portray" && previous?.scene?.world_specification;
  if(!handoff)panel.append(playground(c.name,previous,example));
  appendThinkLaunch(c);
  const op=select(c.operations.map(o=>[o,o]));op.setAttribute("aria-label","Operation");
  const editor=node("textarea");editor.setAttribute("aria-label","JSON input");editor.spellcheck=false;
  const output=node("div");output.className="result";output.setAttribute("aria-live","polite");
  const simulation=c.name==="simulate", options=node("div");
  let last=null, scenario;
  const load=()=>{
    scenario=simulation && op.value==="experiment"?scenarioControls():null;
    options.replaceChildren(...(scenario?[scenario.box]:[]));
    editor.value=JSON.stringify(fixtures[c.name+" "+op.value],null,2);output.replaceChildren(node("p","Run the operation to see the engine result."));last=null};
  op.onchange=load;
  const execute=btn("Run operation",async()=>{
    if(busy)return;busy=true;execute.disabled=true;op.disabled=true;editor.disabled=true;output.replaceChildren(node("p","Executing original Python engine…"));
    try{
      const source=editor.value;
      const original=JSON.parse(source);
      const input=scenario?scenario.apply(original):original;
      if(scenario)scenario.box.disabled=true;
      const result=await run(c.name,op.value,input);
      last=simulation?{synthetic:true,operation:op.value,source,input,result}:result;
      output.replaceChildren(node("h3","Engine result"),pre(result),node("p","Executed locally via anthro "+c.name+" "+op.value,"hint"))
      if(simulation)output.prepend(scenarioResult(op.value,result,source,input));
      if(c.name==="portray" && op.value==="draw")output.prepend(drawPreview(last.representation,source));
    }
    catch(e){last=null;output.replaceChildren(node("p",e.message,"error"))}
    finally{if(scenario)scenario.box.disabled=false;busy=false;execute.disabled=false;op.disabled=false;editor.disabled=false}
  },"primary");
  const reset=btn("Reset example",()=>{if(!busy)load()});
  const copy=btn("Copy result",async()=>{if(last===null)return;try{await navigator.clipboard.writeText(JSON.stringify(last,null,2));copy.textContent="Copied";setTimeout(()=>copy.textContent="Copy result",1500)}catch{copy.textContent="Clipboard unavailable"}});
  const controls=node("div",undefined,"controls");controls.append(execute,reset,copy);
  const advanced=node("details");
  advanced.append(node("summary","All operations · JSON editor"),labelled("Operation",op),node("label","Input · editable JSON","input-label"),editor,options,controls,output);
  panel.append(advanced);
  if(handoff)op.value="draw";
  load();
  if(handoff){
    advanced.open=true;
    editor.value=JSON.stringify(previous,null,2);
    const origin=node("p","From Create · seed "+handoff.seed+". Review the scene and run draw.");
    panel.insertBefore(origin,advanced);
    for(const [target,event] of [[op,"change"],[reset,"click"],[editor,"input"]])
      target.addEventListener(event,()=>origin.remove(),{once:true});
  }
}
function renderChoice(){
  panel.replaceChildren(node("h2","Choice"),node("p","Compare two suppliers using explicit preferences and delivery evidence. Each stage executes an existing AnthroSoftware engine."));
  const inputBox=node("div",undefined,"choiceInputs"),weights=node("div",undefined,"grid2");
  const quality=number(2,0,100),support=number(1,0,100);weights.append(labelled("Quality weight",quality),labelled("Support weight",support));inputBox.append(weights);
  const table=node("table"),thead=node("thead"),hr=node("tr");for(let label of ["Supplier","Quality / 10","Support / 10","Delivery days"])hr.append(node("th",label));thead.append(hr);table.append(thead);
  const tbody=node("tbody"),suppliers={};
  for(let [name,q,s,d] of [["A",9,7,5],["B",7,9,3]]){
    const row=node("tr");row.append(node("td",name));const rec={quality:number(q,0,10),support:number(s,0,10),days:number(d,0,365)};
    for(let [key,input] of Object.entries(rec)){input.setAttribute("aria-label",name+" "+key);const cell=node("td");cell.append(input);row.append(cell)}tbody.append(row);suppliers[name]=rec;
  }
  table.append(tbody);const tablewrap=node("div",undefined,"tablewrap");tablewrap.append(table);inputBox.append(tablewrap,node("p","Leave delivery blank when evidence is unavailable. A measured failure and an unknown are distinct.","hint"));
  const limit=number(5,0,365),actual=select([["selected","Selected supplier"],["A","Supplier A"],["B","Supplier B"],["none","No supplier"],["unknown","Unknown"]]),goal=select([["true","Goal met"],["false","Goal missed"],["unknown","Unknown"]]);
  const more=node("div",undefined,"grid2");more.append(labelled("Maximum delivery days",limit),labelled("Reported actual supplier",actual),labelled("Reported outcome",goal));inputBox.append(more);
  const controls=node("div",undefined,"controls"),output=node("div",undefined,"result");output.setAttribute("aria-live","polite");
  const step=(label,content)=>{let d=node("div",undefined,"step");d.append(node("strong",label),node("span",content));return d};
  const read=(el,allowBlank=false)=>{if(allowBlank&&el.value==="")return null;if(el.value===""||!Number.isInteger(Number(el.value))||Number(el.value)<Number(el.min)||Number(el.value)>Number(el.max))throw Error("Enter a valid number for each required field.");return Number(el.value)};
  const execute=btn("Run decision workflow",async()=>{
    if(busy)return;busy=true;execute.disabled=true;const fields=Array.from(inputBox.querySelectorAll("input, select"));fields.forEach(x=>x.disabled=true);output.replaceChildren(node("p","Executing the five engines…"));
    try{
      const weights={quality:read(quality),support:read(support)},option_scores={},days={};
      for(const [k,s] of Object.entries(suppliers)){option_scores[k]={quality:read(s.quality),support:read(s.support)};days[k]=[read(s.days,true)]}
      const bound=read(limit);
      const ranked=await run("weigh","rank",{weights,option_scores});
      const scored=await run("weigh","score",{weights,option_scores});
      const matched=await run("compare","match",{records:[ranked.ranking.map(id=>({id})),Object.keys(days).map(id=>({id}))],match_key:"id"});
      const constraints={},evaluations={};
      for(const k of ranked.ranking){
        if(!matched.matches.includes(k)){constraints[k]=["missing record"];continue}
        const evaluated=await run("assess","evaluate",{observations:days[k],criteria:{max:bound}});
        evaluations[k]=evaluated;
        if(evaluated.findings.status!=="pass")constraints[k]=[evaluated.findings.status];
      }
      const decision=await run("decide","select",{options:ranked.ranking,constraints});
      const outcome={};if(actual.value!=="unknown")outcome.option=actual.value==="selected"?decision.decision.option:actual.value==="none"?null:actual.value;
      if(goal.value!=="unknown")outcome.goal_met=goal.value==="true";
      const review=await run("review","reconsider",{decision:decision.decision,outcome});
      const steps=node("div",undefined,"steps");
      steps.append(step("Weigh",ranked.ranking.map(k=>k+" · "+scored.contributions[k]).join("  →  ")),
        step("Compare",matched.matches.join(", ")+" matched to delivery records"),
        step("Assess",Object.entries(evaluations).map(([k,v])=>k+": "+v.findings.status).join(" · ")),
        step("Decide",decision.decision.rationale),step("Review",review.recommendations.next.replaceAll("_"," ")));
      const details=node("details");details.append(node("summary","Inspect all engine outputs"),pre({ranked,scored,matched,evaluations,decision,review}));
      output.replaceChildren(node("p","Decision"),node("div",decision.decision.option?"Supplier "+decision.decision.option:"Deferred","outcome"),steps,details);
    }catch(e){output.replaceChildren(node("p",e.message,"error"))}
    finally{busy=false;execute.disabled=false;fields.forEach(x=>x.disabled=false)}
  },"primary");
  const reset=btn("Reset scenario",()=>{if(!busy)renderChoice()});
  controls.append(execute,reset);panel.append(inputBox,controls,output);output.append(node("p","Change the weights or delivery evidence to compare outcomes."));
}
$("#workflow").onclick=()=>{if(!busy){if(location.hash!=="#choice")history.pushState(null,"","#choice");showRoute()}};
$("#journey").onclick=()=>{if(!busy)location.hash=lastJourney};
$("#showcase").onclick=()=>{if(!busy)location.hash="showcase"};
$("#playground").onclick=()=>{if(journeys.has(selection)||selection==="showcase")location.hash=lastDemo};
$("#search").oninput=matrix;
document.addEventListener("keydown",e=>{if(!journeys.has(selection)&&selection!=="showcase"&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#search").focus()}});
$("#theme").onclick=()=>{const enabled=document.body.classList.toggle("dark");$("#theme").textContent=enabled?"Light mode":"Dark mode"};
(async()=>{
  try{const taxonomy=await fetch("../core/taxonomy.json").then(r=>{if(!r.ok)throw Error("Taxonomy unavailable");return r.json()});
    domains=taxonomy.domains;
    if(local){
      const [examples,session]=await Promise.all([fetch("fixtures.jsonl"),fetch("session")]);
      if(!examples.ok || !session.ok) throw Error("Local runner unavailable");
      fixtures=Object.fromEntries((await examples.text()).trim().split("\n").map(line=>{
        const v=JSON.parse(line);
        return [v.command,v.input];
      }));
      token=(await session.json()).token;
      $("#connection").textContent="Local engine connected";
      document.querySelector(".brand").href="https://anthro.software/";
      const links=document.querySelectorAll("nav a");
      links[0].href="https://anthro.software/mytho/site/";
      links[1].href="https://anthro.software/dashboard/";
    }else{
      const examples=await fetch("examples.json");
      if(!examples.ok) throw Error("Examples unavailable");
      fixtures=await examples.json();
      $("#connection").textContent="Python starts with the first run";
    }
    window.addEventListener("hashchange",()=>showRoute());
    showRoute();
  }catch(e){
    $("#connection").textContent="Connection failed";
    panel.replaceChildren(node("p","Unable to load demo: "+e.message,"error"),btn("Retry",()=>location.reload()));
  }
})();
