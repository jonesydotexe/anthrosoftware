export function createRose(dataset) {
  const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
  const data = freeze(JSON.parse(JSON.stringify(dataset)));
  const entries = data.entries;
  const ranks = new Map(entries.map(e => [e.rank,e]));
  const ids = new Map();
  for (const e of entries) for (const id of [e.canonical_id,e.extension_id]) if(id) { if(ids.has(id)) throw Error('Duplicate lexical ID: '+id); ids.set(id,e); }
  if(ranks.size!==entries.length) throw Error('Duplicate rank');
  const normal = s => String(s).trim().toLowerCase();
  return Object.freeze({
    size: entries.length,
    byRank: rank => ranks.get(rank) ?? null,
    byId: id => ids.get(id) ?? null,
    lookup: word => entries.filter(e=>normal(e.word)===normal(word)),
    search: (prefix='', {stage=Infinity,sector=null,limit=32}={}) => entries.filter(e=>normal(e.word).startsWith(normal(prefix)) && e.stage<=stage && (!sector || e.primary_sector===sector || e.sector_memberships?.includes(sector))).sort((a,b)=>a.rank-b.rank).slice(0,Math.max(0,limit)),
    acquisition: stage => entries.filter(e=>e.stage<=stage).sort((a,b)=>a.rank-b.rank),
    operators: data.operator_registry,
    provenance: data.reconciliation
  });
}
export async function loadRose(url=new URL('./vocabulary.json',import.meta.url)) {
  const response=await fetch(url); if(!response.ok) throw Error('Vocabulary unavailable'); return createRose(await response.json());
}
