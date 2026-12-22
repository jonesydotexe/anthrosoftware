"use strict";

// Each scene executes both Playground examples. Only the pauses between
// actions are timed. Slow Python calls never consume the viewing time.
function showcase(host,domains,stories=false){
  const apps=stories?journeySpecs.map(spec=>({name:spec.title,spec})):domains.flatMap(d=>d.categories.map(c=>({name:c.name,domain:d.product})));
  const records=new Map();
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
      if(ended)records.clear();
      visit(ended?0:index);
    }else{
      paused=!paused;
      if(!paused)inspect.open=false;
      sync();
    }
  },"primary");
  toolbar.append(toggle,previous,next,replay,jump,speed,repeat);
  root.append(menu,toolbar,rail,counter,title,hint,phase,cards,tools,inspect);
  host.replaceChildren(root);

  function sync(){
    clearTimeout(timer);
    if(started!==undefined && scheduled){
      scheduled.remaining=Math.max(0,scheduled.remaining-(performance.now()-started)*rate);
    }
    started=undefined;
    rate=Number(speed.value);
    toggle.textContent=failed?"Retry":ended?"Restart tour":paused?"Resume":"Pause";
    if(!scheduled || paused || document.hidden) return;
    started=performance.now();
    timer=setTimeout(()=>{
      const action=scheduled.action;
      scheduled=null;
      started=undefined;
      action();
    },scheduled.remaining/rate);
  }
  function after(remaining,action){
    scheduled={remaining,action};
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

  function visit(position){
    if(position<0 || position>=apps.length)return;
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
      const journey=makeJourney(spec,viewer);
      const actions=[];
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
            records.set(name,report);
            updateCount();
            download.disabled=false;
            phase.textContent=name+" complete · "+last.message;
            after(5000,finish);
            return;
          }
          const {action,inputs}=viewer;
          if(!action)throw Error("No primary action available");
          const label=spec.stages[state.step]+" · "+action.label;
          const showInput=()=>{
            const values=inputs.map(f=>f.label+" = "+f.shown);
            phase.textContent=[...values,label].join(" → ");
            after(2300,async()=>{
              phase.textContent=label+"…";
              try{
                await action.execute();
                actions.push({action:action.label,inputs});
                present();
              }catch(error){stop(error)}
            });
          };
          if(last){
            phase.textContent=last.app+" → "+last.message;
            after(2300,showInput);
          }else showInput();
        }catch(error){stop(error)}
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
    else{
      ended=true;
      phase.textContent="End of tour · "+count.textContent;
      sync();
    }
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
