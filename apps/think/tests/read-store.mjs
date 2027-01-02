export async function rows(page){
 return page.evaluate(()=>new Promise((resolve,reject)=>{
  const r=indexedDB.open('anthrosoftware.think.workspace',1);
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{
   const db=r.result,tx=db.transaction('versions'),s=tx.objectStore('versions');
   const keys=s.getAllKeys(),values=s.getAll();
   tx.oncomplete=()=>resolve(Object.fromEntries(keys.result.map((k,i)=>[k,values.result[i]])));
   tx.onabort=()=>reject(tx.error);
   db.close();
  };
 }));
}
export async function current(page){return (await rows(page)).workspace?.current}
