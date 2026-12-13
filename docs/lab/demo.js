import { el, button, field, select, input, range, link } from './ui.js';
import { append, verify, compare, flight, redact, allowed, fields, matchField, nodes, routes } from './models.js';
import { digest, rustHash, vocabulary } from './crypto.js';
import { network, routeMap } from './scene.js';

const workerURL = new URL('./worker.js', import.meta.url).href;
const policy = globalThis.trustedTypes?.createPolicy('lab-worker', {
  createScriptURL(value) {
    if (value !== workerURL) throw new TypeError('Unknown worker');
    return value;
  },
});
const controls = (...children) => el('div', 'controls', ...children);
const hint = (text) => el('p', 'hint', text);
const code = (text) => el('code', '', text);
function outcome(out, heading, detail) {
  out.replaceChildren(el('strong', '', heading), el('div', '', detail));
}

function signals(id, body, out) {
  const audio = id === 'tonecom';
  const mode = select([audio ? 'Shared peaks' : 'Matching bursts', 'Different patterns']);
  const minimum = range(1, 10, 7);
  const caption = field('Peak minimum', minimum);
  const graph = el('div', 'graph');
  const update = () => {
    const limit = audio ? +minimum.value : 1;
    const { a, b, shared, matches, percent, review } = compare(id, !mode.selectedIndex, limit);
    document.getElementById('scene').classList.toggle('offset', !!mode.selectedIndex);
    caption.firstChild.textContent = 'Peak minimum · ' + limit;
    graph.replaceChildren(
      ...[a, b].map((row, i) => {
        const bars = row.map((n, j) => {
          const bar = el('span', 'bar' + (shared[j] ? ' shared' : ''));
          bar.title = 'Window ' + (j + 1) + ' · ' + n;
          bar.append(el('i', 'level-' + (audio ? n : n * 9)), el('b', '', String(n)));
          return bar;
        });
        return el('div', 'series', el('b', '', i ? 'B' : 'A'), ...bars);
      }),
    );
    const report = matches + ' shared ' + (audio ? 'peaks' : 'bursts · ' + Math.round(percent) + '% overlap');
    outcome(
      out,
      review ? 'Review this pair' : 'Below the review threshold',
      report + '. Dark bars mark simultaneous activity.',
    );
  };
  body.append(controls(field('Sample pair', mode), ...(audio ? [caption] : [])), graph);
  mode.onchange = minimum.oninput = update;
  update();
}

async function ledger(body, out) {
  let entries = [];
  const list = el('ol', 'ledger');
  const text = input('Approve draft', 48);
  const add = button(
    'Append entry',
    async () => {
      const body = text.value.trim();
      if (!body) return;
      disable(true);
      entries = await append(entries, body);
      saved = entries.at(-1).hash;
      text.value = '';
      await update();
    },
    'primary',
  );
  const edit = button('Edit row 2', async () => {
    entries[1].body = 'Edited draft';
    await update();
  });
  const remove = button('Drop last row', async () => {
    entries.pop();
    await update();
  });
  const reset = button('Reset', async () => {
    disable(true);
    entries = [];
    for (const item of ['Open file', 'Save draft', 'Close file']) entries = await append(entries, item);
    saved = entries.at(-1).hash;
    text.value = 'Approve draft';
    await update();
  });
  const disable = (state) => [add, edit, remove, reset].forEach((b) => (b.disabled = state));
  let saved;
  async function update() {
    disable(true);
    list.replaceChildren(
      ...entries.map((e) => el('li', '', el('span', '', e.body), code(e.hash.slice(0, 14) + '…'))),
    );
    const status = await verify(entries, saved);
    outcome(out, status, 'Saved final stamp · ' + saved.slice(0, 14) + '…');
    reset.disabled = false;
    if (body.isConnected) document.getElementById('scene').classList.toggle('blocked', status !== 'Verified');
    if (status === 'Verified') {
      edit.disabled = remove.disabled = false;
      add.disabled = entries.length >= 10 || !text.value.trim();
    }
  }
  text.oninput = () => {
    if (!edit.disabled) add.disabled = entries.length >= 10 || !text.value.trim();
  };
  body.append(
    list,
    controls(field('New entry · up to 10 rows', text), add),
    controls(edit, remove, reset),
    hint('The edit and drop buttons simulate a damaged copy. Reset to restore the original.'),
  );
  await reset.onclick();
}

function spatial(body, out) {
  const angle = range(-30, 30, 0);
  const fieldAngle = field('View angle', angle);
  const service = select(
    routes.map((r) => r.to),
    2,
  );
  const update = () => {
    fieldAngle.firstChild.textContent = 'View angle · ' + angle.value + '°';
    network(+angle.value, service.selectedIndex);
    const { path, data } = routes[service.selectedIndex];
    outcome(out, path.map((i) => nodes[i][0]).join(' → '), data);
  };
  body.append(
    controls(field('Destination', service), fieldAngle),
    hint(
      'Turn the diagram above. A white cube marks the device, a gray cube marks app services and a heavy outline marks an outside service.',
    ),
  );
  angle.oninput = service.onchange = update;
  update();
}
function draft(body, out) {
  const area = el('textarea');
  Object.assign(area, {
    rows: 3,
    maxLength: 1500,
    spellcheck: false,
    value: 'Can you help Mia Chen write an invitation? Reply to mia@example.com or call (617) 555-0132.',
  });
  const names = input('Mia Chen', 150);
  const update = () =>
    outcome(out, 'Review before sharing', redact(area.value, names.value) || 'Type an example above.');
  area.oninput = names.oninput = update;
  body.append(
    field('Invented message', area),
    field('Names to hide, separated by commas', names),
    hint('Only listed names and common contact formats are covered. Nothing is sent.'),
  );
  update();
}
function aircraft(body, out) {
  const sample = select(['Detour', 'Near the route']);
  const limit = range(1, 8, 3);
  const threshold = field('Review threshold', limit);
  const update = () => {
    const detour = !sample.selectedIndex;
    const { gaps, max } = flight(detour);
    const n = gaps.filter((x) => x > +limit.value).length;
    threshold.firstChild.textContent = 'Review above ' + limit.value + ' km';
    routeMap(detour, +limit.value);
    outcome(
      out,
      'Largest gap · ' + max.toFixed(1) + ' km',
      n + ' of ' + gaps.length + ' positions exceed the limit.',
    );
  };
  sample.onchange = limit.oninput = update;
  body.append(
    controls(field('Flight sample', sample), threshold),
    hint('The dashed line is the plan. The solid line connects the reports. Filled dots are above the review threshold.'),
  );
  update();
}
function hashes(body, out) {
  const msg = input('abc', 256);
  const update = async () => {
    const value = msg.value;
    try {
      const [a, b] = await Promise.all([rustHash(value), digest(value)]);
      if (msg.value === value) {
        outcome(
          out,
          a === b ? 'Both digests match' : 'Digests differ',
          el('div', 'hashes', el('b', '', 'Rust'), code(a), el('b', '', 'Web Crypto'), code(b)),
        );
      }
    } catch (e) {
      outcome(out, 'Could not compare', e.message);
    }
  };
  const preset = button('Change one letter', () => {
    msg.value = msg.value === 'abc' ? 'abd' : 'abc';
    update();
  });
  body.append(
    controls(field('Message', msg), preset),
    hint('The page runs both calculations as you type. The two solver proofs are in Build notes.'),
  );
  msg.oninput = update;
  update();
}
function policyCheck(body, out) {
  const from = select(['Writer', 'Editor']),
    to = select(['Editor', 'Archive', 'External app']);
  const type = select(['Public summary', 'Private record']);
  const lang = select(['English', 'Español', '日本語']);
  const update = () => {
    const permit = allowed(from.value, to.value, type.value);
    document.getElementById('scene').classList.toggle('blocked', !permit);
    const title = permit ? 'Allowed' : 'Blocked';
    outcome(
      out,
      title + ' · ' + from.value + ' → ' + to.value,
      (permit ? 'This route permits a public summary.' : 'No rule permits this combination.') +
        ' The decision ignores the message language (' +
        lang.value +
        ').',
    );
  };
  const labels = ['From', 'To', 'Data type', 'Language'];
  body.append(
    controls(
      ...[from, to, type, lang].map((s, i) => {
        s.onchange = update;
        return field(labels[i], s);
      }),
    ),
    hint(
      'Only two handoffs are approved. The writer may send a public summary to the editor. The editor may send one to the archive.',
    ),
  );
  update();
}

function cryptoDemo(id, body, out, signal) {
  let read, explain, active;
  if (id === 'private-forms') {
    const label = select(['Booking code', 'Member ID', 'Locker number', 'Member or booking number']);
    const result = input('', 12);
    result.readOnly = true;
    result.placeholder = 'Empty';
    body.append(controls(field('Assistant sees this label', label), field('Sample form field', result)));
    read = () => {
      result.value = '';
      const field = matchField(label.value);
      if (field === -1) throw Error('The label matches two fields. Choose one before filling anything.');
      return { kind: 'forms', field };
    };
    explain = ({ value, bytes }, req) => {
      result.value = value;
      outcome(
        out,
        'Filled ' + fields[req.field],
        'The browser opened one value from a ' +
          bytes.toLocaleString('en-US') +
          '-byte encrypted result. The two other slots were zero.',
      );
    };
  } else if (id === 'keywords') {
    const words = [0, 2, 0, 1].map((i) => select(vocabulary, i));
    const word = select(vocabulary);
    body.append(controls(...words.map((node, i) => field('Word ' + (i + 1), node)), field('Check for', word)));
    read = () => ({ kind: id, words: words.map((s) => s.value), target: word.value });
    explain = ({ value }) =>
      outcome(
        out,
        value ? 'Yes' : 'No',
        'The reviewer gets one answer. The result contains no word positions or counts.',
      );
  } else {
    const age = select(['17', '19', '24'], 1),
      rule = select(['18', '21']),
      edit = select(['Leave answer intact', 'Flip the answer']);
    body.append(controls(field('Sample age', age), field('Minimum age', rule), field('After signing', edit)));
    read = () => ({ kind: id, age: +age.value, threshold: +rule.value, edit: !!edit.selectedIndex });
    explain = ({ pass, valid, bytes, nonce }) =>
      outcome(
        out,
        valid
          ? 'Signature valid · ' + (pass ? 'Meets the rule' : 'Below the minimum')
          : 'Signature rejected · Answer changed',
        'Signed for demo.store · Challenge ' +
          nonce.slice(0, 8) +
          '… · ' +
          bytes.toLocaleString('en-US') +
          ' signature bytes.',
      );
  }
  const stop = () => {
    active?.terminate();
    active = null;
    run.disabled = false;
  };
  function clear() {
    stop();
    out.replaceChildren();
    document.getElementById('scene').classList.remove('blocked');
    const box = body.querySelector('input[readonly]');
    if (box) box.value = '';
  }
  const label = {
    'private-forms': 'Fill selected field',
    keywords: 'Encrypt and check',
    quantaveil: 'Sign and verify',
  }[id];
  const run = button(
    label,
    () => {
      clear();
      try {
        const req = read();
        active = new Worker(policy ? policy.createScriptURL(workerURL) : workerURL, { type: 'module' });
        run.disabled = true;
        out.textContent = 'Computing on this device…';
        active.onmessage = ({ data }) => {
          stop();
          if (data.error) outcome(out, 'Could not run the calculation', data.error);
          else {
            document.getElementById('scene').classList.toggle('blocked', data.result.valid === false);
            explain(data.result, req);
          }
        };
        active.onerror = () => {
          stop();
          outcome(out, 'Worker unavailable', 'Try again in a current browser with WebAssembly enabled.');
        };
        active.postMessage(req);
      } catch (err) {
        stop();
        outcome(out, 'No result', err.message);
      }
    },
    'primary',
  );
  for (const s of body.querySelectorAll('select')) s.onchange = clear;
  signal.addEventListener('abort', stop, { once: true });
  body.append(
    controls(run),
    hint(
      id === 'quantaveil'
        ? 'A fictional issuer creates a fresh hash-based key for each run.'
        : 'Both sides run locally. The first calculation loads the encryption library from this site.',
    ),
  );
}
export function mount(idea, root, signal) {
  const body = el('div', 'experiment'),
    out = el('div', 'outcome');
  out.setAttribute('role', 'status');
  root.replaceChildren(el('h2', '', idea.title), hint(idea.scope), body, out);
  const id = idea.id;
  switch (id) {
    case 'bluesecret':
    case 'tonecom':
      signals(id, body, out);
      break;
    case 'sqlite-ledger':
      ledger(body, out).catch((e) => outcome(out, 'Log unavailable', e.message));
      break;
    case 'network':
      spatial(body, out);
      break;
    case 'anonymizer':
      draft(body, out);
      break;
    case 'ads-b':
      aircraft(body, out);
      break;
    case 'rust':
      hashes(body, out);
      break;
    case 'babelguard':
      policyCheck(body, out);
      break;
    default:
      cryptoDemo(id, body, out, signal);
  }
  if (idea.source) root.append(link(...idea.source));
}
