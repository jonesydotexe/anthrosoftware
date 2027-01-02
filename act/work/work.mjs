import {previewDocument, cancelDocument} from './store.mjs';

const byId = id => document.getElementById(id);
const source = byId('document');
const operation = byId('operation');
const undo = [];
const notify = message => { byId('feedback').textContent = message; };
let revision = 0;
let proposal = null;

function reset() {
  revision++;
  proposal = null;
  byId('result').hidden = true;
  byId('output').textContent = '';
  byId('revert').disabled = !undo.length;
  cancelDocument();
  notify('');
}

function controls() {
  reset();
  for (const group of document.querySelectorAll('[data-op]'))
    group.hidden = group.dataset.op !== operation.value;
}

function checkSize(text) {
  if (new TextEncoder().encode(text).length > 12288)
    throw Error('Work accepts up to 12 KiB of UTF-8 text. Shorten the input or replacement.');
}

async function preview(event) {
  event.preventDefault();
  reset();
  const ticket = revision;
  const before = source.value;
  const op = operation.value;
  const instructions = {};
  for (const field of document.querySelectorAll('[data-op]:not([hidden]) input, [data-op]:not([hidden]) textarea, [data-op]:not([hidden]) select'))
    instructions[field.id] = field.value;
  notify('Checking document…');
  try {
    checkSize(before);
    for (const value of Object.values(instructions)) checkSize(value);
    if (op === 'edit' && instructions.find) {
      const matches = before.split(instructions.find).length - 1;
      if (matches * instructions.replace.length > 12288)
        throw Error('Replacement exceeds the document limit.');
    }
    const body = JSON.stringify({app:'work', operation:op, input:{document:before, instructions}});
    if (new TextEncoder().encode(body).length > 32768) throw Error('Request exceeds 32 KiB.');
    const {token} = await (await fetch('/demos/session')).json();
    const response = await fetch('/demos/run', {method:'POST', body,
      headers:{'Content-Type':'application/json', 'X-Demo-Token':token}});
    if (!response.ok) throw Error(op === 'calculate'
      ? 'Use only whitespace-separated integers within ±10¹².'
      : 'Check the required text fields and try again.');
    const {result} = await response.json();
    if (ticket !== revision || before !== source.value) return;
    checkSize(result.revised_document);
    proposal = {before, after:result.revised_document};
    const {characters, words} = result.diagnostics;
    byId('summary').textContent = 'Proposed text · ' + characters + ' characters · ' + words + ' words';
    byId('output').textContent = proposal.after;
    byId('result').hidden = false;
    byId('summary').focus();
    notify(proposal.after === before ? 'The output is unchanged.' : 'Document unchanged until you apply.');
  } catch (error) {
    if (ticket === revision) notify(error instanceof TypeError ? 'Cannot reach the local runner.' : error.message);
  }
}

byId('transform').oninput = controls;
operation.onchange = controls;
byId('transform').onsubmit = preview;
byId('discard').onclick = () => { reset(); source.focus(); };
byId('commit').onclick = () => {
  if (!proposal || proposal.before !== source.value) return reset();
  if (proposal.before !== proposal.after) {
    undo.push(proposal);
    if (undo.length > 20) undo.shift();
    source.value = proposal.after;
  }
  reset();
  notify('Applied to the document only.');
  source.focus();
};
byId('revert').onclick = () => {
  if (!undo.length) return;
  if (source.value !== undo.at(-1).after &&
      !window.confirm('Undo will discard your manual edits since that change. Continue?')) return;
  source.value = undo.pop().before;
  reset();
  notify('Restored the document from before the last transformation.');
  source.focus();
};
byId('download').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([source.value], {type:'text/plain;charset=utf-8'}));
  link.download = 'work.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
byId('destination').oninput = cancelDocument;
byId('send').onclick = () => {
  reset();
  try {
    checkSize(source.value);
    previewDocument(byId('destination').value, source.value);
    notify('Check the Store preview and any collection limits below.');
  } catch (error) { notify(error.message); }
};
controls();
