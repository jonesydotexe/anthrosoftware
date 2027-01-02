import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const paths=['./','app.mjs','storage.mjs','migration.mjs','style.css','notes.mjs','discovery.mjs','offline.mjs',
 'manifest.webmanifest','think-192.png','think-512.png','core/rose/index.mjs',
 'core/rose/rcca.mjs','core/rose/vocabulary.json','core/complete/index.mjs','core/complete/context.mjs'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const assets={};
for(const path of paths)assets[path]=hash(await readFile(new URL(path==='./'?'index.html':path,root)));
const file=new URL('sw.js',root);
const previous=await readFile(file,'utf8');
const template=previous.replace(/^const assets=.*;$/m,'const assets='+JSON.stringify(assets)+';')
 .replace(/^const version=.*;$/m,"const version='BUILD';");
const updated=template.replace("'BUILD'","'"+hash(template)+"'");
if(process.argv.includes('--write'))await writeFile(file,updated);
else assert.equal(previous,updated,'Refresh offline assets with node tests/shell.mjs --write');
console.log('PASS pinned shell',paths.length,'runtime files');
