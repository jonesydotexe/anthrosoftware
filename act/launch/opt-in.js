// Appended only to the private server's copy of play.js, before app.js starts.
// Keep live recipe initialization behind an explicit action on each new route.
(() => {
  const live = playground;
  playground = function (name, previous, example) {
    const panel = document.createElement('section');
    panel.className = 'play';
    const note = document.createElement('p');
    note.textContent = 'Live examples run immediately and repeat as you edit. For one run, use the JSON editor below.';
    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'primary';
    start.id = 'enable-live';
    start.textContent = 'Run live example';
    start.addEventListener('click', () => {
      const form = live(name, previous, example);
      panel.replaceWith(form);
      form.querySelector('input,select,button')?.focus();
    }, {once:true});
    panel.append(note, start);
    return panel;
  };
})();
