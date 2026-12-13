// prover.worker.js
//
// What this file is for: making the zero-knowledge proof in a background thread, so the
// page stays responsive while the phone works. This is the only code that ever sees the
// monthly case counts and the hospitals' signatures. It receives them from the page, runs
// snarkjs, and hands back only the proof and the eleven public values.
//
// snarkjs runs single-threaded here. Its multi-threaded mode starts extra workers from
// data: URLs, which a strict site does not want, and one thread is fast enough.

// snarkjs 0.7.6, browser build, shared with Over18 Proof (hash in the manifest).
importScripts("../../vendor/snarkjs.min.js");

/** The compiled circuit and the Groth16 proving key. There is no PLONK option: its key
 *  would be far too large for this circuit (see scripts/build-caselog.sh). */
const WASM = "../zk/caselog.wasm";
const PROVING_KEY = "../zk/caselog_groth16.zkey";

/**
 * Handles one request from the page: {id, input}.
 * Replies {id, ok: true, proof, publicSignals, ms} or {id, ok: false, error, ms}.
 * When the chosen records do not meet the request (for example, too few cases), the
 * circuit cannot be satisfied and snarkjs throws: no proof exists, so none is sent.
 */
self.onmessage = async (event) => {
  const { id, input } = event.data;
  const started = performance.now();
  try {
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(
      input, WASM, PROVING_KEY, undefined, undefined, { singleThread: true });
    self.postMessage({ id, ok: true, proof, publicSignals, ms: performance.now() - started });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.message ?? err), ms: performance.now() - started });
  }
};
