import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ideas } from '../docs/lab/ideas.js';
// ui.js only touches `document` inside its element helpers, so builtLinks loads fine in Node.
import { builtLinks } from '../docs/lab/ui.js';
import { digest, encrypted, attest } from '../docs/lab/crypto.js';
import {
  append,
  verify,
  redact,
  matchField,
  allowed,
  compare,
  flight,
  distance,
  project,
  nodes,
} from '../docs/lab/models.js';

test('each of the eleven ideas has a distinct route and four STAR sections', () => {
  assert.equal(new Set(ideas.map((i) => i.id)).size, 11);
  assert.equal(new Set(ideas.map((i) => i.author)).size, 9);
  const art = readFileSync('docs/lab/art.svg', 'utf8');
  for (const idea of ideas) {
    assert.equal(idea.star.filter(Boolean).length, 4);
    assert.equal(idea.labels.length, 3);
    for (const icon of idea.picture ?? []) assert.ok(art.includes('id="' + icon + '"'));
  }
});
// Task: link each idea that another Hack 154 team built for real, and only those.
test('seven ideas link to the project another Hack 154 team built, the rest link to none', () => {
  const built = Object.fromEntries(ideas.filter((i) => i.built).map((i) => [i.id, i.built.name]));
  assert.deepEqual(built, {
    bluesecret: 'MalCom',
    'sqlite-ledger': 'SQLite Ledger',
    tonecom: 'MalCom',
    network: 'Vision Pro Quantum Lab',
    rust: 'verissl',
    keywords: 'Sealed Message',
    babelguard: 'BabelGuard',
  });
  for (const idea of ideas.filter((i) => i.built)) assert.match(idea.built.repo, /^https:\/\/github\.com\//);
  assert.deepEqual(builtLinks(undefined), []);
  assert.deepEqual(builtLinks(ideas.find((i) => i.id === 'sqlite-ledger').built), [
    ['Built at Hack 154: SQLite Ledger', 'https://github.com/LastByteLLC/sqlite-ledger'],
    ['SQLite Ledger demo', 'https://lastbytellc.github.io/sqlite-ledger/'],
  ]);
});
test('both sample monitors distinguish shared peaks and background activity', () => {
  for (const [id, min, count] of [
    ['bluesecret', 1, 4],
    ['tonecom', 7, 3],
  ]) {
    assert.equal(compare(id, true, min).matches, count);
    assert.equal(compare(id, true, min).review, true);
    assert.equal(compare(id, false, min).review, false);
  }
  assert.equal(compare('tonecom', true, 10).matches, 0);
});
test('linked hashes catch an edit, reorder, truncation and rewrite against an external checkpoint', async () => {
  let rows = [];
  for (const word of ['a', 'b', 'c']) rows = await append(rows, word);
  const saved = rows.at(-1).hash;
  assert.equal(await verify(rows, saved), 'Verified');
  assert.equal(await verify([...rows].reverse(), saved), 'Mismatch at row 1');
  assert.equal(await verify(rows.slice(0, 2), saved), 'Checkpoint mismatch');
  assert.equal(await verify(await append(rows.slice(0, 2), 'd'), saved), 'Checkpoint mismatch');
  rows[1].body = 'x';
  assert.equal(await verify(rows, saved), 'Mismatch at row 2');
});
test('encrypted field selection reveals one value and refuses ambiguous labels', async () => {
  assert.equal(matchField('Member or booking number'), -1);
  assert.equal(matchField('Unknown'), -1);
  for (const [i, name] of ['Member ID', 'Booking code', 'Locker number'].entries()) {
    const ans = await encrypted({ kind: 'forms', field: matchField(name) });
    assert.equal(ans.value, [154, 427, 861][i]);
  }
  await assert.rejects(encrypted({ kind: 'forms', field: -1 }));
});
test('projections change with depth', () => {
  for (const n of nodes) {
    assert.notDeepEqual(project(n, 45), project(n, 0));
    for (const a of [-60, 0, 60]) assert.ok(project(n, a).every(Number.isFinite));
  }
});
test('text masks literal names, including punctuation and repeated contacts', () => {
  assert.equal(
    redact('A.* and A.* call (555) 123-4567, +1 222 555 1212.', 'A.*'),
    '[name 1] and [name 1] call [phone 1], [phone 2].',
  );
  assert.equal(redact('Ana, ANa@example.org and ana@example.org.', 'Ana'), '[name 1], [email 1] and [email 1].');
  assert.equal(redact('Joann met Jo.', 'Jo'), 'Joann met [name 1].');
  assert.equal(redact('Renée <script>', 'Renée'), '[name 1] <script>');
});
test('route gaps handle segment endpoints, a degenerate leg and a detour', () => {
  assert.equal(distance([5, 4], [0, 0], [2, 0]), 5);
  assert.equal(distance([3, 4], [0, 0], [0, 0]), 5);
  assert.equal(flight(true).max, 6);
  assert.ok(flight(false).max < 1);
});
test('compiled Rust SHA-256 agrees with Node at padding boundaries and on Unicode', async () => {
  const { instance } = await WebAssembly.instantiate(readFileSync('docs/lab/sha256.wasm'));
  const { memory, buffer, hash } = instance.exports;
  for (const text of [
    '',
    'abc',
    '🌿 Sundai',
    ...[55, 56, 63, 64, 65, 119, 120, 128, 1024].map((n) => 'x'.repeat(n)),
  ]) {
    const bytes = Buffer.from(text);
    new Uint8Array(memory.buffer, buffer(), bytes.length).set(bytes);
    const actual = Buffer.from(memory.buffer, hash(bytes.length), 32).toString('hex');
    assert.equal(actual, createHash('sha256').update(text).digest('hex'));
    assert.equal(actual, await digest(text));
  }
});
test('SLH-DSA checks a true claim, a false claim, and rejects an altered one', async () => {
  const ok = await attest(19, 18);
  const under = await attest(19, 21);
  assert.ok(ok.valid && ok.pass);
  assert.ok(under.valid && !under.pass);
  assert.notEqual(ok.nonce, under.nonce);
  assert.equal((await attest(17, 21, true)).valid, false);
});
test('encrypted OR hides duplicate matches and handles a missing word', async () => {
  const req = { kind: 'keywords', words: ['pear', 'apple', 'plum', 'apple'] };
  for (const [target, answer] of [
    ['apple', 1],
    ['pear', 1],
    ['kiwi', 0],
  ]) {
    assert.equal((await encrypted({ ...req, target })).value, answer);
  }
});
test('agent gate denies unknown routes and all private data', () => {
  assert.ok(allowed('Writer', 'Editor', 'Public summary'));
  assert.ok(allowed('Editor', 'Archive', 'Public summary'));
  assert.ok(!allowed('Editor', 'Archive', 'Private record'));
  assert.ok(!allowed('Writer', 'Archive', 'Public summary'));
  assert.ok(!allowed('Writer', 'External app', 'Public summary'));
});
