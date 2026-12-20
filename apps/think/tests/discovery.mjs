import assert from 'node:assert/strict';
import {catalogue,tags} from '../discovery.mjs';
const make=(id,text,...links)=>({id:'z-'+id,text,links:links.map(x=>'z-'+x)});
const rows=[
 make('a','Café maps\nRead River flow. #Earth #places','b'),
 make('b','Geology\n#earth','c'),
 make('c','Mountain\n#places'),
 make('d','River flow\n#EARTH'),
 make('e','Review\nSee CAFÉ MAPS!'),
 make('f','Review two\nDecafé mapsmith'),
 make('g','Café tables\n#earth #places'),
 make('h','Other maps','c')
];
const original=structuredClone(rows),db=catalogue(rows);
const ids=(q,mode='all',depth=2,tag='')=>db.search(q,{source:'z-a',mode,depth,tag}).map(r=>r.id);
assert.deepEqual(tags('C# https://a/#hash #A #a (#foo-bar) #中文 #naïve'),['a','foo-bar','中文','naïve']);
assert.equal(ids('cafe maps')[0],'z-a');
assert.equal(ids('cmps')[0],'z-a');
assert.deepEqual(ids('geoloyg'),['z-b']);
assert.deepEqual(ids('geolgy'),['z-b']);
assert.deepEqual(ids('geolagy'),['z-b']);
assert.deepEqual(ids('#earth #PLACES'),['z-a','z-g']);
assert.deepEqual(ids('','orphans',2,'EARTH'),['z-g','z-d']);
assert.deepEqual(ids('','mentions'),['z-e','z-d']);
assert(ids('','related').includes('z-c'));
assert.deepEqual(ids('','near',1),['z-b']);
assert.deepEqual(ids('','near',2),['z-b','z-c']);
assert.deepEqual(ids('','near',3),['z-b','z-c','z-h']);
assert.deepEqual(ids('','near',3,'places'),['z-c']);
assert.deepEqual(ids('nonexistent'),[]);
assert.deepEqual(rows,original);
rows[2].links.push('z-a');
assert.equal(catalogue(rows).search('',{source:'z-a',mode:'near',depth:3}).length,3);
rows[0].links.push('z-d');
assert.deepEqual(catalogue(rows).search('',{source:'z-a',mode:'mentions'}).map(r=>r.id),['z-e']);
assert.deepEqual(catalogue([]).search(''),[]);
console.log('PASS discovery, Unicode tags, fuzzy ranking, mentions, cycles, filtering and read-only search');
const tie=catalogue([make('a','Renamed'),make('b','Beta\nRenamed #study')]);
assert.deepEqual(tie.search('renmaed').map(n=>n.id),['z-a','z-b']);
console.log('PASS fuzzy title precedes fuzzy body reference');
