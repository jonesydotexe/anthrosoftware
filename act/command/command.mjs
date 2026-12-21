const el = id => document.getElementById(id);
const mode = el('mode'), tool = el('tool'), target = el('target'), args = el('args');
const say = text => { el('status').textContent = text; };
const drafts = new Map();
let routes, version = 0, pending, timer;
const hints = {
  execute:'Supply one object. The selected tool owns the transformation.',
  automate:'Supply up to 100 independent objects. Results follow input order. A rejected row fails the batch.',
  direct:'Inspect the permitted route and fields without dispatching the tool.',
  control:'Simulation only. Set paused to true or false to model a queue state.',
  stop:'Simulation only. Supply a list to count cancelled entries. No processes are stopped.'
};

function reset(message = 'Review the request before running.') {
  version++;
  clearTimeout(timer);
  pending = null;
  el('consent').checked = false;
  el('run').disabled = true;
  el('result').hidden = el('review').hidden = el('approval').hidden = true;
  el('output').textContent = el('payload').textContent = '';
  say(message);
}

function key() { return [mode.value,tool.value,target.value].join('/'); }

function example() {
  const row = routes[tool.value][target.value];
  return JSON.stringify({execute:row, automate:[row,row], control:{paused:true},
    stop:[row], direct:{}}[mode.value], null, 2);
}

function configure() {
  reset();
  el('guide').textContent = hints[mode.value];
  el('editor').hidden = mode.value === 'direct';
  args.value = drafts.get(key()) ?? example();
}

function targets() {
  target.replaceChildren(...Object.keys(routes[tool.value]).map(name => new Option(name,name)));
  if (tool.value === 'work') target.value = 'calculate';
  configure();
}

function request() {
  return {mode:mode.value, tool:tool.value, target:target.value, json:args.value};
}

async function call(operation, input) {
  const body = JSON.stringify({app:'command',operation,input});
  if (new TextEncoder().encode(body).length > 32768) throw Error('Request exceeds 32 KiB.');
  const {token} = await (await fetch('/demos/session')).json();
  const response = await fetch('/demos/run', {method:'POST',body,
    headers:{'Content-Type':'application/json','X-Demo-Token':token}});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Request failed. Review the inputs.');
  return data.result;
}

function failure(error, id) {
  if (id === version) reset(error instanceof TypeError ? 'Local runner unavailable.' : error.message);
}

el('request').onsubmit = async event => {
  event.preventDefault();
  reset('Inspecting route…');
  const id = version;
  const data = request();
  try {
    const result = await call('direct', data);
    if (id !== version) return;
    const route = result.details.route.join(' → ');
    el('route').textContent = route + ' · Tool fields: ' + result.details.fields.join(', ');
    el('payload').textContent = result.review;
    el('review').hidden = false;
    say('Route checked. No target operation executed.');
    if (result.ticket) {
      const simulation = ['control','stop'].includes(data.mode);
      pending = {data, result, simulation};
      el('permission').textContent = simulation ? 'Simulate ' + data.mode + ' once' :
        'Allow ' + data.mode + ' once for ' + route;
      el('run').textContent = simulation ? 'Simulate once' : 'Run once';
      el('approval').hidden = false;
      timer = setTimeout(() => reset('Preview expired. Review again.'), 120000);
    }
    el('heading').focus();
  } catch (error) { failure(error,id); }
};

el('run').onclick = async () => {
  if (!pending || !el('consent').checked) return;
  const {data,result,simulation} = pending;
  if (JSON.stringify(request()) !== JSON.stringify(data)) return reset('Request changed. Review again.');
  reset('Processing locally…');
  const id = version;
  el('fields').disabled = true;
  try {
    const response = await call(data.mode, {ticket:result.ticket, review:result.review, consent:true});
    if (id !== version) return;
    el('kind').textContent = simulation ? 'Simulated queue result' : data.tool + ' → ' + data.target;
    el('output').textContent = response.output;
    el('result').hidden = false;
    say(simulation ? 'Simulation complete. No queue changed.' : 'Completed locally.');
    el('heading').focus();
  } catch (error) { failure(error,id); }
  finally { el('fields').disabled = false; }
};
el('consent').onchange = () => { el('run').disabled = !pending || !el('consent').checked; };
el('cancel').onclick = () => { reset('Preview cleared.'); el('preview').focus(); };
el('download').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([el('output').textContent+'\n'], {type:'application/json'}));
  link.download = 'command-result.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
};
el('theme').onclick = () => el('theme').setAttribute('aria-pressed',
  String(document.documentElement.classList.toggle('dark')));
args.oninput = () => { drafts.set(key(),args.value); reset(); };
el('example').onclick = () => {
  if (drafts.has(key()) && !confirm('Replace this draft with the example?')) return;
  drafts.delete(key());
  configure();
};
mode.onchange = target.onchange = configure;
tool.onchange = targets;
try {
  routes = await (await fetch('/routes')).json();
  for (const name of Object.keys(routes)) tool.add(new Option(name,name));
  targets();
  el('fields').disabled = false;
} catch { say('Unable to load permitted routes. Restart the local runner.'); }
