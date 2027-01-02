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
function run(app,operation,input,exact=false){
  const pending=queue.then(()=>request(app,operation,input,exact));
  queue=pending.catch(()=>{});
  return pending;
}
async function request(app,operation,input,exact){
  if(!local)return browserRequest(app,operation,input);
  const response=await fetch("run",{method:"POST",headers:{"Content-Type":"application/json","X-Demo-Token":token},body:JSON.stringify(exact?{app,operation,input_json:input}:{app,operation,input})});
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
function showRoute(){
  const app=selectedApp();
  selection=app?.name || (location.hash==="#choice"?"choice":"weigh");
  if(selection==="choice") renderChoice();
  else renderApp(app || domains.flatMap(d=>d.categories).find(c=>c.name===selection));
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
function openDemo(name,previous,guide){
  if(busy)return;
  if(location.hash!=="#"+name)history.pushState(null,"","#"+name);
  selection=name;
  renderApp(domains.flatMap(d=>d.categories).find(c=>c.name===name),previous,guide);
  matrix();
  const heading=panel.querySelector("h2");
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  if(matchMedia("(max-width:850px)").matches || heading.getBoundingClientRect().top<0)
    heading.scrollIntoView({block:"start"});
}
function assessPanel(){
  const box=node("section"), series=node("input"), low=node("input"), high=node("input");
  const fields=[series,low,high];
  series.placeholder="8, ?, 12";
  const bounds=node("div",undefined,"grid2");
  bounds.append(labelled("Minimum",low),labelled("Maximum",high));
  const report=node("div",undefined,"result");
  report.setAttribute("role","status");
  const integer=raw=>{
    if(!/^-?\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))
      throw Error("Use whole numbers within ±9007199254740991. Mark missing readings with ?.");
    return Number(raw);
  };
  const positions=indices=>indices.map(i=>i+1).join(", ")||"none";
  const check=btn("Check readings",async()=>{
    if(busy)return;
    busy=true;
    fields.forEach(el=>el.disabled=true);
    check.disabled=true;
    report.textContent="Checking readings…";
    try{
      const observations=series.value.split(",").map(x=>x.trim()==="?"?null:integer(x.trim()));
      const criteria={};
      if(low.value.trim())criteria.min=integer(low.value.trim());
      if(high.value.trim())criteria.max=integer(high.value.trim());
      if(!Object.keys(criteria).length)throw Error("Enter at least one limit.");
      if(criteria.min>criteria.max)throw Error("Minimum must be at most the maximum.");
      const input={observations,criteria}, results={};
      for(const operation of ["evaluate","identify","observe","measure","estimate"]){
        results[operation]=await run("assess",operation,input);
      }
      const {evaluate,identify,observe,measure,estimate}=results;
      const reason={
        pass:"All readings meet the limits.",
        fail:"At least one reading is outside the limits.",
        unknown:"Missing readings prevent a pass."
      };
      const status=evaluate.findings.status;
      const details=node("details");
      details.append(node("summary","Inspect input and engine results"),pre({input,results}));
      report.replaceChildren(node("h3",status+" · "+reason[status]),
        node("p","Outside limits by position (from 1) — "+positions(identify.findings.outside)),
        node("p","Missing by position (from 1) — "+positions(evaluate.evidence_gaps)),
        node("p",observe.findings.available+" of "+observe.findings.total+" available"),
        node("p","Minimum "+(measure.findings.min??"unavailable")+" · Maximum "+(measure.findings.max??"unavailable")+" · Mean "+(estimate.findings.mean??"unavailable")),details);
    }catch(error){report.replaceChildren(node("p",error.message,"error"))}
    finally{
      fields.forEach(el=>el.disabled=false);
      check.disabled=false;
      busy=false;
      check.focus();
    }
  },"primary");
  for(const field of fields)field.oninput=()=>report.replaceChildren();
  box.append(node("h3","Check a series"),node("p","Separate whole numbers with commas. Use ? for missing evidence. Set one or both inclusive limits. For exact decimals use the CLI."),
    labelled("Readings",series),bounds,check,report);
  return box;
}
// One local handoff, independent of subsequent edits to the Choice form.
let lastDecision=null;
function reviewFindings(review){
  const descriptions={
    option_unknown:"The actual option is unknown. Record what happened, including if no option was used.",
    goal_unknown:"The goal result is unknown. Collect evidence before confirming.",
    option_mismatch:"The reported action differs from the selected option. Check what was carried out.",
    rejected_option_used:"The rejected option was used. Investigate why.",
    acted_during_deferral:"An option was used while the decision was deferred. Revisit the deferral.",
    goal_missed:"The reported goal was missed. Revisit the plan."
  };
  const list=node("ul");
  for(const issue of review.discrepancies)list.append(node("li",descriptions[issue]||issue));
  if(!review.discrepancies.length)list.append(node("li",review.recommendations.next==="remain_deferred"
    ?"No action was reported. The decision remains deferred.":"No discrepancy in the reported outcome."));
  return list;
}
function historyPanel(use){
  const box=node("details"),list=node("div"),raw=node("textarea"),preview=node("div"),message=node("p");
  message.setAttribute("aria-live","polite");
  raw.spellcheck=false;
  let base,store,pending=false;
  const action=(name,fn)=>btn(name,async()=>{
    if(pending)return;
    pending=true;
    const controls=box.querySelectorAll("button,textarea,input");
    controls.forEach(el=>el.disabled=true);
    try{
      store??=await import("./history.mjs");
      await fn();
    }catch(e){message.textContent=e.message}
    finally{pending=false;controls.forEach(el=>el.disabled=false)}
  });
  const reset=()=>preview.replaceChildren();
  raw.oninput=reset;
  const refresh=async()=>{
    reset();
    base=null;
    list.replaceChildren();
    base=await store.read();
    const entries=await store.unpack(base.current);
    message.textContent=entries.length+(entries.length===1?" saved decision":" saved decisions");
    entries.forEach((d,i)=>{
      list.append(pre(d),action("Review saved decision "+(i+1),()=>{
        if(!busy)use(d);
      }));
    });
  };
  const requireBase=()=>{if(!base)throw Error("Load history first.")};
  const inspect=async snapshot=>{
    reset();
    requireBase();
    const entries=await store.unpack(snapshot);
    const original=base;
    const consent=node("input");
    consent.type="checkbox";
    const apply=action("Restore snapshot",async()=>{
      if(!consent.checked)throw Error("Confirm replacement first.");
      consent.checked=false;
      reset();
      await store.write(original,snapshot);
      await refresh();
    });
    preview.append(node("p","Replace revision "+base.rev+" with "+entries.length+" decisions"),pre(entries),
      labelled("Replace saved history",consent),apply);
    message.textContent="Snapshot validated. Check the preview.";
  };
  box.append(node("summary","Local decision history"),
    node("p","Optional, unencrypted storage in this browser at this address. Save only synthetic decisions. Loading a saved decision replaces the Review draft."),
    action("Load history",refresh),
    action("Save latest guided decision",async()=>{
      requireBase();
      if(!lastDecision)throw Error("Record a guided decision first.");
      await store.append(base,lastDecision);
      await refresh();
    }),message,list,
    action("Export history to text",async()=>{
      requireBase();
      await store.unpack(base.current);
      reset();
      raw.value=base.current;
      raw.select();
      message.textContent="Copy the selected backup text and keep it safe.";
    }),labelled("History snapshot",raw),
    action("Preview snapshot",()=>inspect(raw.value.trim())),
    action("Preview previous save",()=>inspect(base?.previous)),preview);
  return box;
}
function reviewPanel(){
  const box=node("section"),source=node("textarea"),actual=node("input");
  const mode=select([["unknown","Unknown"],["none","No option used"],["used","Option used"]]);
  const goal=select([["unknown","Unknown"],["met","Met"],["missed","Missed"]]);
  const fields=node("div",undefined,"grid2"),report=node("div",undefined,"result");
  report.setAttribute("role","status");
  source.spellcheck=false;
  source.placeholder='{"status":"selected","option":"A","rationale":"Within budget"}';
  actual.disabled=true;
  fields.append(labelled("Observed action",mode),labelled("Observed option ID",actual),labelled("Goal result",goal));
  const clear=()=>report.replaceChildren();
  fields.oninput=source.oninput=clear;
  mode.onchange=()=>{actual.disabled=mode.value!=="used";if(actual.disabled)actual.value="";clear()};
  const restore=btn("Use latest guided decision",()=>{
    if(busy||!lastDecision)return;
    source.value=JSON.stringify(lastDecision,null,2);
    mode.value=goal.value="unknown";
    mode.onchange();
  });
  box.append(historyPanel(d=>{
    if((source.value||mode.value!=="unknown"||goal.value!=="unknown")&&!confirm("Replace the current Review draft?"))return;
    source.value=JSON.stringify(d,null,2);
    mode.value=goal.value="unknown";
    mode.onchange();
    source.focus();
  }));
  restore.disabled=!lastDecision;
  const check=btn("Review outcome",async()=>{
    if(busy)return;
    const lock=[source,mode,actual,goal,check,restore];
    busy=true;
    lock.forEach(el=>el.disabled=true);
    report.textContent="Checking the outcome…";
    try{
      const decision=JSON.parse(source.value),outcome={};
      if(mode.value==="used"){
        if(!actual.value.trim())throw Error("Enter the observed option ID.");
        outcome.option=actual.value;
      }else if(mode.value==="none")outcome.option=null;
      if(goal.value!=="unknown")outcome.goal_met=goal.value==="met";
      const review=await run("review","reconsider",{decision,outcome});
      const details=node("details");
      details.append(node("summary","Inspect decision, observations and review"),pre({decision,outcome,review}));
      report.replaceChildren(node("h4","Recommendation · "+review.recommendations.next.replaceAll("_"," ")),
        reviewFindings(review),details);
    }catch(e){
      report.replaceChildren(node("p",e instanceof SyntaxError?"Enter a valid JSON decision record.":e.message,"error"));
    }finally{
      busy=false;
      lock.forEach(el=>el.disabled=false);
      actual.disabled=mode.value!=="used";
      restore.disabled=!lastDecision;
    }
  },"primary");
  box.append(node("h3","Review a prior decision"),
    node("p","Paste the decision object or load a copy from a guided decision. Option IDs are case sensitive. Reviews do not change the original."),
    restore,labelled("Prior decision JSON",source),fields,check,report);
  return box;
}
function comparisonRows(raw,side,key){
  let rows;
  try{rows=JSON.parse(raw)}catch{throw Error(side+" must contain valid JSON.")}
  if(!Array.isArray(rows))throw Error(side+" must be an array of records.");
  // Inspect original tokens before forwarding parsed values. JSON.parse can
  // silently round numbers and overwrite duplicate object members.
  const objects=[];
  for(const [token] of raw.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)){
    if(token==="{")objects.push(new Set());
    else if(token==="}")objects.pop();
    else if(token.endsWith(":")){
      const name=JSON.parse(token.slice(0,-1)),fields=objects.at(-1);
      if(fields.has(name))throw Error(side+" contains a duplicate field "+JSON.stringify(name)+".");
      fields.add(name);
    }else if(!token.startsWith('"')&&(!/^-?\d+$/.test(token)||!Number.isSafeInteger(Number(token))))
      throw Error(side+" contains a number outside the guide's safe integer format. Use the CLI for exact numbers.");
  }
  const seen=new Map();
  rows.forEach((row,i)=>{
    const id=row&&typeof row==="object"&&!Array.isArray(row)&&Object.hasOwn(row,key)?row[key]:null;
    if(!Number.isSafeInteger(id)&&!(typeof id==="string"&&id.length))
      throw Error(side+" row "+(i+1)+" needs a nonempty string or integer ID in "+JSON.stringify(key)+".");
    if(seen.has(id))throw Error(side+" has duplicate ID "+JSON.stringify(id)+" in rows "+seen.get(id)+" and "+(i+1)+".");
    seen.set(id,i+1);
  });
  return rows;
}
function comparePanel(){
  const box=node("section"),key=node("input"),before=node("textarea"),after=node("textarea");
  const columns=node("div",undefined,"grid2"),report=node("div",undefined,"result");
  key.value="id";
  before.value='[\n  {"id":"A","days":5},\n  {"id":"B","days":3}\n]';
  after.value='[\n  {"id":"A","days":4},\n  {"id":"C","days":2}\n]';
  columns.append(labelled("Before records",before),labelled("After records",after));
  report.setAttribute("role","status");
  report.style.overflowWrap="anywhere";
  box.oninput=()=>report.replaceChildren();
  const compare=btn("Compare records",async()=>{
    if(busy)return;
    const controls=[key,before,after,compare];
    busy=true;
    controls.forEach(el=>el.disabled=true);
    report.textContent="Comparing…";
    try{
      const match_key=key.value;
      if(!match_key)throw Error("Enter a match key.");
      const records=[comparisonRows(before.value,"Before",match_key),comparisonRows(after.value,"After",match_key)];
      const input={match_key,records};
      const {matches}=await run("compare","match",input);
      const {differences:delta}=await run("compare","contrast",input);
      const {differences:changes}=await run("compare","distinguish",input);
      const [left,right]=records.map(rows=>new Map(rows.map(row=>[row[match_key],row])));
      const ids=values=>values.map(v=>JSON.stringify(v)).join(", ")||"none";
      const value=(row,k)=>Object.hasOwn(row,k)?JSON.stringify(row[k]):"absent";
      const list=node("ul");
      for(const {key:id,fields} of changes){
        for(const field of fields)list.append(node("li",JSON.stringify(id)+" · "+JSON.stringify(field)+" · "+
          value(left.get(id),field)+" → "+value(right.get(id),field)));
      }
      report.replaceChildren(node("h4",delta.added.length||delta.removed.length||changes.length?"Record differences":"No differences"),
        node("p","Matched IDs · "+ids(matches)),node("p","Added · "+ids(delta.added)),
        node("p","Removed · "+ids(delta.removed)),node("p","Changed · "+ids(delta.changed)),list);
    }catch(e){report.replaceChildren(node("p",e.message,"error"))}
    finally{busy=false;controls.forEach(el=>el.disabled=false)}
  },"primary");
  box.append(node("h3","Compare two snapshots"),node("p","Enter JSON arrays with unique IDs. Text and integer IDs are distinct. Use plain safe integers for numbers, or the CLI for decimals."),
    labelled("Match key",key),columns,compare,report);
  return box;
}
function weighPanel(){
  const box=node("section"),weights=node("div",undefined,"grid2"),rows=node("div");
  const quality=number(2,0,100),support=number(1,0,100);
  weights.append(labelled("Quality weight",quality),labelled("Support weight",support));
  const report=node("div",undefined,"result");
  report.setAttribute("role","status");
  const clear=()=>report.replaceChildren();
  box.oninput=e=>{if(!report.contains(e.target))clear()};
  function addRow(name,q,s){
    clear();
    const row=node("fieldset"),id=node("input"),scores=node("div",undefined,"grid2");
    id.value=name;
    scores.append(labelled("Quality",number(q,0,10)),labelled("Support",number(s,0,10)));
    row.style.minWidth="0";row.append(node("legend","Option"),labelled("Option ID",id),scores,
      btn("Remove option",()=>{row.remove();Array.from(rows.children).forEach((r,i)=>r.querySelector("legend").textContent="Option "+(i+1));clear()}));
    rows.append(row);
    row.querySelector("legend").textContent="Option "+rows.children.length;
  }
  addRow("A",9,7);
  addRow("B",7,9);
  const read=el=>{
    if(!/^\d+$/.test(el.value)||!el.validity.valid)throw Error("Use whole numbers within the stated ranges.");
    return Number(el.value);
  };
  const calculate=btn("Calculate ranking",async()=>{
    if(busy)return;
    const controls=Array.from(box.querySelectorAll("input,button"));
    busy=true;
    controls.forEach(el=>el.disabled=true);
    report.textContent="Calculating…";
    try{
      const weights={quality:read(quality),support:read(support)};
      if(!weights.quality&&!weights.support)throw Error("Give at least one criterion a positive weight.");
      const scores=new Map();
      for(const row of rows.children){
        const [id,q,s]=row.querySelectorAll("input"),name=id.value.trim();
        if(!name||scores.has(name))throw Error("Enter distinct, nonempty option IDs.");
        scores.set(name,{quality:read(q),support:read(s)});
      }
      if(scores.size<2)throw Error("Enter at least two options.");
      const input={weights,option_scores:Object.fromEntries(scores)};
      const {ranking}=await run("weigh","rank",input);
      const {contributions:parts}=await run("weigh","value",input);
      const {contributions:totals}=await run("weigh","score",input);
      const list=node("ul");
      // Bounded integer products share one denominator. Never compare rounded scores.
      const numerator=id=>scores.get(id).quality*weights.quality+scores.get(id).support*weights.support;
      let place=1;
      ranking.forEach((id,i)=>{
        if(i&&numerator(id)!==numerator(ranking[i-1]))place=i+1;
        const tied=place<i+1||(i+1<ranking.length&&numerator(id)===numerator(ranking[i+1]));
        const p=parts[id];
        list.append(node("li","#"+place+(tied?" (tie)":"")+" · "+id+" · Quality "+p.quality+" + Support "+p.support+" = "+totals[id]));
      });
      const transfer=btn("Send ranking to Decide",()=>{if(!busy)rankedDecision(ranking)});
      report.replaceChildren(node("h4","Weighted scores"),list,transfer);
    }catch(e){report.replaceChildren(node("p",e.message,"error"))}
    finally{busy=false;controls.forEach(el=>el.disabled=false)}
  },"primary");
  box.append(node("h3","Weigh options"),node("p","Use whole weights from 0 to 100 and scores from 0 to 10. Each contribution is score × weight divided by total weight. Exact ties share a place and appear in ID order."),
    weights,rows,btn("Add option",()=>addRow("",0,0)),calculate,report);
  return box;
}
function rankedDecision(ranking){
  const choice=select([["","Choose an action"],...ranking.map((id,i)=>[String(i),"Select "+id]),["wait","Defer"]]);
  const reason=node("input"),result=node("div",undefined,"result"),form=node("section");
  result.setAttribute("role","status");
  const conditions=ranking.map(()=>node("input"));
  form.append(node("h3","Decide from ranking"),node("p","Enter unresolved conditions to block options. No action is executed."),
    ...ranking.map((id,i)=>labelled("Condition for "+id,conditions[i])),labelled("Ranked choice",choice),labelled("Decision rationale",reason));
  form.oninput=()=>result.replaceChildren();
  const record=btn("Record decision",async()=>{
    if(busy)return;
    const controls=[...conditions,choice,reason,record];
    controls.forEach(el=>el.disabled=true);
    busy=true;
    result.textContent="Checking…";
    try{
      const rationale=reason.value.trim(),defer=choice.value==="wait";
      if(!choice.value||!rationale)throw Error("Choose or defer and give a rationale.");
      const constraints=Object.fromEntries(ranking.map((id,i)=>[id,[conditions[i].value.trim()]]).filter(([,v])=>v[0]));
      const target=defer?null:ranking[Number(choice.value)];
      if(!defer&&Object.hasOwn(constraints,target))throw Error("That option is blocked. Choose another or defer.");
      const options=defer?ranking:[target,...ranking.filter(id=>id!==target)];
      const data=await run("decide",defer?"defer":"select",{options,constraints,rationale});
      if(data.decision.option!==target||data.decision.status!==(defer?"deferred":"selected")||data.decision.rationale!==rationale)
        throw Error("Decision differs from your input.");
      lastDecision=Object.freeze({...data.decision});
      result.replaceChildren(node("p","Recorded for Review"),pre(data));
    }catch(e){result.textContent=e.message}
    finally{busy=false;controls.forEach(el=>el.disabled=false)}
  });
  form.append(record,result);
  openDemo("decide",undefined,form);
  choice.focus();
}
function renderApp(c,previous,guide){
  panel.replaceChildren(node("h2",c.name),node("p",c.purpose));
  panel.append(guide||playground(c.name,previous));
  appendThinkLaunch(c);
  if(local){
    if(c.name==="decide")panel.append(btn("Guide a supplier decision",()=>{if(!busy){$("#workflow").click()}}));
    if(c.name==="weigh")panel.append(weighPanel());
    if(c.name==="compare")panel.append(comparePanel());
    if(c.name==="review")panel.append(reviewPanel());
    if(c.name==="assess")panel.append(assessPanel());
  }

  const op=select(c.operations.map(o=>[o,o]));op.setAttribute("aria-label","Operation");
  const editor=node("textarea");editor.setAttribute("aria-label","JSON input");editor.spellcheck=false;
  const output=node("div");output.className="result";output.setAttribute("aria-live","polite");
  const exact=local&&["assess","weigh","compare","decide","review"].includes(c.name);
  output.setAttribute("aria-live","polite");
  let last=null;
  editor.oninput=()=>{last=null;output.replaceChildren()};
  const load=()=>{editor.value=JSON.stringify(fixtures[c.name+" "+op.value],null,2);output.replaceChildren(node("p","Run the operation to see the engine result."));last=null};
  op.onchange=load;
  const execute=btn("Run operation",async()=>{
    if(busy)return;busy=true;execute.disabled=true;op.disabled=true;editor.disabled=true;output.replaceChildren(node("p","Executing original Python engine…"));
    try{const input=exact?editor.value:JSON.parse(editor.value);last=await run(c.name,op.value,input,exact);output.replaceChildren(node("h3","Engine result"),exact?node("pre",last):pre(last),node("p","Executed locally via anthro "+c.name+" "+op.value,"hint"))}
    catch(e){last=null;output.replaceChildren(node("p",e.message,"error"))}
    finally{busy=false;execute.disabled=false;op.disabled=false;editor.disabled=false}
  },"primary");
  const reset=btn("Reset example",()=>{if(!busy)load()});
  const copy=btn("Copy result",async()=>{if(last===null)return;try{await navigator.clipboard.writeText(exact?last:JSON.stringify(last,null,2));copy.textContent="Copied";setTimeout(()=>copy.textContent="Copy result",1500)}catch{copy.textContent="Clipboard unavailable"}});
  const controls=node("div",undefined,"controls");controls.append(execute,reset,copy);
  const advanced=node("details");
  advanced.append(node("summary","All operations · JSON editor"),labelled("Operation",op),node("label","Input · editable JSON","input-label"),editor,controls,output);
  panel.append(advanced);load();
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
  if(local){
    inputBox.append(labelled("Maximum delivery days",limit));
    inputBox.oninput=()=>output.replaceChildren();
  }else{
    const more=node("div",undefined,"grid2");more.append(labelled("Maximum delivery days",limit),labelled("Reported actual supplier",actual),labelled("Reported outcome",goal));inputBox.append(more);
  }
  const controls=node("div",undefined,"controls"),output=node("div",undefined,"result");output.setAttribute("aria-live","polite");
  const step=(label,content)=>{let d=node("div",undefined,"step");d.append(node("strong",label),node("span",content));return d};
  const read=(el,allowBlank=false)=>{if(allowBlank&&el.value===""&&!el.validity.badInput)return null;if(!/^\d+$/.test(el.value))throw Error("Use whole numbers.");if(el.value===""||!Number.isInteger(Number(el.value))||Number(el.value)<Number(el.min)||Number(el.value)>Number(el.max))throw Error("Enter a valid number for each required field.");return Number(el.value)};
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
      if(local){
        const eligible=ranked.ranking.filter(k=>!constraints[k]);
        const choice=select([["","Choose an action"],...eligible.map(k=>[k,"Select supplier "+k]),["defer","Defer"]]);
        const reason=node("input");
        const actual=select([["unknown","Unknown"],["A","Supplier A"],["B","Supplier B"],["none","No supplier"]]);
        const goal=select([["unknown","Unknown"],["true","Goal met"],["false","Goal missed"]]);
        const form=node("div",undefined,"grid2"), result=node("div");
        form.append(labelled("Your decision",choice),labelled("Rationale",reason),
          labelled("Reported actual supplier",actual),labelled("Reported outcome",goal));
        form.oninput=()=>result.replaceChildren();
        const submit=btn("Send decision to Review",async()=>{
          if(busy)return;
          const target=choice.value, rationale=reason.value.trim();
          if(!target||!rationale){
            result.textContent="Select an eligible supplier or defer and enter a rationale.";
            (target?reason:choice).focus();
            return;
          }
          const defer=target==="defer";
          const lock=[...fields,choice,reason,actual,goal,submit,execute];
          busy=true;
          lock.forEach(el=>el.disabled=true);
          result.textContent="Reviewing…";
          try{
            if(!defer&&!eligible.includes(target))throw Error("Choose an eligible supplier.");
            // Select takes an ordered list. Preserve every constraint and forbid fallback.
            const options=defer?ranked.ranking:[target,...ranked.ranking.filter(k=>k!==target)];
            const decision=await run("decide",defer?"defer":"select",{options,constraints,rationale});
            const record=decision.decision;
            if(record.option!==(defer?null:target)||record.status!==(defer?"deferred":"selected")||record.rationale!==rationale)
              throw Error("Decision differs from your input. Review cancelled.");
            lastDecision=Object.freeze({...record});
            const outcome={};
            if(actual.value!=="unknown")outcome.option=actual.value==="none"?null:actual.value;
            if(goal.value!=="unknown")outcome.goal_met=goal.value==="true";
            const review=await run("review","reconsider",{decision:record,outcome});
            const details=node("details");
            details.append(node("summary","Inspect all engine outputs"),pre({ranked,scored,matched,evaluations,decision,outcome,review}));
            result.replaceChildren(node("div",defer?"Deferred":"Supplier "+target,"outcome"),
              step("Decide",record.rationale),step("Review",review.recommendations.next.replaceAll("_"," ")),reviewFindings(review),details);
          }catch(e){result.textContent=e.message}
          finally{busy=false;lock.forEach(el=>el.disabled=false)}
        },"primary");
        const steps=node("div",undefined,"steps");
        steps.append(step("Weigh",ranked.ranking.join(" → ")),
          step("Compare",matched.matches.join(", ")+" matched to delivery records"),
          step("Assess",ranked.ranking.map(k=>k+": "+(constraints[k]?"blocked ("+constraints[k][0]+")":"eligible")).join(" · ")));
        output.replaceChildren(steps,node("h3",eligible.length?"Suggested supplier "+eligible[0]:"All blocked · defer only"),
          node("p","Choose explicitly. Leave unobserved outcomes unknown. No order will be placed."),form,submit,result);
        return;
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
$("#search").oninput=matrix;
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#search").focus()}});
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
    window.addEventListener("hashchange",showRoute);
    showRoute();
  }catch(e){
    $("#connection").textContent="Connection failed";
    panel.replaceChildren(node("p","Unable to load demo: "+e.message,"error"),btn("Retry",()=>location.reload()));
  }
})();
