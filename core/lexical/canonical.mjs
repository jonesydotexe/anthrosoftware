import {createRose} from './index.mjs';

// Accept a Think index, so candidate-only IDs and records remain separately accessible.
export function createCanonical(registry, source, candidate = null) {
  const seen = new Set();
  if (registry.length !== 512) throw Error('Incomplete U512 registry');
  const entries = registry.map(([id, word, stage, sector, visual, svg], index) => {
    const rank = index + 1;
    const original = candidate?.byId(id);
    if (id !== 'RV-' + String(rank).padStart(3, '0') ||
        stage !== 2 ** Math.ceil(Math.log2(rank)) || !word || seen.has(word) ||
        candidate && (original?.canonical_id !== id || original.word !== word)) {
      throw Error('Canonical mismatch at ' + id);
    }
    seen.add(word);
    return {
      canonical_id: id, word, rank, stage, primary_sector: sector,
      sector_memberships: [sector], visual_class: visual, svg_present: svg,
      ...(candidate ? {candidate_rank: original.rank, candidate_stage: original.stage} : {})
    };
  });
  return createRose({
    entries, operator_registry: [],
    reconciliation: {source, key: 'canonical_id', version: 1}
  });
}
