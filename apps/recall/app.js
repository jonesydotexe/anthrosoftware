import {pauseControls, runLocal} from '../express/local.mjs';
const byId = id => document.getElementById(id);
const form = document.querySelector('form');
const statusLine = document.querySelector('[role=status]');
const output = byId('output');
const mode = byId('mode');
const reader = byId('reader');

function resetResults() {
  output.replaceChildren();
  reader.hidden = true;
  byId('typo').hidden = mode.value !== 'remember';
  statusLine.textContent = 'Search to see matching sources.';
}
form.oninput = resetResults;

function readSources() {
  const collection = new Map();
  for (const [i,line] of byId('notes').value.split('\n').entries()) {
    if (!line.trim()) continue;
    const split = line.indexOf('|');
    const id = line.slice(0,split).trim();
    if (split < 1 || !id) throw Error('Enter ID | text on line ' + (i+1) + '.');
    if (collection.has(id)) throw Error('Duplicate ID on line ' + (i+1) + '.');
    collection.set(id,line.slice(split+1).replace(/^ /,''));
  }
  if (!collection.size) throw Error('Enter at least one source.');
  return collection;
}

function showResults({references,matches}, collection, operation) {
  const ids = [...collection.keys()];
  function inspect(i) {
    reader.hidden = false;
    byId('reference').textContent = ids[i] + ' · ' + (i+1) + ' of ' + ids.length;
    byId('fragment').textContent = collection.get(ids[i]);
    byId('before').disabled = i === 0;
    byId('after').disabled = i === ids.length-1;
    byId('before').onclick = () => inspect(i-1);
    byId('after').onclick = () => inspect(i+1);
  }
  if (!references.length) {
    statusLine.textContent = 'No matching sources.';
    return;
  }
  statusLine.textContent = references.length + ' matched. Browse surrounding sources in input order.';
  if (operation === 'reconstruct') {
    const joined = document.createElement('p');
    joined.textContent = matches[0];
    output.append(joined);
  }
  references.forEach((id,i) => {
    const link = document.createElement('button');
    link.textContent = operation === 'recount' ? matches[i] : id + ' · ' + collection.get(id);
    link.onclick = () => {
      inspect(ids.indexOf(id));
      byId('reference').focus();
    };
    output.append(link);
  });
  inspect(ids.indexOf(references[0]));
}

form.onsubmit = async event => {
  event.preventDefault();
  resetResults();
  const operation = mode.value;
  const cue = byId('cue').value;
  const fuzzy = operation === 'remember' && byId('fuzzy').checked;
  if (!cue.trim()) {
    statusLine.textContent = 'Enter a cue.';
    return;
  }
  if (fuzzy && !/^[\p{L}\p{N}]{3,}$/u.test(cue)) {
    statusLine.textContent = 'Use one word of at least three letters or digits for typo matching.';
    return;
  }
  let collection;
  try { collection = readSources(); }
  catch (error) { statusLine.textContent = error.message; return; }
  const input = {collection:Object.fromEntries(collection), cue:fuzzy ? {text:cue,fuzzy:true} : cue};
  const controls = form.querySelector('fieldset');
  const resume = pauseControls(controls);
  let destination;
  statusLine.textContent = 'Searching…';
  try {
    const result = await runLocal({app:'recall',operation,input});
    showResults(result,collection,operation);
    destination = statusLine;
  } catch (error) {
    statusLine.textContent = error instanceof RangeError ? 'Shorten the input to fit the 32 KiB local limit.' :
      'Search failed. Check the local runner and try again.';
  } finally {
    resume(destination);
  }
};
