// One authoritative outgoing list per note. Reverse links are always derived.
export function indexNotes(rows){
 if(!Array.isArray(rows))throw Error('Invalid notes');
 const byId=new Map(),backlinks=new Map();
 for(const row of rows){
  if(typeof row?.id!=='string'||!/^z-[a-z0-9-]{1,80}$/.test(row.id)||byId.has(row.id)||
     typeof row.text!=='string'||!Array.isArray(row.links)||new Set(row.links).size!==row.links.length)
   throw Error('Invalid note or duplicate identifier');
  byId.set(row.id,row);
  backlinks.set(row.id,[]);
 }
 for(const {id,links} of rows)for(const to of links){
  if(id===to||!byId.has(to))throw Error('Missing or circular self-reference');
  backlinks.get(to).push(id);
 }
 const orphans=rows.filter(n=>!n.links.length&&!backlinks.get(n.id).length);
 return {byId,backlinks,orphans};
}
export function noteName(note){
 return note.text.trim().split(/\r?\n/,1)[0].slice(0,60)||'Untitled note';
}
export function linkNotes(rows,from,to,mutual=false){
 const {byId}=indexNotes(rows);
 if(from===to||!byId.has(from)||!byId.has(to))throw Error('Invalid link endpoints');
 const add=(a,b)=>{if(!byId.get(a).links.includes(b))byId.get(a).links.push(b)};
 add(from,to);
 if(mutual)add(to,from);
}
export function removeNote(data,id){
 data.notes=data.notes.filter(n=>n.id!==id);
 for(const note of data.notes)note.links=note.links.filter(target=>target!==id);
 if(data.layout)delete data.layout[id];
}
export function appendNotes(rows,notes,relations,color){
 const {backlinks}=indexNotes(rows);
 for(const n of rows){
  const links=n.links.map(to=>[to,'Links to']);
  for(const from of backlinks.get(n.id))links.push([from,'Backlink']);
  notes.set(n.id,{id:n.id,anchor:n.id,group:'notes',title:noteName(n),body:n.text,color,links,zettel:n});
  for(const to of n.links)relations.push({from:n.id,to,label:'Links to'});
 }
}
