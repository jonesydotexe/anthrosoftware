import {fileReader} from './snapshot-file.mjs'
// Node 24, single operator, synthetic telemetry only.
import {createServer} from 'node:https'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {snapshot} from './telemetry-policy.mjs'

const token=()=>randomBytes(32).toString('hex')
const cookie='__Host-cw='
const ttl=900000
export const page=`<!doctype html><html lang=en><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>CommonWorks · Observer</title>
<style>body{font:16px system-ui;background:#f5f5f5;color:#202020;margin:8vh auto;width:min(90%,36rem)}
main{background:white;border:1px solid #ddd;padding:2rem;border-radius:14px}
input,button{font:inherit;max-width:100%;box-sizing:border-box;padding:.6rem;border:1px solid #666;border-radius:6px}
button{background:#244ce2;color:white;cursor:pointer}small{color:#595959}h1{font-size:1.5rem}</style>
<main><small>CommonWorks · Synthetic data · Read only</small><h1>Workstation observer</h1>
<form hidden><label>Operator key<br><input type=password required autocomplete=off></label>
<button>Sign in</button></form><p role=status>Checking session…</p><button hidden id=out>Sign out</button></main>
<script src="/observer.js"></script></html>`
export function client(){
  const form=document.querySelector('form'),field=form.querySelector('input')
  const status=document.querySelector('p'),out=document.querySelector('#out')
  let generation=0,next,stale,failures=0
  function clear(){
    clearTimeout(next);clearTimeout(stale);generation++
    status.textContent='Unknown'
  }
  function signedOut(message){
    clear();form.hidden=false;out.hidden=true;status.textContent=message
  }
  async function poll(){
    const current=generation,start=performance.now()
    try{
      const r=await fetch('/snapshot',{signal:AbortSignal.timeout(4000)})
      if(current!==generation)return
      if([401,403].includes(r.status))return signedOut('Session unavailable. Sign in again.')
      if(!r.ok)throw Error()
      const data=await r.json()
      if(current!==generation)return
      const ms=Number(r.headers.get('X-Remaining-Ms'))-(performance.now()-start)
      clearTimeout(stale);failures=0
      form.hidden=true;out.hidden=false
      status.textContent='Unknown'
      if(ms>0){
        status.textContent='WS-0'+data.slot+' · '+data.state+' · '+new Date(data.at).toLocaleTimeString()
        stale=setTimeout(()=>{status.textContent='Unknown'},ms)
      }
    }catch{
      if(current!==generation)return
      status.textContent='Unknown · retrying';failures=Math.min(3,failures+1)
    }
    next=setTimeout(poll,5000*2**failures)
  }
  form.onsubmit=async e=>{
    e.preventDefault();clear()
    const key=field.value;field.value='';form.hidden=true
    try{
      const r=await fetch('/session',{method:'POST',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(5000)})
      if(!r.ok)throw Error()
      out.hidden=false;poll()
    }catch{signedOut('Sign-in failed. Check the operator key and connection.')}
  }
  out.onclick=async()=>{
    clear();out.disabled=true
    try{
      const r=await fetch('/logout',{method:'POST',signal:AbortSignal.timeout(5000)})
      if(!r.ok)throw Error()
      signedOut('Signed out')
    }catch{status.textContent='Sign-out unconfirmed. Retry.'}
    finally{out.disabled=false}
  }
  window.addEventListener('pagehide',clear)
  window.addEventListener('pageshow',()=>{clear();poll()})
}
export function observer(tls,key,{clock=Date.now,sourceFile,read=at=>({tenant:'demo',slot:1,state:'running',at})}={}){
  if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid operator key')
  let session=null
  if(sourceFile)read=fileReader(sourceFile)
  const view=sourceFile?page.replace('Synthetic data','Lab file · WS-01'):page
  const server=createServer(tls,(req,res)=>{
    const host='127.0.0.1:'+server.address().port,origin='https://'+host
    const h=req.headers
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")
    function reply(code,body='',type='text/plain'){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'})
      res.end(body)
    }
    if(h.host!==host||(h.origin!==undefined&&h.origin!==origin)||
      (req.method==='POST'&&h.origin!==origin)||h['sec-fetch-site']==='cross-site')return reply(403)
    const route=req.method+' '+req.url
    if(route==='GET /')return reply(200,view,'text/html')
    if(route==='GET /observer.js')return reply(200,'('+client.toString()+')()','text/javascript')
    const now=clock()
    if(route==='POST /session'){
      const given=Buffer.from(h.authorization??''),expected=Buffer.from('Bearer '+key)
      if(given.length!==expected.length||!timingSafeEqual(given,expected))return reply(401)
      session={id:token(),grant:{subject:'pilot',role:'observer',slot:1,tenant:'demo',active:true,expires:now+ttl}}
      res.setHeader('Set-Cookie',cookie+session.id+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=900')
      return reply(204)
    }
    if(route!=='GET /snapshot'&&route!=='POST /logout')return reply(404)
    if(!session||session.grant.expires<=now||!(h.cookie??'').split(/; */).includes(cookie+session.id))return reply(401)
    if(route==='POST /logout'){
      session=null
      res.setHeader('Set-Cookie',cookie+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0')
      return reply(204)
    }
    try{
      const sample=read(now),at=clock()
      const data=snapshot(session.grant,sample,at)
      res.setHeader('X-Remaining-Ms',String(data.at?Math.min(data.at+15000,session.grant.expires)-at:0))
      return reply(200,JSON.stringify(data),'application/json')
    }catch{return reply(403)}
  })
  server.maxConnections=16
  server.requestTimeout=10000
  server.headersTimeout=5000
  return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.stderr.isTTY)throw Error('Private terminal required')
  if(![4,5].includes(process.argv.length))throw Error('Expected certificate, key and optional snapshot path')
  const secret=token()
  const server=observer({cert:readFileSync(process.argv[2]),key:readFileSync(process.argv[3])},secret,{sourceFile:process.argv[4]})
  server.listen(8443,'127.0.0.1',()=>console.error('https://127.0.0.1:8443/  Operator key: '+secret))
}
