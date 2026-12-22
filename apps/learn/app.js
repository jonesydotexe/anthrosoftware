'use strict';
const el = id => document.getElementById(id);
const cards = el('card');
const day = el('date');
const feedback = el('feedback');
const today = new Date();
day.value = new Date(today - today.getTimezoneOffset()*60000).toISOString().slice(0,10);
let deck = [
  {criteria:{prompt:'Spanish · I ate (preterite)',answer:'comí',hint:'Comer, first person'},reviews:[]},
  {criteria:{prompt:'Spanish · I would eat',answer:'comería'},reviews:[]}
];
const current = () => deck[cards.selectedIndex];
const last = card => card.reviews.at(-1);

function showHistory() {
  const card = current();
  const state = last(card);
  el('due').textContent = state ?
    'Due '+state.due+' · Streak '+state.streak+(day.value < state.due?' · Early review':'') :
    'New card · No recorded reviews';
  const log = el('log');
  log.replaceChildren();
  for (const item of [...card.reviews].reverse()) {
    const line = document.createElement('li');
    line.textContent = item.date+' · '+(item.correct?'Correct':'Incorrect')+' · Due '+item.due;
    log.append(line);
  }
}
function selectCard() {
  el('response').value = el('answer').textContent = feedback.textContent = '';
  el('question').textContent = current().criteria.prompt;
  showHistory();
}
function refresh(index) {
  const options = document.createDocumentFragment();
  deck.forEach((card,i)=>options.append(new Option((i+1)+' · '+card.criteria.prompt,String(i))));
  cards.replaceChildren(options);
  cards.selectedIndex = index;
  selectCard();
}
cards.onchange = selectCard;
day.oninput = () => { feedback.textContent = ''; showHistory(); };
el('response').oninput = () => { feedback.textContent = ''; };
refresh(0);

async function run(operation) {
  const card = current();
  const prev = last(card);
  const input = {criteria:card.criteria};
  const grading = ['practise','apply','master'].includes(operation);
  const record = grading && operation !== 'practise';
  if (grading) {
    if (!el('response').value.trim()) {
      feedback.textContent = 'Enter an answer first.';
      return;
    }
    if (record && prev && day.value < prev.date) {
      feedback.textContent = 'Choose a date on or after the last recorded review.';
      return;
    }
    input.attempt = {date:day.value,response:el('response').value};
    if (prev) input.review_history = {due:prev.due,streak:prev.streak};
  }
  el('session').disabled = true;
  feedback.textContent = 'Working locally…';
  try {
    const session = await fetch('/demos/session');
    if (!session.ok) throw Error();
    const {token} = await session.json();
    const response = await fetch('/demos/run',{
      method:'POST',headers:{'Content-Type':'application/json','X-Demo-Token':token},
      body:JSON.stringify({app:'learn',operation,input})
    });
    if (!response.ok) throw Error();
    const {result} = await response.json();
    const reply = result.feedback;
    if (!grading) {
      selectCard();
      el('question').textContent = reply.prompt;
      if (operation === 'study') {
        el('answer').textContent = reply.answer + (reply.hint?' · '+reply.hint:'');
      }
      return;
    }
    let message = reply.correct?'Correct.':'Incorrect.';
    if (record) {
      card.reviews.push({date:input.attempt.date,correct:reply.correct,...result.next_review});
      showHistory();
      message += ' Recorded. Next review '+result.next_review.due+'.';
      if (operation === 'master') message += reply.review_milestone ?
        ' Practice milestone reached.' : ' Practice milestone pending.';
      el('response').value = '';
    } else message += ' Practice only. Schedule unchanged.';
    el('answer').textContent = '';
    feedback.textContent = message;
  } catch {
    feedback.textContent = 'Could not complete this request. Check the local runner and date. No review recorded.';
  } finally {
    el('session').disabled = false;
  }
}
el('read').onclick = () => run('read');
el('study').onclick = () => run('study');
el('attempt').onsubmit = event => {
  event.preventDefault();
  run(event.submitter?.value || 'practise');
};
el('create').onsubmit = event => {
  event.preventDefault();
  const criteria = {prompt:el('prompt').value.trim(),answer:el('key').value.trim()};
  if (el('hint').value.trim()) criteria.hint = el('hint').value.trim();
  if (!criteria.prompt || !criteria.answer) {
    el('issue').textContent = 'Enter a question and an answer.';
    return;
  }
  deck.push({criteria,reviews:[]});
  el('issue').textContent = '';
  event.target.reset();
  event.target.closest('details').open = false;
  refresh(deck.length-1);
  el('response').focus();
};

el('save').onclick = () => {
  const data = JSON.stringify({version:1,cards:deck});
  const link = document.createElement('a');
  link.download = 'learn.json';
  link.href = URL.createObjectURL(new Blob([data],{type:'application/json'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};

function validDate(value) {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(value);
}
function hasKeys(obj, names) {
  return obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===names.length && names.every(name=>Object.hasOwn(obj,name));
}
function validCard(card) {
  if (!hasKeys(card,['criteria','reviews'])) return false;
  const {criteria,reviews} = card;
  if (!hasKeys(criteria,['answer','prompt']) && !hasKeys(criteria,['answer','hint','prompt'])) return false;
  if (!Object.values(criteria).every(v=>typeof v==='string' && v.trim() && v.length<=500 && !/[\r\n]/.test(v))) return false;
  return Array.isArray(reviews) && reviews.every((row,i)=>row &&
    hasKeys(row,['date','correct','due','streak']) &&
    validDate(row.date) && validDate(row.due) && row.due>row.date &&
    (!i || row.date>=reviews[i-1].date) && typeof row.correct==='boolean' &&
    Number.isInteger(row.streak) && row.streak>=0 && row.streak<=7 && (row.correct || row.streak===0));
}
el('load').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  el('session').disabled = true;
  const notice = el('notice');
  try {
    const bytes = await file.arrayBuffer();
    const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if (data.version!==1 || !hasKeys(data,['version','cards']) ||
        !Array.isArray(data.cards) || !data.cards.length || !data.cards.every(validCard)) throw Error();
    if (!confirm('Replace this deck with '+data.cards.length+' cards? Unsaved progress will be lost.')) {
      notice.textContent = 'Restore cancelled.';
      return;
    }
    el('create').reset();
    el('issue').textContent = '';
    deck = data.cards;
    refresh(0);
    notice.textContent = 'Deck restored.';
  } catch {
    notice.textContent = 'Invalid Learn file. Current deck kept.';
  } finally {
    event.target.value = '';
    el('session').disabled = false;
  }
};
