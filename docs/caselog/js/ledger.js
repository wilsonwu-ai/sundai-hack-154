// ledger.js
//
// What this file is for: running the "What the old hospital keeps" page (ledger.html).
// It reads eight monthly counts for one made-up hospital and one procedure from
// issuer/records.json, stamps them with the rule in ledger-core.js, and offers three
// buttons: quietly change one month's count, rewrite every stamp to hide that change,
// and start over. Two checks are shown after every step: the hospital's own check of
// the stamps, and a comparison with the latest stamp that was saved outside the
// hospital last month.
//
// Security notes, in plain words:
//   - Nothing is sent anywhere. The only file it fetches is issuer/records.json, from
//     this site, and the page's security policy blocks everything else.
//   - The page writes text with textContent and createElement only, never as HTML.
//   - There is no field to type into. Every count comes from records.json (made-up numbers).

import { monthName } from "./caselog-core.js";
import {
  checkLog, editWithoutRestamp, entryText, matchesOutsideCopy, stampAll,
} from "./ledger-core.js";

/** How many monthly entries the log shows. Eight is enough to see a break spread to the end. */
const ENTRY_COUNT = 8;

/** Which entry "Change one month's count" edits (the third one), and by how many cases. */
const EDIT_INDEX = 2;
const EDIT_BY = 5;

/** The made-up hospital and procedure the log is about (ids from records.json). */
const HOSPITAL_ID = "A";
const PROCEDURE_CODE = 1;

/** Shortcut for document.getElementById. */
const $ = (id) => document.getElementById(id);

/** Creates an element with an optional class and text. Children may be nodes or strings. */
function el(tag, { cls, text } = {}, children = []) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

/** A stamp shortened for the table: the first 10 and last 6 hex characters. */
const shortStamp = (stamp) => `${stamp.slice(0, 10)}…${stamp.slice(-6)}`;

/**
 * What the page holds:
 *   original  the honest log, as first written (used by "Start over")
 *   log       the log as it is now
 *   outside   the latest stamp that was copied outside the hospital last month
 *   step      "start", "edited" or "rewritten", which sets the buttons and the wording
 */
const state = { original: [], log: [], outside: "", step: "start" };

/**
 * Builds the honest log from records.json: the first ENTRY_COUNT months of one hospital's
 * signed record for one procedure. Only the month, the hospital's made-up name, the
 * procedure and the count go into each entry.
 */
async function buildLog(doc) {
  const record = doc.records.find((r) => r.hospital === HOSPITAL_ID && r.procedure === PROCEDURE_CODE);
  const hospital = doc.hospitals.find((h) => h.id === HOSPITAL_ID).name;
  const procedure = doc.procedures.find((p) => p.code === PROCEDURE_CODE).name;
  const fields = record.counts.slice(0, ENTRY_COUNT).map((count, i) => ({
    month: monthName(record.startMonth + i), hospital, procedure, count,
  }));
  return stampAll(fields.map((f) => ({ ...f, text: entryText(f) })));
}

/** Redraws the table, both checks and the buttons from the current state. */
async function render() {
  const check = await checkLog(state.log);
  const outsideOk = await matchesOutsideCopy(state.log, state.outside);
  const brokenSet = new Set(check.broken);

  // The table: one row per month, with the stored stamp and what the hospital's check says.
  const rows = state.log.map((entry, i) => {
    const broken = brokenSet.has(i);
    const changed = entry.count !== state.original[i].count;
    return el("tr", { cls: broken ? "broken" : "" }, [
      el("td", { text: String(i + 1) }),
      el("td", { text: entry.month }),
      el("td", { cls: changed ? "changed" : "", text: changed ? `${entry.count} (was ${state.original[i].count})` : String(entry.count) }),
      el("td", { cls: "mono", text: shortStamp(entry.stamp) }),
      el("td", { cls: broken ? "check bad" : "check ok", text: broken ? "Broken" : "Matches" }),
    ]);
  });
  $("ledger-rows").replaceChildren(...rows);

  // The hospital's own check.
  const inside = $("inside-check");
  inside.className = `verdict ${check.ok ? "ok" : "bad"}`;
  const insideText = check.ok
    ? `Every stamp matches. All ${state.log.length} entries check out.`
    : `Stamp ${check.firstBroken + 1} (${state.log[check.firstBroken].month}) is the first broken stamp. The ${check.broken.length - 1} stamps after it are broken too, because each stamp is made from the one before it.`;
  inside.replaceChildren(
    el("p", { cls: "headline", text: check.ok ? "The hospital's own check: passes" : "The hospital's own check: fails" }),
    el("p", { text: insideText }),
  );

  // The copy saved outside the hospital.
  const outside = $("outside-check");
  outside.className = `verdict ${outsideOk ? "ok" : "bad"}`;
  outside.replaceChildren(
    el("p", { cls: "headline", text: outsideOk ? "The copy outside the hospital: matches" : "The copy outside the hospital: does not match" }),
    el("p", { text: `Saved outside last month: ${shortStamp(state.outside)}` }),
    el("p", { text: `Latest stamp the log gives now: ${shortStamp(check.latest)}` }),
  );

  // What just happened, in one line.
  const lines = {
    start: "This is the log as the hospital wrote it. Both checks pass.",
    edited: `Someone changed ${state.log[EDIT_INDEX].month} from ${state.original[EDIT_INDEX].count} to ${state.log[EDIT_INDEX].count} cases and left the stamps alone. The hospital's own check catches it.`,
    rewritten: "Someone also rewrote every stamp after the change. The log checks out again on its own. Only the copy kept outside the hospital shows that it was changed.",
  };
  $("ledger-status").textContent = lines[state.step];

  $("edit").disabled = state.step !== "start";
  $("rewrite").disabled = state.step !== "edited";
  $("reset").disabled = state.step === "start";
}

/** "Change one month's count": edits one entry and leaves every stamp as it was. */
async function onEdit() {
  const entry = state.log[EDIT_INDEX];
  state.log = editWithoutRestamp(state.log, EDIT_INDEX, { count: entry.count + EDIT_BY });
  state.step = "edited";
  await render();
}

/** "Rewrite every stamp": stamps the whole edited log again, as a careful forger would. */
async function onRewrite() {
  state.log = await stampAll(state.log);
  state.step = "rewritten";
  await render();
}

/** "Start over": back to the honest log; the outside copy never changed. */
async function onReset() {
  state.log = state.original;
  state.step = "start";
  await render();
}

/** Loads the made-up records, writes the honest log, saves its latest stamp outside, wires the buttons. */
async function init() {
  try {
    const doc = await (await fetch("issuer/records.json")).json();
    state.original = await buildLog(doc);
  } catch {
    $("ledger-status").textContent = "Could not load the made-up records.";
    return;
  }
  state.log = state.original;
  $("ledger-for").textContent = `Showing: ${state.original[0].hospital} (made up), ${state.original[0].procedure}`;
  // The hospital copied its latest stamp somewhere it does not control, last month.
  state.outside = state.original.at(-1).stamp;
  $("edit").addEventListener("click", onEdit);
  $("rewrite").addEventListener("click", onRewrite);
  $("reset").addEventListener("click", onReset);
  await render();
}

init();
