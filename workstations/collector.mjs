// One-shot synthetic-lab producer. Run separately from the web service.
import {execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {renameSync,writeFileSync,unlinkSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const name='cw-desktop-1'
const format='{{.Name}}|{{.Config.Image}}|{{.State.Status}}|{{.State.Paused}}'
function pod(args){
  return execFileSync('/usr/bin/podman',['--remote=false',...args],{
    encoding:'utf8',timeout:1500,maxBuffer:4096,stdio:['ignore','pipe','pipe']
  }).trim()
}
export function collect(run=pod,at=Date.now()){
  const result=state=>({tenant:'demo',slot:1,state,at})
  try{
    if(run(['info','--format','{{.Host.Security.Rootless}}'])!=='true')return result('unknown')
    try {run(['container','exists',name])}
    catch(e){return result(e.status===1&&!e.signal&&!e.code?'absent':'unknown')}
    const fields=run(['container','inspect','--format',format,name]).split('|')
    const [label,image,state,paused]=fields
    if(fields.length!==4||![name,'/'+name].includes(label)||image!=='localhost/commonworks-desktop:dev')
      return result('unknown')
    if(paused==='true'&&['running','paused'].includes(state))return result('paused')
    if(paused==='false'&&['running','exited'].includes(state))return result(state)
  }catch{}
  return result('unknown')
}
export function publish(path,row){
  const tmp=path+'.'+randomUUID()
  const {tenant,slot,state,at}=row
  writeFileSync(tmp,JSON.stringify({tenant,slot,state,at}),{flag:'wx',mode:0o640})
  try{renameSync(tmp,path)}catch(e){unlinkSync(tmp);throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.platform!=='linux'||process.getuid()===0||process.argv.length!==3)
    throw Error('Use a dedicated non-root Linux lab account and a snapshot path')
  const row=collect()
  publish(process.argv[2],row)
  if(row.state==='unknown')process.exitCode=1
}
