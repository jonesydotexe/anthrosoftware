import {encode, decode, limit, validate, validId} from './snapshot.mjs';

const el = id => document.getElementById(id);
const show = message => { el('status').textContent = message; };
const pretty = value => JSON.stringify(value, null, 2);
const versions = [];
let state = {items:{}, archive:{}};
let revision = 0;
let pending = null;
let fromWork = false;

function invalidate() {
  fromWork = false;
  revision++;
  pending = null;
  el('review').hidden = true;
  el('apply').disabled = true;
  el('consent').checked = false;
  for (const id of ['before','after','warning']) el(id).textContent = '';
  show('');
}

function controls() {
  const action = el('action').value;
  el('writing').hidden = action !== 'save';
  el('copying').hidden = action !== 'copy';
  el('preview').textContent = action === 'load' ? 'Load text' : 'Preview ' + action;
}

function render() {
  const keys = Object.keys(state.items);
  el('counts').textContent = keys.length + ' live · ' + Object.keys(state.archive).length + ' archived';
  el('items').replaceChildren();
  for (const key of keys) {
    const button = document.createElement('button');
    button.textContent = JSON.stringify(key);
    button.onclick = () => {
      invalidate();
      el('key').value = key;
      el('action').value = 'load';
      controls();
      el('editor').requestSubmit();
    };
    el('items').append(button);
  }
  el('archive').textContent = pretty(state.archive);
  el('undo').disabled = !versions.length;
}

function review(next, action, warning) {
  validate(next);
  pending = {next, action, revision};
  el('before').textContent = pretty(state);
  el('after').textContent = pretty(next);
  el('heading').textContent = 'Review ' + action;
  el('permission').hidden = !warning;
  el('warning').textContent = warning || '';
  el('apply').disabled = Boolean(warning);
  el('apply').textContent = 'Apply ' + action;
  el('review').hidden = false;
  el('heading').focus();
}

async function attempt(task) {
  invalidate();
  const ticket = revision;
  show('Checking…');
  try {
    const finish = await task();
    if (ticket === revision) {
      show('');
      finish();
    }
  } catch (error) {
    if (ticket === revision) show(error instanceof SyntaxError || error instanceof TypeError
      ? 'Cannot read the snapshot or reach the runner. Collection unchanged.' : error.message);
  }
}

async function run(operation, id, request) {
  const body = JSON.stringify({app:'store', operation,
    input:{collection:state, object_id:id, storage_request:request}});
  if (new TextEncoder().encode(body).length > 32768) throw Error('Request too large.');
  const {token} = await (await fetch('/demos/session')).json();
  const response = await fetch('/demos/run', {method:'POST', body,
    headers:{'Content-Type':'application/json', 'X-Demo-Token':token}});
  if (!response.ok) throw Error('Preview failed. Check the live ID, destination and local runner.');
  return (await response.json()).result;
}

el('editor').oninput = () => { invalidate(); controls(); };
el('action').onchange = () => { invalidate(); controls(); };
el('editor').onsubmit = event => {
  event.preventDefault();
  attempt(async () => {
    const id = el('key').value;
    const action = el('action').value;
    if (!validId(id)) throw Error('Enter a nonblank item ID.');
    const request = {};
    let warning = '';
    if (action === 'save') {
      request.value = el('value').value;
      if (Object.hasOwn(state.items, id)) {
        // The CLI transforms a disposable copy. Only Apply can commit it.
        request.replace = true;
        warning = 'Overwrite the existing text for ' + JSON.stringify(id);
      }
    } else if (action === 'copy') {
      request.to = el('to').value;
      if (!validId(request.to)) throw Error('Enter a new destination ID.');
    } else if (action === 'delete') {
      request.confirm = id;
      warning = 'Delete ' + JSON.stringify(id) + ' from the live collection';
    } else if (action === 'archive') {
      warning = 'Move ' + JSON.stringify(id) + ' out of live items';
    }
    const result = await run(action, id, request);
    return () => {
      if (action === 'load') {
        el('value').value = result.receipt.value;
        el('action').value = 'save';
        controls();
        el('value').focus();
        show('Loaded into editor. Preview any edits before saving.');
      } else review(result.object_state, action, warning);
    };
  });
};

el('consent').onchange = () => { el('apply').disabled = !el('consent').checked; };
el('apply').onclick = () => {
  if (!pending || pending.revision !== revision ||
      (!el('permission').hidden && !el('consent').checked)) return;
  const {next, action} = pending;
  if (action === 'undo') versions.pop();
  else {
    versions.push(state);
    if (versions.length > 20) versions.shift();
  }
  state = next;
  invalidate();
  el('editor').reset();
  controls();
  render();
  show('Applied ' + action + '. Export a snapshot to keep this version.');
  el('key').focus();
};
el('cancel').onclick = () => { invalidate(); show('Cancelled. Collection unchanged.'); el('key').focus(); };
el('undo').onclick = () => {
  invalidate();
  if (versions.length) review(versions.at(-1), 'undo', 'Replace the collection with the preceding version');
};
el('file').onchange = () => {
  const file = el('file').files[0];
  el('file').value = '';
  if (!file) return invalidate();
  attempt(async () => {
    if (file.size > limit + 256) throw Error('Snapshot too large.');
    const next = await decode(await file.arrayBuffer());
    return () => review(next, 'restore', 'Replace all live and archived items with this snapshot');
  });
};
el('export').onclick = () => attempt(async () => {
  const raw = await encode(state);
  return () => {
    const url = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'store-' + Date.now() + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    show('Download requested. Keep the plaintext snapshot private.');
  };
});
el('theme').onclick = () => el('theme').setAttribute('aria-pressed',
  String(document.documentElement.classList.toggle('dark')));
controls();
render();

// An optional Work caller can propose a save. The collection stays Store-owned.
export function cancelDocument() {
  if (fromWork) {
    invalidate();
    show('Work changed. Request a fresh Store preview.');
  }
}
export function previewDocument(id, value) {
  if (!validId(id)) throw Error('Choose a nonblank Store item ID.');
  if (pending || el('value').value || el('key').value || el('to').value)
    throw Error('Finish or clear the existing Store edit before sending a copy.');
  const replace = Object.hasOwn(state.items, id);
  const task = attempt(async () => {
    const result = await run('save', id, {value, replace});
    return () => review(result.object_state, 'save', replace
      ? 'Overwrite the existing text for ' + JSON.stringify(id) : '');
  });
  fromWork = true;
  el('status').scrollIntoView();
  return task;
}

el('clear-editor').onclick = () => {
  if ((el('key').value || el('value').value || el('to').value) &&
      !window.confirm('Clear the item editor and its draft? Saved items will stay unchanged.')) return;
  invalidate();
  el('editor').reset();
  controls();
  el('key').focus();
};
