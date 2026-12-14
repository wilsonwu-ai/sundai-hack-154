export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
export function button(label, fn, cls = '') {
  const b = el('button', cls, label);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
export function field(label, input) {
  return el('label', 'field', el('span', '', label), input);
}
export function select(items, index = 0) {
  const s = el('select');
  items.forEach((item) => s.add(new Option(item, item)));
  s.selectedIndex = index;
  return s;
}
export function input(value, maxLength = 100) {
  const node = el('input');
  node.value = value;
  node.maxLength = maxLength;
  node.autocomplete = 'off';
  return node;
}
export function range(min, max, value) {
  const slider = el('input');
  Object.assign(slider, { type: 'range', min, max, value });
  return slider;
}
export function link(name, url) {
  const a = el('a', '', name);
  a.href = url;
  return a;
}
/**
 * Turns an idea's `built` entry (a project another team made at Hack 154) into
 * [label, url] pairs that link() accepts: one for the repo and, when the team published
 * one, one for its demo. Returns an empty list when the idea has no `built` entry.
 * main.js shows these next to the idea's source and reference links, in the same style.
 */
export function builtLinks(built) {
  if (!built) return [];
  const links = [['Built at Hack 154: ' + built.name, built.repo]];
  if (built.demo) links.push([built.name + ' demo', built.demo]);
  return links;
}
