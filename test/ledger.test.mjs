// ledger.test.mjs
//
// What this file is for: checking the rules behind the "What the old hospital keeps" page
// (docs/caselog/ledger.html). The stamp rule must match our SQLite prototype, a quiet edit
// must break the stamp at the edited entry and every stamp after it, and a full rewrite
// must pass the hospital's own check while failing against the copy kept outside.
//
// Run: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  FIRST_PREVIOUS, checkLog, editWithoutRestamp, entryText, matchesOutsideCopy, stampAll,
} from "../docs/caselog/js/ledger-core.js";

/** Node's own SHA-256, used as an independent answer to compare WebCrypto with. */
const nodeSha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

/** Eight made-up monthly entries for one hospital and one procedure, stamped honestly. */
async function sampleLog() {
  const counts = [3, 2, 4, 3, 3, 2, 4, 3];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
  const fields = counts.map((count, i) => ({
    month: `${months[i]} 2024`, hospital: "Demo General Hospital", procedure: "inguinal hernia repair", count,
  }));
  return stampAll(fields.map((f) => ({ ...f, text: entryText(f) })));
}

test("ledger: the first stamp is SHA-256 of 64 zeros followed by the entry text", async () => {
  const log = await sampleLog();
  assert.equal(FIRST_PREVIOUS, "0".repeat(64));
  assert.equal(log[0].stamp, nodeSha256("0".repeat(64) + log[0].text));
  assert.equal(log[1].stamp, nodeSha256(log[0].stamp + log[1].text));
  assert.match(log[0].stamp, /^[0-9a-f]{64}$/);
  const check = await checkLog(log);
  assert.equal(check.ok, true);
  assert.equal(check.firstBroken, -1);
  assert.equal(check.latest, log.at(-1).stamp);
});

test("ledger: a quiet edit breaks the edited stamp and every stamp after it", async () => {
  const log = await sampleLog();
  const edited = editWithoutRestamp(log, 2, { count: log[2].count + 5 });
  assert.equal(edited[2].stamp, log[2].stamp, "the edit leaves the stored stamp alone");
  assert.notEqual(edited[2].text, log[2].text);
  assert.equal(log[2].count, 4, "the original log is not changed");
  const check = await checkLog(edited);
  assert.equal(check.ok, false);
  assert.equal(check.firstBroken, 2);
  assert.deepEqual(check.broken, [2, 3, 4, 5, 6, 7]);
  assert.equal(await matchesOutsideCopy(edited, log.at(-1).stamp), false);
});

test("ledger: a full rewrite passes the inside check but not the copy kept outside", async () => {
  const log = await sampleLog();
  const outside = log.at(-1).stamp; // saved outside the hospital before the edit
  assert.equal(await matchesOutsideCopy(log, outside), true);
  const rewritten = await stampAll(editWithoutRestamp(log, 2, { count: log[2].count + 5 }));
  const check = await checkLog(rewritten);
  assert.equal(check.ok, true, "every stamp checks out again");
  assert.notEqual(rewritten.at(-1).stamp, outside);
  assert.equal(await matchesOutsideCopy(rewritten, outside), false);
});

test("ledger page: buttons only, Over18's policy without workers, no inline code or HTML strings", () => {
  const page = readFileSync("docs/caselog/ledger.html", "utf8");
  const code = ["docs/caselog/js/ledger.js", "docs/caselog/js/ledger-core.js"].map((f) => readFileSync(f, "utf8")).join("\n");
  assert.ok(!/<input|<textarea|<select|contenteditable/i.test(page), "nowhere to type");
  assert.ok(!/createElement\("(?:input|textarea|select)"\)/.test(code), "the script makes no input either");
  // Same policy as Over18 Proof, minus the worker rule and the named Trusted Types policy.
  const csp = (html) => html.match(/Content-Security-Policy" content="([^"]*)"/)[1];
  const over18 = csp(readFileSync("docs/over18.html", "utf8"));
  assert.equal(csp(page), over18.replace(" worker-src 'self';", "").replace("trusted-types over18-workers", "trusted-types 'none'"));
  assert.ok(!/\sstyle\s*=|<style|\son[a-z]+\s*=/i.test(page), "no style attribute, style element or inline handler");
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(page), "no inline script");
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|\.style\b/.test(code), "no HTML-string or style injection");
  assert.ok(!/hackathon|—/i.test(page + code), "says hack, and has no em dash");
  assert.ok(page.includes("https://github.com/LastByteLLC/sqlite-ledger"), "credits SQLite Ledger by repo link");
});
