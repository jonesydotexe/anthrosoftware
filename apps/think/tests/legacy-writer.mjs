// Cooperative writers only. A stale document must reopen before writing.
import {migrate} from '../migration.mjs';
export const saveKey='think.reasoning.v1';
export function openWriter(){
  let copy,stale=false;
  globalThis.addEventListener?.('storage',event=>{
    if(event.storageArea===localStorage && (event.key===null || event.key===saveKey)) stale=true;
  });
  globalThis.addEventListener?.('pageshow',event=>{if(event.persisted) stale=true});
  return async function commitTree({expected,next,repair,validate,unchanged,uid}) {
    if(stale) return {status:'conflict'};
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    const deadline=performance.now()+3000;
    const timer=setTimeout(cancel,3000);
    globalThis.addEventListener?.('pagehide',cancel);
    let writing=false;
    try {
      if (!navigator.locks?.request) return {status:'unavailable'};
      return await navigator.locks.request(saveKey,{mode:'exclusive',signal:controller.signal},()=>{
        if(controller.signal.aborted || performance.now()>=deadline) return {status:'timeout'};
        if(stale) return {status:'conflict'};
        const store=localStorage;
        if(store.getItem(saveKey)!==expected) return {status:'conflict'};
        if(!unchanged()) return {status:'changed'};
        const check=migrate({current:1,target:1,steps:[]},{
          authorized:unchanged,validate:()=>validate(next).version===1
        });
        if(check!=='current') return {status:'invalid'};
        let backup;
        if(repair) {
          if(typeof expected!=='string') return {status:'invalid'};
          let source;
          try { source=JSON.parse(expected) } catch { /* malformed JSON can be quarantined */ }
          if(source && (Object.hasOwn(source,'format') ||
            (Object.hasOwn(source,'version') && source.version!==1))) return {status:'unsupported'};
          if(copy&&store.getItem(copy)===expected)backup=copy;
          else{
          backup=saveKey+'.recovery.'+uid();
          if(store.getItem(backup)!==null) return {status:'unavailable'};
          store.setItem(backup,expected);
          if(store.getItem(backup)!==expected) return {status:'unavailable'};
          copy=backup;
          }
        }
        if(store.getItem(saveKey)!==expected) return {status:'conflict'};
        if(!unchanged()) return {status:'changed'};
        writing=true;
        store.setItem(saveKey,next);
        if(store.getItem(saveKey)!==next){
          stale=true;
          return {status:'unknown'};
        }
        return {status:'committed',backup};
      });
    } catch(e) {
      if(!writing && controller.signal.aborted) return {status:'timeout'};
      if(e?.name==='QuotaExceededError') return {status:'quota'};
      if(writing) stale=true;
      return {status:'unknown'};
    } finally {
      clearTimeout(timer);
      globalThis.removeEventListener?.('pagehide',cancel);
    }
  };
}
