// over18.test.mjs
//
// What this file is for: proving the circuit does what the website claims, with real
// proofs from the real files in docs/zk/. Each test is one promise or one attack: honest
// people get through, and every cheat we know about fails.
//
// Both proof systems are tested:
//   groth16  the fast option the phone uses (one-person setup, see scripts/groth16-setup.sh)
//   plonk    the option with no setup secret (slower: about 16 s per proof on a laptop),
//            so it runs a smaller set of the same checks to keep the suite quick.
//
// Run: npm test   (needs docs/zk/ from the build scripts and the issuer from scripts/issue.mjs)

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as snarkjs from "snarkjs";
import {
  FIELD_ORDER,
  cutoffFor,
  domainToField,
  expectedPublicSignals,
  randomNonce,
} from "../docs/js/fields.js";
import { DEMO_KEY_SEED, TEST_PEOPLE, issueCredential, keyFromSeed, publicKey, signBirthdate } from "../scripts/issue.mjs";
import { TRUSTED_ISSUER } from "../docs/js/issuer-key.js";
import { CHALLENGE_LIFETIME_MS, expiredReason, expiryText, isExpired } from "../docs/js/challenge.js";

const WASM = "docs/zk/over18.wasm";
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** The two proof systems: snarkjs module, proving key and verification key for each. */
const SYSTEMS = {
  groth16: { api: snarkjs.groth16, zkey: "docs/zk/over18_groth16.zkey", vkey: readJson("docs/zk/verification_key_groth16.json") },
  plonk: { api: snarkjs.plonk, zkey: "docs/zk/over18_plonk.zkey", vkey: readJson("docs/zk/verification_key_plonk.json") },
};

// The hack day. Fixing "today" keeps the edge cases (Sam turns 18 today) stable.
const HACK_DAY = new Date(2026, 11, 13); // months count from 0, so 11 is December
const CUTOFF = cutoffFor(HACK_DAY); // 20081213

const person = (id) => TEST_PEOPLE.find((p) => p.id === id);

/** Builds the circuit input from a credential and the website's challenge. */
function circuitInput(cred, { cutoff, domainField, nonce, issuer = cred.issuer, birthdate = cred.birthdateNumber }) {
  return {
    issuerAx: issuer.Ax,
    issuerAy: issuer.Ay,
    cutoff: String(cutoff),
    domain: domainField.toString(),
    nonce: nonce.toString(),
    birthdate: String(birthdate),
    sigR8x: cred.signature.R8x,
    sigR8y: cred.signature.R8y,
    sigS: cred.signature.S,
  };
}

/** Makes a proof single-threaded, the same way the browser worker does. */
function prove(system, input) {
  const { api, zkey } = SYSTEMS[system];
  return api.fullProve(input, WASM, zkey, undefined, undefined, { singleThread: true });
}

/** The website's check: verify against the site's OWN expected public values. Never throws. */
async function siteAccepts(system, proof, siteValues) {
  const { api, vkey } = SYSTEMS[system];
  try {
    return await api.verify(vkey, expectedPublicSignals(siteValues), proof);
  } catch {
    return false;
  }
}

/** A fresh challenge, the way the website panel makes one. */
async function challenge(domain = "bar-tab.example") {
  return { issuer: TRUSTED_ISSUER, cutoff: CUTOFF, domainField: await domainToField(domain), nonce: randomNonce() };
}

/** Changes one number inside a proof, whichever system made it. */
function tamper(system, proof) {
  const t = structuredClone(proof);
  if (system === "groth16") t.pi_c[0] = ((BigInt(t.pi_c[0]) + 1n) % FIELD_ORDER).toString();
  else t.eval_a = ((BigInt(t.eval_a) + 1n) % FIELD_ORDER).toString();
  return t;
}

after(async () => {
  // snarkjs keeps a shared curve object with worker threads; close it so Node can exit.
  await globalThis.curve_bn128?.terminate();
});

test("the cutoffs on the hack day are 2008-12-13 (18+) and 2005-12-13 (21+), and Feb 29 maps to Feb 28", () => {
  assert.equal(CUTOFF, 20081213);
  assert.equal(cutoffFor(HACK_DAY, 21), 20051213);
  assert.equal(cutoffFor(new Date(2028, 1, 29)), 20100228);
});

test("the website's hard-coded issuer key is the demo key", async () => {
  const demo = await publicKey(keyFromSeed(DEMO_KEY_SEED));
  assert.equal(TRUSTED_ISSUER.Ax, demo.Ax);
  assert.equal(TRUSTED_ISSUER.Ay, demo.Ay);
});

for (const system of ["groth16", "plonk"]) {
  const quick = system === "plonk"; // PLONK runs the core checks only (each proof takes ~16 s)

  test(`[${system}] an adult proves, and the site accepts`, async () => {
    const site = await challenge();
    const alex = await issueCredential(person("alex"));
    const started = performance.now();
    const { proof, publicSignals } = await prove(system, circuitInput(alex, site));
    console.log(`  ${system} proof, single thread, Node: ${Math.round(performance.now() - started)} ms`);
    assert.equal(proof.protocol, system);
    assert.deepEqual(publicSignals, expectedPublicSignals(site), "public values come in the expected order");
    assert.equal(await siteAccepts(system, proof, site), true);
  });

  test(`[${system}] a proof made for one site fails on another site`, async () => {
    const site = await challenge("bar-tab.example");
    const alex = await issueCredential(person("alex"));
    const { proof } = await prove(system, circuitInput(alex, site));
    assert.equal(await siteAccepts(system, proof, { ...site, domainField: await domainToField("games.example") }), false);
    assert.equal(await siteAccepts(system, proof, { ...site, nonce: randomNonce() }), false, "and against a new nonce");
    assert.equal(await siteAccepts(system, tamper(system, proof), site), false, "and once tampered with");
  });

  test(`[${system}] someone who turns 18 tomorrow cannot make a proof`, async () => {
    const site = await challenge();
    const jordan = await issueCredential(person("jordan"));
    await assert.rejects(() => prove(system, circuitInput(jordan, site)));
  });

  if (quick) continue;

  test(`[${system}] what the site receives does not contain the birthdate or signature`, async () => {
    const site = await challenge();
    const alex = await issueCredential(person("alex"));
    const { proof, publicSignals } = await prove(system, circuitInput(alex, site));
    const sent = JSON.stringify({ proof, publicSignals });
    assert.equal(publicSignals.length, 5, "only issuer key x/y, cutoff, domain and nonce are public");
    assert.ok(!sent.includes(String(alex.birthdateNumber)), "birthdate digits do not appear");
    assert.ok(!sent.includes(alex.signature.S), "the signature does not appear");
  });

  test(`[${system}] someone who turns 18 today gets through`, async () => {
    const site = await challenge();
    const sam = await issueCredential(person("sam"));
    const { proof } = await prove(system, circuitInput(sam, site));
    assert.equal(await siteAccepts(system, proof, site), true);
  });

  test(`[${system}] a 14-year-old cannot make a proof`, async () => {
    const site = await challenge();
    const riley = await issueCredential(person("riley"));
    await assert.rejects(() => prove(system, circuitInput(riley, site)));
  });

  test(`[${system}] swapping in an older birthdate breaks the issuer's signature`, async () => {
    const site = await challenge();
    const riley = await issueCredential(person("riley"));
    await assert.rejects(() => prove(system, circuitInput(riley, { ...site, birthdate: 19980321 })));
  });

  test(`[${system}] a credential signed by any other key is refused by the site`, async () => {
    const site = await challenge();
    const attackerKey = keyFromSeed("an attacker's own issuer key");
    const fake = await issueCredential(person("riley"), attackerKey);
    fake.birthdateNumber = 19980321; // the attacker signs whatever birthdate they like
    fake.signature = await signBirthdate(attackerKey, 19980321);
    const attackerIssuer = await publicKey(attackerKey);
    // The proof is valid for the attacker's own key...
    const { proof } = await prove(system, circuitInput(fake, { ...site, issuer: attackerIssuer }));
    assert.equal(await siteAccepts(system, proof, { ...site, issuer: attackerIssuer }), true);
    // ...but the site only checks against the issuer key it hard-codes.
    assert.equal(await siteAccepts(system, proof, site), false);
  });

  test(`[${system}] a proof against a softer cutoff fails the site's real cutoff`, async () => {
    const site = await challenge();
    const riley = await issueCredential(person("riley"));
    const overThirteen = cutoffFor(HACK_DAY, 13); // Riley really is over 13
    const { proof } = await prove(system, circuitInput(riley, { ...site, cutoff: overThirteen }));
    assert.equal(await siteAccepts(system, proof, { ...site, cutoff: overThirteen }), true);
    assert.equal(await siteAccepts(system, proof, site), false);
  });

  test(`[${system}] the bar asks for 21 or older: Alex gets through, Sam (18 today) cannot make a proof`, async () => {
    const bar = { ...(await challenge("bar-tab.example")), cutoff: cutoffFor(HACK_DAY, 21) };
    const alex = await issueCredential(person("alex"));
    const { proof } = await prove(system, circuitInput(alex, bar));
    assert.equal(await siteAccepts(system, proof, bar), true);
    const sam = await issueCredential(person("sam"));
    await assert.rejects(() => prove(system, circuitInput(sam, bar)));
  });

  test(`[${system}] an 18+ proof is refused where 21+ is required`, async () => {
    const bar = { ...(await challenge("bar-tab.example")), cutoff: cutoffFor(HACK_DAY, 21) };
    const sam = await issueCredential(person("sam"));
    // Sam really is 18 today, so a proof against the 18+ cutoff works...
    const { proof } = await prove(system, circuitInput(sam, { ...bar, cutoff: CUTOFF }));
    assert.equal(await siteAccepts(system, proof, { ...bar, cutoff: CUTOFF }), true);
    // ...but the bar checks against its own 21+ cutoff.
    assert.equal(await siteAccepts(system, proof, bar), false);
  });

  test(`[${system}] the 32-bit range check blocks a wrapped-around birthdate`, async () => {
    // Without Num2Bits(32), "birthdate = field order - 1" acts like a negative number and
    // passes the date comparison. The demo key is public, so anyone could sign this value.
    const site = await challenge();
    const demoKey = keyFromSeed(DEMO_KEY_SEED);
    const wrapped = FIELD_ORDER - 1n;
    const cred = await issueCredential(person("riley"), demoKey);
    cred.signature = await signBirthdate(demoKey, wrapped);
    await assert.rejects(() => prove(system, circuitInput(cred, { ...site, birthdate: wrapped.toString() })));
  });
}

// ---------- request expiry (an idea from Sealed Message, another Hack 154 project) ----------

test("Over18: a request expires after 10 minutes: fresh, just under, just over, and no issuedAt", () => {
  const t0 = Date.UTC(2026, 11, 13, 18, 0, 0); // a fixed clock, so the test never waits
  const c = { domain: "bar-tab.example", nonce: "1", issuedAt: t0 };
  assert.equal(CHALLENGE_LIFETIME_MS, 10 * 60 * 1000);
  assert.equal(isExpired(c, t0), false, "fresh");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS - 1), false, "just under 10 minutes");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS), false, "exactly 10 minutes is still valid");
  assert.equal(isExpired(c, t0 + CHALLENGE_LIFETIME_MS + 1), true, "just over 10 minutes");
  assert.equal(isExpired({ domain: "bar-tab.example", nonce: "1" }, t0), true, "no issuedAt (saved by an older page)");
  assert.equal(isExpired({ ...c, issuedAt: String(t0) }, t0), true, "issuedAt that is not a number");
  assert.equal(isExpired({ ...c, issuedAt: t0 + 1 }, t0), true, "issuedAt in the future");
  assert.equal(isExpired(null, t0), true, "no request at all");
  assert.equal(expiredReason("The website"),
    "This request expired: it is more than 10 minutes old. The website made a fresh one, so make the proof again.");
  assert.equal(expiryText(c, (d) => d.toISOString().slice(11, 16)), "Expires 10 minutes after it was made, at 18:10");
  // The page uses all of this: new requests carry issuedAt, delivery refuses an expired
  // one with the reason above, a stored one is replaced on load, and the expiry is on screen.
  const app = readFileSync("docs/js/app.js", "utf8");
  assert.match(app, /issuedAt: Date\.now\(\)/);
  assert.match(app, /const expired = isCurrent && isExpired\(challenge\)/);
  assert.match(app, /valid && !expired && !site\.used\.has\(challenge\.nonce\)/);
  assert.match(app, /expiredReason\("The website"\)/);
  assert.match(app, /\|\| isExpired\(c\)\)/);
  assert.ok(readFileSync("docs/over18.html", "utf8").includes('id="site-expires"'));
});
