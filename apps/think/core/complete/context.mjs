import {classify} from '../rose/rcca.mjs';
const transitions={Z:['M','V','T'],M:['V','P'],V:['X','N','E','T','D','Q','P','C'],X:['N','E','Z','T'],E:['V','C','X','T','P'],T:['P','C','V'],N:['E','Q','D'],Q:['E','C','P'],D:['Q','D'],C:['Z','N','E','Y'],Y:['M','Z','V'],P:['Z','Y','N']};
const subjects=new Set(['i','you','he','she','it','we','they']);
const modals=new Set(['can','could','may','might','must','should','will','would']);
const nonbase=new Set(['am','is','are','was','were','has','does','had','did','been','being','done','doing','having','going','went','gone','known','knew','thought','learnt','learned']);
export function compatible(text,word){
 const tokens=classify(text).map(t=>t.word.toLowerCase());
 const last=tokens.at(-1), prev=tokens.at(-2), w=word.toLowerCase();
 if(modals.has(last)||(last==='not'&&modals.has(prev)))return !nonbase.has(w);
 if(subjects.has(last)){const allowed=last==='i'?['am','have','do']:['he','she','it'].includes(last)?['is','has','does']:['are','have','do'];if(['am','is','are','has','have','does','do'].includes(w))return allowed.includes(w);}
 return true;
}
export function contextScore(text,word){
 if(!text.trim())return {score:0,reason:null};
 const tokens=classify(text), last=tokens.at(-1), prev=last?.word.toLowerCase(), w=word.toLowerCase();
 const candidate=classify(text+' '+word).at(-1); const cls=candidate?.class; const order=transitions[last?.class]||[];
 let score=cls&&order.includes(cls)?20-order.indexOf(cls)*2:0;
 if(subjects.has(prev)){
 const preferred=prev==='i'?['am','have','do']:['he','she','it'].includes(prev)?['is','has','does']:['are','have','do'];
 if(preferred.includes(w))score+=30;
 else if(['am','is','are','has','have','does','do'].includes(w))score-=60;
 }
 if(last?.class==='M'&&['am','is','are','has','does','was','were'].includes(w))score-=60;
 if(['learn','think','know'].includes(prev)&&['from','about','that','more'].includes(w))score+=15;
 return {score,reason:score>0?'context rule':null};
}
