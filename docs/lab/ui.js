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
