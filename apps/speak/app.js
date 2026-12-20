'use strict';
const field = id => document.getElementById(id);
const form = document.querySelector('form');
const statusLine = document.querySelector('[role=status]');
const draft = field('draft');
let source = null;
let edited = false;

function updateDownloads() {
  field('txt').disabled = field('json').disabled = !draft.value.trim();
}
draft.oninput = () => {
  edited = true;
  updateDownloads();
  statusLine.textContent = 'Edited locally.';
};
form.oninput = () => {
  if (source) statusLine.textContent = 'Details changed. Compose again to update the draft.';
};

form.onsubmit = async event => {
  event.preventDefault();
  for (const id of ['audience','intent']) {
    if (!field(id).value.trim()) {
      field(id).focus();
      statusLine.textContent = 'Enter a non-blank ' + id + '.';
      return;
    }
  }
  if (edited && draft.value && !confirm('Replace your edited draft?')) return;
  const request = {
    app:'speak', operation:field('mode').value,
    input:{
      audience:field('audience').value.trim(),
      intent:field('intent').value.trim(),
      context:field('points').value.split('\n').map(s=>s.trim()).filter(Boolean)
    }
  };
  const body = JSON.stringify(request);
  if (new Blob([body]).size > 32768) {
    statusLine.textContent = 'Shorten the message details to fit the 32 KiB local limit.';
    return;
  }
  const controls = form.querySelector('fieldset');
  controls.disabled = draft.readOnly = true;
  statusLine.textContent = 'Composing…';
  try {
    const session = await fetch('/demos/session');
    if (!session.ok) throw Error();
    const {token} = await session.json();
    const response = await fetch('/demos/run', {
      method:'POST', body, headers:{'Content-Type':'application/json','X-Demo-Token':token}
    });
    if (!response.ok) throw Error();
    const {result} = await response.json();
    if (typeof result.message !== 'string') throw Error();
    draft.value = result.message;
    source = request;
    edited = false;
    updateDownloads();
    statusLine.textContent = 'Draft ready to edit.';
    draft.focus();
  } catch {
    statusLine.textContent = 'Could not compose. Check the local runner and retry. Your draft is unchanged.';
  } finally {
    controls.disabled = draft.readOnly = false;
  }
};

function download(json) {
  const content = json ? JSON.stringify({version:1,source,message:draft.value},null,2) : draft.value;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content],{type:json?'application/json':'text/plain;charset=utf-8'}));
  link.download = json?'speak.json':'speak.txt';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
field('txt').onclick = () => download(false);
field('json').onclick = () => download(true);
