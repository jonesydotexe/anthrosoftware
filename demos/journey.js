"use strict";
// Each completed action retains its inputs and outputs. Going back removes the
// dependent actions together, so no itinerary can outlive its source world.
const expedition = {
  id:"expedition", label:"Expedition", title:"The Expedition",
  stages:["Create","Explore","Plan","Assess","Decide","Inhabit","Portray","Review","Store"]
};

function makeJourney(spec,viewer=null,checkpoint=null){
  const {stages,id}=spec;
  const start = {step:0, calls:[], log:[], visited:[], elapsed:0, legs:[]};
  const history = [checkpoint ?? start];
  let pending = false;
  let animation = [];
  const name = (s,id) => s.world.places.find(p=>p.id===id).name;
  const route = (s,ids) => ids.map(id=>name(s,id)).join(" → ");

  const minutes = n => n+" min";

  function map(s,highlight) {
    const points = [[74,208],[155,103],[270,167],[360,77],[448,164]];
    const map = graphic(520,292,s.world ? s.world.title+" · "+s.world.links.map(link=>route(s,link)).join(", ") : "Island chart");
    const draw = (tag,attrs,text)=>map.draw(tag,attrs,text);
    const coast = "M29 203 Q12 162 68 141 Q96 133 100 86 Q111 45 167 59 T244 83 Q296 68 324 35 Q369 9 402 48 Q414 96 467 108 Q503 119 493 175 Q479 231 402 215 Q341 197 302 232 Q266 257 215 227 Q157 195 118 245 Q60 280 29 203Z";
    for(let i=0;i<9;i++){
      draw("path",{d:"M0 "+(20+i*32)+" h520 M"+(20+i*60)+" 0 v292",stroke:"#ffffff12"});
    }
    for(const [width,color] of [[34,"#285964"],[16,"#41767a"],[5,"#fff2c3"]])
      draw("path",{d:coast,fill:"#e7dda9",stroke:color,"stroke-width":width});
    draw("path",{d:"M54 179 Q124 137 126 99 T218 125 Q260 147 319 83 Q363 32 387 81 T462 147 Q481 206 385 180 Q358 160 300 201 T180 182 Q119 162 90 219Z",fill:"#a4c39c"});
    for(const [x,y,h] of [[188,151,30],[210,151,44],[229,151,25],[338,133,26],[355,133,36],[373,133,20]]){
      draw("path",{d:`M${x-h*.65} ${y} l${h*.65} -${h} l${h*.65} ${h}Z`,fill:"#486e68"});
      draw("path",{d:`M${x} ${y-h} l${h*.65} ${h} h-${h*.65}Z`,fill:"#729084"});
    }
    for(const [x,y] of [[78,164],[93,158],[108,169],[251,119],[265,111],[279,123],[391,173],[408,178],[175,176]]){
      draw("path",{d:`M${x} ${y}v-8 m-7 5 l7 -17 7 17Z`,fill:"#285850",stroke:"#285850"});
    }
    draw("path",{d:"M35 64 L44 29 L53 64 L44 55Z",fill:"#fff0c8"});
    draw("text",{x:44,y:23,"font-size":15,"text-anchor":"middle",fill:"#fff0c8"},"N");
    if(!s.world) return map;
    const coords = Object.fromEntries(s.world.places.map((p,i)=>[p.id,points[i]]));
    for(const [a,b] of s.world.links){
      const onPath = ids=>ids?.some((id,i)=>i&&((id===a&&ids[i-1]===b)||(id===b&&ids[i-1]===a)));
      const walked=onPath(s.visited), planned=onPath(s.path);
      const [x1,y1]=coords[a], [x2,y2]=coords[b];
      draw("line",{x1,y1,x2,y2,stroke:walked?"#ab3e22":"#193f49","stroke-width":walked?6:planned?4:2,
        "stroke-dasharray":walked?"none":planned?"9 4":"3 6","stroke-linecap":"round"});
    }
    for(const [i,p] of s.world.places.entries()){
      const [x,y]=coords[p.id], active=p.id===(highlight||s.visited.at(-1)||s.world.starting_point);
      if(active)draw("circle",{cx:x,cy:y,r:17,fill:"#ffcb72",stroke:"#173840","stroke-width":2});
      draw("circle",{cx:x,cy:y,r:8,fill:active?"#ab3e22":"#fffbea",stroke:"#193f49","stroke-width":3});
      const top=y+([1,3].includes(i)?-34:34);
      draw("rect",{x:x-46,y:top-14,width:92,height:28,rx:6,fill:"#122f37"});
      draw("text",{x,y:top+6,"text-anchor":"middle",fill:"#fffbea","font-size":18,"font-weight":600},p.name);
    }
    return map;
  }

  // Commit only complete steps. A failed operation can be retried in place.
  async function advance(s,action,form){
    if(pending || history.at(-1)!==s) return;
    pending=true;
    form.disabled=true;
    const status=form.querySelector("[role=status]");
    status.textContent="Running "+stages[s.step]+"…";
    const calls=[];
    const call=async(app,operation,input)=>{
      if(viewer && !viewer.current())throw Error("Journey replaced");
      const result=await run(app,operation,input);
      calls.push({app,operation,input,result});
      return result;
    };
    try{
      const {message,...changes}=await action(call);
      history.push({...s,step:s.step+1,...changes,calls:[...s.calls,...calls],
        log:[...s.log,{app:stages[s.step],message}]});
    }catch(error){
      if(viewer)throw error;
      status.textContent=error.message+" Try again.";
      return;
    }finally{
      pending=false;
      form.disabled=false;
      if(!viewer && selection===id && (history.at(-1)!==s || !form.isConnected)) mount(true);
    }
  }

  function controls(s,form){
    const title=t=>form.append(node("h3",t));
    const hint=t=>form.append(node("p",t));
    function field(label,input){
      if(viewer){
        const entry={label};
        function set(value){
          if(value!==undefined)input.value=value;
          if(!input.checkValidity() || !input.value)throw Error("Invalid tour input · "+label);
          entry.value=input.value;
          entry.shown=input.selectedOptions?.[0]?.textContent ?? input.value;
        }
        set(viewer.choose(s,label));
        viewer.inputs.push(entry);
        viewer.fields.push({input,set});
      }else form.append(labelled(label,input));
      return input;
    }
    function act(label,action,primary=true){
      if(viewer){
        if(primary)viewer.action={label,execute:()=>advance(s,action,form)};
        return;
      }
      const button=btn(label,()=>{
        if([...form.elements].every(el=>el.reportValidity())) advance(s,action,form);
      },primary?"primary":"");
      form.append(button);
    }
    function rewind(step,label){
      form.append(btn(label,()=>{
        history.splice(history.findIndex(entry=>entry.step===step)+1);
        mount(true);
      }));
    }
    if(spec.controls){
      if(s.step<stages.length)spec.controls(s,{title,hint,field,act});
      else{
        title(spec.title+" complete");
        hint(s.log.at(-1).message);
        form.append(btn("Download report",()=>{
          const link=node("a");
          const report={journey:id,steps:s.log,calls:s.calls};
          link.download=id+".json";
          link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
          link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        },"primary"));
      }
    }else switch(s.step){
      case 0:{
        title("Chart your island");
        hint("Reach a destination before the tide turns. Choose the trail network and a seed for the island’s story.");
        const shape=field("Trails",select([["chain","Coastal trail"],["ring","Island loop"],["star","Spokes from the quay"]]));
        const seed=field("Island seed",number(7,1,9999));
        seed.required=true;
        act("Generate island",async call=>{
          const {world_specification:world}=await call("create","generate",{brief:"An island before high tide",
            constraints:{seed:Number(seed.value),layout:shape.value,names:["Quay","Grove","Falls","Ridge","Beacon"]}});
          return {world,message:world.title+" · "+world.premise};
        });
        break;
      }
      case 1:{
        title("Choose your destination");
        hint(s.world.premise);
        const target=field("Travel from "+name(s,s.world.starting_point),
          select(s.world.places.filter(p=>p.id!==s.world.starting_point).reverse().map(p=>[p.id,p.name])));
        act("Find route",async call=>{
          const {paths:[path]}=await call("explore","navigate",{world_specification:s.world,target:target.value});
          if(!path)throw Error("No route to this destination.");
          return {path,message:route(s,path)};
        });
        break;
      }
      case 2:{
        title("Set your pace");
        hint(route(s,s.path));
        const pace=field("Minutes per leg",number(10,1,60));
        pace.required=true;
        act("Build schedule",async call=>{
          const tasks={};
          s.path.slice(1).forEach((id,i)=>{tasks[id]={minutes:+pace.value,after:i?[s.path[i]]:[]}});
          const {schedule}=await call("plan","schedule",{tasks});
          return {schedule,duration:schedule.at(-1).end,message:schedule.map(t=>name(s,t.task)+" +"+t.end+" min").join(" · ")};
        });
        break;
      }
      case 3:{
        title("Beat the tide");
        for(const leg of s.schedule)form.append(pair(name(s,leg.task),minutes(leg.end)));
        const budget=field("Minutes until high tide",number(45,1,300));
        budget.required=true;
        act("Check deadline",async call=>{
          const limit=+budget.value;
          const {findings}=await call("assess","evaluate",{observations:[s.duration],criteria:{max:limit}});
          return {limit,findings,message:minutes(s.duration)+" planned · "+minutes(limit)+" available · "+findings.status};
        });
        break;
      }
      case 4:{
        const fits=s.findings.status==="pass";
        const target=name(s,s.path.at(-1));
        if(s.decision?.status==="deferred"){
          title("Departure deferred");
          hint(s.decision.rationale);
          rewind(2,"Revise pace");
          rewind(1,"Choose another route");
          break;
        }
        title(fits?"Within the deadline":"The tide will turn first");
        hint(minutes(s.duration)+" to "+target+" · "+minutes(s.limit)+" available.");
        const decide=go=>async call=>{
          const rationale="Deadline check · "+s.findings.status+". "+minutes(s.duration)+" planned, "+
            minutes(s.limit)+" available."+(go?" Proceed.":" Wait and replan.");
          const {decision}=await call("decide",go?"select":"defer",{options:[target],rationale});
          return {decision,step:go?5:4,message:decision.status+" · "+decision.rationale};
        };
        act(fits?"Set out for "+target:"Proceed despite the tide",decide(true),fits);
        act("Defer departure",decide(false),!fits);
        break;
      }
      case 5:{
        const index=s.visited.length||1;
        const leg=s.schedule[index-1], target=name(s,leg.task);
        const current=s.visited.at(-1)||s.world.starting_point;
        title(name(s,current)+" → "+target);
        if(s.state) hint(s.log.at(-1).message);
        hint("Bound for "+s.decision.option+". "+minutes(s.elapsed)+" elapsed. Report the time you take on this leg, including any delays.");
        const taken=field("Actual minutes this leg",number(leg.end-leg.start,1,120));
        taken.required=true;
        act("Walk to "+target,async call=>{
          let state=s.state;
          if(!state){
            const first=await call("inhabit","embody",{participant:"Explorer",world_state:{world_specification:s.world},
              action:{role:"Guide to "+s.decision.option}});
            state=first.next_state;
          }
          const {next_state,events:[event]}=await call("inhabit","interact",
            {participant:"Explorer",world_state:state,action:{move:leg.task}});
          const visited=[...(s.visited.length?s.visited:[event.from]),event.place];
          const elapsed=s.elapsed+Number(taken.value);
          const stop=next_state.world_specification.places.find(p=>p.id===event.place);
          const legs=[...s.legs,{from:event.from,to:event.place,minutes:Number(taken.value),arrival:elapsed}];
          return {state:next_state,visited,elapsed,legs,step:visited.length===s.path.length?6:5,
            message:stop.name+" · "+stop.event+" · "+minutes(elapsed)+" elapsed"};
        });
        break;
      }
      case 6:{
        title("Trace your crossing");
        hint(s.log.at(-1).message);
        hint(route(s,s.visited)+". You reported "+minutes(s.elapsed)+" on the trail.");
        act("Portray the route",async call=>{
          const scene={world_specification:s.state.world_specification,path:s.visited};
          const {representation:frames}=await call("portray","animate",{scene});
          const {representation:story}=await call("portray","narrate",{scene});
          return {frames,story,message:story};
        });
        break;
      }
      case 7:{
        title("Did you make it?");
        hint(s.story);
        form.append(pair("Planned",minutes(s.duration)),pair("Reported",minutes(s.elapsed)),pair("Deadline",minutes(s.limit)));
        act("Review arrival",async call=>{
          const {findings}=await call("assess","evaluate",{observations:[s.elapsed],criteria:{max:s.limit}});
          const outcome={option:s.frames.at(-1).title,goal_met:findings.status==="pass"};
          const review=await call("review","revise",{decision:s.decision,outcome});
          return {outcome,review,message:verdict(review)};
        });
        break;
      }
      case 8:{
        title(verdict(s.review));
        hint(s.outcome.option+" · "+minutes(s.elapsed)+" elapsed · "+minutes(s.limit)+" available.");
        act("Save expedition",async call=>{
          const report={world:s.world,route:s.path,schedule:s.schedule,limit:s.limit,assessment:s.findings,
            decision:s.decision,visited:s.visited,legs:s.legs,elapsed:s.elapsed,frames:s.frames,story:s.story,
            outcome:s.outcome,review:s.review,log:s.log};
          const object_id="expedition-"+s.world.seed;
          const {object_state}=await call("store","save",{collection:{},object_id,storage_request:{value:JSON.stringify(report,null,2)}});
          const {receipt}=await call("store","load",{collection:object_state,object_id,storage_request:{}});
          return {receipt,message:"Saved and read back "+receipt.id+" in memory."};
        });
        break;
      }
      case 9:{
        title("Expedition complete");
        hint(verdict(s.review)+". Your field journal is in memory. Download it before reloading or starting over.");
        form.append(btn("Download journal",()=>{
          const link=node("a");
          link.href=URL.createObjectURL(new Blob([s.receipt.value],{type:"application/json"}));
          link.download=s.receipt.id+".json";
          link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        },"primary"));
        break;
      }
    }
    if(!viewer && s.frames)form.append(btn("Replay crossing",()=>replay(s)));
    const actions=node("div",undefined,"journey-actions");
    if(!viewer && history.length>1){
      actions.append(btn("Undo last action",()=>{history.pop();mount(true)}));
      actions.append(btn("Start over",()=>{history.splice(1);mount(true)}));
    }
    const status=node("p",pending?"Running…":"");
    status.setAttribute("role","status");
    form.append(actions,status);
    form.disabled=pending;
  }

  function verdict(review){
    if(!review.discrepancies.length)return "Arrived on time";
    const reason=review.discrepancies.includes("goal_missed")?"Late arrival":"Route changed";
    return reason+" · "+review.recommendations.actions.map(a=>a.replaceAll("_"," ")).join(" · ");
  }

  function replay(s){
    animation.forEach(clearTimeout);
    const chart=$("#island-chart");
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){
      chart.replaceChildren(map(s),node("p",s.frames.map(f=>f.title).join(" → ")));
      return;
    }
    animation=s.frames.map(f=>setTimeout(()=>{
      if(chart.isConnected)chart.replaceChildren(map(s,f.highlight),node("p","Passing "+f.title));
    },f.time_ms));
  }

  function mount(focus=false){
    animation.forEach(clearTimeout);
    const s=history.at(-1);
    const heading=node("h2",spec.title);
    const progress=node("ol",undefined,"journey-steps");
    if(stages.length<9)progress.classList.add("short");
    progress.setAttribute("aria-label",spec.title+" progress");
    stages.forEach((app,i)=>{
      const item=node("li",(i<s.step?"✓ ":i+1+" ")+app,i<s.step?"done":"");
      if(i===s.step)item.setAttribute("aria-current","step");
      progress.append(item);
    });
    const grid=node("div",undefined,"journey-grid");
    const board=node("section",undefined,"island");
    if(spec.board){
      board.classList.add("mission",id);
      board.append(...spec.board(s));
    }else{
      const chart=node("div");
      chart.id="island-chart";
      chart.append(map(s));
      if(s.path)chart.append(node("p",route(s,s.visited.length?s.visited:s.path)));
      const summary=node("div",undefined,"journey-summary");
      summary.append(node("span",s.world?"Chart "+s.world.seed+" · "+s.world.layout:"Field survey · 01"),
        node("span",s.limit?minutes(s.elapsed)+" / "+minutes(s.limit):"Five landmarks"));
      board.append(summary,node("h3",s.world?.title||"Tidewater Island"),chart);
    }
    const form=node("fieldset",undefined,"journey-form");
    const stage=Math.min(s.step+1,stages.length)+" / "+stages.length+" · "+(stages[s.step]||"Complete");
    form.append(node("legend",stage));
    if(viewer){
      viewer.inputs=[];
      viewer.fields=[];
      viewer.action=null;
    }
    controls(s,form);
    grid.append(board,form);
    if(viewer){
      viewer.host.replaceChildren(progress,grid);
      return s;
    }
    panel.replaceChildren(journeyMenu(id),heading,progress,grid);
    if(s.log.length && !(id==="apprentice" && s.step===3)){
      const log=node("section",undefined,"journey-log");
      log.append(node("h3","Field notes"));
      for(const entry of [...s.log].reverse())log.append(pair(entry.app,entry.message));
      const trace=node("details");
      trace.id="handoffs";
      trace.append(node("summary","Inspect all inputs and outputs · "+s.calls.length+(s.calls.length===1?" call":" calls")),pre(s.calls));
      panel.append(log,trace);
    }
    if(focus){
      const current=form.querySelector("h3");
      current.tabIndex=-1;
      current.focus({preventScroll:true});
      if(grid.getBoundingClientRect().top<0)grid.scrollIntoView({block:"start"});
      if(s.step===7)replay(s);
    }
  }
  return {id,label:spec.label,mount,completed:()=>history.at(-1).step===stages.length,
    used:()=>history.at(-1).calls.map(c=>c.app)};
}

const journeySpecs=[expedition,...missions];
const journeys=new Map(journeySpecs.map(spec=>[spec.id,makeJourney(spec)]));

function journeyMenu(active){
  const menu=node("div",undefined,"journey-menu");
  menu.setAttribute("role","group");
  menu.setAttribute("aria-label","Choose a journey");
  const used=new Set();
  for(const journey of journeys.values()){
    const link=node("a",journey.label+(journey.completed()?" ✓":""));
    link.href="#"+journey.id;
    if(active===journey.id)link.setAttribute("aria-current","page");
    menu.append(link);
    journey.used().forEach(name=>used.add(name));
  }
  const count=domains.reduce((total,d)=>total+d.categories.length,0);
  menu.append(node("span",used.size+" / "+count+" prototypes run","coverage"));
  return menu;
}
