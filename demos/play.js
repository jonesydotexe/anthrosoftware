"use strict";
// One recipe per application. Only the runner computes results.
const range = (label, value, min, max, example) => ({label, value, min, max, example});
const pick = (label, ...options) => ({label, options, value:options[0], example:options[1]});
const entry = (label, value, example) => ({label, value, example});
const places = ["Quay","Garden","Beacon","Tower"];
const layout = pick("Map layout","chain","star","ring");
const transport = ["Bicycle","Ferry","Train"];
const notes = {log:"Meet at the Quay.",radio:"Tower light is on.",guide:"Garden path leads to the Tower."};
const destination = pick("Destination","Tower","Garden","Beacon");
const yes = label => pick(label,"Yes","No");
const big = text => node("h3",text,"headline");
const line = text => node("div",text,"readout");
const pair = (key,value) => {
  const row = node("div",undefined,"pair");
  row.append(node("strong",key),node("span",value));
  return row;
};
function bar(name,value,max,label=value) {
  const row = pair(name,label), track = node("progress");
  track.max=max;
  track.value=value;
  track.setAttribute("aria-label",name);
  row.append(track);
  return row;
}
function graphic(width,height,title) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox",`0 0 ${width} ${height}`);
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label",title);
  svg.draw = (tag,attrs,text) => {
    const item = document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs)) item.setAttribute(k,v);
    if(text!==undefined) item.textContent=text;
    svg.append(item);
  };
  return svg;
}
const recipes = {
  assess: {
    title:"Can you reach the ferry?", hint:"The walk takes 20 minutes. Change the time left before departure.",
    fields:[range("Minutes left",15,5,40,25)], action:"Check time",
    async play(call,[minutes]) {
      const {findings} = await call("assess","evaluate",{observations:[20],criteria:{max:minutes}});
      return [big(findings.status==="pass"?"You can make it":"Too late"),bar("Walk",20,40,"20 min"),bar("Available",minutes,40,minutes+" min")];
    }
  },
  weigh: {
    title:"How will you travel?", hint:"Set the importance of each quality. Higher scores are better on a 10-point scale.",
    fields:[range("Affordability",8,1,10,2),range("Speed",3,1,10,10),range("Comfort",4,1,10,7)], action:"Rank options",
    async play(call,[cost,speed,comfort]) {
      const input = {weights:{cost,speed,comfort},option_scores:{
        Bicycle:{cost:10,speed:4,comfort:3},Ferry:{cost:7,speed:6,comfort:9},Train:{cost:3,speed:10,comfort:7}}};
      const {ranking} = await call("weigh","rank",input);
      const {contributions} = await call("weigh","score",input);
      return [big(ranking[0]+" leads"),...ranking.map((k,i)=>bar((i+1)+" · "+k,+contributions[k],10,(+contributions[k]).toFixed(2)))];
    }
  },
  compare: {
    title:"What changed in the pack?",hint:"Start with a map, a torch and water. Choose what to swap.",
    fields:[pick("Remove","Map","Torch","Water"),pick("Add","Radio","Rope","Compass")],action:"Compare packs",
    async play(call,[remove,add]) {
      const pack=["Map","Torch","Water"].map(id=>({id}));
      const {differences:d}=await call("compare","contrast",{match_key:"id",records:[pack,[...pack.filter(x=>x.id!==remove),{id:add}]]});
      return [big("Packing changes"),pair("＋ Added",d.added.join(", ")),pair("− Removed",d.removed.join(", "))];
    }
  },
  decide: {
    title:"Pick an available ride",hint:"Try the bicycle first, then the ferry, then the train. Block all three to defer.",
    fields:transport.map(t=>yes(t+" available?")),action:"Choose ride",
    async play(call,values,options=transport) {
      const constraints={};
      values.forEach((v,i)=>{if(v==="No") constraints[transport[i]]=["Unavailable"]});
      const {decision,unresolved_conditions}=await call("decide","select",{options,constraints});
      return [big(decision.option||"Deferred"),line(decision.rationale),pair("Blocked",Object.keys(unresolved_conditions).join(", ")||"None")];
    }
  },
  review: {
    title:"Did the trip go to plan?",hint:"You chose the bicycle to arrive on time. Report what actually happened.",
    fields:[pick("Actual ride",...transport),yes("Arrived on time?")],action:"Review trip",
    async play(call,[option,onTime],decision={status:"selected",option:"Bicycle",rationale:"Arrive on time"}) {
      const {discrepancies,recommendations}=await call("review","revise",{decision,outcome:{option,goal_met:onTime==="Yes"}});
      return [big(discrepancies.length?"Revisit the plan":"As planned"),...discrepancies.map((d,i)=>pair(d.replaceAll("_"," "),recommendations.actions[i].replaceAll("_"," ")))];
    }
  },
  create: {
    title:"Invent an island",hint:"Turn a brief and seed into a repeatable setting. Change the seed for a different story.",
    fields:[entry("World brief","A lighthouse in fog","A forgotten observatory"),range("Seed",7,1,99,35),layout],action:"Generate world",
    async play(call,[brief,seed,layout]) {
      const {world_specification:w}=await call("create","generate",{brief,constraints:{seed,layout,names:places}});
      const labels=new Map(w.places.map(p=>[p.id,p.name]));
      const links=node("ul");
      for(const [a,b] of w.links)links.append(node("li",labels.get(a)+" ↔ "+labels.get(b)));
      return [big(w.title),line(w.premise),...w.places.map(p=>pair(p.name,p.event)),
              node("strong","Connections · "+w.layout),links];
    }
  },
  explore: {
    title:"Explore the island",
    hint:"Choose a start and destination for the shortest route. The seeded walk follows available links independently. Split isolates the Tower.",
    fields:[pick("Map layout","chain","star","ring","split"),pick("Start",...places),
            pick("Destination","Tower","Garden","Beacon","Quay"),range("Walk seed",7,0,99,35),range("Walk steps",5,0,12,8)],
    action:"Replay routes",
    async play(call,[shape,start,target,seed,steps]) {
      const {world_specification:source}=await buildMap(call,shape==="split"?"chain":shape);
      const ids=new Map(source.places.map(p=>[p.name,p.id]));
      const names=new Map(source.places.map(p=>[p.id,p.name]));
      const tower=ids.get("Tower");
      const world=shape==="split"
        ? {...source,layout:"split",links:source.links.filter(edge=>!edge.includes(tower))}
        : source;
      const input={world_specification:world,starting_point:ids.get(start)};
      const {reachable_places:reachable}=await call("explore","discover",input);
      const {paths:[route]}=await call("explore","navigate",{...input,target:ids.get(target)});
      const {paths:[walk]}=await call("explore","wander",{...input,seed,steps});
      const describe=path=>path.map(id=>names.get(id)).join(" → ");
      const result=route?describe(route):"No route from "+start+" to "+target;
      const map=graphic(320,178,result+". Reachable from "+start+" · "+reachable.map(id=>names.get(id)).join(", "));
      const points=new Map(source.places.map(({id},i)=>[id,[[60,28],[260,28],[260,130],[60,130]][i]]));
      for(const [a,b] of world.links){
        const [x1,y1]=points.get(a),[x2,y2]=points.get(b);
        const i=route?.indexOf(a);
        const active=route && i>=0 && Math.abs(i-route.indexOf(b))===1 && route.includes(b);
        map.draw("line",{x1,y1,x2,y2,stroke:"currentColor","stroke-width":active?6:2,"stroke-dasharray":active?"none":"4 5"});
      }
      for(const [id,[x,y]] of points){
        const here=reachable.includes(id);
        map.draw("circle",{cx:x,cy:y,r:11,fill:here?"currentColor":"#192632",stroke:"currentColor","stroke-width":2});
        map.draw("text",{x,y:y+31,"text-anchor":"middle",fill:"currentColor","font-size":14},names.get(id));
      }
      const blocked=world.places.filter(p=>!reachable.includes(p.id));
      return [big(result),map,pair("Reachable",reachable.map(id=>names.get(id)).join(", ")),
              ...(blocked.length?[pair("Disconnected",blocked.map(p=>p.name).join(", "))]:[]),
              pair("Walk · seed "+seed,describe(walk)),line((walk.length-1)+" of "+steps+" steps"+(walk.length<=steps?" · no exits":""))];
    }
  },
  inhabit: {
    title:"Step into a role",hint:"Enter the island at the Quay, move to a neighbouring stop and discover its event.",
    fields:[pick("Role","Guide","Keeper","Scout"),destination],action:"Take a turn",
    async play(call,[role,target]) {
      let state=await buildMap(call,"star");
      for(const [op,action] of [["embody",{role}],["interact",{move:"p"+(places.indexOf(target)+1)}],["experience",{}]]) {
        const result=await call("inhabit",op,{participant:"You",world_state:state,action});
        state=result.next_state;
        if(op==="experience") {
          const [event]=result.events;
          return [big(event.role+" at "+event.name),line(event.prompt),pair("Turns",state.turn)];
        }
      }
    }
  },
  simulate: {
    title:"Will supplies last?",hint:"Start with 50 units. Model 12 days of net gains or losses with seeded variation.",
    fields:[range("Daily change",-3,-6,6,3),range("Variation",2,0,6,4)],action:"Run forecast",
    async play(call,[delta,noise]) {
      const {state_history}=await call("simulate","predict",{model:{initial:50,delta},parameters:{steps:12,noise},seed:17});
      const v=state_history[0].values, chart=graphic(360,160,"Daily units: "+v.join(", "));
      const low=Math.min(0,...v), high=Math.max(...v);
      const y=n=>145-130*(n-low)/(high-low);
      chart.draw("line",{x1:6,x2:354,y1:y(0),y2:y(0),stroke:"#91abb6"});
      chart.draw("polyline",{points:v.map((n,i)=>[6+29*i,y(n)].join(",")).join(" "),stroke:"currentColor","stroke-width":3,fill:"none"});
      v.forEach((n,i)=>chart.draw("circle",{cx:6+29*i,cy:y(n),r:3,fill:"currentColor"}));
      return [big(v.at(-1)+" units left"),chart,pair("Day 0 · "+v[0],"Day 12 · "+v.at(-1))];
    }
  },
  portray: {
    title:"Draw the island network",hint:"Switch the connections and labels to see how the same four places fit together.",
    fields:[layout,pick("Labels","names","ids")],action:"Draw map",
    async play(call,[shape,presentation_mode]) {
      const scene=await buildMap(call,shape);
      const {representation:r}=await call("portray","draw",{scene,presentation_mode});
      const map=graphic(640,180,r.labels.map(l=>l.text).join(", ")+" · "+shape);
      for(const [[a,b],[x,y]] of r.lines) {
        const lift=Math.abs(x-a)>160?Math.abs(x-a)/3:0;
        map.draw("path",{d:`M ${a} ${b+65} Q ${(a+x)/2} ${b+65-lift} ${x} ${y+65}`,stroke:"currentColor",fill:"none","stroke-width":4});
      }
      for(const {at:[x,y],text} of r.labels) {
        map.draw("circle",{cx:x,cy:y+65,r:13,fill:"currentColor"});
        map.draw("text",{x,y:y+115,"text-anchor":"middle","font-size":28,fill:"white"},text);
      }
      return [big(shape+" network"),map,line(r.lines.length+" connections")];
    }
  },
  launch: {
    title:"Switch your workspace",hint:"Work is active. Switch to another open session and watch Work pause. These are simulated sessions.",
    fields:[pick("Activate","plan","think","recall")],action:"Switch session",
    async play(call,[application_id]) {
      const {session_state}=await call("launch","switch",{application_id,lifecycle_action:{work:"active",plan:"open",think:"open",recall:"open"}});
      return [big(application_id),...Object.entries(session_state).map(([k,v])=>pair(k,v))];
    }
  },
  command: {
    title:"Run a calculation",hint:"Route a list of ticket prices to the Work calculator. Separate whole numbers with spaces.",
    fields:[entry("Prices","12 25 18","10 17 29"),pick("Operation","sum","max","min")],action:"Execute command",
    async play(call,[document,operator]) {
      const {result}=await call("command","execute",{tool_id:"work",operation:"calculate",arguments:{document,instructions:{operator}}});
      return [big(result.revised_document),line(document),pair("work → calculate",operator)];
    }
  },
  work: {
    title:"Revise the travel notice",hint:"Replace the meeting point everywhere it appears in the notice.",
    fields:[entry("Notice","Meet at the Quay. Leave the Quay at noon.","Return to the Quay by six."),entry("Find","Quay","Quay"),entry("Replace with","Garden","Tower")],action:"Edit notice",
    async play(call,[document,find,replace]) {
      const {revised_document}=await call("work","edit",{document,instructions:{find,replace}});
      return [line("Original"),line(document),line("Revision"),big(revised_document)];
    }
  },
  arrange: {
    title:"Tile four windows",hint:"Start with four overlapping windows. Choose how many columns should share the simulated desktop.",
    fields:[range("Columns",2,1,4,1)],action:"Tile windows",
    async play(call,[columns]) {
      const surfaces={Map:[0,0,200,120],Notes:[20,20,200,120],Plan:[40,40,200,120],Log:[60,60,200,120]};
      const {positions,sizes}=await call("arrange","tile",{bounds:[400,240],surfaces,layout_rules:{columns}});
      const screen=graphic(400,240,"Tiled windows in "+columns+" columns");
      for(const [name,[x,y]] of Object.entries(positions)) {
        const [w,h]=sizes[name];
        screen.draw("rect",{x:x+3,y:y+3,width:w-6,height:h-6,rx:7,fill:"#234655",stroke:"currentColor"});
        screen.draw("text",{x:x+14,y:y+32,fill:"white","font-size":18},name);
      }
      return [screen];
    }
  },
  store: {
    title:"Save and recover a note",hint:"Save a field note, then load it from the returned collection. Each run uses temporary memory.",
    fields:[entry("Note ID","route","weather"),entry("Text","Follow the garden path.","Fog over the harbour.")],action:"Save and load",
    async play(call,[object_id,value]) {
      const {object_state}=await call("store","save",{collection:{},object_id,storage_request:{value}});
      const {receipt}=await call("store","load",{collection:object_state,object_id,storage_request:{}});
      return [line("Recovered · "+object_id),big(receipt.value)];
    }
  },
  define: {
    title:"Make a glossary card",hint:"Supply a term and its meaning. Define formats your entry in context.",
    fields:[entry("Term","Port","Bearing"),entry("Subject","sailing","navigation"),entry("Meaning","the left side facing forward","a direction measured from north")],action:"Write definition",
    async play(call,[term,scope,meaning]) {
      return [big((await call("define","explain",{term,context:{scope,meaning}})).definition)];
    }
  },
  relate: {
    title:"Find common ground",hint:"The Quay has water and boats. The Garden has trees and paths. Give the Tower a shared feature.",
    fields:[pick("Tower feature","boats","trees","water","paths","bells")],action:"Find links",
    async play(call,[tag]) {
      const {relationships}=await call("relate","associate",{entities:{Quay:["water","boats"],Garden:["trees","paths"],Tower:[tag]}});
      return relationships.length?relationships.map(r=>pair(r.pair.join(" ↔ "),r.shared.join(", "))):[big("No shared features")];
    }
  },
  verify: {
    title:"Check the logbook",hint:"The keeper wrote “Light on”. The guide wrote “Path open”. Look for an exact statement, including case. A match alone cannot establish truth.",
    fields:[entry("Claim","Light on","Light off")],action:"Check sources",
    async play(call,[claim]) {
      const {verdict,citations}=await call("verify","prove",{claim,evidence:{Keeper:"Light on",Guide:"Path open"}});
      return [big(verdict==="exact_statement"?"Exact match":"No exact match"),pair("Sources",citations.join(", ")||"None")];
    }
  },
  connect: {
    title:"Match a ticket to a traveller",hint:"Ada has ticket A and Sol has B. Assign a cabin to a ticket and join the two lists.",
    fields:[pick("Ticket","A","B","C"),range("Cabin",7,1,20,12)],action:"Join lists",
    async play(call,[ticket,cabin]) {
      const {combined_records}=await call("connect","join",{datasets:[[{id:"A",name:"Ada"},{id:"B",name:"Sol"}],[{ticket,cabin:String(cabin)}]],field_mapping:{left:"id",right:"ticket"}});
      return combined_records.length?combined_records.map(r=>pair(r.left.name,"Cabin "+r.right.cabin)):[big("Unmatched ticket")];
    }
  },
  infer: {
    title:"Can the ferry depart?",hint:"In this example departure requires both a crew and a clear channel. Remove a premise to test the rule.",
    fields:[yes("Crew aboard?"),yes("Channel clear?")],action:"Test rule",
    async play(call,answers) {
      const needs=["crew","clear channel"], premises=needs.filter((_,i)=>answers[i]==="Yes");
      const {conclusions,derivation}=await call("infer","conclude",{premises,inference_rules:{if_all:{departure:needs},goal:"departure"}});
      return [big(conclusions.established?"Departure established":"Departure unproven"),line(derivation.length?derivation[0].from.join(" + ")+" → departure":"Given facts · "+(premises.join(", ")||"none"))];
    }
  },
  recall: {
    title:"Search the field notes",hint:"Look through three notes about the Quay, Garden and Tower. Try a single word or a fragment.",
    fields:[entry("Search for","tower","quay")],action:"Recover notes",
    async play(call,[cue]) {
      const {matches,references}=await call("recall","remember",{collection:notes,cue});
      return [big(matches.length+" found"),...matches.map((m,i)=>pair(references[i],m))];
    }
  },
  speak: {
    title:"Brief the crew",hint:"Turn a headline and two points into a numbered local draft. Nothing is sent.",
    fields:[entry("Audience","Crew","Scouts"),entry("Headline","Ready for departure","Change of plan"),entry("First point","Meet at the Quay.","Wait at the Tower."),entry("Second point","Bring a torch.","Bring the map.")],action:"Draft briefing",
    async play(call,[audience,intent,...context]) {
      return [big((await call("speak","tell",{audience,intent,context})).message)];
    }
  },
  plan: {
    title:"Schedule the expedition",hint:"Pack and check the map before leaving. See what a second person can do for a 30-minute deadline.",
    fields:[range("People",1,1,2,2),range("Packing time",15,5,25,18)],action:"Allocate tasks",
    async play(call,[people,minutes]) {
      const {schedule,conflicts}=await call("plan","allocate",{tasks:{Pack:{minutes},Map:{minutes:10},Walk:{minutes:10,after:["Pack","Map"]}},resources:["Ada","Sol"].slice(0,people),constraints:{deadline:30}});
      return [big(conflicts.length?conflicts.at(-1).late_by+" min late":"On time"),...schedule.map(s=>pair(s.task+" · "+s.resource,s.start+"–"+s.end+" min"))];
    }
  },
  learn: {
    title:"Test your recall",hint:"What is the opposite of port on a ship? Try a guess, then check the answer.",
    fields:[entry("Your answer","Bow","Starboard")],action:"Check answer",
    async play(call,[response]) {
      const criteria={prompt:"Opposite of port?",answer:"Starboard"};
      const {feedback}=await call("learn","practise",{criteria,attempt:{response,date:new Date().toISOString().slice(0,10)}});
      const answer=node("details");
      answer.append(node("summary","Reveal answer"),line(criteria.answer));
      return [big(feedback.correct?"Correct":"Try again"),answer];
    }
  },
  think: {
    title:"Question an assumption",hint:"Why is the port busy? Turn an assumption into a question you can investigate.",
    fields:[entry("Assumption","More ships arrived today","The market is open")],action:"Challenge assumption",
    async play(call,[assumption]) {
      const {open_questions}=await call("think","question",{question:"Why is the port busy?",context:{assumptions:[assumption]}});
      return open_questions.map(big);
    }
  }
};

function buildMap(call,shape) {
  return call("create","generate",{brief:"Island field trip",constraints:{names:places,layout:shape}});
}

// Snapshots survive app switches within this page only.
const variants=new Map();
function playground(name,previous,example="value") {
  const recipe=recipes[name], box=node("section",undefined,"play");
  const form=node("div",undefined,"play-inputs"), stage=node("div",undefined,"stage");
  const output=node("div",undefined,"display"), status=node("div","Preparing example…","signal");
  status.setAttribute("role","status");
  const trace=node("details"), summary=node("summary","Inspect CLI inputs and results");
  const controls=node("div",undefined,"controls");
  const actions=node("div",undefined,"controls");
  let timer,revision=0;
  const fields=recipe.fields.map(f=>{
    const input=f.options?select(f.options.map(v=>[v,v])):node("input");
    const field=labelled(f.label,input);
    if(f.min!==undefined) {
      input.type="range";
      input.min=f.min;
      input.max=f.max;
      const value=node("span");
      field.firstChild.append(value);
      input.oninput=()=>{value.textContent=input.value};
    } else if(!f.options) {
      input.maxLength=140;
      input.required=true;
    }
    input.addEventListener("input",()=>schedule(300));
    input.addEventListener("keydown",event=>{if(event.key==="Enter") schedule()});
    form.append(field);
    return input;
  });
  const shelf=node("section");
  function showVariants(){
    shelf.replaceChildren(node("h4","World variants"),
      node("p","Keep two briefs until refresh. Save run downloads the current input and world."));
    for(const [slot,{input,result}] of variants){
      const w=result.world_specification;
      shelf.append(pair(slot+" · seed "+w.seed+" · "+w.layout,w.brief),
        btn("Reopen "+slot,()=>{
          const values=[input.brief,input.constraints.seed,input.constraints.layout];
          fields.forEach((field,i)=>{field.value=values[i];field.oninput?.()});
          schedule();
        }),btn("Clear "+slot,()=>{
          variants.delete(slot);
          showVariants();
          const keep=actions.querySelector("[data-slot="+slot+"]");
          if(keep)keep.disabled=false;
        }));
    }
  }
  function load(key) {
    fields.forEach((field,i)=>{
      field.value=recipe.fields[i][key];
      field.oninput?.();
    });
    schedule();
  }
  function schedule(delay=0) {
    const ticket=++revision;
    clearTimeout(timer);
    status.textContent="Running locally…";
    trace.hidden=true;
    actions.replaceChildren();
    output.classList.add("pending");
    timer=setTimeout(async()=>{
      const current=()=>ticket===revision && box.isConnected;
      if(!current()) return;
      const calls=[];
      async function call(app,operation,input) {
        if(!current()) throw Error("Replaced");
        const result=await run(app,operation,input);
        calls.push({app,operation,input,result});
        return result;
      }
      try {
        const values=fields.map(f=>f.type==="range"?Number(f.value):f.value.trim());
        if(values.includes("")) throw Error("Fill in each field to run the demo.");
        const view=await recipe.play(call,values,previous);
        if(!current()) return;
        output.replaceChildren(...view);
        trace.replaceChildren(summary,pre(calls));
        trace.hidden=false;
        if(name==="create"){
          for(const slot of ["A","B"]){
            const keep=btn("Keep "+slot,()=>{
              if(variants.has(slot))return;
              variants.set(slot,calls[0]);
              showVariants();
              keep.disabled=true;
            });
            keep.disabled=variants.has(slot);
            keep.dataset.slot=slot;
            actions.append(keep);
          }
          actions.append(btn("Open in Portray",()=>openDemo("portray",{scene:calls[0].result})));
        }
        if(name==="weigh")
          actions.append(btn("Use ranking in Decide →",()=>openDemo("decide",calls[0].result.ranking)));
        if(name==="decide" && calls[0].result.decision.option)
          actions.append(btn("Review this choice →",()=>openDemo("review",calls[0].result.decision)));
        actions.append(btn("Save run",()=>{
          const link=node("a");
          link.download=name+"-run.json";
          link.href=URL.createObjectURL(new Blob([JSON.stringify(calls,null,2)],{type:"application/json"}));
          link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        }));
        status.textContent=calls.map(c=>c.app+" "+c.operation).join(" → ");
      } catch(error) {
        if(!current()) return;
        output.replaceChildren(line(error.message));
        status.textContent="Check your inputs and try again";
      } finally {
        if(current()) output.classList.remove("pending");
      }
    },delay);
  }
  controls.append(btn(recipe.action,()=>schedule(),"primary"),btn("Try another",()=>{
    const alternate=fields.every((f,i)=>f.value===String(recipe.fields[i].example));
    load(alternate?"value":"example");
  }),btn("Reset demo",()=>load("value")));
  form.append(controls);
  stage.append(node("div",name==="simulate"?"Synthetic preview":"Live result","eyebrow"),output,status);
  const split=node("div",undefined,"play-split");
  split.append(form,stage);
  let hint=recipe.hint;
  if(previous && name==="decide") hint="Your ranking from Weigh · "+previous.join(" → ")+". Choose the first available ride.";
  if(previous && name==="review") hint="Your choice from Decide · "+previous.option+". Report what actually happened.";
  box.append(node("h3",recipe.title),node("p",hint),split,actions,trace);
  if(name==="create"){showVariants();box.append(shelf)}
  load(example);
  return box;
}
