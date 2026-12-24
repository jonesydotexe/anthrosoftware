const get = id => document.getElementById(id);
const board = get('board');
const bounds = [960, 600];
const colors = {Log:'#e1b68c', Map:'#a8ce91', Notes:'#a0bdcf', Plan:'#c2afd6'};
let current = {Log:[50,70,190,160], Map:[290,120,210,200],
  Notes:[580,60,200,170], Plan:[620,350,200,160]};
const names = Object.keys(current);
const past = [], future = [];
let draft = null, gesture = null, version = 0;
const selected = () => names.filter(name => get(name).checked);
const say = text => { get('status').textContent = text; };
const number = id => get(id).valueAsNumber;

function svg(tag, attrs) {
  const node = document.createElementNS(board.namespaceURI, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

for (const name of names) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = name;
  input.checked = true;
  const info = document.createElement('span');
  info.id = name + '-info';
  label.append(input, name, info);
  get('list').append(label);
}

function render(layout = current) {
  board.replaceChildren();
  const targets = selected();
  // Selected surfaces paint last so an obscured surface remains reachable by list.
  for (const name of names.slice().sort((a,b) => targets.includes(a) - targets.includes(b))) {
    const [x,y,w,h] = layout[name];
    const group = svg('g', {'data-name':name, transform:'translate(' + x + ' ' + y + ')',
      class:targets.includes(name) ? 'selected' : ''});
    group.append(svg('rect', {class:'frame',width:w,height:h,rx:Math.min(12,w/5,h/5),fill:colors[name]}));
    if (w >= 145 && h >= 75) {
      const title = svg('text', {x:14,y:40});
      title.textContent = name;
      group.append(title);
    }
    const side = Math.min(38,w/2,h/2);
    group.append(svg('rect',{class:'handle',x:w-side,y:h-side,width:side,height:side,rx:side/5}));
    board.append(group);
    get(name+'-info').textContent = x + ', ' + y + ' / ' + w + ' × ' + h;
  }
  get('mode').textContent = gesture ? 'Dragging' : draft ? 'Preview' : 'Current layout';
  get('apply').disabled = get('cancel').disabled = !draft;
  get('undo').disabled = !past.length;
  get('redo').disabled = !future.length;
}

function clear(message = 'Preview a change to review its effect.') {
  version++;
  draft = null;
  gesture = null;
  render();
  say(message);
}

function setFields() {
  for (const group of document.querySelectorAll('[data-op]')) {
    group.hidden = group.dataset.op !== get('action').value;
    for (const field of group.querySelectorAll('input,select')) field.disabled = group.hidden;
  }
}

function rules(op) {
  switch (op) {
    case 'move': return {offset:[number('dx'), number('dy')]};
    case 'resize': return {size:[number('width'), number('height')]};
    case 'align': return {edge:get('edge').value};
    case 'group': return {origin:[number('x'),number('y')], gap:number('gap')};
    case 'tile': return {columns:number('columns')};
  }
}

async function preview() {
  clear('Checking bounds…');
  const ticket = version;
  const names = selected();
  if (!names.length) return say('Select at least one surface.');
  const operation = get('action').value;
  const surfaces = Object.fromEntries(names.map(name => [name,current[name]]));
  const input = {surfaces,bounds,layout_rules:rules(operation)};
  try {
    const {token} = await (await fetch('/demos/session')).json();
    const response = await fetch('/demos/run', {method:'POST',
      headers:{'Content-Type':'application/json','X-Demo-Token':token},
      body:JSON.stringify({app:'arrange',operation,input})});
    if (ticket !== version) return;
    if (!response.ok) return say(response.status === 400
      ? 'Layout rejected. Check canvas bounds, positive sizes and column count.'
      : 'Runner unavailable or busy. Try again.');
    const {result} = await response.json();
    if (ticket !== version) return;
    const next = {...current};
    for (const name of names) next[name] = [...result.positions[name], ...result.sizes[name]];
    if (JSON.stringify(next) === JSON.stringify(current)) return say('No change to apply.');
    draft = next;
    render(draft);
    say('Preview ' + operation + ' · ' + names.join(', ') + '. Apply or cancel.');
    get('apply').focus();
  } catch {
    if (ticket === version) clear('Cannot reach the local runner. Layout unchanged.');
  }
}

get('controls').oninput = () => { setFields(); clear(); };
get('controls').onsubmit = event => { event.preventDefault(); preview(); };
get('list').onchange = () => clear();
for (const id of ['all','none']) get(id).onclick = () => {
  for (const name of names) get(name).checked = id === 'all';
  clear();
};
get('apply').onclick = () => {
  if (!draft) return;
  past.push(current);
  if (past.length > 50) past.shift();
  current = draft;
  future.length = 0;
  clear('Applied. Undo is available.');
};
get('cancel').onclick = () => clear('Cancelled. Layout unchanged.');
get('undo').onclick = () => {
  if (!past.length) return;
  future.push(current);
  current = past.pop();
  clear('Undone.');
};
get('redo').onclick = () => {
  if (!future.length) return;
  past.push(current);
  current = future.pop();
  clear('Redone.');
};
get('theme').onclick = () => get('theme').setAttribute('aria-pressed',
  String(document.documentElement.classList.toggle('dark')));
get('export').onclick = () => {
  const link = document.createElement('a');
  link.download = 'arrange.json';
  link.href = URL.createObjectURL(new Blob([JSON.stringify({bounds,surfaces:current})+'\n'],
    {type:'application/json'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
};

function point(event) {
  return new DOMPoint(event.clientX,event.clientY).matrixTransform(board.getScreenCTM().inverse());
}
const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
board.onpointerdown = event => {
  const name = event.target.closest('g')?.dataset.name;
  if (!name || gesture || event.button !== 0 || !event.isPrimary) return;
  const resize = event.target.classList.contains('handle');
  board.setPointerCapture(event.pointerId);
  for (const key of names) get(key).checked = key === name;
  version++;
  draft = null;
  gesture = {id:event.pointerId,name,start:point(event),resize};
  get('action').value = resize ? 'resize' : 'move';
  setFields();
  render();
  say('Release to preview. Escape cancels.');
};
function drag(event) {
  const {name,start,resize} = gesture;
  const [x,y,w,h] = current[name];
  const cursor = point(event);
  const dx = Math.round(cursor.x-start.x), dy = Math.round(cursor.y-start.y);
  const rect = [...current[name]];
  if (resize) {
    rect[2] = clamp(w+dx,1,bounds[0]-x);
    rect[3] = clamp(h+dy,1,bounds[1]-y);
    get('width').value = rect[2];
    get('height').value = rect[3];
  } else {
    rect[0] = clamp(x+dx,0,bounds[0]-w);
    rect[1] = clamp(y+dy,0,bounds[1]-h);
    get('dx').value = rect[0]-x;
    get('dy').value = rect[1]-y;
  }
  render({...current,[name]:rect});
}
board.onpointermove = event => { if (gesture?.id === event.pointerId) drag(event); };
board.onpointerup = event => {
  if (gesture?.id !== event.pointerId) return;
  drag(event);
  gesture = null;
  preview();
};
board.onpointercancel = board.onlostpointercapture = event => {
  if (gesture?.id === event.pointerId) clear('Drag cancelled.');
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') clear('Cancelled. Layout unchanged.');
});
setFields();
render();
