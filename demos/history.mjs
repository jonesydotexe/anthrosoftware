// Transaction primitive adapted from INFRA-021, 24d3e6d8742a1b080b16dc907a849131d15a3f05, apps/think/storage.mjs.
const database="anthrosoftware.judge.history";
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
   const request=store.get('history');
   request.onsuccess=()=>{
    try{result=operation(request.result,store)}
    catch(e){error=e;tx.abort()}
   };
  });
 }finally{db.close()}
}

const label=x=>typeof x==="string"&&x.trim()&&x.length<=4096;
function validate(entries){
  if(!Array.isArray(entries)||entries.length>100)throw Error("Expected up to 100 decisions.");
  for(const d of entries){
    if(!d||Object.keys(d).sort().join()!=="option,rationale,status"||
      !["selected","deferred"].includes(d.status)||!label(d.rationale)||
      (d.status==="deferred"?d.option!==null:!label(d.option)))
      throw Error("Invalid guided decision.");
  }
  return entries;
}
async function pack(entries){
  const body=JSON.stringify({version:1,entries:validate(entries)});
  const bytes=new TextEncoder().encode(body);
  if(bytes.length>500000)throw Error("History too large. Export a smaller snapshot.");
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return JSON.stringify({body,checksum:Array.from(new Uint8Array(digest)).join("-")});
}
export async function unpack(raw){
  if(typeof raw!=="string"||raw.length>1100000)throw Error("Invalid snapshot size.");
  const {body}=JSON.parse(raw);
  const {entries}=JSON.parse(body);
  if(await pack(entries)!==raw)throw Error("Snapshot damaged or unsupported.");
  return entries;
}
export async function read(){
  const row=await transact(false,r=>r);
  if(row===undefined)return {rev:0,current:await pack([]),previous:null};
  if(!Number.isSafeInteger(row?.rev)||row.rev<1||typeof row.current!=="string")
    throw Error("Invalid history envelope. No changes made.");
  return row;
}
export async function write(base,raw){
  await unpack(raw);
  let previous=base.current;
  try{await unpack(previous)}catch{previous=base.previous}
  await transact(true,(row,store)=>{
    if(base.rev===0?row!==undefined:row?.rev!==base.rev||row.current!==base.current)
      throw Error("History changed. Reload before saving.");
    store.put({rev:base.rev+1,current:raw,previous},"history");
  });
}
export async function append(base,decision){
  const entries=await unpack(base.current);
  await write(base,await pack([...entries,decision]));
}
