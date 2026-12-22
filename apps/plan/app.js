import {pauseControls, runLocal, downloadFile} from '../express/local.mjs';
const byId = id => document.getElementById(id);
const form = document.querySelector('form');
const statusLine = document.querySelector('[role=status]');
const rows = byId('tasks');
const removed = [];
let snapshot;

function clearPreview() {
  snapshot = null;
  byId('download').disabled = true;
  byId('result').replaceChildren();
  byId('conflicts').replaceChildren();
  statusLine.textContent = 'Calculate again to see changes.';
}
form.oninput = clearPreview;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function refreshRows() {
  [...rows.children].forEach((row,i) => {
    row.querySelector('legend').textContent = 'Task ' + (i+1);
    row.querySelector('button').disabled = rows.childElementCount === 1;
  });
  byId('add').disabled = rows.childElementCount >= 256;
  byId('undo').disabled = !removed.length || byId('add').disabled;
}
function addTask(name='', minutes=10, after='') {
  const row = document.createElement('fieldset');
  row.append(document.createElement('legend'));
  for (const [key,label,value] of [['task','Name',name],['minutes','Minutes',minutes],['after','After (optional)',after]]) {
    const field = element('label',label);
    const input = document.createElement('input');
    input.name = key;
    if (key === 'minutes') Object.assign(input,{type:'number',min:'1',max:'1000000000000'});
    input.required = key !== 'after';
    input.value = value;
    field.append(input);
    row.append(field);
  }
  const remove = element('button','Remove task');
  remove.type = 'button';
  remove.onclick = () => {
    removed.push({row,index:[...rows.children].indexOf(row)});
    row.remove();
    refreshRows();
    clearPreview();
    byId('undo').focus();
  };
  row.append(remove);
  rows.append(row);
  refreshRows();
  return row;
}
addTask('Pack',15);
addTask('Map');
addTask('Walk',10,'Pack, Map');
byId('add').onclick = () => {
  clearPreview();
  addTask().querySelector('input').focus();
};
byId('undo').onclick = () => {
  const {row,index} = removed.pop();
  rows.insertBefore(row,rows.children[index] || null);
  refreshRows();
  clearPreview();
  row.querySelector('input').focus();
};

function names(value) {
  const items = value.split(',').map(s=>s.trim());
  if (items.includes('') || new Set(items).size !== items.length)
    throw Error('Use distinct, nonempty names in each comma-separated list.');
  return items;
}
function readPlan() {
  const tasks = Object.create(null);
  for (const row of rows.children) {
    const {task, minutes, after} = row.elements;
    const name = task.value.trim();
    if (!name || name.includes(',') || Object.hasOwn(tasks,name))
      throw Error('Give each task a unique name without commas.');
    tasks[name] = {minutes:minutes.valueAsNumber,after:after.value.trim()?names(after.value):[]};
  }
  for (const [name,task] of Object.entries(tasks)) {
    for (const dep of task.after) {
      if (!Object.hasOwn(tasks,dep)) throw Error(name+' depends on missing task '+dep+'.');
    }
  }
  const constraints = {start:byId('start').valueAsNumber};
  if (byId('deadline').value !== '') {
    constraints.deadline = byId('deadline').valueAsNumber;
    if (constraints.deadline < constraints.start) throw Error('Deadline must be at or after the start.');
  }
  return {tasks,resources:names(byId('people').value),constraints};
}

function render(operation,{schedule,conflicts}) {
  const timed = ['allocate','schedule'].includes(operation);
  statusLine.textContent = conflicts.length ? 'Check '+conflicts.length+' conflict(s) below.' :
    timed ? 'All tasks fit the time available.' : 'Preview ready. Schedule or allocate to check deadlines.';
  for (const issue of conflicts) {
    byId('conflicts').append(element('p',issue.blocked_by_cycle ?
      'Blocked by a dependency cycle: '+issue.blocked_by_cycle.join(', ') :
      issue.task+' finishes '+issue.late_by+' min late.'));
  }
  const list = document.createElement('ol');
  if (timed) {
    for (const row of schedule)
      list.append(element('li',row.task+' · '+row.resource+' · '+row.start+'–'+row.end+' min'));
  } else if (operation === 'intend') {
    list.append(element('li',schedule.minutes+' min total effort · '+schedule.tasks.length+' tasks'));
  } else if (operation === 'prepare') {
    list.append(element('li','Ready: '+(schedule.ready.join(', ') || 'none')),
                element('li','Resources: '+schedule.resources.join(', ')));
  } else {
    for (const name of schedule) list.append(element('li',name));
  }
  byId('result').append(list);
}

form.onsubmit = async event => {
  event.preventDefault();
  clearPreview();
  const operation = byId('mode').value;
  let input;
  try { input = readPlan(); }
  catch (error) { statusLine.textContent = error.message; statusLine.focus(); return; }
  const controls = form.querySelector('fieldset');
  const resume = pauseControls(controls);
  let destination;
  statusLine.textContent = 'Calculating…';
  try {
    const result = await runLocal({app:'plan',operation,input});
    render(operation,result);
    destination = statusLine;
    snapshot = {version:1,operation,input,result};
    byId('download').disabled = false;
  } catch (error) {
    statusLine.textContent = error instanceof RangeError ? 'Shorten the input to fit the 32 KiB local limit.' :
      'Calculation failed. Check the local runner and retry. Tasks are unchanged.';
  } finally {
    resume(destination);
  }
};
byId('download').onclick = () => {
  downloadFile('plan.json',JSON.stringify(snapshot,null,2));
};
