import {readFile,writeFile} from 'node:fs/promises';
const path='portfolio/changelog.json';
const previous=JSON.parse(await readFile(path,'utf8'));
const input=process.argv[2];
if (!input) {
  console.log('Using the checked-in changelog. Pass a local changelog.json to refresh.');
  process.exit(0);
}
const source=JSON.parse(await readFile(input,'utf8'));
if(!Array.isArray(source)||!source.length)throw Error('Invalid source changelog');
const imported=source.map(x=>{if(typeof x.version!=='string'||!x.version.trim()||!Array.isArray(x.changes)||![...x.changes,x.title??''].every(v=>typeof v==='string')||![x.validation??[],x.limitations??[]].every(a=>Array.isArray(a)&&a.every(v=>typeof v==='string')))throw Error('Invalid source entry');return {project:'nlhe.poker',version:x.version,date:null,category:null,summary:[x.title,...x.changes].filter(Boolean).join('; '),validation:x.validation||[],limitations:x.limitations||[],reference:null,validationStatus:'project-reported'}});
await writeFile(path,JSON.stringify([...previous.filter(x=>x.project!=='nlhe.poker'),...imported],null,2)+'\n');
console.log('Imported '+imported.length+' project-reported entries');
