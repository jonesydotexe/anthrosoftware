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
export const page="<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\"><title>CommonWorks · Observer</title><style>\n*{box-sizing:border-box}body{margin:0;font:14px/1.5 system-ui,sans-serif;background:#f5f5f5;color:#202125;--p:white;--l:#e5e6eb;--m:#606571;--b:#244be2;--t:#eef2ff}body.dark{background:#16171c;color:#fafafa;--p:#22242b;--l:#393c45;--m:#b6bdca;--b:#abc0ff;--t:#303c60}header,nav,.row,.bar,button,strong,.tag{display:flex;align-items:center;gap:10px}header{height:72px;padding:0 4%;background:var(--p);border-bottom:1px solid var(--l);gap:3vw}strong{font-size:19px;letter-spacing:-.7px}svg{width:18px;height:18px;flex:none}strong svg{width:32px;height:32px}button,input,select{font:inherit;color:inherit;border:1px solid #b8bdc6;border-radius:8px;background:var(--p);padding:9px 14px}button{font-size:13px;font-weight:570;cursor:pointer;justify-content:center}button:hover{background:var(--t);color:var(--b)}:focus-visible{outline:3px solid var(--b);outline-offset:3px}button:disabled{opacity:.5}.blue{background:#2953e9;border-color:#2953e9;color:white}nav{height:100%;gap:22px}nav button,.bare,.link{padding:5px;border:0;background:none;color:var(--m)}nav button{height:100%;border-radius:0;border-bottom:3px solid transparent}nav .on{border-color:var(--b);color:var(--b)}.link{color:var(--b);padding-left:0}.right{margin-left:auto}.tag{font-weight:600;font-size:12px;background:var(--l);border-radius:6px;padding:4px 9px;gap:6px}.tag:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}.Running{color:#08734a;background:#e4f7ee}.Paused{color:#935208;background:#fff2da}.Ready,.Manual{background:var(--t);color:var(--b)}\nmain{max-width:1430px;margin:auto;padding:34px 4%}.bar{justify-content:space-between;flex-wrap:wrap}h1,h2,h3,p{margin:0}h1{font-size:31px;letter-spacing:-1.2px;font-weight:650}h2{font-size:17px;letter-spacing:-.4px}h3{font-size:16px}small,p,.stats{font-size:13px;color:var(--m)}.layout{display:grid;grid-template-columns:2.2fr 1fr;gap:22px;margin-top:26px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.panel,article,dialog{background:var(--p);color:inherit;border:1px solid var(--l);border-radius:14px;padding:21px;box-shadow:0 2px 3px #10142005;min-width:0}.symbol{display:grid;place-items:center;background:var(--t);color:var(--b);width:40px;height:40px;border-radius:10px;flex:none}.symbol svg{width:22px;height:22px}code,time{font:12px monospace;color:var(--m)}.task{margin:22px 0 14px;font-size:15px;font-weight:550;overflow-wrap:anywhere}.chart{width:100%;height:68px;display:block}.stats{display:flex;gap:18px;margin:12px 0 18px;font-size:12px}.foot{border-top:1px solid var(--l);padding-top:14px}.foot button{padding-block:6px}aside{display:grid;gap:18px}.amount{font-size:29px;letter-spacing:-1px;font-weight:640;margin:15px 0 9px}.meter{height:10px;border-radius:4px;background:var(--l);display:flex;gap:2px;overflow:hidden;margin-bottom:12px}.legend{font-size:13px;margin:9px 0}.key{height:9px;width:9px;border-radius:2px}.event{padding:15px 0;border-bottom:1px solid var(--l);font-size:13px;overflow-wrap:anywhere}.event:last-child{border:none;padding-bottom:0}.event .symbol{width:33px;height:33px;border-radius:50%;background:var(--l);color:var(--m)}.event svg{width:16px;height:16px}.event p{font-size:12px;margin-top:3px}time{white-space:nowrap}.base{margin-top:19px;color:var(--m);font-size:12px}dialog{width:min(460px,94vw);padding:25px}dialog::backdrop{background:#10172d66}dialog p,label{display:block;margin:18px 0;overflow-wrap:anywhere}input,select{width:100%;margin-top:6px}.wide{max-width:810px;margin:24px auto}.wrap{flex-wrap:wrap}.danger{color:#aa2424;background:#fff1f1}\n@media(max-width:1080px){.layout{grid-template-columns:1fr}aside{grid-template-columns:1fr 1fr}nav{gap:10px}}@media(max-width:780px){header{height:auto;flex-wrap:wrap;padding-top:12px;gap:6px}nav{order:3;width:100%;height:48px;justify-content:space-between}nav button{font-size:12px;padding:1px}nav svg{display:none}.grid,aside{grid-template-columns:minmax(0,1fr)}.panel,article{padding:17px}main{padding-top:18px}h1{font-size:26px}strong{font-size:16px}.tag{font-size:11px}.layout{margin-top:17px}.stats{gap:13px}}\n.red{--fg:#b42318;--bg:#feeceb}.orange{--fg:#92400e;--bg:#fff2da}.green{--fg:#08734a;--bg:#e4f7ee}.sky{--fg:#2454c5;--bg:#edf3ff}.purple,.Manual{--fg:#7335bb;--bg:#f1eaff}.grey{--fg:#595959;--bg:#ededed}\n.dark .red{--fg:#ffb4ae;--bg:#462627}.dark .orange{--fg:#ffcf88;--bg:#43321e}.dark .green{--fg:#91e8be;--bg:#183a30}.dark .sky{--fg:#a9c6ff;--bg:#203453}.dark .purple,.dark .Manual{--fg:#d5baff;--bg:#3a2956}.dark .grey{--fg:#dedede;--bg:#393939}\n.alert,.Manual{color:var(--fg);background:var(--bg)}.alert{border-radius:9px;padding:12px 14px;margin-top:12px;display:flex;align-items:center;gap:11px;font-size:13px;flex-wrap:wrap}.alert>div:first-of-type{flex:1 1 135px}.alert b{display:block}.alert button{color:inherit;background:transparent;padding:6px 9px;border:1px solid currentColor}.alert button:hover{background:var(--p);color:var(--b)}.alert .row{gap:6px;flex-wrap:wrap}article .alert{margin:0 0 13px;padding:9px}.alert svg{align-self:flex-start;margin-top:3px}#bell{position:relative;color:inherit}#bell span{background:#b42318;color:white;border-radius:20px;padding:1px 5px;font-size:11px;position:absolute;right:-6px;top:-6px}#bell span:empty{display:none}dialog:has(.alert){width:min(590px,94vw);max-height:88dvh}#toast{position:fixed;bottom:16px;right:4%;z-index:5;width:min(390px,92%)}#toast .alert{box-shadow:0 5px 25px #18253926;border:1px solid currentColor}.alert:focus-within{outline:2px solid var(--fg)}@media(max-width:430px){header{gap:4px}.brand,strong{font-size:14px;gap:4px}.tag{padding:4px 6px}}\n[hidden]{display:none!important}header{gap:12px;min-height:65px;padding-block:10px}main{max-width:880px}#skin{width:auto;margin:0}#state{font-size:22px;margin:22px 0;padding:16px;border-radius:10px;overflow-wrap:anywhere}form{max-width:420px}#find{max-width:350px;margin:0}#meta{margin:10px 0 16px}#message{margin-top:14px}.panel{margin-top:20px}#out{margin-top:16px}#preview{margin-top:18px}#out,#preview{min-height:44px}#state:not(.Running,.Paused,.Ready){background:var(--l);color:inherit}#state[data-unknown=true]{background:#feeceb;color:#b42318}#state[data-unknown=true]:before{content:'⚠  '}@media(max-width:590px){header{flex-wrap:wrap}#skin{font-size:12px;padding:5px}.tag{margin-left:0}#state{font-size:18px}}</style>\n<header><strong><svg viewBox=\"0 0 32 32\" fill=\"#2953ec\"><path d=\"M2 2h13v7H9v6H2zM17 2h13v13h-7V9h-6zM2 17h7v6h6v7H2zM23 17h7v13H17v-7h6zM12 12h8v8h-8z\"/></svg>CommonWorks</strong><span class=\"tag right\">Read only</span><select aria-label=\"Colour theme\" id=skin><option>Snow Grey</option><option>Dark</option><option>System</option></select></header>\n<main><h1>Workstation observer</h1><div id=meta class=muted>Synthetic data · Updates every 5 seconds</div>\n<form hidden><label>Operator key<input type=password required autocomplete=off></label><button class=blue>Sign in</button></form>\n<section class=panel><div class=\"bar\"><h2>Container status</h2><input id=find type=search aria-label=\"Filter telemetry\" placeholder=\"Filter telemetry  /\" hidden></div>\n<p id=state role=status>Checking session…</p><div id=message class=muted></div></section>\n<button hidden id=out>Sign out</button></main><script src=\"/observer.js\"></script></html>"
function enhance(){
 const el=s=>document.querySelector(s),skin=el('#skin'),find=el('#find'),status=el('#state'),msg=el('#message')
 try{skin.value=localStorage.cwTheme||'Snow Grey'}catch{}
 const media=matchMedia('(prefers-color-scheme: dark)')
 function paint(){
  document.body.classList.toggle('dark',skin.value==='Dark'||skin.value==='System'&&media.matches)
  try{localStorage.cwTheme=skin.value}catch{}
 }
 skin.onchange=paint;media.addEventListener('change',paint);paint()
 function render(){
  const t=status.textContent,normal=t.startsWith('WS-01'),unavailable=t.startsWith('Unknown')
  if(!normal)find.value=''
  find.hidden=!normal
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
  let rest=norm(t)
  for(const c of norm(find.value)){const i=rest.indexOf(c);if(i<0){rest=null;break}rest=rest.slice(i+1)}
  status.hidden=normal&&rest===null
  status.dataset.unknown=String(unavailable)
  status.className=!normal?'':t.includes('running')?'Running':t.includes('paused')?'Paused':'Ready'
  msg.textContent=status.hidden?'No matching readings. Clear the filter to show this slot.':normal?'Observation time shown in local time. Container state does not establish browser readiness.':unavailable?'No fresh reading. The worker may still be running.':''
 }
 new MutationObserver(render).observe(status,{childList:true,characterData:true,subtree:true})
 find.oninput=render
 document.addEventListener('keydown',e=>{
  if(!find.hidden&&(e.key==='/'&&e.target!==find||e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey))){e.preventDefault();find.focus();find.select()}
  if(e.key==='Escape'&&e.target===find){find.value='';render();find.blur()}
 })
 render()
}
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
      if(!(ms>0))status.textContent='Unknown'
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
    if(route==='GET /observer.js')return reply(200,'('+enhance.toString()+')();('+client.toString()+')()','text/javascript')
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
