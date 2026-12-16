import {writeFile} from 'node:fs/promises';
const headers={Accept:'application/vnd.github+json',...(process.env.GITHUB_TOKEN?{Authorization:'Bearer '+process.env.GITHUB_TOKEN}:{})};
async function get(repo,path){const r=await fetch('https://api.github.com/repos/jonesydotexe/'+repo+'/'+path,{headers,signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(repo+' '+path+' '+r.status);return r.json()}
const records=[];
for(const repo of ['mythosoftware','nlhe-poker']){
const [tree,runs,releases]=await Promise.all([get(repo,'git/trees/main?recursive=1'),get(repo,'actions/runs?per_page=100'),get(repo,'releases?per_page=100')]);
if(tree.truncated)throw Error('Incomplete tree');
const files=tree.tree.filter(x=>x.type==='blob');
records.push({repo,sourceBranch:'main',sourceBytes:files.filter(x=>/\.(js|mjs|css|html|py|ts)$/.test(x.path)).reduce((n,x)=>n+x.size,0),testScripts:files.filter(x=>/^tests\/.*\.(js|mjs|py|ts)$/.test(x.path)||/^scripts\/(browser|validate)-.*\.mjs$/.test(x.path)).length,successfulRuns:runs.workflow_runs.filter(x=>x.conclusion==='success').length,successfulPagesRuns:runs.workflow_runs.filter(x=>x.conclusion==='success'&&x.name==='pages build and deployment').length,publishedReleases:releases.filter(x=>!x.draft).length,scope:'First 100 workflow runs and releases; source tree on main; test scripts not test cases',reference:'https://github.com/jonesydotexe/'+repo});
}
await writeFile('portfolio/metrics.json',JSON.stringify({generatedAt:new Date().toISOString(),records},null,2)+'\n');
