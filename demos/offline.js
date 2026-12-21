"use strict";
// The build prepends an integrity manifest for this demo and its runtime only.
const prefix = "anthro-demos:" + self.registration.scope + ":";
const cacheName = prefix + revision;
const files = new Map(Object.entries(inventory).map(([path, integrity]) =>
  [new URL(path, self.registration.scope).href, integrity]));

self.addEventListener("install", event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(cacheName);
    await cache.addAll(Array.from(files, ([url, integrity]) =>
      new Request(url,{integrity,credentials:"same-origin"})));
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix) && key!==cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request=event.request;
  if(request.method!=="GET") return;
  const url=new URL(request.url);
  url.hash="";
  if(url.href===self.registration.scope+"index.html") url.pathname=url.pathname.slice(0,-10);
  if(!files.has(url.href)) return;
  event.respondWith((async()=>{
    const cached=await caches.match(url.href,{cacheName});
    return cached || fetch(request);
  })());
});
