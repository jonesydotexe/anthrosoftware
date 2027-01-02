"use strict";
// Scene inputs are small, fictional datasets. Each transition adapts the
// preceding engine's output to the next registered operation's input schema.
const missions=(()=>{
  const choose=values=>select(values.map(v=>[v,v]));
  const input=(value="")=>{
    const el=node("input");
    el.required=true;
    el.maxLength=100;
    el.value=value;
    el.pattern=".*\\S.*";
    return el;
  };
  const heading=(tag,title)=>[node("div",tag,"mission-tag"),node("h3",title)];
  const note=text=>node("div",text,"mission-note");
  const boats=[
    {name:"Skiff",rate:1,economy:10},
    {name:"Cutter",rate:3,economy:7},
    {name:"Barge",rate:5,economy:2}
  ];
  const supply={
    id:"supply",label:"Supply",title:"The Supply Run",
    stages:["Simulate","Compare","Weigh","Decide"],
    controls(s,{title,hint,field,act}){
      if(s.step===0){
        title("Stock the island depot");
        hint("Start with 10 crates. Forecast how much stock each boat can add before the storm.");
        const days=field("Days before the storm",choose([4,2,6]));
        act("Forecast stock",async call=>{
          const {outcome_summary}=await call("simulate","vary",{
            model:{initial:10,delta:1},parameters:{steps:+days.value,deltas:boats.map(b=>b.rate)}});
          const forecasts=boats.map(b=>({...b,stock:outcome_summary.find(r=>r.delta===b.rate).finals[0]}));
          return {forecasts,days:+days.value,message:forecasts.map(b=>b.name+" "+b.stock).join(" · ")+" crates"};
        });
      }else if(s.step===1){
        title("Shortlist the boats");
        hint("Match the boats meeting your minimum stock target against the harbour roster.");
        const target=field("Minimum crates",choose(s.forecasts.map(b=>b.stock)));
        act("Compare with roster",async call=>{
          const eligible=s.forecasts.filter(b=>b.stock>=+target.value);
          const {matches}=await call("compare","match",{match_key:"name",records:[eligible,boats]});
          return {matches,message:target.value+" crates or more · "+matches.join(", ")};
        });
      }else if(s.step===2){
        title("Balance stock and cost");
        hint("Stock scores are relative to the largest forecast. Higher economy scores mean cheaper crossings.");
        const weight=field("Priority",select([[7,"Stock first"],[3,"Economy first"],[5,"Equal weights"]]));
        act("Rank boats",async call=>{
          const max=Math.max(...s.forecasts.map(b=>b.stock));
          const option_scores=Object.fromEntries(s.matches.map(id=>{
            const b=s.forecasts.find(row=>row.name===id);
            return [id,{stock:Math.round(100*b.stock/max),economy:b.economy*10}];
          }));
          const weights={stock:+weight.value,economy:10-weight.value};
          const {ranking}=await call("weigh","rank",{option_scores,weights});
          return {ranking,message:ranking.join(" → ")};
        });
      }else{
        title("Book a crossing");
        hint("Choose the highest ranked boat still available. If none can sail, the booking is deferred.");
        const blocked=field("Unavailable boat",choose(["None",...s.ranking]));
        act("Record booking",async call=>{
          const constraints=blocked.value==="None"?{}:{[blocked.value]:["In repair"]};
          const {decision}=await call("decide","select",{options:s.ranking,constraints});
          return {decision,message:decision.option?"Booked the "+decision.option+".":"No boat available. Booking deferred."};
        });
      }
    },
    board(s){
      const rows=heading("Island depot",s.decision?s.decision.option||"Deferred":s.days?"Day "+s.days+" stock":"Fleet capacity");
      if(!s.forecasts)return [...rows,...boats.map(b=>pair(b.name,"+"+b.rate+" crates / day"))];
      const max=Math.max(...s.forecasts.map(b=>b.stock));
      for(const id of s.ranking||s.matches||boats.map(b=>b.name)){
        const boat=s.forecasts.find(b=>b.name===id);
        const label=(s.ranking?s.ranking.indexOf(id)+1+". ":"")+id;
        rows.push(bar(label,boat.stock,max,boat.stock+" crates · economy "+boat.economy+"/10"));
      }
      return rows;
    }
  };

  const notes={
    plan:"Depart at sunrise.",recall:"Collect the tide chart.",compare:"Two crates are missing.",
    assess:"Inspect the east pier.",explore:"The path to the ridge is open.",store:"Archive the field log."
  };
  function dispatchMap(s){
    const map=graphic(420,216,"Desk panels in reading order: "+s.order.join(", "));
    for(const [i,key] of s.order.entries()){
      const [x,y]=s.layout.positions[key],[w,h]=s.layout.sizes[key];
      map.draw("rect",{x:x+4,y:y+4,width:w-8,height:h-8,rx:8,fill:i===0?"#c9f3de":"#304c68",stroke:"#99c0c8"});
      map.draw("text",{x:x+16,y:y+h/2+6,fill:i===0?"#13352d":"white","font-size":18},(i+1)+" · "+key);
    }
    return map;
  }
  const dispatch={
    id:"dispatch",label:"Dispatch",title:"The Dispatch Desk",
    stages:["Launch","Arrange","Command","Work"],
    controls(s,{title,hint,field,act}){
      if(s.step===0){
        title("Open a shift desk");
        hint("Choose the lead session for a simulated handover. Three supporting sessions are already open.");
        const lead=field("Lead session",choose(["plan","explore","store"]));
        act("Start session",async call=>{
          const {session_state}=await call("launch","start",{application_id:lead.value,
            lifecycle_action:{assess:"open",compare:"open",recall:"open"}});
          return {sessions:session_state,message:Object.keys(session_state).find(k=>session_state[k]==="active")+" is active"};
        });
      }else if(s.step===1){
        title("Lay out the reports");
        hint("The active session leads. The remaining panels are read down each column, from left to right.");
        const columns=field("Desk columns",choose([2,1]));
        act("Tile sessions",async call=>{
          const surfaces=Object.fromEntries(Object.keys(s.sessions).map(k=>[k,[0,0,100,40]]));
          const layout=await call("arrange","tile",{bounds:[420,216],surfaces,layout_rules:{columns:+columns.value}});
          const pos=layout.positions;
          const order=Object.keys(pos).sort((a,b)=>Number(s.sessions[b]==="active")-Number(s.sessions[a]==="active")||
            pos[a][0]-pos[b][0]||pos[a][1]-pos[b][1]);
          return {layout,order,message:order.join(" → ")};
        });
      }else if(s.step===2){
        title("Collect the notes");
        hint("Run a batch of document commands in the numbered order. Each panel contributes a shift note.");
        const prefix=field("Note label",choose(["Update","Action","Watch"]));
        act("Run batch",async call=>{
          const args=s.order.map(key=>({document:prefix.value+" · "+key+" — ",instructions:{append:notes[key]}}));
          const {result}=await call("command","automate",{tool_id:"work",operation:"write",arguments:args});
          const snippets=result.map(r=>r.revised_document);
          return {snippets,message:snippets.join("\n")};
        });
      }else{
        title("Prepare the handover");
        const headline=field("Bulletin title",input("Morning watch"));
        act("Produce bulletin",async call=>{
          const {revised_document,diagnostics}=await call("work","produce",{document:s.snippets.join("\n"),instructions:{title:headline.value.trim()}});
          return {bulletin:revised_document,message:headline.value.trim()+" · "+diagnostics.words+" words, ready to hand over."};
        });
      }
    },
    board(s){
      const rows=heading("Shift handover",s.bulletin?"Final bulletin":s.snippets?"Collected notes":"Session desk");
      if(s.bulletin||s.snippets)return [...rows,note(s.bulletin||s.snippets.join("\n"))];
      if(s.layout)return [...rows,dispatchMap(s)];
      return [...rows,...Object.entries(s.sessions||{assess:"open",compare:"open",recall:"open"}).map(([k,v])=>pair(k,v))];
    }
  };

  const stations=[
    {site:"Ridge",channel:"Blue"}, {site:"Quay",channel:"Blue"}, {site:"Grove",channel:"Gold"}
  ];
  const signal={
    id:"signal",label:"Signal",title:"The Missing Signal",
    stages:["Connect","Relate","Verify","Infer"],
    controls(s,{title,hint,field,act}){
      if(s.step===0){
        title("Rebuild the radio log");
        hint("Join a watch log to the station register by station name. Look for a report of the missing research vessel.");
        const shift=field("Watch",choose(["Dawn","Dusk"]));
        act("Join transmissions",async call=>{
          const origin=shift.value==="Dawn"?"Quay":"Grove";
          const logs=stations.map(({site})=>({sender:site,message:site===origin?"Vessel sighted":"No sighting"}));
          const {combined_records}=await call("connect","join",{datasets:[stations,logs],
            field_mapping:{left:"site",right:"sender"}});
          return {records:combined_records,message:shift.value+" · "+combined_records.length+" transmissions matched"};
        });
      }else if(s.step===1){
        title("Tune the receiver");
        hint("Find the stations sharing the receiver’s channel.");
        const channel=field("Channel",choose([...new Set(s.records.map(r=>r.left.channel))]));
        act("Find stations",async call=>{
          const entities=Object.fromEntries(s.records.map(r=>[r.id,[r.left.channel]]));
          entities.Receiver=[channel.value];
          const {relationships}=await call("relate","associate",{entities});
          const sources=relationships.filter(r=>r.pair.includes("Receiver")).map(r=>r.pair.find(id=>id!=="Receiver"));
          return {sources,message:channel.value+" channel · "+sources.join(", ")};
        });
      }else if(s.step===2){
        title("Check the exact phrase");
        hint("Only the tuned stations count. A matching log entry documents a report, not a confirmed sighting.");
        const phrase=field("Reported phrase",input("Vessel sighted"));
        act("Verify report",async call=>{
          const evidence=Object.fromEntries(s.sources.map(id=>[id,s.records.find(r=>r.id===id).right.message]));
          const claim=phrase.value.trim();
          const verified=await call("verify","prove",{claim,evidence});
          return {claim,verified,message:verified.citations.length?"Exact quote from "+verified.citations.join(", "):"No exact match"};
        });
      }else{
        title("Flag a lead");
        hint("A lead requires the exact phrase “Vessel sighted” in the tuned log. The stricter rule also requires a named station.");
        const required=field("Required source",choose(["Any station",...stations.map(r=>r.site)]));
        act("Apply rule",async call=>{
          const premises=[s.verified.verdict,"phrase="+s.claim,...s.verified.citations.map(id=>"source="+id)];
          const needs=["exact_statement","phrase=Vessel sighted"];
          if(required.value!=="Any station")needs.push("source="+required.value);
          const inference=await call("infer","conclude",{premises,inference_rules:{if_all:{lead:needs},goal:"lead"}});
          return {inference,message:inference.conclusions.established?"Lead flagged for follow-up.":"Insufficient evidence for this rule."};
        });
      }
    },
    board(s){
      const rows=heading("Radio room",s.inference?s.inference.conclusions.established?"Lead found":"No lead":"Listening posts");
      if(!s.records)return [...rows,...stations.map(r=>pair(r.site,r.channel))];
      for(const r of s.records){
        const tuned=!s.sources||s.sources.includes(r.id);
        const cited=s.verified?.citations.includes(r.id);
        rows.push(pair((cited?"✓ ":"")+r.id+" · "+r.left.channel,tuned?r.right.message:"Off channel"));
      }
      if(s.verified)rows.push(note(s.claim+" · "+s.verified.verdict.replaceAll("_"," ")));
      return rows;
    }
  };

  const glossary={port:"left side of a vessel facing forward",starboard:"right side of a vessel facing forward",stern:"rear of a vessel"};
  const apprentice={
    id:"apprentice",label:"Apprentice",title:"The Navigator’s Apprentice",
    stages:["Recall","Define","Think","Learn","Speak"],
    controls(s,{title,hint,field,act}){
      if(s.step===0){
        title("Search the seamanship notes");
        hint("Use a clue to retrieve one entry. Study the term before the recall exercise.");
        const cue=field("Clue",choose(["right","left","rear"]));
        act("Retrieve entry",async call=>{
          const recall=await call("recall","remember",{cue:cue.value,collection:glossary});
          return {recall,message:recall.references[0]+" · "+recall.matches[0]};
        });
      }else if(s.step===1){
        title("Make a study card");
        const example=field("Example sentence",input("Check the "+s.recall.references[0]+" light."));
        act("Define term",async call=>{
          const {definition}=await call("define","specify",{term:s.recall.references[0],
            context:{scope:"seamanship",meaning:s.recall.matches[0]},examples:[example.value.trim()]});
          return {definition,message:definition.term+" · "+definition.examples[0]};
        });
      }else if(s.step===2){
        title("Find the term in context");
        hint("Think looks for glossary terms in the sentence. The matching definition becomes your question.");
        const sentence=field("Sentence",input(s.definition.examples[0]));
        act("Build question",async call=>{
          const d=s.definition;
          const {interpretations:[card]}=await call("think","understand",{question:sentence.value.trim(),context:{
            terms:{[d.term]:d.meaning},evidence:d.examples}});
          if(!Object.keys(card.definitions).length)throw Error("Include the term “"+d.term+"” in your sentence.");
          return {card,message:card.question};
        });
      }else if(s.step===3){
        title("Name the term");
        const answer=field("Your answer",input());
        act("Check recall",async call=>{
          const [[term,meaning]]=Object.entries(s.card.definitions);
          const lesson=await call("learn","apply",{criteria:{prompt:"Which term means "+meaning+"?",answer:term},
            attempt:{response:answer.value.trim(),date:new Date().toISOString().slice(0,10)}});
          return {lesson,message:(lesson.feedback.correct?"Correct":"Try again")+" · review "+lesson.next_review.due};
        });
      }else{
        title("Draft a study update");
        hint("Turn your result and review date into a local note. Nothing will be sent.");
        const audience=field("For",choose(["Future me","Study partner","Instructor"]));
        act("Draft update",async call=>{
          const {feedback,next_review}=s.lesson;
          const {message}=await call("speak","tell",{intent:"Seamanship practice",audience:audience.value,
            context:[s.definition.term+" — "+s.definition.meaning,feedback.correct?"Recalled correctly.":"Practise again.",
              "Next review · "+next_review.due]});
          return {draft:message,message:"Draft prepared for "+audience.value+". No message was sent."};
        });
      }
    },
    board(s){
      const rows=heading("Seamanship",s.draft?"Study update":s.step===3?"Which term means…":"Training deck");
      if(s.draft)return [...rows,note(s.draft)];
      if(s.step===3)return [...rows,big(Object.values(s.card.definitions)[0]+"?")];
      if(s.lesson)return [...rows,big(s.lesson.feedback.correct?"Correct":"Keep practising"),pair("Answer",s.definition.term),note("Next review · "+s.lesson.next_review.due)];
      if(s.recall)return [...rows,big(s.recall.references[0]),note(s.recall.matches[0]),note(s.definition?.examples[0]||"")];
      return [...rows,...Object.entries(glossary).map(([term,meaning])=>pair(term,meaning))];
    }
  };
  return [supply,dispatch,signal,apprentice];
})();
