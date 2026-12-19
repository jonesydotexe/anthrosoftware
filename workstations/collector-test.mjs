import {collect,publish} from './collector.mjs'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {observer} from './observer.mjs'
import {request} from 'node:https'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const cert=readFileSync(process.argv[2]),key=readFileSync(process.argv[3])
const secret=randomBytes(32).toString('hex')
const dir=mkdtempSync(join(tmpdir(),'observer-'))
const path=join(dir,'sample.json')
const now=100000
const server=observer({cert,key},secret,{clock:()=>now,sourceFile:path})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const port=server.address().port,origin='https://127.0.0.1:'+port
let cookie=''
function call(path,method='GET',headers={}){
  return new Promise((resolve,reject)=>{
    request(origin+path,{method,ca:cert,agent:false,headers:{origin,cookie,...headers}},r=>{
      let body=''
      r.on('data',b=>body+=b)
      r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body}))
    }).on('error',reject).end()
  })
}
async function login(){
  const r=await call('/session','POST',{authorization:'Bearer '+secret})
  assert.equal(r.status,204)
  const raw=r.headers['set-cookie'][0]
  assert.match(raw,/HttpOnly; Secure; SameSite=Strict/)
  cookie=raw.split(';')[0]
}

try{
  assert.match((await call('/')).body,/Lab file/)
  assert.equal((await call('/snapshot')).status,401)
  await login()
  async function expect(state){
    const r=await call('/snapshot')
    assert.equal(r.status,200)
    assert.deepEqual(JSON.parse(r.body),state==='unknown'?{slot:1,state}:{slot:1,state,at:now})
  }
  await expect('unknown')
  const base='cw-desktop-1|localhost/commonworks-desktop:dev|'
  for(const [raw,state] of [
    [base+'running|false','running'],[base+'exited|false','exited'],
    [base+'running|true','paused'],[base+'paused|true','paused'],
    [base+'paused|false','unknown'],[base+'running|false|private','unknown'],
    [base.replace('desktop-1','desktop-2')+'running|false','unknown'],
    [base.replace(':dev',':other')+'running|false','unknown'],
    ['malformed','unknown'],[1,'absent'],[125,'unknown'],['timeout','unknown']
  ]){
    const commands=[]
    const row=collect(args=>{
      commands.push(args.slice(0,2).join(' '))
      if(args[0]==='info')return 'true'
      if(args[1]==='exists'){
        if(typeof raw==='number')throw Object.assign(Error('private'),{status:raw})
        return ''
      }
      if(raw==='timeout')throw Error('private')
      return raw
    },now)
    assert.deepEqual(commands,typeof raw==='number'?['info --format','container exists']:['info --format','container exists','container inspect'])
    publish(path,{...row,secret:'private'})
    assert.ok(!readFileSync(path,'utf8').includes('private'))
    await expect(state)
  }
  assert.equal(collect(()=> 'false',now).state,'unknown')
  const sample={slot:1,tenant:'demo',state:'running',at:now}
  for(const patch of [{tenant:'other'},{slot:2}]){
    publish(path,{...sample,...patch})
    const r=await call('/snapshot')
    assert.equal(r.status,403);assert.equal(r.body,'')
  }
  for(const at of [now-15000,now+1]){
    publish(path,{...sample,at});await expect('unknown')
  }
  for(const bad of ['{','x'.repeat(513),JSON.stringify({...sample,secret:'private'})]){
    writeFileSync(path,bad);await expect('unknown')
  }
  publish(path,sample);await expect('running')
  assert.equal((await call('/logout','POST')).status,204)
  assert.equal((await call('/snapshot')).status,401)
  console.log('PASS fixture collector through file and HTTPS, state mapping, scope, failure and recovery')
}finally{
  server.close()
  try{unlinkSync(path)}catch(e){if(e.code!=='ENOENT')throw e}
  rmdirSync(dir)
}
