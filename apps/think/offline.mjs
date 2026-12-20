const status=document.getElementById('offline-status');
const install=document.getElementById('install-think');
let promptEvent;
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 promptEvent=event;
 install.hidden=false;
});
window.addEventListener('appinstalled',()=>{install.hidden=true;promptEvent=null});
install.onclick=async()=>{
 const event=promptEvent;
 if(!event)return;
 install.hidden=true;
 promptEvent=null;
 try{await event.prompt()}catch{status.textContent='Use the browser menu to install Think.'}
};

if(!navigator.serviceWorker||!window.isSecureContext){
 status.textContent='Offline setup requires HTTPS or localhost and service workers.';
}else{
 try{
  const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
  const report=()=>{
   if(registration.waiting&&registration.active){
    status.textContent='Update ready. Save your work, then close all Think windows and reopen.';
   }else if(registration.active?.state==='activated'){
    status.textContent=navigator.onLine?'Offline copy installed':'Offline · local workspace';
   }else if(registration.installing||registration.active){
    status.textContent='Preparing offline copy…';
   }else status.textContent='Offline setup incomplete. Reopen online to retry.';
  };
  function observe(){
   registration.installing?.addEventListener('statechange',report);
   report();
  }
  registration.addEventListener('updatefound',observe);
  observe();
  navigator.serviceWorker.ready.then(report);
  window.addEventListener('online',report);
  window.addEventListener('offline',report);
 }catch{status.textContent='Offline setup unavailable. Keep a workspace backup.'}
}
