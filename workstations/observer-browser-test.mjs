// Disposable browser exercise. No operator keys, live telemetry or external requests.
import {createServer} from 'node:http'
import {page,client} from './observer.mjs'
function rehearsal(){
 const results=document.querySelector('ol')
 const status=document.querySelector('p'),out=document.querySelector('#out')
 const form=document.querySelector('form'),input=document.querySelector('input')
 const tick=()=>new Promise(resolve=>window.setTimeout(resolve,0))
 function expect(label,pass){
   const row=document.createElement('li')
   row.textContent=(pass?'PASS ':'FAIL ')+label
   results.append(row)
   if(!pass)throw Error(label)
 }
 let tasks=new Map(),counter=0,session=false,offline=false,late
 const schedule=(fn,ms)=>{tasks.set(++counter,{fn,ms});return counter}
 function fire(test){
   const item=[...tasks].find(([,v])=>test(v.ms))
   if(!item)throw Error('Timer missing')
   tasks.delete(item[0])
   return item[1].fn()
 }
 const response=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'X-Remaining-Ms':'15000'}})
 async function mock(path,options){
   if(offline)throw Error('synthetic disconnect')
   if(path==='/session')session=options.headers.Authorization==='Bearer sample'
   if(path==='/logout'){session=false;return response(200,{})}
   if(!session)return response(401,{})
   if(path==='/snapshot'&&late)return late
   return response(200,{slot:1,state:'running',at:Date.now()})
 }
 async function run(){
   const submit=async value=>{input.value=value;form.requestSubmit();await tick()}
   const running=()=>status.textContent.includes('running')
   await tick()
   expect('Signed out on first visit',!form.hidden)
   await submit('invalid')
   expect('Rejected sign-in clears field',!form.hidden&&!input.value&&!session)
   await submit('sample')
   expect('Signed in and received snapshot',running()&&!out.hidden)
   fire(ms=>ms>5000)
   expect('Stale reading clears',status.textContent==='Unknown')
   offline=true
   await fire(ms=>ms===5000)
   expect('Connection loss hides state',status.textContent.includes('retrying'))
   offline=false
   await fire(ms=>ms===10000)
   expect('Backoff and recovery',running())
   let finish
   late=new Promise(resolve=>{finish=resolve})
   const pending=fire(ms=>ms===5000)
   out.click();await tick()
   expect('Logout clears the view',!session&&!form.hidden&&!running())
   finish(response(200,{slot:1,state:'running',at:Date.now()}))
   await pending
   expect('Late response cannot restore access',!running()&&!tasks.size)
   late=null
   await submit('sample')
   session=false
   await fire(ms=>ms===5000)
   expect('Expiry returns to sign-in',!running()&&!form.hidden)
   await submit('sample')
   offline=true;out.click();await tick()
   expect('Offline logout is never reported as successful',status.textContent.includes('unconfirmed')&&!out.disabled)
   offline=false;out.click();await tick()
   expect('Logout retry succeeds',status.textContent==='Signed out'&&!session)
   document.title='PASS · Observer rehearsal'
 }
 mount(mock,schedule,id=>tasks.delete(id))
 window.addEventListener('pageshow',()=>run().catch(e=>{
   document.title='FAIL · Observer rehearsal'
   results.append(document.createTextNode(e.message))
 }),{once:true})
}
const script='function mount(fetch,setTimeout,clearTimeout){('+client.toString()+')()}\n('+rehearsal.toString()+')()'
const html=page.replace('<main>','<main><h2>Browser rehearsal</h2><ol></ol>')
const server=createServer((req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/observer.js')return res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'}).end(script)
 if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
 res.writeHead(404).end()
})
server.listen(8186,'127.0.0.1',()=>console.log('http://127.0.0.1:8186/'))
