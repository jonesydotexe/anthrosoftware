const sections=[...document.querySelectorAll('main section')];
const links=[...document.querySelectorAll('nav a')];
// WebKit can apply the initial fragment scroll after the first focus frame.
// Recheck once after that scroll, unless the user starts scrolling manually.
let focusCheck;
function cancelFocusCheck(){clearTimeout(focusCheck)}
for(const event of ['wheel','touchstart','pointerdown','keydown']){
 document.addEventListener(event,cancelFocusCheck,{passive:true});
}
document.addEventListener('focusin',({target})=>{
 cancelFocusCheck();
 function reveal(){
  if(target!==document.activeElement || !target.matches(':focus-visible'))return;
  const rect=target.getBoundingClientRect();
  if(rect.top<6 || rect.bottom>innerHeight-6)target.scrollIntoView({block:'center',inline:'nearest'});
 }
 requestAnimationFrame(reveal);
 focusCheck=setTimeout(reveal,250);
});
let continuous=false;
try { continuous=localStorage.getItem('mythos.scroll')==='true'; } catch {}
function route(){const id=location.hash.slice(1);const active=sections.some(s=>s.id===id)?id:'home';const start=sections.findIndex(s=>s.id===active);sections.forEach((s,i)=>s.hidden=active==='options'?s.id!=='options':continuous?(i<start||s.id==='options'):s.id!==active);links.forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});document.querySelector('#scroll-on').setAttribute('aria-pressed',String(continuous));document.querySelector('#scroll-off').setAttribute('aria-pressed',String(!continuous));document.querySelector('#scroll-description').textContent=continuous?'continuous composition · subsequent sections on one page':'discrete navigation · one section per page';}
function preference(value){continuous=value;try{localStorage.setItem('mythos.scroll',String(value))}catch{}route()}
document.querySelector('#scroll-on').onclick=()=>preference(true);document.querySelector('#scroll-off').onclick=()=>preference(false);window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0)});route();
const theme=document.querySelector('#theme');
theme.onclick=()=>theme.setAttribute('aria-pressed',String(document.documentElement.classList.toggle('light')));
const guides=document.querySelector('#guides');guides.onclick=()=>guides.setAttribute('aria-pressed',String(document.body.classList.toggle('guides')));
