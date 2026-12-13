// verifier.worker.js
//
// What this file is for: the website's cryptographic check, in its own background thread.
// It never receives a birthdate. It gets only the proof, the proof system's name, and
// the public values the WEBSITE expects, which the page builds from the website's own
// challenge (never copied from what the phone sent).

// snarkjs 0.7.6, browser build, copied unchanged from the npm package (hash in the README).
importScripts("../vendor/snarkjs.min.js");

/** Verification keys, one per proof system. */
const VERIFICATION_KEYS = {
  groth16: "../zk/verification_key_groth16.json",
  plonk: "../zk/verification_key_plonk.json",
};
const keyCache = new Map();

/**
 * snarkjs's verify functions take no thread option, and by default its math library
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

/** Fetches a verification key from this site once and keeps it. */
function verificationKey(system) {
  if (!keyCache.has(system)) {
    keyCache.set(system, fetch(VERIFICATION_KEYS[system]).then((res) => {
      if (!res.ok) throw new Error(`could not load the ${system} verification key`);
      return res.json();
    }));
  }
  return keyCache.get(system);
}

/**
 * Handles one request: {id, system, proof, expectedSignals}.
 * Replies {id, valid, ms, error?}. Anything malformed counts as "not valid": a tampered
 * proof can make snarkjs throw, and the website must treat that as a rejection.
 */
self.onmessage = async (event) => {
  const { id, system, proof, expectedSignals } = event.data;
  const started = performance.now();
  try {
    if (!(system in VERIFICATION_KEYS)) throw new Error(`unknown proof system: ${system}`);
    await useSingleThreadCurve();
    const key = await verificationKey(system);
    // The proof must say it was made with the same system as the key we check it with.
    if (proof?.protocol !== system || key.protocol !== system) throw new Error("proof system mismatch");
    const api = system === "groth16" ? snarkjs.groth16 : snarkjs.plonk;
    const valid = (await api.verify(key, expectedSignals, proof)) === true;
    self.postMessage({ id, valid, ms: performance.now() - started });
  } catch (err) {
    self.postMessage({ id, valid: false, error: String(err?.message ?? err), ms: performance.now() - started });
  }
};
