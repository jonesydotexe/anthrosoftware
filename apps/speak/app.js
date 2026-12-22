import {pauseControls, runLocal, downloadFile} from '../express/local.mjs';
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
  const controls = form.querySelector('fieldset');
  draft.readOnly = true;
  const resume = pauseControls(controls);
  let destination;
  statusLine.textContent = 'Composing…';
  try {
    const result = await runLocal(request);
    if (typeof result.message !== 'string') throw Error();
    draft.value = result.message;
    source = request;
    edited = false;
    updateDownloads();
    statusLine.textContent = 'Draft ready to edit.';
    destination = draft;
  } catch (error) {
    statusLine.textContent = error instanceof RangeError ? 'Shorten the input to fit the 32 KiB local limit.' :
      'Could not compose. Check the local runner and retry. Your draft is unchanged.';
  } finally {
    draft.readOnly = false;
    resume(destination);
  }
};

function download(json) {
  const content = json ? JSON.stringify({version:1,source,message:draft.value},null,2) : draft.value;
  downloadFile(json?'speak.json':'speak.txt',content,json?'application/json':'text/plain;charset=utf-8');
}
field('txt').onclick = () => download(false);
field('json').onclick = () => download(true);
