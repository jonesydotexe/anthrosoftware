"use strict";

// Each scene executes both Playground examples. Only the pauses between
// actions are timed. Slow Python calls never consume the viewing time.
function showcase(host,domains,stories=false){
  const apps=stories?journeySpecs.map(spec=>({name:spec.title,spec})):domains.flatMap(d=>d.categories.map(c=>({name:c.name,domain:d.product})));
  const records=new Map();
  const checkpoints=new Map();
  let retryPath;
  const root=node("section",undefined,"tour");
  const menu=node("nav",undefined,"journey-menu tour-menu");
  menu.setAttribute("aria-label","Showcase tours");
  for(const [hash,label] of [["#showcase","25 prototypes"],["#showcase-journeys","5 journeys"]]){
    const link=node("a",label);
    link.href=hash;
    if(location.hash===hash)link.setAttribute("aria-current","page");
    menu.append(link);
  }
  const toolbar=node("div",undefined,"tour-bar");
  const jump=select(apps.map(({name,domain},i)=>[i,(i+1)+" · "+(stories?name:domain+" / "+name)]));
  jump.setAttribute("aria-label",stories?"Jump to journey":"Jump to prototype");
  const speed=select([["1","1×"],["0.5","0.5×"],["2","2×"],["4","4×"]]);
  speed.setAttribute("aria-label","Playback speed");
  const loop=node("input");
  loop.type="checkbox";
  const repeat=node("label","Loop","tour-loop");
  repeat.prepend(loop);
  const rail=node("div",undefined,"tour-rail");
  rail.setAttribute("aria-hidden","true");
  const ticks=apps.map(()=>{
    const tick=node("span");
    rail.append(tick);
    return tick;
  });
  const counter=node("div",undefined,"tour-counter");
  const title=node("h2"), hint=node("p"), cards=node("div",undefined,stories?"tour-story":"tour-cards");
  const phase=node("div",undefined,"tour-phase");
  phase.setAttribute("role","status");
  const decision=node("section",undefined,"tour-decision");
  decision.hidden=true;
  decision.setAttribute("aria-label","What would you do?");
  const inspect=node("details",undefined,"tour-trace");
  const summary=node("summary","Inspect inputs, actions and outputs");
  const tools=node("div",undefined,"tour-tools");
  const download=btn("Save tour results",()=>{
    const link=node("a");
    const data=apps.filter(a=>records.has(a.name)).map(a=>records.get(a.name));
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    link.download=stories?"anthro-journeys.json":"anthro-showcase.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  const count=node("span");
  const takeOver=stories?btn("Try in Journey",()=>{location.hash=apps[index].spec.id}):btn("Try in Playground",()=>openDemo(apps[index].name,undefined,shown));
  tools.append(takeOver,download,count);

  let index=0, generation=0, shown="value", paused=false, ended=false, failed=false;
  let timer, scheduled, started, rate=1;
  const previous=btn("Previous",()=>visit(index-1));
  const next=btn("Next",()=>visit(index+1));
  const replay=btn(stories?"Replay journey":"Replay demo",()=>visit(index));
  const toggle=btn("Pause",()=>{
    if(ended || failed){
      paused=false;
      if(ended){records.clear();checkpoints.clear()}
      visit(ended?0:index,failed?retryPath:null);
    }else{
      paused=!paused;
      if(!paused)inspect.open=false;
      sync();
    }
  },"primary");
  toolbar.append(toggle,previous,next,replay,jump,speed,repeat);
  root.append(menu,toolbar,rail,counter,title,hint,phase,decision,cards,tools,inspect);
  host.replaceChildren(root);

  function sync(){
    clearTimeout(timer);
    if(started!==undefined && scheduled){
      scheduled.remaining=Math.max(0,scheduled.remaining-(performance.now()-started)*rate);
    }
    started=undefined;
    rate=Number(speed.value);
    toggle.textContent=failed?"Retry":ended?"Restart tour":paused?"Resume":"Pause";
    if(!scheduled)return;
    const seconds=scheduled.remaining/rate/1000;
    if(scheduled.clock)scheduled.clock.textContent=paused?"Paused":Math.ceil(seconds)+"s left";
    if(paused || document.hidden)return;
    started=performance.now();
    // Refresh the countdown on the same clock that controls playback.
    if(scheduled.clock && seconds>0.25){
      timer=setTimeout(sync,250);
      return;
    }
    timer=setTimeout(()=>{
      const action=scheduled.action;
      scheduled=null;
      started=undefined;
      action();
    },scheduled.remaining/rate);
  }
  function after(remaining,action,clock){
    scheduled={remaining,action,clock};
    sync();
  }
  function pause(){
    if(!ended && !failed){
      paused=true;
      sync();
    }
  }
  speed.onchange=sync;
  jump.onchange=()=>visit(Number(jump.value));
  inspect.ontoggle=()=>{if(inspect.open)pause()};
  cards.addEventListener("toggle",e=>{if(e.target.open)pause()},true);
  document.addEventListener("visibilitychange",sync);

  function tryPath(position,option){
    const name=apps[position].name;
    const checkpoint=checkpoints.get(name);
    const previous=records.get(name);
    if(!checkpoint || !previous.whatIf.alternatives.includes(option))return;
    paused=false;
    visit(position,{checkpoint,previous,option,review:ended});
    toggle.focus({preventScroll:true});
    toolbar.scrollIntoView({block:"nearest"});
  }

  function visit(position,path=null){
    if(position<0 || position>=apps.length)return;
    retryPath=path;
    const ticket=++generation;
    const current=()=>generation===ticket && root.isConnected;
    scheduled=null;
    failed=ended=false;
    sync();
    index=position;
    shown="value";
    jump.value=String(index);
    previous.disabled=index===0;
    next.disabled=index===apps.length-1;
    const {name,domain}=apps[index], recipe=recipes[name];
    ticks.forEach((tick,i)=>tick.className=i===index?"current":records.has(apps[i].name)?"seen":"");
    inspect.open=false;
    inspect.hidden=true;
    decision.hidden=true;
    decision.replaceChildren();
    cards.replaceChildren();
    download.disabled=!records.size;
    const updateCount=()=>count.textContent=records.size+" of "+apps.length+(stories?" completed":" compared");
    updateCount();
    if(stories){
      const spec=apps[index].spec;
      counter.textContent="Journey "+(index+1)+" / "+apps.length;
      title.textContent=name;
      hint.hidden=true;
      const viewer={host:cards,current,choose:tourInput};
      const journey=makeJourney(spec,viewer,path?structuredClone(path.checkpoint):null);
      const actions=path?path.previous.actions.slice(0,path.checkpoint.log.length):[];
      let branch;
      present();
      return;

      function present(){
        if(!current())return;
        try{
          const state=journey.mount();
          const last=state.log.at(-1);
          const report={journey:spec.id,actions,steps:state.log,calls:state.calls};
          if(last){
            inspect.replaceChildren(summary,pre(report));
            inspect.hidden=false;
          }
          if(journey.completed()){
            complete(state,report).catch(stop);
            return;
          }
          const {action,inputs}=viewer;
          if(!action)throw Error("No primary action available");
          const label=spec.stages[state.step]+" · "+action.label;
          const execute=async choice=>{
            phase.textContent=label+"…";
            try{
              await action.execute();
              actions.push({action:action.label,inputs,...(choice?{choice}:{})});
              present();
            }catch(error){stop(error)}
          };
          // Only the first action of a selected path replaces the timed prompt.
          if(path && !branch){
            const {question,options}=tourDecision(spec.id,state,viewer.fields[0]?.input);
            const {value,label:optionLabel}=path.option;
            const fallback=inputs[0].value;
            branch={state,options,value,source:"viewer",question};
            viewer.fields[0].set(value);
            phase.textContent="Trying another path · "+optionLabel+" → "+label;
            after(2300,()=>execute({question,source:"viewer",fallback}));
            return;
          }
          const showInput=()=>{
            const moment=tourDecision(spec.id,state,viewer.fields[0]?.input);
            if(moment){
              const {question,options}=moment;
              const fallback=inputs[0].value;
              const clock=node("span");
              clock.setAttribute("role","timer");
              const buttons=node("div",undefined,"tour-options");
              const choose=(value,source)=>{
                if(!current() || decision.hidden || !buttons.isConnected)return;
                scheduled=null;
                sync();
                if(buttons.contains(document.activeElement))toggle.focus({preventScroll:true});
                decision.hidden=true;
                decision.replaceChildren();
                try{
                  branch={state,options,value,source,question};
                  viewer.fields[0].set(value);
                  execute({question,source,fallback});
                }catch(error){stop(error)}
              };
              for(const [value,text] of options){
                buttons.append(btn(text,()=>choose(value,"viewer")));
              }
              const foot=node("div",undefined,"tour-deadline");
              const automatic=spec.id==="apprentice"?"Answer for me":options.find(([v])=>v===fallback)[1];
              foot.append(node("span","Auto · "+automatic),clock);
              phase.textContent="What would you do? "+question;
              decision.replaceChildren(buttons,foot);
              decision.hidden=false;
              after(12000,()=>choose(fallback,"auto"),clock);
              return;
            }
            const values=inputs.map(f=>f.label+" = "+f.shown);
            phase.textContent=[...values,label].join(" → ");
            after(2300,()=>execute());
          };
          if(last){
            const previous=actions.at(-1);
            phase.textContent=(previous.choice?choiceSummary(previous):last.app)+" → "+last.message;
            after(2300,()=>{try{showInput()}catch(error){stop(error)}});
          }else showInput();
        }catch(error){stop(error)}
      }
      async function complete(state,report){
        if(!path)phase.textContent=state.log.at(-1).message+" · Comparing other choices…";
        const comparison=await compareChoices(spec,branch,state,current,path?.previous);
        if(!current())return;
        report.whatIf=comparison;
        inspect.replaceChildren(summary,pre(report));
        records.set(name,report);
        checkpoints.set(name,branch.state);
        updateCount();
        download.disabled=false;
        cards.prepend(comparisonPanel(comparison,option=>tryPath(position,option)));
        phase.textContent=name+" complete · "+choiceSummary(actions.find(a=>a.choice))+" → "+state.log.at(-1).message;
        after(10000,path?.review?endTour:finish);
      }

      function stop(error){
        if(!current())return;
        failed=true;
        phase.textContent="Playback stopped · "+error.message;
        sync();
      }
    }
    const record={name,action:recipe.action,runs:[]};
    counter.textContent=(index+1)+" / "+apps.length+"   ·   "+domain+"   /   "+name;
    title.textContent=recipe.title;
    hint.textContent=recipe.hint;
    const original=card("Original",false), changed=card("Changed",true);
    cards.append(original.box,changed.box);
    changed.output.append(node("div","Waiting for the first result…","tour-wait"));
    renderInputs(original,"value");
    execute(original,"value");

    function card(label,second){
      const box=node("section",undefined,"stage"+(second?" variant":""));
      const inputs=node("dl",undefined,"tour-inputs");
      const output=node("div",undefined,"display");
      const signal=node("div",undefined,"signal");
      box.append(node("h3",label,"eyebrow"),inputs,output,signal);
      return {box,inputs,output,signal};
    }
    function renderInputs(target,key){
      for(const field of recipe.fields){
        const row=node("div");
        row.append(node("dt",field.label),node("dd",String(field[key]),
          key==="example" && field.value!==field.example?"revised":""));
        target.inputs.append(row);
      }
    }
    async function execute(target,key){
      const calls=[];
      const values=recipe.fields.map(f=>f[key]);
      const call=async(app,operation,input)=>{
        if(!current())throw Error("Scene replaced");
        target.signal.textContent=app+" "+operation;
        const result=await run(app,operation,input);
        calls.push({app,operation,input,result});
        return result;
      };
      try{
        phase.textContent=recipe.action+" · running "+(key==="value"?"original":"changed")+" inputs";
        target.output.replaceChildren(node("div","Running…","tour-wait"));
        const view=await recipe.play(call,values);
        if(!current())return;
        shown=key;
        target.output.replaceChildren(...view);
        target.signal.textContent=calls.map(c=>c.app+" "+c.operation).join(" → ");
        record.runs.push({values,calls});
        inspect.replaceChildren(summary,pre(record));
        inspect.hidden=false;
        if(key==="value"){
          phase.textContent=recipe.action+" · original result";
          changed.output.replaceChildren(node("div","Next, change the inputs","tour-wait"));
          after(3000,()=>{
            renderInputs(changed,"example");
            phase.textContent="Changing "+recipe.fields.filter(f=>f.example!==f.value).map(f=>f.label).join(" · ");
            changed.output.replaceChildren(node("div",recipe.action+" →","tour-wait"));
            after(1500,()=>execute(changed,"example"));
          });
        }else{
          records.set(name,record);
          updateCount();
          download.disabled=false;
          phase.textContent=recipe.action+" · compare the two results";
          after(5500,finish);
        }
      }catch(error){
        if(!current())return;
        failed=true;
        phase.textContent="Playback stopped · retry or choose another prototype";
        target.output.replaceChildren(line(error.message));
        sync();
      }
    }
  }
  function finish(){
    if(index+1<apps.length)visit(index+1);
    else if(loop.checked)visit(0);
    else endTour();
  }
  function endTour(){
    ended=true;
    phase.textContent="End of tour · "+count.textContent;
    if(stories){
      const recap=node("details",undefined,"tour-recap");
      recap.append(node("summary","Review completed comparisons"));
      for(const [position,app] of apps.entries()){
        const saved=records.get(app.name);
        if(saved)recap.append(node("h3",app.name),comparisonPanel(saved.whatIf,option=>tryPath(position,option)));
      }
      cards.prepend(recap);
    }
    sync();
  }
  visit(0);
  return ()=>{
    generation++;
    clearTimeout(timer);
    scheduled=null;
    document.removeEventListener("visibilitychange",sync);
  };
}

// Unspecified fields keep the Journey form's own defaults.
function tourInput(s,label){
  switch(label){
    case "Actual minutes this leg": return s.visited.length===s.path.length-1?18:10;
    case "Minimum crates": return s.forecasts[1].stock;
    case "Unavailable boat": return s.ranking[0];
    case "Lead session": return "explore";
    case "Bulletin title": return "Evening watch";
    case "Watch": return "Dusk";
    case "Channel": return "Gold";
    case "Required source": return "Grove";
    case "Clue": return "left";
    case "Your answer": return Object.keys(s.card.definitions)[0];
    case "For": return "Study partner";
  }
}

function choiceSummary({choice,inputs}){
  return (choice.source==="viewer"?"You":"Auto")+" · "+inputs[0].label+" = "+inputs[0].shown;
}

// Offer only values accepted by the active Journey field. The same action
// consumes the selection whether it comes from a viewer or the timer.
function tourDecision(id,s,input){
  const options=Array.from(input?.options||[],o=>[o.value,o.text]);
  if(id==="expedition" && s.step===5 && s.visited.length===s.path.length-1){
    return {question:(s.limit-s.elapsed)+" minutes until high tide. How will you reach Beacon?",
      options:[["10","Keep pace · 10 min"],["18","Stop to rest · 18 min"]]};
  }
  if(id==="supply" && s.step===3){
    return {question:s.ranking[0]+" ranks first. Which boat goes in for repairs?",
      options:options.map(([v,t])=>[v,v==="None"?"All available":t])};
  }
  if(id==="dispatch" && s.step===0){
    return {question:"Which session should lead the evening bulletin?",options};
  }
  if(id==="signal" && s.step===1){
    return {question:"Which channel will you tune to find the missing vessel?",options};
  }
  if(id==="apprentice" && s.step===3){
    return {question:"Which term means “"+Object.values(s.card.definitions)[0]+"”?",
      options:["starboard","port","stern"].map(term=>[term,term])};
  }
}

// Reuse the exact pre-decision state. Only the chosen field changes. Keep
// each replay's calls separate from the original journal and progress.
async function compareChoices(spec,branch,actual,current,previous){
  const {state,options,value,source,question}=branch;
  const label=options.find(([v])=>v===value)[1];
  const result={question,source,actual:{value,label,...journeyOutcome(spec.id,actual)},alternatives:[]};
  for(const [other,text] of options){
    if(other===value)continue;
    // The other paths already ran from this exact checkpoint. Keep their
    // traces, including the former actual outcome, without running them again.
    if(previous){
      const prior=previous.whatIf;
      const saved=other===prior.actual.value
        ? {...prior.actual,actions:previous.actions.slice(state.log.length),
           steps:previous.steps.slice(state.log.length),calls:previous.calls.slice(state.calls.length)}
        : prior.alternatives.find(item=>item.value===other);
      result.alternatives.push(saved);
      continue;
    }
    const viewer={host:document.createDocumentFragment(),current,choose:tourInput};
    const replay=makeJourney(spec,viewer,structuredClone(state));
    let next=replay.mount();
    viewer.fields[0].set(other);
    const actions=[];
    while(!replay.completed()){
      if(!current())throw Error("Journey replaced");
      const {action,inputs}=viewer;
      await action.execute();
      actions.push({action:action.label,inputs});
      next=replay.mount();
    }
    result.alternatives.push({value:other,label:text,...journeyOutcome(spec.id,next),
      actions,steps:next.log.slice(state.log.length),calls:next.calls.slice(state.calls.length)});
  }
  return result;
}

function journeyOutcome(id,s){
  switch(id){
    case "expedition":{
      const journal=JSON.parse(s.receipt.value);
      const margin=journal.limit-journal.elapsed;
      return {headline:journal.outcome.goal_met?"On time":"Late arrival",
        detail:journal.elapsed+" min · "+(margin===0?"Exactly at high tide":Math.abs(margin)+" min "+(margin>0?"early":"late"))};
    }
    case "supply":{
      const boat=s.forecasts.find(b=>b.name===s.decision.option);
      return {headline:s.log.at(-1).message,detail:boat?boat.stock+" crates · Economy "+boat.economy+"/10":s.decision.rationale};
    }
    case "dispatch":
      return {headline:s.order[0]+" leads",detail:s.bulletin.split("\n").find(line=>line.startsWith("Update"))};
    case "signal":
      return {headline:s.inference.conclusions.established?"Lead flagged":"No lead",
        detail:s.sources.join(", ")+" · "+(s.verified.citations.length?"Matched “"+s.claim+"”":"No matching report")};
    case "apprentice":
      return {headline:s.lesson.feedback.correct?"Correct":"Practise again",
        detail:"Answer · "+s.definition.term+" · Review "+s.lesson.next_review.due};
  }
}

function comparisonPanel({question,source,actual,alternatives},play){
  const panel=node("section",undefined,"what-if");
  panel.setAttribute("aria-label","What if?");
  panel.append(node("h3","What if?"),node("p",question));
  const grid=node("div",undefined,"what-if-grid");
  for(const item of [actual,...alternatives]){
    const original=item===actual;
    const card=node("div",undefined,original?"actual":"alternative");
    const caption=original?(source==="viewer"?"Your choice":"Automatic choice"):"Instead";
    card.append(node("small",caption+" · "+item.label),node("strong",item.headline),node("span",item.detail));
    if(!original){
      const button=btn("Try another path",()=>play(item));
      button.setAttribute("aria-label","Try another path · "+item.label);
      card.append(button);
    }
    grid.append(card);
  }
  panel.append(grid);
  return panel;
}
