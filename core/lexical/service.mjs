import {createCanonical} from './canonical.mjs';
import {createRose} from './index.mjs';

const token = /^[a-z][a-z0-9_-]*$/;

// One instance per consumer. Extensions have a separate rank space.
export function createLexicalService(rows, source) {
  if (typeof source !== 'string' || !source.trim() || !Array.isArray(rows) || rows.length !== 512)
    throw Error('Expected source and 512 rows');
  const registry = Array.from(rows, row => {
    if (!Array.isArray(row) || row.length !== 6 || typeof row[5] !== 'boolean' ||
        ![0,1,3,4].every(i => typeof row[i] === 'string' && row[i].trim() === row[i] && row[i]))
      throw Error('Invalid registry row');
    return Object.freeze([...row]);
  });
  const roots = createCanonical(registry, source);
  function createLexicon(scope, {candidate = null, extensions = []} = {}) {
    if (!token.test(String(scope)) || typeof scope !== 'string') throw Error('Invalid scope');
    const canonical = candidate ? createCanonical(registry, source, candidate) : roots;
    const entries = extensions.map((record, i) => {
      const {id, word} = record;
      if (typeof id !== 'string' || !token.test(id) ||
          typeof word !== 'string' || !word.trim() || word !== word.trim()) {
        throw Error('Invalid extension');
      }
      return {extension_id: scope + ':' + id, word, rank: i+1, stage: 1, source: record};
    });
    const local = createRose({entries, operator_registry: []});
    function search(prefix='', {stage=512, includeExtensions=false}={}) {
      if (!Number.isInteger(stage) || stage<1 || stage>512 || (stage & (stage-1))) {
        throw Error('Unknown ROSE stage');
      }
      const result = canonical.search(prefix,{stage,limit:512});
      return includeExtensions ? result.concat(local.search(prefix,{limit:local.size})) : result;
    }
    return Object.freeze({scope, canonical, candidate, extensions:local, search});
  }

  const forThink = (candidate, extensions=[]) => createLexicon('think',{candidate,extensions});
  const forCELS = extensions => createLexicon('cels',{extensions});
  const forMytho = extensions => createLexicon('mytho',{extensions});

  function bindMatrix(taxonomy, packs={}) {
    const routes = new Map(), apps = new Map();
    const check = list => {
      if (!Array.isArray(list) || list.length !== 5 || new Set(list).size !== 5)
        throw Error('Invalid matrix dimension');
    };
    check(taxonomy.domains.map(d=>d.name));
    for (const domain of taxonomy.domains) {
      check(domain.categories.map(a=>a.name));
      for (const {name,operations} of domain.categories) {
        check(operations);
        if (apps.has(name)) throw Error('Duplicate application');
        const service = createLexicon(name,{extensions:packs[name]});
        apps.set(name, service);
        for (const op of operations) {
          if (typeof op !== 'string' || !token.test(op)) throw Error('Invalid operation');
          routes.set(name+'.'+op, service);
        }
      }
    }
    for (const key of Object.keys(packs)) if (!apps.has(key)) throw Error('Unknown application');
    return (app,op) => {
      const service = routes.get(app+'.'+op);
      if (!service) throw Error('Unknown route');
      return service;
    };
  }
  return Object.freeze({forThink, forCELS, forMytho, bindMatrix});
}
