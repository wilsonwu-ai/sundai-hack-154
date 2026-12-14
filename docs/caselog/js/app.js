// app.js
//
// What this file is for: running the four-step Case Count Proof demo on this page.
//   Step 1  shows the surgeon's signed monthly counts from two made-up hospitals
//   Step 2  the visitor picks which new hospital asks, and the request is shown
//   Step 3  the phone panel makes a zero-knowledge proof in a background worker
//   Step 4  the new hospital panel checks the proof in its own worker and shows what it received
//
// Security notes, in plain words:
//   - Nothing is sent to any server. Every file comes from this site, and the security
//     policy in index.html blocks everything else.
//   - The page writes text with textContent only, never as HTML, and draws the bars with
//     SVG elements and class names only, so nothing it shows can run as code. Trusted Types
//     enforces this in Chrome and Edge.
//   - The page has no field where anyone could type case data. Every record comes from
//     issuer/records.json, which holds made-up numbers.
//   - The new hospital panel decides with ITS OWN request values. It takes only the two
//     hospital keys from the phone's proof, and accepts each one only if it is the empty
//     slot or a hospital this requester trusts. It reads the other public values the phone
//     sent only to explain a rejection.
//   - Each request expires 10 minutes after it is made (js/challenge.js, an idea from
//     Sealed Message, another Hack 154 project). An expired request is refused and replaced.

import { domainToField, randomNonce } from "../../js/fields.js";
import {
  REQUESTERS, SURGEON_ID, checkClaimedKeys, circuitInput, claimedKeysOf,
  expectedPublicSignals, monthName, toSlots, windowTotal, MONTHS,
} from "./caselog-core.js";
import { TRUSTED_HOSPITALS } from "./issuer-keys.js";
import { expiredReason, expiryText, isExpired } from "../../js/challenge.js";

const DEFAULT_REQUESTER = REQUESTERS[0].id;
const requesterById = (id) => REQUESTERS.find((r) => r.id === id);

/**
 * The hospital the "show this proof to another hospital" button sends a proof to: the first
 * requester with a different name (domain) from the one the proof was made for.
 */
const otherRequester = (id) => REQUESTERS.find((r) => r.domain !== requesterById(id).domain);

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

/** A long decimal number shown as short hex, for example 0x1a2b3c…9f0e1d. */
function shortHex(decimal) {
  const hex = BigInt(decimal).toString(16);
  return hex.length > 14 ? `0x${hex.slice(0, 6)}…${hex.slice(-6)}` : `0x${hex}`;
}

/** "Dec 2024 to Nov 2026" for a request's window. */
const windowText = (r) => `${monthName(r.windowStart)} to ${monthName(r.windowEnd)}`;

/** "at least 60 laparoscopic gallbladder removals" for a request. */
const ruleText = (r) => `at least ${r.threshold} ${r.what}`;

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
const workerPolicy = globalThis.trustedTypes?.createPolicy("caselog-workers", {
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
  doc: null,         // issuer/records.json: the made-up hospitals, surgeon and signed records
  lastPacket: null,  // the last proof the phone sent: {proof, publicSignals}
  lastMadeFor: null, // the requester id that proof answered
};

/** The record one hospital signed for one procedure, joined with that hospital's key. */
function recordFor(hospitalId, procedure) {
  const rec = state.doc.records.find((r) => r.hospital === hospitalId && r.procedure === procedure);
  const key = state.doc.hospitals.find((h) => h.id === hospitalId);
  return rec && { hospital: key, Ax: key.Ax, Ay: key.Ay, startMonth: rec.startMonth, counts: rec.counts, ...rec.signature };
}

// ---------- the new hospital's memory, kept for this tab only ----------

/** The new hospital's current request and every one-time number already used. */
const site = loadSite();

function loadSite() {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("caselog-site")); } catch { /* storage off */ }
  return { used: new Set(saved?.used ?? []), challenge: saved?.challenge ?? null };
}

function saveSite() {
  try {
    sessionStorage.setItem("caselog-site", JSON.stringify({ used: [...site.used], challenge: site.challenge }));
  } catch { /* storage off: the memory lasts until the page closes */ }
}

/**
 * A fresh challenge from one requester: its id, a new one-time number, and the time it
 * was made (issuedAt), which isExpired() in js/challenge.js uses to refuse old requests.
 */
const freshChallenge = (id) => ({ id, nonce: randomNonce().toString(), issuedAt: Date.now() });

/** The requester whose strips and record boxes are on screen (null before the first draw). */
let shownId = null;

/**
 * Makes a fresh challenge (by default for the requester on screen) and shows it. The
 * strips and record boxes are redrawn only when the requester changed, so a new one-time
 * number after an accepted proof does not wipe the status line.
 */
function newChallenge(id = site.challenge?.id ?? DEFAULT_REQUESTER) {
  site.challenge = freshChallenge(id);
  saveSite();
  renderAll();
}

/** The request on screen. */
const currentRequest = () => requesterById(site.challenge.id);

// ---------- step 1: the hospitals and their monthly counts ----------

const SVG_NS = "http://www.w3.org/2000/svg";
const BAR_STEP = 10;   // horizontal space for one month in the strip
const BAR_UNIT = 12;   // height of one case
const STRIP_HEIGHT = 56;

/** Creates an SVG element and sets its attributes (never a style attribute). */
function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

/**
 * Draws one hospital's 24 monthly counts as a bar strip. Bars inside the requested window
 * get the class "in", the others "out", and a shaded band marks the window. All colors
 * come from caselog.css classes; the bars' positions and heights are plain attributes.
 */
function drawStrip(record, request, label) {
  const strip = svg("svg", {
    class: "strip", viewBox: `0 0 ${MONTHS * BAR_STEP} ${STRIP_HEIGHT}`, role: "img",
    "aria-label": label, focusable: "false",
  });
  const title = svg("title");
  title.textContent = label;
  strip.append(title);
  const first = Math.max(0, request.windowStart - record.startMonth);
  const last = Math.min(MONTHS - 1, request.windowEnd - record.startMonth);
  if (first <= last) {
    strip.append(svg("rect", { class: "band", x: first * BAR_STEP, y: 0, width: (last - first + 1) * BAR_STEP, height: STRIP_HEIGHT }));
  }
  record.counts.forEach((count, i) => {
    if (count === 0) return;
    const month = record.startMonth + i;
    const inside = month >= request.windowStart && month <= request.windowEnd;
    const height = count * BAR_UNIT;
    strip.append(svg("rect", {
      class: inside ? "bar in" : "bar out",
      x: i * BAR_STEP + 1, y: STRIP_HEIGHT - 2 - height, width: BAR_STEP - 2, height,
    }));
  });
  strip.append(svg("line", { class: "base", x1: 0, x2: MONTHS * BAR_STEP, y1: STRIP_HEIGHT - 1, y2: STRIP_HEIGHT - 1 }));
  return strip;
}

/** Redraws both hospitals' strips for the procedure and window of the current request. */
function renderHospitals() {
  const request = currentRequest();
  const procedure = state.doc.procedures.find((p) => p.code === request.procedure);
  $("strips-for").textContent = `Showing: ${procedure.name}`;
  const cards = state.doc.hospitals.map((hospital) => {
    const rec = recordFor(hospital.id, request.procedure);
    const total = rec.counts.reduce((a, b) => a + b, 0);
    const label = `${hospital.name}: ${MONTHS} monthly counts of ${procedure.name}, ${monthName(rec.startMonth)} to ${monthName(rec.startMonth + MONTHS - 1)}, ${total} cases in all.`;
    return el("div", { cls: "hospital" }, [
      el("p", { cls: "hospital-name" }, [el("strong", { text: hospital.name }), ` · ${hospital.note}`]),
      drawStrip(rec, request, label),
      el("p", { cls: "axis" }, [el("span", { text: monthName(rec.startMonth) }), el("span", { text: monthName(rec.startMonth + MONTHS - 1) })]),
    ]);
  });
  $("hospitals").replaceChildren(...cards);
}

// ---------- step 2: the new hospital's request ----------

/** Lists the three made-up requesters as radio buttons (built once). */
function renderRequesterChoices() {
  REQUESTERS.forEach((r) => {
    const input = el("input");
    input.type = "radio";
    input.name = "requester";
    input.value = r.id;
    input.addEventListener("change", () => { if (input.checked) newChallenge(r.id); });
    $("requesters").append(el("label", { cls: "choice" }, [
      input,
      el("span", {}, [el("strong", { text: r.name }), ` · ${r.role} · asks for ${ruleText(r)}`]),
    ]));
  });
}

/** Shows the current request: who asks, the rule, the window, the one-time number, the trusted hospitals. */
function renderRequest() {
  const r = currentRequest();
  for (const input of document.querySelectorAll('input[name="requester"]')) input.checked = input.value === r.id;
  $("ask-title").textContent = ruleText(r);
  $("ask-who").textContent = `${r.name}, ${r.role}`;
  $("ask-rule").textContent = `${ruleText(r)}, counted as the primary surgeon`;
  $("ask-window").textContent = `${windowText(r)} (${r.windowEnd - r.windowStart + 1} months)`;
  $("ask-nonce").textContent = shortHex(site.challenge.nonce);
  $("ask-expires").textContent = expiryText(site.challenge);
  $("ask-trusts").textContent = TRUSTED_HOSPITALS.map((h) => h.name).join(" and ");
}

// ---------- step 3: the phone makes the proof ----------

/** The records the visitor ticked, in hospital order. */
function chosenRecords() {
  const request = currentRequest();
  return [...document.querySelectorAll('input[name="record"]:checked')].map((box) => recordFor(box.value, request.procedure));
}

/** Rebuilds the record checkboxes for the current procedure (both ticked by default). */
function renderRecordChoices() {
  const request = currentRequest();
  const procedure = state.doc.procedures.find((p) => p.code === request.procedure);
  const boxes = state.doc.hospitals.map((hospital) => {
    const input = el("input");
    input.type = "checkbox";
    input.name = "record";
    input.value = hospital.id;
    input.checked = true;
    input.addEventListener("change", renderProveButton);
    return el("label", { cls: "choice" }, [
      input,
      el("span", {}, [el("strong", { text: hospital.name }), ` · signed record for ${procedure.name}`]),
    ]);
  });
  $("records").replaceChildren(el("legend", { text: "Records this phone will use" }), ...boxes);
  renderProveButton();
}

/** Updates the Prove button's text and whether it can be pressed. */
function renderProveButton() {
  const request = currentRequest();
  const none = chosenRecords().length === 0;
  $("prove").textContent = `Prove at least ${request.threshold}`;
  $("prove").disabled = none;
  setStatus(none ? "Tick at least one record." : `Ready. The proof will use ${chosenRecords().length === 2 ? "both records" : "one record"}.`);
}

/** Builds the circuit input from the ticked records and the new hospital's request, then proves. */
async function onProve() {
  const records = chosenRecords();
  if (records.length === 0) return;
  const challenge = site.challenge;
  const request = requesterById(challenge.id);
  const input = circuitInput({
    request, domainField: await domainToField(request.domain), nonce: challenge.nonce, slots: toSlots(records),
  });

  $("prove").disabled = true;
  const started = performance.now();
  const ticker = setInterval(() => {
    setStatus(`Making a Groth16 proof on this device… ${((performance.now() - started) / 1000).toFixed(1)} s`);
  }, 100);
  const reply = await prove({ input });
  clearInterval(ticker);
  renderProveButton();

  if (!reply.ok) {
    // An unmet rule makes the circuit unsatisfiable: snarkjs reports a failed assert.
    if (/assert|template|constraint/i.test(reply.error)) {
      const have = records.reduce((sum, r) => sum + windowTotal(r, request.windowStart, request.windowEnd), 0);
      setStatus(`No proof is possible. These records add up to ${have} in ${windowText(request)}, and ${request.name} asked for ${request.threshold}. This number stays on the phone. Nothing was sent.`, true);
      renderNoProof(request);
    } else {
      setStatus(`The proof could not be made: ${reply.error}`, true);
    }
    return;
  }
  setStatus(`Proof made in ${(reply.ms / 1000).toFixed(1)} s on this device, then sent to ${request.name}.`);
  state.lastPacket = { proof: reply.proof, publicSignals: reply.publicSignals };
  state.lastMadeFor = challenge.id;
  await deliver(state.lastPacket, challenge.id, "first");
}

// ---------- step 4: the new hospital checks ----------

/**
 * The new hospital's whole decision. It vets the two hospital keys the phone claims, builds
 * every other public value from its OWN request, and asks the verifier worker whether the
 * proof matches them. `attempt` is "first", "again" (same hospital) or "other" (another
 * hospital, which has its own request and has never talked to this phone).
 * A request older than 10 minutes is refused even when the proof is valid, and the new
 * hospital makes a fresh one.
 */
async function deliver(packet, requesterId, attempt) {
  const isCurrent = requesterId === site.challenge.id;
  const challenge = isCurrent ? site.challenge : freshChallenge(requesterId);
  // Only the current request can be old: another hospital's request is made just now.
  const expired = isCurrent && isExpired(challenge);
  const request = requesterById(requesterId);
  const claimed = claimedKeysOf(packet.publicSignals);
  const keyCheck = checkClaimedKeys(claimed, TRUSTED_HOSPITALS);
  const domainField = (await domainToField(request.domain)).toString();
  const reasons = explain(packet.publicSignals, request, challenge, domainField, requesterId === state.lastMadeFor, keyCheck);
  if (expired) reasons.unshift(expiredReason("The new hospital"));

  let valid = false;
  let ms = 0;
  if (keyCheck.ok) {
    const expected = expectedPublicSignals({
      request, claimed, domainField, nonce: challenge.nonce,
    });
    const result = await verify({ proof: packet.proof, expectedSignals: expected });
    valid = result.valid === true;
    ms = result.ms ?? 0;
  }
  const accepted = valid && !expired && !site.used.has(challenge.nonce);

  if (accepted && isCurrent) {
    site.used.add(challenge.nonce); // this one-time number is now spent
    newChallenge(requesterId); // and the next check gets a fresh one
  } else if (expired) {
    newChallenge(requesterId); // the old request is dropped; the phone answers the new one
  }
  renderVerdict({ accepted, valid, reasons, request, ms, attempt });
  if (attempt === "first") renderReceived(packet);
}

/**
 * Plain-language reasons a proof does not fit a request. Never used to accept.
 * `sameSite` is true when the proof goes back to the hospital it was made for: only that
 * hospital remembers which one-time numbers it has already spent.
 */
function explain(sent = [], request, challenge, domainField, sameSite, keyCheck) {
  const reasons = [...keyCheck.reasons];
  const [surgeon, category, from, to, threshold, , , , , domain, nonce] = sent;
  if (surgeon !== String(SURGEON_ID)) reasons.push("It is about a different surgeon.");
  if (category !== String(request.procedure) || from !== String(request.windowStart) || to !== String(request.windowEnd) || threshold !== String(request.threshold)) {
    reasons.push("It answers a different request (another procedure, window or number of cases).");
  }
  if (domain !== domainField) reasons.push("It was made for a different hospital.");
  // Another hospital never sent this one-time number, so only talk about it for the same hospital.
  if (sameSite && site.used.has(nonce)) reasons.push("Its one-time number was already used, so this is a replay.");
  else if (domain === domainField && nonce !== challenge.nonce) reasons.push("It does not answer the one-time number this hospital sent.");
  return reasons;
}

/**
 * Adds a verdict box (newest on top). The words carry the meaning; color only repeats it.
 * `valid` is the cryptographic result: a valid proof can still be rejected (an expired
 * request), and then the box does not claim the cryptographic check failed.
 */
function renderVerdict({ accepted, valid, reasons, request, ms, attempt }) {
  $("result-empty")?.remove();
  const prefix = attempt === "again" ? `${request.name}, sent again` : request.name;
  const box = el("div", { cls: `verdict ${accepted ? "ok" : "bad"}` }, [
    el("p", { cls: "headline", text: accepted ? `${prefix}: accepted` : `${prefix}: rejected` }),
  ]);
  if (accepted) {
    box.append(el("p", { text: `The signed records add up to ${ruleText(request)} in ${windowText(request)}. That is all it learns.` }));
  } else {
    const list = el("ul");
    for (const reason of reasons) list.append(el("li", { text: reason }));
    if (!valid) list.append(el("li", { text: "The cryptographic check failed." }));
    box.append(list);
  }
  box.append(el("p", { cls: "meta", text: `Checked with Groth16 in ${Math.round(ms)} ms.` }));
  $("verdicts").prepend(box);
  $("replays").hidden = !state.lastPacket;
}

/** Adds a verdict for the case where the phone could not make a proof at all. */
function renderNoProof(request) {
  $("result-empty")?.remove();
  $("verdicts").prepend(el("div", { cls: "verdict bad" }, [
    el("p", { cls: "headline", text: `${request.name}: no proof could be made` }),
    el("p", { text: `The records on the phone do not reach ${ruleText(request)} in ${windowText(request)}. The phone sent nothing, so ${request.name} received nothing.` }),
  ]));
}

/** Lists exactly what the new hospital received, and shows the raw proof. */
function renderReceived(packet) {
  const s = packet.publicSignals;
  const proofBytes = new TextEncoder().encode(JSON.stringify(packet.proof)).length;
  const names = claimedKeysOf(s)
    .filter((k) => k.Ax !== "0")
    .map((k) => TRUSTED_HOSPITALS.find((h) => h.Ax === k.Ax && h.Ay === k.Ay)?.name ?? "an unknown hospital");
  const procedure = state.doc.procedures.find((p) => String(p.code) === s[1]);
  const items = [
    ["The proof", `${proofBytes} bytes of numbers (Groth16)`],
    ["Hospitals that signed", names.join(" and ")],
    ["Surgeon id (made up)", s[0]],
    ["Procedure", procedure ? procedure.name : `code ${s[1]}`],
    ["Window", `${monthName(Number(s[2]))} to ${monthName(Number(s[3]))}`],
    ["Threshold", `at least ${s[4]} cases`],
    ["Hospital name (hashed)", shortHex(s[9])],
    ["One-time number", shortHex(s[10])],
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

/** The shared files this page loads from outside its own folder: the Dubbs stylesheet and
 *  its two Libre Franklin font files, the shared demo stylesheet, the icon and snarkjs. */
const SHARED_FILES = new Set([
  "css/dubbs.css",
  "fonts/libre-franklin/libre-franklin-400.woff2",
  "fonts/libre-franklin/libre-franklin-700.woff2",
  "css/app.css",
  "img/favicon.svg",
  "vendor/snarkjs.min.js",
]);

/** Re-hashes the files this page uses and compares them with ../manifest.json. */
async function onHashFiles() {
  const list = $("hashes");
  list.replaceChildren(el("li", { text: "Hashing… (the proving key is 13 MB, so this takes a moment)" }));
  try {
    const manifest = await (await fetch("../manifest.json", { cache: "no-store" })).json();
    const items = [];
    for (const file of manifest.files.filter((f) => f.path.startsWith("caselog/") || SHARED_FILES.has(f.path))) {
      const hex = await sha256Hex(await (await fetch(`../${file.path}`)).arrayBuffer());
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

/** Redraws everything that depends on the current request. */
function renderAll() {
  renderRequest();
  if (shownId !== site.challenge.id) {
    shownId = site.challenge.id;
    renderHospitals();
    renderRecordChoices();
  }
}

/** Loads the records file, restores the request, and wires the buttons. */
async function init() {
  try {
    state.doc = await (await fetch("issuer/records.json")).json();
  } catch {
    setStatus("Could not load the test records.", true);
    return;
  }
  renderRequesterChoices();

  // Reuse this tab's request unless it names an unknown requester, was already used, or
  // is expired or has no issuedAt (saved by an older version of this page).
  const c = site.challenge;
  if (!c || !requesterById(c.id) || site.used.has(c.nonce) || isExpired(c)) newChallenge(c && requesterById(c.id) ? c.id : DEFAULT_REQUESTER);
  else renderAll();

  $("prove").addEventListener("click", onProve);
  $("replay-other").addEventListener("click", () => state.lastPacket && deliver(state.lastPacket, otherRequester(state.lastMadeFor).id, "other"));
  $("replay-same").addEventListener("click", () => state.lastPacket && deliver(state.lastPacket, state.lastMadeFor, "again"));
  $("hash-files").addEventListener("click", onHashFiles);

  // Warm the browser cache with the circuit and proving key, so the first proof starts sooner.
  for (const path of ["zk/caselog.wasm", "zk/caselog_groth16.zkey"]) {
    fetch(path).then((res) => res.arrayBuffer()).catch(() => { /* the proof step will retry */ });
  }
}

init();
