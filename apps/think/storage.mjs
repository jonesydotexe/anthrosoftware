import {migrate} from './migration.mjs';
export const saveKey='think.reasoning.v1';
const database='anthrosoftware.think.workspace';
function connect(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);
  let expired=false;
  const timer=setTimeout(()=>{expired=true;reject(Error('Open timed out'))},3000);
  request.onupgradeneeded=()=>{
   if(expired)request.transaction.abort();
   else request.result.createObjectStore('versions');
  };
  request.onerror=()=>{clearTimeout(timer);reject(request.error)};
  request.onsuccess=()=>{
   clearTimeout(timer);
   const db=request.result;
   if(expired)return db.close();
   db.onversionchange=()=>db.close();
   resolve(db);
  };
 });
}
// Never acknowledge individual requests. A transaction may still abort.
async function transact(write,operation){
 const db=await connect();
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('versions',write?'readwrite':'readonly',write?{durability:'strict'}:{});
   if(write && tx.durability!=='strict'){tx.abort();reject(Error('Strict durability unavailable'));return}
   const store=tx.objectStore('versions');
   let result,error;
   const timer=setTimeout(()=>{try{tx.abort()}catch{}},5000);
   tx.onabort=()=>{clearTimeout(timer);reject(error||tx.error||Error('Aborted'))};
   tx.oncomplete=()=>{clearTimeout(timer);resolve(result)};
   const request=store.get('workspace');
   request.onsuccess=()=>{
    try{result=operation(request.result,store)}
    catch(e){error=e;tx.abort()}
   };
  });
 }finally{db.close()}
}
function check(row){
 if(row===undefined)return;
 if(row?.schema!==1 || !Number.isSafeInteger(row.rev) || row.rev<1 ||
    typeof row.current!=='string' || ![row.previous,row.legacy].every(x=>x===null||typeof x==='string'))
  throw Error('Invalid workspace envelope');
}
export function session(){
 let stale=false,row,legacy;
 const original=()=>localStorage.getItem(saveKey);
 globalThis.addEventListener('storage',e=>{
  if(e.storageArea===localStorage && (e.key===null||e.key===saveKey))stale=true;
 });
 globalThis.addEventListener('pageshow',e=>{if(e.persisted)stale=true});
 return {
  async load(){
   row=await transact(false,r=>r);
   check(row);
   legacy=row?row.legacy:original();
   stale ||= legacy!==original();
   return {raw:row?row.current:legacy,previous:row?.previous,diverged:stale};
  },
  async conflicts(){
   return transact(false,(stored,store)=>{
    check(stored);
    const items=[];
    const request=store.openCursor(IDBKeyRange.bound('draft:', 'draft;'));
    request.onsuccess=()=>{
     const cursor=request.result;
     if(!cursor)return;
     items.push({key:cursor.key,raw:cursor.value});
     cursor.continue();
    };
    return {stored,items};
   });
  },
  async discard(key){
   if(!key.startsWith('draft:'))throw Error('Invalid draft');
   await transact(true,(_,store)=>{store.delete(key)});
  },
  async commit({expected,next,repair,validate,unchanged,uid,review}){
   const start=review?.stored??row;
   if(stale)return {status:'conflict'};
   if(!navigator.locks?.request)return {status:'unavailable'};
   const controller=new AbortController();
   const cancel=()=>controller.abort();
   const deadline=performance.now()+3000;
   const timer=setTimeout(cancel,3000);
   globalThis.addEventListener('pagehide',cancel);
   try{
    return await navigator.locks.request(saveKey,{mode:'exclusive',signal:controller.signal},async()=>{
     clearTimeout(timer);
     if(performance.now()>=deadline||controller.signal.aborted)return {status:'timeout'};
     if(migrate({current:1,target:1,steps:[]},{authorized:()=>true,validate:()=>validate(next).version===1})!=='current')
      return {status:'invalid'};
     const result=await transact(true,(stored,store)=>{
      check(stored);
      if(controller.signal.aborted)return {status:'timeout'};
      if(!unchanged())return {status:'changed'};
      if(stale||legacy!==original()||stored?.legacy!==legacy && stored)return {status:'conflict'};
      if(stored?.rev!==start?.rev||(stored?stored.current:legacy)!==expected){
       if(review||repair||!stored)return {status:'conflict'};
       store.add(next,'draft:'+crypto.randomUUID());
       return {status:'preserved'};
      }
      if(review){
       if(!review.key.startsWith('draft:'))throw Error('Invalid draft');
       const draft=store.get(review.key);
       draft.onsuccess=()=>{
        if(draft.result!==next)store.transaction.abort();
        else store.delete(review.key);
       };
      }
      let backup;
      if(repair){
       if(typeof expected!=='string')return {status:'invalid'};
       let parsed;
       try{parsed=JSON.parse(expected)}catch{}
       if(parsed&&(Object.hasOwn(parsed,'format')||(Object.hasOwn(parsed,'version')&&parsed.version!==1)))
        return {status:'unsupported'};
       backup=saveKey+'.recovery.'+uid();
       store.add(expected,backup);
      }
      const updated={schema:1,rev:(stored?.rev??0)+1,current:next,
       previous:repair?(stored?.previous??null):expected,legacy};
      check(updated);
      store.put(updated,'workspace');
      return {status:'committed',updated,backup};
     });
     if(result.updated){
      row=result.updated;
      try{stale ||= legacy!==original()}catch{stale=true}
      if(stale)return {status:'diverged'};
     }
     return result;
    });
   }catch(error){
    if(error?.name==='QuotaExceededError'||error?.name==='NS_ERROR_DOM_QUOTA_REACHED')return {status:'quota'};
    return {status:controller.signal.aborted?'timeout':'unavailable'};
   }finally{
    clearTimeout(timer);
    globalThis.removeEventListener('pagehide',cancel);
   }
  }
 };
}
