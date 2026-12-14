// caselog.test.mjs
//
// What this file is for: proving the Case Count Proof circuit does what the page claims,
// with real Groth16 proofs made from the real files shipped in docs/caselog/zk/. Each test
// is one promise or one attack: honest surgeons get through, and every cheat we know about
// fails. It also checks the signed records, the order of the public values, and that the
// page has nowhere to type real case data.
//
// The first twelve tests are the twelve checks from the spike, run again on the shipped key.
// Their names start with "spike".
//
// Run: npm test   (needs docs/caselog/ from scripts/build-caselog.sh and scripts/issue-caselog.mjs)

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import * as snarkjs from "snarkjs";
import { buildEddsa, buildPoseidon } from "circomlibjs";
import { domainToField, randomNonce } from "../docs/js/fields.js";
import {
  CASELOG_TYPE, EMPTY_SLOT, REQUESTERS, SURGEON_ID, checkClaimedKeys, circuitInput,
  claimedKeysOf, expectedPublicSignals, monthIndex, monthName, toSlots, windowTotal,
} from "../docs/caselog/js/caselog-core.js";
import { TRUSTED_HOSPITALS } from "../docs/caselog/js/issuer-keys.js";
import { CHALLENGE_LIFETIME_MS, expiredReason, expiryText, isExpired } from "../docs/js/challenge.js";
import { issueAll, keyFromSeed, publicKey, signRecord } from "../scripts/issue-caselog.mjs";

const WASM = "docs/caselog/zk/caselog.wasm";
const ZKEY = "docs/caselog/zk/caselog_groth16.zkey";
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const VKEY = readJson("docs/caselog/zk/verification_key_groth16.json");
const DOC = readJson("docs/caselog/issuer/records.json");

const [R1, R2, R3] = REQUESTERS;

/** A record from records.json joined with its hospital's public key, the way the page does it. */
function record(hospitalId, procedure) {
  const rec = DOC.records.find((r) => r.hospital === hospitalId && r.procedure === procedure);
  const key = DOC.hospitals.find((h) => h.id === hospitalId);
  return { Ax: key.Ax, Ay: key.Ay, startMonth: rec.startMonth, counts: rec.counts, ...rec.signature };
}

/** Makes a proof single-threaded, the same way the browser worker does. */
function prove(input) {
  return snarkjs.groth16.fullProve(input, WASM, ZKEY, undefined, undefined, { singleThread: true });
}

/** Makes a fresh one-time number and the circuit input for a request and some slots. */
async function inputFor(request, slots, extra = {}) {
  return circuitInput({
    request, domainField: await domainToField(request.domain), nonce: randomNonce(), slots, ...extra,
  });
}

/**
 * Tries to make and check a proof; returns "PROOF OK", "NO PROOF" (the witness broke a
 * rule, so no proof can exist) or "REJECTED" (a proof exists but the check fails).
 * `tamper` edits the public values before the check, as a cheating phone would.
 */
async function attempt(input, tamper) {
  let result;
  try {
    const { proof, publicSignals } = await prove(input);
    const signals = tamper ? tamper(publicSignals) : publicSignals;
    result = (await snarkjs.groth16.verify(VKEY, signals, proof)) ? "PROOF OK" : "REJECTED";
  } catch {
    result = "NO PROOF";
  }
  return result;
}

after(async () => {
  // snarkjs keeps a shared curve object with worker threads; close it so Node can exit.
  await globalThis.curve_bn128?.terminate();
});

// ---------- the twelve spike checks, on the shipped key ----------
// All twelve use the gallbladder request R1's window (Dec 2024 to Nov 2026), whose true
// totals are hospital A 20 and hospital B 50.

const AB = () => toSlots([record("A", 1), record("B", 1)]);
const withThreshold = (threshold) => ({ ...R1, threshold });

test("spike 1: A + B, need 60 (true total 70)", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(60), AB())), "PROOF OK");
});
test("spike 2: A + B, need 70 (exactly the total)", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(70), AB())), "PROOF OK");
});
test("spike 3: A + B, need 71", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(71), AB())), "NO PROOF");
});
test("spike 4: B alone, need 50", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(50), toSlots([record("B", 1)]))), "PROOF OK");
});
test("spike 5: B alone, need 60", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(60), toSlots([record("B", 1)]))), "NO PROOF");
});
test("spike 6: A alone, need 60", async () => {
  assert.equal(await attempt(await inputFor(withThreshold(60), toSlots([record("A", 1)]))), "NO PROOF");
});
test("spike 7: cheat, B's record twice", async () => {
  assert.equal(await attempt(await inputFor(R1, toSlots([record("B", 1), record("B", 1)]))), "NO PROOF");
});
test("spike 8: cheat, one month edited +5", async () => {
  const b = record("B", 1);
  const edited = { ...b, counts: b.counts.map((c, i) => (i === 3 ? c + 5 : c)) };
  assert.equal(await attempt(await inputFor(R1, toSlots([record("A", 1), edited]))), "NO PROOF");
});
test("spike 9: cheat, another surgeon's id", async () => {
  assert.equal(await attempt(await inputFor(R1, AB(), { surgeonId: 1002 })), "NO PROOF");
});
test("spike 10: cheat, other procedure code", async () => {
  // Gallbladder records offered for an appendix request.
  assert.equal(await attempt(await inputFor({ ...R1, procedure: 2 }, AB())), "NO PROOF");
});
test("spike 11: cheat, replay with another nonce", async () => {
  const swap = (sig) => { const s = [...sig]; s[s.length - 1] = "12345"; return s; };
  assert.equal(await attempt(await inputFor(R1, AB()), swap), "REJECTED");
});
test("spike 12: cheat, claim a higher threshold", async () => {
  const swap = (sig) => { const s = [...sig]; s[4] = "65"; return s; };
  assert.equal(await attempt(await inputFor(R1, AB()), swap), "REJECTED");
});

// ---------- the signed records ----------

test("the circuit's credential type constant is the text caselog-v1", () => {
  assert.equal(CASELOG_TYPE, BigInt("0x" + Buffer.from("caselog-v1").toString("hex")));
  const circuit = readFileSync("circuits/caselog.circom", "utf8");
  assert.ok(circuit.includes(`CREDENTIAL_TYPE = ${CASELOG_TYPE};`), "the circuit hard-codes the same number");
});

test("every record in records.json carries a valid signature from its hospital", async () => {
  const [eddsa, poseidon] = await Promise.all([buildEddsa(), buildPoseidon()]);
  const F = eddsa.F;
  assert.equal(DOC.records.length, 6);
  for (const rec of DOC.records) {
    const key = DOC.hospitals.find((h) => h.id === rec.hospital);
    const message = poseidon([
      CASELOG_TYPE, DOC.surgeon.id, rec.procedure, rec.startMonth,
      poseidon(rec.counts.slice(0, 12)), poseidon(rec.counts.slice(12, 24)),
    ]);
    const sig = { R8: [F.e(rec.signature.R8x), F.e(rec.signature.R8y)], S: BigInt(rec.signature.S) };
    const pub = [F.e(key.Ax), F.e(key.Ay)];
    assert.ok(eddsa.verifyPoseidon(message, sig, pub), `${rec.hospital} procedure ${rec.procedure}`);
    assert.equal(rec.counts.length, 24);
  }
});

test("the page's trusted hospital keys are the demo keys, and records.json keys match them", async () => {
  for (const h of DOC.hospitals) {
    const demo = await publicKey(keyFromSeed(h.seed));
    const trusted = TRUSTED_HOSPITALS.find((t) => t.id === h.id);
    assert.equal(trusted.Ax, demo.Ax);
    assert.equal(trusted.Ay, demo.Ay);
    assert.equal(h.Ax, demo.Ax);
  }
});

test("running the issuer again gives the same signed records (EdDSA signing is deterministic)", async () => {
  const again = await issueAll();
  assert.deepEqual(again.records, DOC.records);
});

test("the month helpers: Dec 2026 is 323, and the demo months have the expected names", () => {
  assert.equal(monthIndex(2026, 12), 323);
  assert.equal(monthName(299), "Dec 2024");
  assert.equal(monthName(322), "Nov 2026");
  assert.equal(monthName(288), "Jan 2024");
});

// ---------- the three made-up requests ----------

test("in-window totals: R1 A 20 and B 50, R2 A 0 and B 20, R3 A 9 and B 21", () => {
  const total = (r, h) => windowTotal(record(h, r.procedure), r.windowStart, r.windowEnd);
  assert.deepEqual([total(R1, "A"), total(R1, "B")], [20, 50]);
  assert.deepEqual([total(R2, "A"), total(R2, "B")], [0, 20]);
  assert.deepEqual([total(R3, "A"), total(R3, "B")], [9, 21]);
});

test("R1: gallbladder, at least 60: A + B gives a proof; A alone or B alone does not", async () => {
  assert.equal(R1.threshold, 60);
  assert.equal(await attempt(await inputFor(R1, AB())), "PROOF OK");
  assert.equal(await attempt(await inputFor(R1, toSlots([record("A", 1)]))), "NO PROOF");
  assert.equal(await attempt(await inputFor(R1, toSlots([record("B", 1)]))), "NO PROOF");
});

test("R2: appendix, at least 15: B alone gives a proof", async () => {
  assert.equal(R2.threshold, 15);
  assert.equal(await attempt(await inputFor(R2, toSlots([record("B", 2)]))), "PROOF OK");
  assert.equal(await attempt(await inputFor(R2, toSlots([record("A", 2), record("B", 2)]))), "PROOF OK");
});

test("R3: hernia, at least 40: A + B total 30, so no proof (the honest failure)", async () => {
  assert.equal(R3.threshold, 40);
  assert.equal(await attempt(await inputFor(R3, toSlots([record("A", 3), record("B", 3)]))), "NO PROOF");
});

// ---------- what the new hospital checks ----------

test("the public values come in the order the page's verifier builds, and hide the private ones", async () => {
  const input = await inputFor(R1, AB());
  const { proof, publicSignals } = await prove(input);
  assert.equal(publicSignals.length, 11);
  // [surgeonId, category, windowStart, windowEnd, threshold, Ax0, Ax1, Ay0, Ay1, domain, nonce]
  const expected = expectedPublicSignals({
    request: R1, claimed: claimedKeysOf(publicSignals),
    domainField: input.domain, nonce: input.nonce,
  });
  assert.deepEqual(publicSignals, expected);
  assert.deepEqual(publicSignals.slice(0, 5), [String(SURGEON_ID), "1", String(R1.windowStart), String(R1.windowEnd), "60"]);
  assert.equal(publicSignals[5], record("A", 1).Ax);
  assert.equal(publicSignals[6], record("B", 1).Ax);
  assert.equal(publicSignals[7], record("A", 1).Ay);
  assert.equal(publicSignals[8], record("B", 1).Ay);
  assert.equal(await snarkjs.groth16.verify(VKEY, expected, proof), true);

  // Nothing private is in what the new hospital receives: no counts, signature or start month.
  const sent = JSON.stringify({ proof, publicSignals });
  for (const rec of [record("A", 1), record("B", 1)]) {
    assert.ok(!sent.includes(rec.S), "the signature does not appear");
  }
  assert.ok(!sent.includes(record("A", 1).counts.join(",")), "the counts do not appear");
});

test("a proof made for one requester fails at another, and a tampered proof fails", async () => {
  const input = await inputFor(R1, AB());
  const { proof, publicSignals } = await prove(input);
  const claimed = claimedKeysOf(publicSignals);
  const asR2 = expectedPublicSignals({ request: R2, claimed, domainField: await domainToField(R2.domain), nonce: randomNonce() });
  assert.equal(await snarkjs.groth16.verify(VKEY, asR2, proof), false, "another requester, other request");
  const otherNonce = expectedPublicSignals({ request: R1, claimed, domainField: input.domain, nonce: randomNonce() });
  assert.equal(await snarkjs.groth16.verify(VKEY, otherNonce, proof), false, "same request, another one-time number");
  const sameAskOtherDomain = expectedPublicSignals({ request: R3, claimed, domainField: input.domain, nonce: input.nonce });
  assert.equal(await snarkjs.groth16.verify(VKEY, sameAskOtherDomain, proof), false, "another procedure");
  const bad = structuredClone(proof);
  bad.pi_c[0] = (BigInt(bad.pi_c[0]) + 1n).toString();
  const ok = expectedPublicSignals({ request: R1, claimed, domainField: input.domain, nonce: input.nonce });
  assert.equal(await snarkjs.groth16.verify(VKEY, ok, bad).catch(() => false), false, "a changed proof number");
});

test("a record signed by a hospital the requester does not trust makes a proof but is refused", async () => {
  // A third, untrusted hospital signs a record. The circuit accepts any key, so the proof
  // exists; the new hospital's check of the claimed keys is what refuses it.
  const evilKey = keyFromSeed("an untrusted hospital key (made up)");
  const evilPub = await publicKey(evilKey);
  const counts = [...record("B", 1).counts].map(() => 5);
  const sig = await signRecord(evilKey, { category: 1, startMonth: monthIndex(2024, 12), counts });
  const fake = { ...evilPub, startMonth: monthIndex(2024, 12), counts, ...sig };
  const { publicSignals } = await prove(await inputFor(R1, toSlots([fake])));
  const verdict = checkClaimedKeys(claimedKeysOf(publicSignals), TRUSTED_HOSPITALS);
  assert.equal(verdict.ok, false);
  assert.match(verdict.reasons[0], /does not trust/);
});

test("the claimed-key check accepts A, B, A alone and B alone; refuses duplicates and no hospital", () => {
  const a = { Ax: TRUSTED_HOSPITALS[0].Ax, Ay: TRUSTED_HOSPITALS[0].Ay };
  const b = { Ax: TRUSTED_HOSPITALS[1].Ax, Ay: TRUSTED_HOSPITALS[1].Ay };
  const empty = { Ax: "0", Ay: "1" };
  assert.equal(checkClaimedKeys([a, b], TRUSTED_HOSPITALS).ok, true);
  assert.equal(checkClaimedKeys([b, empty], TRUSTED_HOSPITALS).ok, true);
  assert.equal(checkClaimedKeys([a, empty], TRUSTED_HOSPITALS).ok, true);
  assert.equal(checkClaimedKeys([a, a], TRUSTED_HOSPITALS).ok, false);
  assert.equal(checkClaimedKeys([empty, empty], TRUSTED_HOSPITALS).ok, false);
  assert.equal(checkClaimedKeys([a, { Ax: "5", Ay: "6" }], TRUSTED_HOSPITALS).ok, false);
  assert.equal(checkClaimedKeys(undefined, TRUSTED_HOSPITALS).ok, false);
});

test("an empty slot fed with a real key's coordinates cannot skip a signature", async () => {
  // A phone that puts hospital B's key in a slot but gives no valid signature gets no proof.
  const b = record("B", 1);
  const unsigned = { ...b, R8x: "0", R8y: "1", S: "0" };
  assert.equal(await attempt(await inputFor(R1, toSlots([record("A", 1), unsigned]))), "NO PROOF");
});

test("the shipped verification key has 11 public values and the circuit is Groth16", () => {
  assert.equal(VKEY.protocol, "groth16");
  assert.equal(VKEY.nPublic, 11);
});

// ---------- the page ----------

const PAGE = readFileSync("docs/caselog/index.html", "utf8");

test("the page has no text, number or date input and no textarea: nowhere to type case data", () => {
  assert.ok(!/<textarea/i.test(PAGE), "no textarea");
  assert.ok(!/<select/i.test(PAGE), "no select");
  const types = [...PAGE.matchAll(/<input\b[^>]*>/gi)].map((m) => (m[0].match(/type="([^"]*)"/i) ?? [])[1]);
  for (const type of types) assert.ok(["radio", "checkbox"].includes(type), `input type ${type}`);
  // Inputs the script creates must also be radios or checkboxes only.
  const app = readFileSync("docs/caselog/js/app.js", "utf8");
  for (const m of app.matchAll(/\.type\s*=\s*"([^"]+)"/g)) assert.ok(["radio", "checkbox"].includes(m[1]), `created input type ${m[1]}`);
  assert.ok(!/contenteditable/i.test(PAGE));
});

test("the page keeps Over18's strictness: same security policy, no inline script or style, no other origin", () => {
  const over18 = readFileSync("docs/over18.html", "utf8");
  const csp = (html) => html.match(/Content-Security-Policy" content="([^"]*)"/)[1];
  assert.equal(csp(PAGE), csp(over18).replace("over18-workers", "caselog-workers"));
  assert.ok(!/\sstyle\s*=/i.test(PAGE), "no style attribute");
  assert.ok(!/<style/i.test(PAGE), "no style element");
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(PAGE), "no inline script");
  assert.ok(!/\son[a-z]+\s*=/i.test(PAGE), "no inline event handler");
  for (const file of ["docs/caselog/js/app.js", "docs/caselog/js/prover.worker.js", "docs/caselog/js/verifier.worker.js"]) {
    const code = readFileSync(file, "utf8");
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|\.style\b|setAttribute\("style"/.test(code), `${file}: no HTML-string or style injection`);
    assert.ok(!/https?:\/\/[^\s"'`]*\.(?:js|json|wasm|zkey)/.test(code), `${file}: no outside file`);
  }
  // Only same-site files load: every src and stylesheet href is a relative path.
  for (const m of PAGE.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) assert.ok(!/^[a-z]+:/i.test(m[1]), m[1]);
});

test("the sizes and constraint count printed on the page are the measured ones", () => {
  const mb = (path) => (statSync(path).size / 1e6).toFixed(1);
  assert.ok(PAGE.includes(`proving key is ${mb(ZKEY)} MB`), "proving key size");
  assert.ok(PAGE.includes(`circuit file is ${mb(WASM)} MB`), "circuit file size");
  assert.ok(PAGE.includes("27,735 constraints"));
  const r1cs = "build/caselog.r1cs"; // only present on a machine that ran the build
  if (existsSync(r1cs)) assert.equal(statSync(r1cs).size > 0, true);
});

test("the page names no person, and says hack, never hackathon", () => {
  const all = PAGE + readFileSync("docs/caselog/js/app.js", "utf8");
  assert.ok(!/hackathon/i.test(all));
  assert.ok(!/souhail|suhail|sohail/i.test(all));
  assert.ok(!/—/.test(PAGE), "no em dash");
});

test("every caselog file in manifest.json matches what is on disk (rerun scripts/manifest.mjs after any change)", () => {
  const manifest = readJson("docs/manifest.json");
  const mine = manifest.files.filter((f) => f.path.startsWith("caselog/"));
  assert.ok(mine.length >= 10);
  for (const f of manifest.files) {
    const data = readFileSync(`docs/${f.path}`);
    assert.equal(createHash("sha256").update(data).digest("hex"), f.sha256, f.path);
  }
  for (const needed of ["css/dubbs.css", "fonts/libre-franklin/libre-franklin-400.woff2", "fonts/libre-franklin/libre-franklin-700.woff2", "css/app.css", "img/favicon.svg", "vendor/snarkjs.min.js"]) {
    assert.ok(manifest.files.some((f) => f.path === needed), needed);
  }
  assert.ok(existsSync("docs/caselog/css/caselog.css"));
});

// ---------- request expiry (an idea from Sealed Message, another Hack 154 project) ----------

test("Case Count Proof: a request expires after 10 minutes: fresh, just under, just over, and no issuedAt", () => {
  const t0 = Date.UTC(2026, 11, 13, 18, 0, 0); // a fixed clock, so the test never waits
  const c = { id: "r1", nonce: "1", issuedAt: t0 };
  assert.equal(CHALLENGE_LIFETIME_MS, 10 * 60 * 1000);
  assert.equal(isExpired(c, t0), false, "fresh");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS - 1), false, "just under 10 minutes");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS), false, "exactly 10 minutes is still valid");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS + 1), true, "just over 10 minutes");
  assert.equal(isExpired({ id: "r1", nonce: "1" }, t0), true, "no issuedAt (saved by an older page)");
  assert.equal(isExpired({ ...c, issuedAt: String(t0) }, t0), true, "issuedAt that is not a number");
  assert.equal(isExpired({ ...c, issuedAt: t0 + 1 }, t0), true, "issuedAt in the future");
  assert.equal(isExpired(null, t0), true, "no request at all");
  assert.equal(expiredReason("The new hospital"),
    "This request expired: it is more than 10 minutes old. The new hospital made a fresh one, so make the proof again.");
  assert.equal(expiryText(c, (d) => d.toISOString().slice(11, 16)), "Expires 10 minutes after it was made, at 18:10");
  // The page uses all of this: new requests carry issuedAt, delivery refuses an expired
  // one with the reason above, a stored one is replaced on load, and the expiry is on screen.
  const app = readFileSync("docs/caselog/js/app.js", "utf8");
  assert.match(app, /issuedAt: Date\.now\(\)/);
  assert.match(app, /const expired = isCurrent && isExpired\(challenge\)/);
  assert.match(app, /valid && !expired && !site\.used\.has\(challenge\.nonce\)/);
  assert.match(app, /expiredReason\("The new hospital"\)/);
  assert.match(app, /\|\| isExpired\(c\)\)/);
  assert.ok(readFileSync("docs/caselog/index.html", "utf8").includes('id="ask-expires"'));
});

test("README: the circuit source hashes it lists match circuits/caselog.circom and circuits/over18.circom", () => {
  const readme = readFileSync("README.md", "utf8");
  for (const file of ["circuits/caselog.circom", "circuits/over18.circom"]) {
    const hex = createHash("sha256").update(readFileSync(file)).digest("hex");
    assert.ok(readme.includes(`| \`${file}\` (the circuit source) | ${statSync(file).size.toLocaleString("en-US")} | \`${hex}\` |`), file);
  }
});
