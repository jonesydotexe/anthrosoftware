import {contextScore,compatible} from './context.mjs';
// Deterministic lexical suggestions; no inferred grammar or mutation.
export function createComplete(rose, {pointers=[]}={}) {
  const links=new Map();
  for(const {from,to} of pointers){
    if(!rose.byId(from)||!rose.byId(to)) throw Error('Unknown pointer endpoint');
    if(!links.has(from)) links.set(from,new Set());
    links.get(from).add(to);
  }
  function suggest({prefix='',context=[],text='',unrestricted=false,stage=1024,sector=null,limit=8}={}) {
    if(!Number.isInteger(limit)||limit<0) throw Error('Invalid limit');
    if(!Number.isFinite(stage)||stage<1) throw Error('Invalid stage');
    const last=context.at(-1);
    const previous=typeof last==='string'?rose.byId(last):null;
    const related=links.get(previous?.canonical_id??previous?.extension_id)??new Set();
    return rose.search(prefix,{stage,limit:rose.size}).filter(entry=>unrestricted||compatible(text,entry.word)).map(entry=>{
      const id=entry.canonical_id??entry.extension_id??null;
      const pointer=related.has(id);
      const sectorMatch=Boolean(sector&&(entry.primary_sector===sector||entry.sector_memberships?.includes(sector)));
      return {entry,pointer,sectorMatch,context:contextScore(text,entry.word)};
    }).sort((a,b)=>Number(b.pointer)-Number(a.pointer)||b.context.score-a.context.score||Number(b.sectorMatch)-Number(a.sectorMatch)||a.entry.rank-b.entry.rank).slice(0,limit).map(({entry,pointer,sectorMatch,context})=>Object.freeze({word:entry.word,id:entry.canonical_id??entry.extension_id??null,rank:entry.rank,stage:entry.stage,reasons:Object.freeze([...(pointer?['explicit pointer']:[]),...(sectorMatch?['sector match']:[]),...(context.reason?[context.reason]:[]),'acquisition rank'])}));
  }
  return Object.freeze({suggest});
}
