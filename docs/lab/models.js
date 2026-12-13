import { digest } from './crypto.js';

export const logs = {
  bluesecret: [
    [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    [1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0],
  ],
  tonecom: [
    [2, 3, 9, 2, 3, 8, 1, 3, 4, 9, 1, 2],
    [8, 3, 1, 3, 9, 4, 2, 8, 3, 1, 9, 3],
  ],
};
export function compare(id, paired, limit) {
  const [a, other] = logs[id];
  const b = !paired ? other : id === 'tonecom' ? [3, 2, 8, 3, 4, 9, 2, 2, 1, 8, 1, 4] : [...a];
  const shared = a.map((v, i) => Math.min(v, b[i]) >= limit);
  const matches = shared.filter(Boolean).length;
  const active = a.filter((v, i) => Math.max(v, b[i]) >= limit).length;
  const percent = active ? (100 * matches) / active : 0;
  return { a, b, shared, matches, percent, review: id === 'tonecom' ? matches >= 3 : percent >= 75 };
}

export async function append(entries, body) {
  const previous = entries.at(-1)?.hash ?? '0'.repeat(64);
  return [...entries, { body, hash: await digest(previous + body) }];
}
export async function verify(entries, checkpoint) {
  let previous = '0'.repeat(64);
  for (const [i, { body, hash }] of entries.entries()) {
    previous = await digest(previous + body);
    if (previous !== hash) return 'Mismatch at row ' + (i + 1);
  }
  return previous === checkpoint ? 'Verified' : 'Checkpoint mismatch';
}

export function redact(text, names) {
  const tokens = new Map();
  const counts = { email: 0, phone: 0, name: 0 };
  function tag(type, match) {
    const key = type + ':' + match.toLowerCase();
    if (!tokens.has(key)) tokens.set(key, '[' + type + ' ' + ++counts[type] + ']');
    return tokens.get(key);
  }
  const list = names
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  // Escape the literal names before constructing the bounded pattern.
  const literals = list.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const email = /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/;
  const phone = /(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}(?!\d)/;
  let pattern = '(' + email.source + ')|(' + phone.source + ')';
  if (literals) pattern += '|(?<![\\p{L}\\p{N}])(?:' + literals + ')(?![\\p{L}\\p{N}])';
  return text.replace(new RegExp(pattern, 'giu'), (s, e, p) => tag(e ? 'email' : p ? 'phone' : 'name', s));
}

export const planned = [
  [0, 10],
  [15, 10],
  [34, 16],
  [54, 16],
  [69, 7],
  [82, 7],
];
export function distance([x, y], [a, b], [c, d]) {
  const dx = c - a,
    dy = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a - t * dx, y - b - t * dy);
}
export function flight(detour) {
  const track = [
    [0, 10],
    [8, 10.4],
    [15, 9.6],
    [24, 13],
    [34, 16.5],
    [44, detour ? 22 : 15.7],
    [54, detour ? 19 : 16],
    [61, 12],
    [69, 7.6],
    [76, 6.8],
    [82, 7],
  ];
  const gaps = track.map((p) => Math.min(...planned.slice(1).map((b, i) => distance(p, planned[i], b))));
  return { track, gaps, max: Math.max(...gaps) };
}

export const routes = [
  { to: 'Notes', path: [0, 1], data: 'Draft text stays on the device.' },
  { to: 'Backup', path: [0, 2, 3], data: 'The app sends a copy of the draft to its cloud backup.' },
  { to: 'Analytics', path: [0, 2, 4, 5], data: 'A third party receives a usage event and device type.' },
];
export const nodes = [
  ['Phone', -295, -38, 0],
  ['Notes', -210, 53, 125],
  ['App', -50, 6, -55],
  ['Backup', 45, -55, -150],
  ['Events', 172, 60, 100],
  ['Analytics', 287, -34, 0],
];
export function project([, x, y, z], angle) {
  const r = (angle * Math.PI) / 180;
  const depth = x * Math.sin(r) + z * Math.cos(r);
  const scale = 800 / (900 - depth * 0.5);
  return [450 + (x * Math.cos(r) - z * Math.sin(r)) * scale, 132 + (y + depth * 0.19) * scale, scale];
}
export const fields = ['Member ID', 'Booking code', 'Locker number'];
export function matchField(label) {
  const choices = [/\bmember\b/i, /\bbooking\b/i, /\blocker\b/i];
  const found = choices.map((re, i) => (re.test(label) ? i : -1)).filter((i) => i >= 0);
  return found.length === 1 ? found[0] : -1;
}
const permissions = [
  ['Writer', 'Editor', 'Public summary'],
  ['Editor', 'Archive', 'Public summary'],
];
export function allowed(sender, recipient, payload) {
  return permissions.some(([s, r, p]) => s === sender && r === recipient && p === payload);
}
