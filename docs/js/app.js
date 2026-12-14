// app.js
//
// What this file is for: running the four-step demo on this page.
//   Step 1  the issuer panel hands a made-up person's signed credential to this browser
//   Step 2  the visitor picks a website (a 21+ bar or an 18+ game store), and the website
//           panel shows its challenge (domain, cutoff date, one-time number)
//   Step 3  the phone panel makes a zero-knowledge proof in a background worker
//   Step 4  the website panel checks the proof in its own worker and shows what it received
//
// Security notes, in plain words:
//   - Nothing is sent to any server. Every file comes from this site, and the security
//     policy in over18.html blocks everything else.
//   - The page writes text with textContent only, never as HTML, so nothing it shows can
//     run as code. Trusted Types enforces this in Chrome and Edge.
//   - The website panel decides with ITS OWN challenge values and its hard-coded issuer
//     key. It reads the public values the phone sent only to explain a rejection.
//   - Each challenge expires 10 minutes after it is made (js/challenge.js, an idea from
//     Sealed Message, another Hack 154 project). An expired challenge is refused and replaced.

import { cutoffFor, domainToField, expectedPublicSignals, randomNonce } from "./fields.js";
import { TRUSTED_ISSUER } from "./issuer-key.js";
import { expiredReason, expiryText, isExpired } from "./challenge.js";

/**
 * The two made-up websites and the minimum age each one asks for. The website picks the
 * age, not the visitor: the same credential can prove 21 or older to the bar and 18 or older
 * to the game store, and each proof says yes to that one website's rule only.
 */
const SITES = {
  "bar-tab.example": { minAge: 21, what: "a bar" },
  "games.example": { minAge: 18, what: "a game store" },
};
const DEFAULT_SITE = "bar-tab.example";

/** The demo website that is not `domain`: where the "try this proof" button sends a proof. */
const otherSite = (domain) => Object.keys(SITES).find((d) => d !== domain);

/**
 * A fresh challenge from `domain`: its own cutoff for today, a new one-time number, and
 * the time it was made (issuedAt), which isExpired() in challenge.js uses to refuse old ones.
 */
function freshChallenge(domain) {
  return { domain, cutoff: cutoffFor(new Date(), SITES[domain].minAge), nonce: randomNonce().toString(), issuedAt: Date.now() };
}

// ---------- small helpers ----------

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

/** 20081213 -> "2008-12-13". */
function numberToDate(n) {
  const s = String(n);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

/** A long decimal number shown as short hex, for example 0x1a2b3c…9f0e1d. */
function shortHex(decimal) {
  const hex = BigInt(decimal).toString(16);
  return hex.length > 14 ? `0x${hex.slice(0, 6)}…${hex.slice(-6)}` : `0x${hex}`;
}

/** Whole years between a YYYY-MM-DD birthdate and `today` (local calendar). */
function ageOn(isoBirthdate, today) {
  const [y, m, d] = isoBirthdate.split("-").map(Number);
  const month = today.getMonth() + 1;
  const beforeBirthday = month < m || (month === m && today.getDate() < d);
  return today.getFullYear() - y - (beforeBirthday ? 1 : 0);
}

/** True when `today` is this person's birthday. */
function isBirthday(isoBirthdate, today) {
  const [, m, d] = isoBirthdate.split("-").map(Number);
  return today.getMonth() + 1 === m && today.getDate() === d;
}

/** Shows a line under the Prove button; `bad` marks it as a problem. */
function setStatus(text, bad = false) {
  const status = $("prove-status");
  status.textContent = text;
  status.classList.toggle("bad", bad);
}

// ---------- background workers ----------

// Trusted Types (enforced by this page's policy in Chrome and Edge) lets the page start a
// worker only through a named policy. This policy allows exactly these two scripts.
const WORKER_SCRIPTS = new Set(["js/prover.worker.js", "js/verifier.worker.js"]);
const workerPolicy = globalThis.trustedTypes?.createPolicy("over18-workers", {
  createScriptURL(url) {
    if (!WORKER_SCRIPTS.has(url)) throw new TypeError(`blocked worker script: ${url}`);
    return url;
  },
});

/** Starts a worker. Returns a function that sends one request and resolves with its reply. */
function startWorker(url) {
  const worker = new Worker(workerPolicy ? workerPolicy.createScriptURL(url) : url);
  const waiting = new Map();
  let nextId = 1;
  worker.addEventListener("message", (event) => {
    const resolve = waiting.get(event.data.id);
    waiting.delete(event.data.id);
    resolve?.(event.data);
  });
  worker.addEventListener("error", (event) => {
    // If the worker cannot load, every request still gets an answer: an error.
    for (const resolve of waiting.values()) resolve({ ok: false, valid: false, error: event.message || "worker failed" });
    waiting.clear();
  });
  return (message) => new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    worker.postMessage({ ...message, id });
  });
}

const prove = startWorker("js/prover.worker.js");
const verify = startWorker("js/verifier.worker.js");

// ---------- state ----------

const state = {
  issuerDoc: null,   // issuer/credentials.json: the demo issuer and its test credentials
  credential: null,  // the credential saved in this browser's wallet
  lastPacket: null,  // the last proof the phone sent: {system, proof, publicSignals}
  lastMadeFor: null, // the website that proof answered; kept on this device for the replay buttons
};

// ---------- step 1: the wallet, kept in IndexedDB ----------

/** Opens the browser database that holds the one test credential. */
function openWallet() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("over18-wallet", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("credentials");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs one read or write on the wallet and resolves with its result. */
async function walletDo(mode, action) {
  const db = await openWallet();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("credentials", mode);
    const request = action(tx.objectStore("credentials"));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

// Some private-browsing modes block IndexedDB. Then the credential lives in memory only.
let memoryWallet = null;
async function walletSave(cred) {
  memoryWallet = cred;
  try { await walletDo("readwrite", (store) => store.put(cred, "current")); } catch { /* memory only */ }
}
async function walletLoad() {
  try { return (await walletDo("readonly", (store) => store.get("current"))) ?? null; } catch { return memoryWallet; }
}
async function walletForget() {
  memoryWallet = null;
  try { await walletDo("readwrite", (store) => store.delete("current")); } catch { /* nothing stored */ }
}

/** Lists the made-up people, with their age today, as radio buttons. */
function renderPeople() {
  const today = new Date();
  state.issuerDoc.credentials.forEach((cred, i) => {
    const input = el("input");
    input.type = "radio";
    input.name = "person";
    input.value = cred.id;
    input.checked = i === 0;
    const age = ageOn(cred.birthdate, today);
    const ageText = isBirthday(cred.birthdate, today) ? `turns ${age} today` : `age ${age}`;
    $("people").append(el("label", { cls: "choice" }, [
      input,
      el("span", {}, [el("strong", { text: cred.name }), ` · born ${cred.birthdate} · `, el("span", { cls: "age", text: ageText })]),
    ]));
  });
  $("get-credential").disabled = false;
}

/** Copies the chosen person's credential into the wallet: what the proof needs, plus a name. */
async function onGetCredential() {
  const id = document.querySelector('input[name="person"]:checked')?.value;
  const cred = state.issuerDoc.credentials.find((c) => c.id === id);
  if (!cred) return;
  state.credential = {
    id: cred.id,
    name: cred.name,
    birthdate: cred.birthdate,
    birthdateNumber: cred.birthdateNumber,
    issuer: { Ax: cred.issuer.Ax, Ay: cred.issuer.Ay },
    signature: { R8x: cred.signature.R8x, R8y: cred.signature.R8y, S: cred.signature.S },
  };
  await walletSave(state.credential);
  renderWallet();
}

/** Shows what the wallet holds and enables the Prove button when it holds something. */
function renderWallet() {
  const cred = state.credential;
  $("wallet").hidden = !cred;
  $("prove").disabled = !cred;
  if (!cred) {
    setStatus("Get a test credential first.");
    return;
  }
  $("wallet-line").textContent = `${cred.name}'s credential: birthdate ${cred.birthdate}, signed by Demo DMV.`;
  setStatus(`Ready. The proof will use ${cred.name}'s credential.`);
}

// ---------- step 2: the website's challenge, kept for this tab only ----------

/** The website's memory: its current challenge and every one-time number already used. */
const site = loadSite();

function loadSite() {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("over18-site")); } catch { /* storage off */ }
  return { used: new Set(saved?.used ?? []), challenge: saved?.challenge ?? null };
}

function saveSite() {
  try {
    sessionStorage.setItem("over18-site", JSON.stringify({ used: [...site.used], challenge: site.challenge }));
  } catch { /* storage off: the memory lasts until the page closes */ }
}

/** Makes a fresh challenge for `domain` (by default the website on screen) and shows it. */
function newChallenge(domain = site.challenge?.domain ?? DEFAULT_SITE) {
  site.challenge = freshChallenge(domain);
  saveSite();
  renderChallenge();
}

/** Shows the current website's challenge, the age it asks for, and the matching button text. */
function renderChallenge() {
  const c = site.challenge;
  const { minAge, what } = SITES[c.domain];
  $("site-age").textContent = String(minAge);
  $("site-domain").textContent = `${c.domain} (${what})`;
  $("site-rule").textContent = `${minAge} or older: born on or before ${numberToDate(c.cutoff)} (today minus ${minAge} years)`;
  $("site-nonce").textContent = shortHex(c.nonce);
  $("site-expires").textContent = expiryText(c);
  $("site-issuer").textContent = `${TRUSTED_ISSUER.name}, key ${shortHex(TRUSTED_ISSUER.Ax)}`;
  $("prove").textContent = `Prove I am ${minAge} or older`;
  for (const input of document.querySelectorAll('input[name="site"]')) input.checked = input.value === c.domain;
}

// ---------- step 3: the phone makes the proof ----------

/** Builds the circuit input from the wallet and the website's challenge, then proves. */
async function onProve() {
  const cred = state.credential;
  if (!cred) return;
  const challenge = site.challenge;
  const system = document.querySelector('input[name="system"]:checked')?.value === "plonk" ? "plonk" : "groth16";
  const input = {
    issuerAx: cred.issuer.Ax,
    issuerAy: cred.issuer.Ay,
    cutoff: String(challenge.cutoff),
    domain: (await domainToField(challenge.domain)).toString(),
    nonce: challenge.nonce,
    birthdate: String(cred.birthdateNumber),
    sigR8x: cred.signature.R8x,
    sigR8y: cred.signature.R8y,
    sigS: cred.signature.S,
  };

  $("prove").disabled = true;
  const label = system === "plonk" ? "PLONK" : "Groth16";
  const started = performance.now();
  const ticker = setInterval(() => {
    setStatus(`Making a ${label} proof on this device… ${((performance.now() - started) / 1000).toFixed(1)} s`);
  }, 100);
  const reply = await prove({ system, input });
  clearInterval(ticker);
  $("prove").disabled = false;

  if (!reply.ok) {
    // An unmet rule makes the circuit unsatisfiable: snarkjs reports a failed assert.
    if (/assert|template|constraint/i.test(reply.error)) {
      setStatus(`No proof is possible: ${cred.name}'s credential does not meet ${challenge.domain}'s rule (${SITES[challenge.domain].minAge} or older: born on or before ${numberToDate(challenge.cutoff)}). Nothing was sent to the website.`, true);
    } else {
      setStatus(`The proof could not be made: ${reply.error}`, true);
    }
    return;
  }
  setStatus(`Proof made in ${(reply.ms / 1000).toFixed(1)} s on this device, then sent to ${challenge.domain}.`);
  state.lastPacket = { system, proof: reply.proof, publicSignals: reply.publicSignals };
  state.lastMadeFor = challenge.domain;
  await deliver(state.lastPacket, challenge.domain, "first");
}

// ---------- step 4: the website checks ----------

/**
 * The website's whole decision. It builds the public values it expects from its OWN
 * challenge and its hard-coded issuer key, and asks the verifier worker whether the proof
 * matches them. `attempt` is "first", "again" (same website) or "other" (another website,
 * which has its own challenge). A challenge older than 10 minutes is refused even when the
 * proof is valid, and the website makes a fresh one.
 */
async function deliver(packet, domain, attempt) {
  // The website on screen answers with its current challenge. Any other website has never
  // talked to this visitor, so it makes a fresh challenge with its own age rule.
  const isCurrent = domain === site.challenge.domain;
  const challenge = isCurrent ? site.challenge : freshChallenge(domain);
  // Only the current challenge can be old: another website's challenge is made just now.
  const expired = isCurrent && isExpired(challenge);
  const domainField = (await domainToField(domain)).toString();
  const expected = expectedPublicSignals({
    issuer: TRUSTED_ISSUER, cutoff: challenge.cutoff, domainField, nonce: challenge.nonce,
  });

  const reasons = explain(packet.publicSignals, expected, domain === state.lastMadeFor);
  if (expired) reasons.unshift(expiredReason("The website"));
  const result = await verify({ system: packet.system, proof: packet.proof, expectedSignals: expected });
  const valid = result.valid === true;
  const accepted = valid && !expired && !site.used.has(challenge.nonce);

  if (accepted && isCurrent) {
    site.used.add(challenge.nonce); // this one-time number is now spent
    newChallenge(domain); // and the next check gets a fresh one
  } else if (expired) {
    newChallenge(domain); // the old challenge is dropped; the phone answers the new one
  }
  renderVerdict({ accepted, valid, reasons, domain, system: packet.system, ms: result.ms, attempt });
  if (attempt === "first") renderReceived(packet);
}

/**
 * Plain-language reasons a proof does not fit a website's challenge. Never used to accept.
 * `sameSite` is true when the proof goes back to the website it was made for: only that
 * website remembers which one-time numbers it has already spent.
 */
function explain(sent = [], expected, sameSite) {
  const reasons = [];
  if (sent[3] !== expected[3]) reasons.push("It was made for a different website.");
  if (sameSite && site.used.has(sent[4])) reasons.push("Its one-time number was already used, so this is a replay.");
  else if (sent[4] !== expected[4]) reasons.push("It does not answer the one-time number this website sent.");
  if (sent[0] !== expected[0] || sent[1] !== expected[1]) reasons.push("It names an issuer this website does not trust.");
  if (sent[2] !== expected[2]) reasons.push("It proves a different age rule (another cutoff date).");
  return reasons;
}

/**
 * Adds a verdict box (newest on top). The words carry the meaning; color only repeats it.
 * `valid` is the cryptographic result: a valid proof can still be rejected (an expired
 * challenge), and then the box does not claim the cryptographic check failed.
 */
function renderVerdict({ accepted, valid, reasons, domain, system, ms, attempt }) {
  $("result-empty")?.remove();
  const label = system === "plonk" ? "PLONK" : "Groth16";
  const prefix = attempt === "again" ? `${domain}, sent again` : domain;
  const box = el("div", { cls: `verdict ${accepted ? "ok" : "bad"}` }, [
    el("p", { cls: "headline", text: accepted ? `${prefix}: ${SITES[domain].minAge} or older, yes` : `${prefix}: rejected` }),
  ]);
  if (!accepted) {
    const list = el("ul");
    for (const reason of reasons) list.append(el("li", { text: reason }));
    if (!valid) list.append(el("li", { text: "The cryptographic check failed." }));
    box.append(list);
  }
  box.append(el("p", { cls: "meta", text: `Checked with ${label} in ${Math.round(ms)} ms.` }));
  $("verdicts").prepend(box);
  $("replays").hidden = !state.lastPacket;
  if (state.lastMadeFor) {
    $("replay-other").textContent = `Try this proof on ${otherSite(state.lastMadeFor)}`;
    $("replay-same").textContent = `Send it to ${state.lastMadeFor} again`;
  }
}

/** Lists exactly what the website received, and shows the raw proof. */
function renderReceived(packet) {
  const [ax, , cutoff, domain, nonce] = packet.publicSignals;
  const proofBytes = new TextEncoder().encode(JSON.stringify(packet.proof)).length;
  const issuerName = ax === TRUSTED_ISSUER.Ax ? "Demo DMV" : "an unknown issuer";
  const items = [
    ["The proof", `${proofBytes} bytes of numbers (${packet.system === "plonk" ? "PLONK" : "Groth16"})`],
    ["Issuer key", `${issuerName}, ${shortHex(ax)}`],
    ["Cutoff", `born on or before ${numberToDate(cutoff)}`],
    ["Website (hashed)", shortHex(domain)],
    ["One-time number", shortHex(nonce)],
  ];
  $("received").replaceChildren(...items.map(([label, value]) =>
    el("li", {}, [el("span", { cls: "label", text: label }), el("code", { text: value })])));
  $("received").hidden = false;
  $("not-received").hidden = false;
  $("raw").textContent = JSON.stringify(packet, null, 2);
  $("raw-box").hidden = false;
}

// ---------- check it yourself ----------

/** Hex string of a SHA-256 digest. */
async function sha256Hex(buffer) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Re-hashes the files this page uses and compares them with manifest.json. */
async function onHashFiles() {
  const list = $("hashes");
  list.replaceChildren(el("li", { text: "Hashing…" }));
  try {
    const manifest = await (await fetch("manifest.json", { cache: "no-store" })).json();
    const items = [];
    for (const file of manifest.files) {
      // The Case Count Proof demo has its own page and button; Over18 never downloads its key.
      if (file.path.startsWith("caselog/")) continue;
      if (file.path === "zk/over18_plonk.zkey") {
        // 72 MB: not downloaded just to hash it. The README shows how to rebuild it.
        items.push(el("li", {}, [el("span", { text: "Rebuild to check: " }), el("code", { text: `${file.path} ${file.sha256}` })]));
        continue;
      }
      const hex = await sha256Hex(await (await fetch(file.path)).arrayBuffer());
      const same = hex === file.sha256;
      items.push(el("li", {}, [
        el("span", { cls: same ? "ok" : "bad", text: same ? "Match: " : "Different: " }),
        el("code", { text: `${file.path} ${hex}` }),
      ]));
    }
    list.replaceChildren(...items);
  } catch (err) {
    list.replaceChildren(el("li", { text: `Could not hash the files: ${err.message}` }));
  }
}

// ---------- start ----------

/** Loads the issuer file, restores the wallet and challenge, and wires the buttons. */
async function init() {
  try {
    state.issuerDoc = await (await fetch("issuer/credentials.json")).json();
  } catch {
    setStatus("Could not load the test credentials.", true);
    return;
  }
  renderPeople();

  // Reuse this tab's challenge unless it names an unknown website, is from another day,
  // was already used, or is expired or has no issuedAt (saved by an older version).
  const c = site.challenge;
  const known = Boolean(c && SITES[c.domain]);
  if (!known || c.cutoff !== cutoffFor(new Date(), SITES[c.domain].minAge) || site.used.has(c.nonce) || isExpired(c)) {
    newChallenge(known ? c.domain : DEFAULT_SITE);
  } else {
    renderChallenge();
  }

  state.credential = await walletLoad();
  renderWallet();

  $("get-credential").addEventListener("click", onGetCredential);
  $("forget").addEventListener("click", async () => {
    await walletForget();
    state.credential = null;
    renderWallet();
  });
  $("prove").addEventListener("click", onProve);
  $("replay-other").addEventListener("click", () => state.lastPacket && deliver(state.lastPacket, otherSite(state.lastMadeFor), "other"));
  $("replay-same").addEventListener("click", () => state.lastPacket && deliver(state.lastPacket, state.lastMadeFor, "again"));
  // Switching websites starts a new check with that website's own age rule.
  for (const input of document.querySelectorAll('input[name="site"]')) {
    input.addEventListener("change", () => { if (input.checked) newChallenge(input.value); });
  }
  $("hash-files").addEventListener("click", onHashFiles);

  // Warm the browser cache with the fast option's files, so the first proof starts sooner.
  for (const path of ["zk/over18.wasm", "zk/over18_groth16.zkey"]) {
    fetch(path).then((res) => res.arrayBuffer()).catch(() => { /* the proof step will retry */ });
  }
}

init();
