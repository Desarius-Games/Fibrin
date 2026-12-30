'use strict';

const languages = document.querySelector('#languages');
function updateLinks() {
  for (const link of languages.querySelectorAll('a')) link.hash = location.hash;
}
updateLinks();
window.addEventListener('hashchange', updateLinks);
document.addEventListener('click', event => {
  if (!languages.contains(event.target) || event.target.closest('a')) languages.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && languages.open) {
    languages.open = false;
    languages.querySelector('summary').focus();
  }
});

for (const button of document.querySelectorAll('.copy')) {
  const code = button.parentNode.querySelector('code');
  const label = button.textContent;
  let timer;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(code);
      if (!document.execCommand('copy')) return;
      selection.removeAllRanges();
    }
    button.textContent = button.dataset.copied;
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = label; }, 1800);
  });
}

const range = document.getElementById('players');
const mesh = document.getElementById('mesh');
const relay = document.getElementById('relay');
function element(type, attributes) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', type);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  return el;
}
function drawNetwork() {
  const n = range.valueAsNumber;
  const points = Array.from({length: n}, (_, i) => {
    const angle = (i / n - .25) * 2 * Math.PI;
    return [Math.cos(angle) * 98, Math.sin(angle) * 98].map(x => x.toFixed(2));
  });
  const nodes = element('g', {fill: 'currentColor'});
  let first = '';
  let edges = '', spokes = '';
  for (const [i, p] of points.entries()) {
    nodes.append(element('circle', {cx: p[0], cy: p[1], r: n > 32 ? 2.4 : 4}));
    for (let j = 0; j < i; ++j) edges += 'M' + p + 'L' + points[j];
    if (i > 0) first += 'M' + p + 'L' + points[0];
    spokes += 'M' + p + 'L0 0';
  }
  mesh.replaceChildren(
    element('path', {d: edges, stroke: 'currentColor', 'stroke-width': .7, opacity: Math.min(.55, 11 / n)}),
    element('path', {d: first, stroke: 'currentColor', 'stroke-width': .75, opacity: .7}),
    nodes
  );
  relay.replaceChildren(
    element('path', {d: spokes, stroke: 'currentColor', opacity: .63}),
    nodes.cloneNode(true), element('rect', {x: -6, y: -6, width: 12, height: 12, fill: 'white'})
  );
  document.getElementById('count').value = n;
  document.getElementById('pairs').textContent = n * (n - 1) / 2;
  document.getElementById('links').textContent = n;
}
range.disabled = false;
range.addEventListener('input', drawNetwork);
drawNetwork();
