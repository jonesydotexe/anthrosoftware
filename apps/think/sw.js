// Rebuild the pinned asset list with node tests/shell.mjs --write after runtime changes.
const assets={"./":"d7269d7b69b508b110edeceb021f966c635edf41b30887f115c9aab8c44d7378","app.mjs":"f4b0d88fafa2a6ded29a702b5fc3578bbace5425b0c379f626952787c270509b","storage.mjs":"5ce5064e67e229c18b6eaa13511654254d9dbeabe9fd8d4528abf899156d6460","migration.mjs":"eb6d80f24d5a6698103944a69d85a5e77ca9a2ca9abf3e0ecd2500bf83b3eef5","style.css":"8a7b43f7a4b28ce46a3dbf424bb80705733f2a2b69d81824c3ca5ef2e7aa1d00","notes.mjs":"8781206dfd19a411cbb17f47766b05ef1aebf64abb392fa2f8f1da60ebb2812b","discovery.mjs":"758e7419e807e2ac1de98180dbeee267c7ea3ae2379c810fbac8aa3d17bdbf0e","offline.mjs":"ead85834edd909ad86849db6aed08bbfa9529abd54a3996b90e7870c25f85d12","manifest.webmanifest":"6773285bb7b51ae55e3b683f88c7bab2af160497a408ab4ae2ba4cab90ca390e","think-192.png":"8915768390fe846e71fb8dab4d046eb2dd2776621c5ed753ee846e6893f81eba","think-512.png":"9fdd58a3f574e8c49efdfabf20d170963f888f30df237ae927008cd04dbf3722","core/rose/index.mjs":"8d8a1f1ac24ab2888b34ee083309ca20bad6711dd18461f0b5abe36532b600c2","core/rose/rcca.mjs":"2291706d378e17bf5824d561c4f9016dc50e587b78f0d8bffe88f8c2d2b7376b","core/rose/vocabulary.json":"83cdbee0c3c48320731876477a9014feb3690279c05bc34aea38348992f596d3","core/complete/index.mjs":"bb1ad92d6c6a68fb27767425edd70dc4495f211046528faacc891ff4fc5d9bb4","core/complete/context.mjs":"e83791290e3bb5cc86b94909410e896ec8c1985514901f81ab2f3bd001252f5e"};
const scope=self.registration.scope;
const prefix='anthro-think:'+encodeURIComponent(scope)+':';
const version='b0f2dfc1ddae69ecf2f7bd2efb17ae85da6855b148150b76340a09befb4cd0d8';
const key=prefix+version;
const urls=new Map(Object.entries(assets).map(([path,hash])=>[new URL(path,scope).href,hash]));

self.addEventListener('install',event=>event.waitUntil((async()=>{
 // Verify the whole release before opening its cache. An interrupted update
 // cannot replace the active worker or its cache.
 const verified=await Promise.all([...urls].map(async ([url,expected])=>{
  const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});
  if(response.status!==200)throw Error('Incomplete Think release');
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==expected)throw Error('Mixed Think release');
  return [url,response];
 }));
 const cache=await caches.open(key);
 for(const [url,response] of verified)await cache.put(url,response);
})()));

// Use normal waiting semantics. No forced takeover or reload of existing editors.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if(name.startsWith(prefix)&&name!==key)await caches.delete(name);
 }
})()));

self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.headers.has('range'))return;
 const url=new URL(request.url);
 if(request.mode==='navigate'){
  url.search='';
  if(url.href===new URL('index.html',scope).href)url.href=scope;
 }
 if(!urls.has(url.href))return;
 event.respondWith((async()=>{
  const cached=await caches.match(url.href,{cacheName:key});
  return cached||fetch(request);
 })());
});
