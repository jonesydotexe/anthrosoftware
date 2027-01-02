'use strict';
const byId = id => document.getElementById(id);
const model = JSON.parse(byId('model').textContent);
const app = byId('app'), op = byId('op'), undo = byId('undo');
const title = s => s[0].toUpperCase() + s.slice(1);
const historyStack = [];
let state = {};
for (const [domain, names] of Object.entries(model.groups)) {
  const group = document.createElement('optgroup');
  group.label = title(domain);
  for (const name of names) group.append(new Option(title(name), name));
  app.append(group);
}
app.value = 'work';
for (const name of model.operations) op.add(new Option(title(name), name));

function choices(before, id) {
  const peer = Object.keys(before).find(k => k !== id && before[k] === 'active');
  const key = (before[id] || 'absent') + '/' + (peer ? 'active' : 'absent');
  return {peer, rules: model.transitions[key]};
}

function transition(before, id, action) {
  if (!Object.hasOwn(model.purposes, id)) return null;
  const {peer, rules} = choices(before, id);
  if (!rules || !Object.hasOwn(rules, action)) return null;
  const next = {...before};
  const change = rules[action];
  if (change.work) next[id] = change.work;
  else delete next[id];
  if (peer) next[peer] = change.plan;
  return next;
}

function preview() {
  const id = app.value;
  const next = transition(state, id, op.value);
  if (!next) return;
  const changes = [...new Set([...Object.keys(state), id])]
    .filter(k => state[k] !== next[k])
    .map(k => title(k) + ' · ' + (state[k] || 'absent') + ' → ' + (next[k] || 'closed'));
  byId('preview').textContent = changes.join(' / ');
  byId('apply').textContent = title(op.value) + ' ' + title(id);
  byId('record').textContent = 'python3 anthro launch ' + op.value + '\n' +
    JSON.stringify({application_id:id, lifecycle_action:state}) + '\n\nExpected result\n' +
    JSON.stringify({session_id:id, session_state:next});
}

function demoPath(id) {
  if (!model.local || !Object.hasOwn(model.purposes, id) || !/^[a-z]+$/.test(id)) return null;
  return '/demos/#' + id;
}

function selectApp() {
  const path = demoPath(app.value);
  const visit = byId('visit');
  visit.removeAttribute('href');
  byId('navigation').hidden = !path;
  if (path) {
    visit.href = path;
    visit.textContent = 'Open ' + title(app.value) + ' demo ↗';
  } else if (model.local) {
    byId('apply').disabled = true;
    return;
  }
  byId('apply').disabled = false;
  const {rules} = choices(state, app.value);
  byId('purpose').textContent = model.purposes[app.value];
  for (const option of op.options) option.disabled = !Object.hasOwn(rules, option.value);
  op.value = Object.keys(rules)[0];
  for (const item of byId('sessions').children)
    item.setAttribute('aria-current', String(item.value === app.value));
  preview();
}

function render(message) {
  const list = byId('sessions');
  list.replaceChildren();
  for (const [name, status] of Object.entries(state)) {
    const item = document.createElement('button');
    item.value = name;
    item.textContent = title(name);
    const badge = document.createElement('span');
    badge.textContent = status;
    badge.className = status;
    item.append(badge);
    item.onclick = () => { app.value = name; selectApp(); op.focus(); };
    list.append(item);
  }
  if (message) byId('status').textContent = message;
  undo.disabled = !historyStack.length;
  selectApp();
}
app.onchange = selectApp;
op.onchange = preview;
byId('apply').onclick = () => {
  const next = transition(state, app.value, op.value);
  if (!next) return;
  historyStack.push(state);
  if (historyStack.length > 50) historyStack.shift();
  state = next;
  render(byId('preview').textContent);
  app.focus();
};
undo.onclick = () => {
  if (!historyStack.length) return;
  state = historyStack.pop();
  render('Previous session list restored. ' + Object.keys(state).length + ' sessions.');
  if (undo.disabled) app.focus();
};
byId('theme').onclick = event => {
  event.currentTarget.setAttribute('aria-pressed', String(document.documentElement.classList.toggle('dark')));
};
render();
