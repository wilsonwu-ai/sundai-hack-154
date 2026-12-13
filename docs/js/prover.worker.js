// prover.worker.js
//
// What this file is for: making the zero-knowledge proof in a background thread, so the
// page stays responsive while the phone works. This is the only code that ever sees the
// birthdate and the issuer's signature. It receives them from the page, runs snarkjs,
// and hands back only the proof and the five public values.
//
// snarkjs runs single-threaded here. Its multi-threaded mode starts extra workers from
// data: URLs, which a strict site does not want, and one thread is fast enough for the
// Groth16 option (about 1.5 s on a laptop in our tests).

// snarkjs 0.7.6, browser build, copied unchanged from the npm package (hash in the README).
importScripts("../vendor/snarkjs.min.js");

/** The compiled circuit (shared by both systems) and the proving key for each system. */
const WASM = "../zk/over18.wasm";
const PROVING_KEYS = {
  groth16: "../zk/over18_groth16.zkey",
  plonk: "../zk/over18_plonk.zkey",
};

/**
 * Handles one request from the page: {id, system, input}.
 * Replies {id, ok: true, proof, publicSignals, ms} or {id, ok: false, error, ms}.
 * When the credential does not meet the rule (for example, born after the cutoff), the
 * circuit cannot be satisfied and snarkjs throws: no proof exists, so none is sent.
 */
self.onmessage = async (event) => {
  const { id, system, input } = event.data;
  const started = performance.now();
  try {
    if (!(system in PROVING_KEYS)) throw new Error(`unknown proof system: ${system}`);
    const api = system === "groth16" ? snarkjs.groth16 : snarkjs.plonk;
    const { proof, publicSignals } = await api.fullProve(
      input, WASM, PROVING_KEYS[system], undefined, undefined, { singleThread: true });
    self.postMessage({ id, ok: true, proof, publicSignals, ms: performance.now() - started });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.message ?? err), ms: performance.now() - started });
  }
};
