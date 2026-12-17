import {observer} from './observer.mjs'
import {request} from 'node:https'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const cert=readFileSync(process.argv[2]),key=readFileSync(process.argv[3])
const secret=randomBytes(32).toString('hex')
let now=100000,patch={}
const server=observer({cert,key},secret,{clock:()=>now,read:at=>({slot:1,tenant:'demo',state:'running',at,id:'private',...patch})})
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
  const view=await call('/')
  assert.match(view.body,/Synthetic data/)
  assert.match(view.body,/Filter telemetry/)
  assert.match(view.body,/Snow Grey/)
  assert.doesNotMatch(view.body,/onclick=|Pause all|Assign task|Take control|<script>/)
  assert.match(view.headers['content-security-policy'],/frame-ancestors 'none'/)
  assert.doesNotMatch(view.body,/WS-02|WS-03|WS-04/)
  new Function((await call('/observer.js')).body)
  assert.equal((await call('/snapshot')).status,401)
  assert.equal((await call('/session','POST')).status,401)
  await login()
  const old=cookie
  await login()
  assert.notEqual(old,cookie)
  assert.equal((await call('/snapshot','GET',{cookie:old})).status,401)
  const good=await call('/snapshot')
  assert.deepEqual(JSON.parse(good.body),{slot:1,state:'running',at:now})
  assert.equal(good.headers['cache-control'],'no-store')
  assert.equal(good.headers['x-remaining-ms'],'15000')
  for(const headers of [{origin:'https://example.org'},{host:'127.0.0.1:1'}])
    assert.equal((await call('/snapshot','GET',headers)).status,403)
  for(const path of ['/snapshot','/stop','/control','/start'])
    assert.equal((await call(path,'POST')).status,404)
  for(patch of [{slot:2},{tenant:'other'}]){
    const denied=await call('/snapshot')
    assert.equal(denied.status,403);assert.equal(denied.body,'')
  }
  patch={at:now-15000}
  assert.deepEqual(JSON.parse((await call('/snapshot')).body),{slot:1,state:'unknown'})
  patch={}
  assert.equal((await call('/logout','POST',{origin:''})).status,403)
  assert.equal((await call('/logout','POST')).status,204)
  assert.equal((await call('/snapshot')).status,401)
  await login();now+=900000
  assert.equal((await call('/snapshot')).status,401)
  console.log('PASS HTTPS, rotation, logout, expiry, scope, origin, host, read-only routes and stale data')
}finally{server.close()}
