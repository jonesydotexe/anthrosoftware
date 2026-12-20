import {indexNotes,noteName} from './notes.mjs';

const lower=s=>s.normalize('NFC').toLowerCase();
const fold=s=>lower(s).normalize('NFD').replace(/\p{M}/gu,'');
const words=s=>fold(s).match(/[\p{L}\p{N}]+/gu)??[];
export function tags(text){
 const found=lower(text).matchAll(/(?:^|[\s([{,;])#([\p{L}\p{N}_][\p{L}\p{M}\p{N}_-]*)/gu);
 return [...new Set(Array.from(found,m=>m[1]))];
}
// Accept a substitution, insertion, deletion or adjacent transposition.
function close(a,b){
 if(a.length<3||Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||
  (a[i]===b[i+1]&&b[i]===a[i+1]&&a.slice(i+2)===b.slice(i+2));
}
function match(term,row){
 if(row.title===term||row.id===term)return 100;
 if(row.title.startsWith(term))return 70;
 if(row.title.includes(term))return 50;
 if(row.body.includes(term)||row.id.includes(term))return 30;
 if(row.titleTokens.some(word=>close(term,word)))return 25;
 if(row.tokens.some(word=>close(term,word)))return 20;
 let at=0;
 for(const ch of term){
  at=row.title.indexOf(ch,at);
  if(at<0)return 0;
  at+=ch.length;
 }
 return 10;
}
export function catalogue(notes){
 const {backlinks,orphans}=indexNotes(notes);
 const rows=new Map(notes.map(note=>{
  const name=noteName(note),tokens=words(note.text);
  return [note.id,{id:note.id,name,title:fold(name),titleTokens:words(name),body:fold(note.text),tokens,
   tags:tags(note.text),terms:new Set(tokens.filter(w=>w.length>=4)),
   neighbours:new Set([...note.links,...backlinks.get(note.id)])}];
 }));
 const isolated=new Set(orphans.map(n=>n.id));
 function search(query='',options={}){
  const parts=query.trim().split(/\s+/).filter(Boolean);
  const wanted=parts.filter(t=>t.startsWith('#')).map(t=>lower(t.slice(1)));
  if(options.tag)wanted.push(lower(options.tag));
  const terms=parts.filter(t=>!t.startsWith('#')).map(fold);
  const source=rows.get(options.source);
  const mode=options.mode??'all';
  const distances=new Map();
  if(source&&mode==='near'){
   distances.set(source.id,0);
   // Map iteration visits newly appended entries in breadth-first order.
   for(const [id,d] of distances){
    if(d>=(options.depth??2))continue;
    for(const next of rows.get(id).neighbours)if(!distances.has(next))distances.set(next,d+1);
   }
  }
  const results=[];
  for(const r of rows.values()){
   if(!wanted.every(t=>r.tags.includes(t)))continue;
   if(mode==='orphans'&&!isolated.has(r.id))continue;
   let score=0,reason='';
   if(['near','related','mentions'].includes(mode)){
    if(!source||source===r)continue;
    if(mode==='near'){
     const d=distances.get(r.id);
     if(!d)continue;
     reason=d===1?'1 hop':d+' hops';score=4-d;
    }else if(mode==='mentions'){
     if(source.neighbours.has(r.id)||!source.tokens.length||!r.tokens.length)continue;
     const contains=(a,b)=>(' '+a.tokens.join(' ')+' ').includes(' '+words(b.name).join(' ')+' ');
     const incoming=contains(r,source),outgoing=contains(source,r);
     if(!incoming&&!outgoing)continue;
     reason=incoming&&outgoing?'Mutual mention':incoming?'Mentions this note':'Mentioned here';
    }else{
     const shared=r.tags.filter(t=>source.tags.includes(t));
     const common=[...r.neighbours].filter(id=>source.neighbours.has(id));
     const terms=[...r.terms].filter(w=>source.terms.has(w)&&!shared.includes(w));
     score=shared.length*5+common.length*3+Math.min(terms.length,5);
     if(!score)continue;
     reason=[...shared.map(t=>'#'+t),...(common.length?[common.length+' shared connections']:[]),...terms.slice(0,3)].join(' · ');
    }
   }
   const scores=terms.map(t=>match(t,r));
   if(scores.includes(0))continue;
   results.push({id:r.id,name:r.name,tags:r.tags,reason,score:scores.reduce((a,b)=>a+b,score)});
  }
  return results.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 }
 return {search,tags:[...new Set([...rows.values()].flatMap(r=>r.tags))].sort()};
}
