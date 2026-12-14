// ledger-core.js
//
// What this file is for: the plain rules behind the "What the old hospital keeps" page
// (ledger.html). An old hospital keeps a log of monthly case counts, and each entry carries
// a stamp. The stamp rule is the same one our SQLite prototype uses
// (prototypes/sqlite/README.md):
//
//   stamp = SHA-256 of (the previous stamp as 64 lowercase hex characters,
//                       followed by the entry text as UTF-8)
//
// and the first entry's "previous stamp" is 64 zeros. Changing any entry changes its stamp
// and every stamp after it, so an edit shows up unless someone rewrites every stamp. A
// rewrite is caught only by a copy of the latest stamp kept outside the hospital.
//
// The idea of a log that shows tampering, with its latest hash kept outside the database,
// comes from SQLite Ledger, another Sundai Hack 154 project
// (https://github.com/LastByteLLC/sqlite-ledger). No code was copied from it.
//
// These functions touch no page and no network, so the page (ledger.js) and the Node tests
// (test/ledger.test.mjs) share them. They use only WebCrypto, which browsers and Node 20+
// both provide as globalThis.crypto.

/** The "previous stamp" for the first entry: 64 zeros, as in our SQLite prototype. */
export const FIRST_PREVIOUS = "0".repeat(64);

/**
 * SHA-256 of a text, as 64 lowercase hex characters. The text is encoded as UTF-8 first,
 * so the browser and Node hash exactly the same bytes.
 */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** One entry's stamp: SHA-256 over the previous stamp followed by the entry text. */
export const stampFor = (previous, text) => sha256Hex(previous + text);

/**
 * The text of one monthly entry, for example
 * "Jan 2024, Demo General Hospital, inguinal hernia repair: 3 cases".
 * It holds only a month, a made-up hospital, a procedure and a count: no patient and no
 * case date. The text, not the separate fields, is what gets stamped.
 */
export function entryText({ month, hospital, procedure, count }) {
  return `${month}, ${hospital}, ${procedure}: ${count} ${count === 1 ? "case" : "cases"}`;
}

/**
 * Stamps a whole log from the start. `entries` are objects with at least a `text`; the
 * result is new objects with the same fields plus a fresh `stamp`. Used to write the log
 * honestly at the start, and also by "Rewrite every stamp", which is the same work done
 * by someone covering up an edit.
 */
export async function stampAll(entries) {
  const out = [];
  let previous = FIRST_PREVIOUS;
  for (const entry of entries) {
    previous = await stampFor(previous, entry.text);
    out.push({ ...entry, stamp: previous });
  }
  return out;
}

/**
 * Changes one entry's text WITHOUT touching any stamp, the way someone would quietly edit
 * an old row. Returns a new list; the original is left as it was.
 */
export function editWithoutRestamp(entries, index, newFields) {
  return entries.map((entry, i) => {
    if (i !== index) return entry;
    const changed = { ...entry, ...newFields };
    return { ...changed, text: entryText(changed), stamp: entry.stamp };
  });
}

/**
 * The hospital's own check. It recomputes every stamp from the first entry onward and
 * compares each one with the stamp stored on that entry. Returns
 *   { ok, firstBroken, broken, latest }
 * where `broken` lists every entry whose stored stamp does not match (once one entry is
 * edited, that entry and every entry after it are listed, because each stamp depends on
 * the one before), `firstBroken` is the first of those or -1, and `latest` is the
 * recomputed stamp of the last entry (64 zeros for an empty log).
 */
export async function checkLog(entries) {
  const broken = [];
  let previous = FIRST_PREVIOUS;
  for (const [i, entry] of entries.entries()) {
    previous = await stampFor(previous, entry.text);
    if (previous !== entry.stamp) broken.push(i);
  }
  return { ok: broken.length === 0, firstBroken: broken.length ? broken[0] : -1, broken, latest: previous };
}

/**
 * The outside check: does the copy of the latest stamp that was saved outside the
 * hospital still match the log? It compares with the RECOMPUTED latest stamp, so it
 * catches a quiet edit and a full rewrite alike. A rewrite passes checkLog(), so this is
 * the only check that catches it.
 */
export async function matchesOutsideCopy(entries, outsideStamp) {
  const { latest } = await checkLog(entries);
  return latest === outsideStamp;
}
