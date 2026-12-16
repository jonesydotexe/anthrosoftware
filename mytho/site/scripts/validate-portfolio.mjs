import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const read=async n=>JSON.parse(await readFile('portfolio/'+n+'.json','utf8'));
const [projects,audits,changes]=await Promise.all(['projects','audit','changelog'].map(read));
const ids=new Set(projects.map(p=>p.id));assert.equal(ids.size,projects.length);
const categories=['source control','architecture','build reproducibility','automated testing','continuous integration','continuous delivery','infrastructure as code','authentication and authorisation','dependency security','secret management','data protection','deployment security','operational monitoring','backup and recovery','incident management','accessibility','documentation'];
assert.equal(audits.length,ids.size);assert.equal(new Set(audits.map(a=>a.project)).size,ids.size);
for(const a of audits){assert(ids.has(a.project));assert.match(a.date,/^\d{4}-\d{2}-\d{2}$/);assert.equal(a.assessments.length,categories.length);assert.deepEqual(a.assessments.map(x=>x.category).sort(),[...categories].sort());for(const x of a.assessments){assert(x.score===null||(Number.isInteger(x.score)&&x.score>=0&&x.score<=5));if(x.score!==null)assert.match(x.evidence,/^https:\/\//);assert.equal(typeof x.notes,'string')}}
for(const c of changes){assert(ids.has(c.project));assert.equal(typeof c.version,'string');assert.equal(typeof c.summary,'string');assert(c.date===null||/^\d{4}-\d{2}-\d{2}$/.test(c.date));assert([null,'added','changed','fixed','removed','security','deprecated','infrastructure','documentation'].includes(c.category));for(const k of ['validation','limitations'])assert(Array.isArray(c[k])&&c[k].every(x=>typeof x==='string'));assert.equal(typeof c.validationStatus,'string')}
const html=await readFile('index.html','utf8');const sectionIds=[...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(sectionIds).size,sectionIds.length);for(const x of ['devsecops','changelog']){assert(sectionIds.includes(x));assert(html.includes('href="#'+x+'"'))}
console.log('Portfolio structural checks passed');
