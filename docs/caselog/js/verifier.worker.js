// verifier.worker.js
//
// What this file is for: the new hospital's cryptographic check, in its own background
// thread. It never receives a case count. It gets only the proof and the public values the
// NEW HOSPITAL expects, which the page builds from the hospital's own request (never copied
// from what the phone sent, except the two hospital keys, which the page vets first).

// snarkjs 0.7.6, browser build, shared with Over18 Proof (hash in the manifest).
importScripts("../../vendor/snarkjs.min.js");

/** The Groth16 verification key for this circuit. */
const VERIFICATION_KEY = "../zk/verification_key_groth16.json";
let keyPromise;

/**
 * snarkjs's verify function takes no thread option, and by default its math library
 * starts extra workers from data: URLs. snarkjs reuses one shared curve object stored at
 * globalThis.curve_bn128 when it finds one there, so building a single-threaded curve and
 * putting it there first keeps all the work inside this worker. Runs once.
 */
let curveReady;
function useSingleThreadCurve() {
  curveReady ??= snarkjs.curves.getCurveFromName("bn128", { singleThread: true })
    .then((curve) => { globalThis.curve_bn128 = curve; });
  return curveReady;
}

/** Fetches the verification key from this site once and keeps it. */
function verificationKey() {
  keyPromise ??= fetch(VERIFICATION_KEY).then((res) => {
    if (!res.ok) throw new Error("could not load the verification key");
    return res.json();
  });
  return keyPromise;
}

/**
 * Handles one request: {id, proof, expectedSignals}.
 * Replies {id, valid, ms, error?}. Anything malformed counts as "not valid": a tampered
 * proof can make snarkjs throw, and the new hospital must treat that as a rejection.
 */
self.onmessage = async (event) => {
  const { id, proof, expectedSignals } = event.data;
  const started = performance.now();
  try {
    await useSingleThreadCurve();
    const key = await verificationKey();
    if (proof?.protocol !== "groth16" || key.protocol !== "groth16") throw new Error("proof system mismatch");
    const valid = (await snarkjs.groth16.verify(key, expectedSignals, proof)) === true;
    self.postMessage({ id, valid, ms: performance.now() - started });
  } catch (err) {
    self.postMessage({ id, valid: false, error: String(err?.message ?? err), ms: performance.now() - started });
  }
};
