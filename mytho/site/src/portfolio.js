'use strict';
(async function(){
 const auditRoot=document.getElementById('audit-records'), changeRoot=document.getElementById('change-records');
 const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
 const link=(url,label)=>{const a=el('a',label);if(url&&/^https:\/\//.test(url))a.href=url;return a};
 const add=(root,tag,value)=>{const n=el(tag,value);root.append(n);return n};
 try{
 const [projects,audits,changes]=await Promise.all(['projects','audit','changelog'].map(async name=>{const r=await fetch('portfolio/'+name+'.json');if(!r.ok)throw Error('Portfolio data unavailable');return r.json()}));
 const metricsRoot=el('div');metricsRoot.className='portfolio-metrics';auditRoot.before(metricsRoot);
 try{const response=await fetch('portfolio/metrics.json');if(!response.ok)throw Error('metrics');const m=await response.json();add(metricsRoot,'h2','engineering evidence');add(metricsRoot,'p','Snapshot: '+m.generatedAt+' · source tree on main');for(const x of m.records){const d=add(metricsRoot,'details');add(d,'summary',x.repo);for(const [label,value] of [['Source bytes',x.sourceBytes],['Test scripts (not test cases)',x.testScripts],['Successful workflow runs',x.successfulRuns],['Successful Pages runs',x.successfulPagesRuns],['Published GitHub releases',x.publishedReleases]])add(d,'p',label+': '+(value??'unverified'));add(d,'p',x.scope);d.append(link(x.reference,'source'))}add(metricsRoot,'p','Activity and code volume do not independently establish software quality.')}catch{add(metricsRoot,'p','Metrics unavailable.')}
 const pf=document.getElementById('change-project'),cf=document.getElementById('change-category');
 for(const p of projects){const o=el('option',p.name);o.value=p.id;pf.append(o)}
 for(const p of projects){
 const d=add(auditRoot,'details');add(d,'summary',p.name+' · '+(p.version||'unverified'));add(d,'p',p.status);
 if(p.repository)d.append(link(p.repository,'repository'));if(p.deployment){add(d,'p','Deployment URL; live behaviour unverified');d.append(link(p.deployment,'deployment'))}
 add(d,'p','Stack: '+(p.stack.join(', ')||'unverified'));add(d,'p','Next: '+(p.next||'unverified'));
 const a=audits.find(x=>x.project===p.id);if(!a)continue;add(d,'p','Audit: '+a.date);
 for(const x of a.assessments){const row=add(d,'details');add(row,'summary',x.category+' · '+(x.score===null?'unverified':x.score+'/5'));add(row,'p',x.notes);if(x.evidence)row.append(link(x.evidence,'evidence'))}
 }
 const count=el('p');
 count.setAttribute('role','status');
 // Announce only the count. Rebuilding the list must not read every summary.
 count.setAttribute('aria-live','polite');
 count.setAttribute('aria-atomic','true');
 changeRoot.before(count);
 function render(){changeRoot.replaceChildren();const filtered=changes.filter(x=>(!pf.value||x.project===pf.value)&&(!cf.value||(cf.value==='unknown'?x.category===null:x.category===cf.value)));count.textContent=filtered.length===1?'1 entry':filtered.length+' entries';for(const x of filtered){const d=add(changeRoot,'details');add(d,'summary',x.project+' · '+x.version+' · '+(x.date||'date unverified'));add(d,'p',(x.category||'unclassified')+' · '+x.summary);add(d,'p','Validation: '+(x.validation.join('; ')||'unverified')+' ('+x.validationStatus+')');add(d,'p','Limitations: '+(x.limitations.join('; ')||'not recorded'));if(x.reference)d.append(link(x.reference,'source reference'))}}
 pf.addEventListener('change',render);cf.addEventListener('change',render);render();
 }catch(e){auditRoot.textContent='Portfolio data unavailable.';changeRoot.textContent='Portfolio data unavailable.'}
})();
