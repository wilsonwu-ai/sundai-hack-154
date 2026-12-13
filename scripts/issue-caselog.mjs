// issue-caselog.mjs
//
// What this file is for: playing the hospitals. It signs the monthly case counts of one
// made-up surgeon with two made-up hospitals' demo keys and writes the results for the
// Case Count Proof page:
//   docs/caselog/issuer/records.json   the signed records the phone panel can use
//   docs/caselog/js/issuer-keys.js     the hospital public keys the requesters trust, hard-coded
//
// Everything here is invented: the hospitals, the surgeon ("Dr. Alex", id 1001, deliberately
// not shaped like a real NPI) and every count. The two hospital keys come from sentences
// printed below, so they are PUBLIC ON PURPOSE: anyone can sign a record with them. That is
// why this is a demo and not a real credential. A real hospital keeps its private key secret.
//
// Signing happens here, in Node, ahead of time. The web page never signs anything, and it
// has no field where anyone could type case data.
//
// Run: node scripts/issue-caselog.mjs   (the tests also import from here)

import { buildEddsa, buildPoseidon } from "circomlibjs";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CASELOG_TYPE, MONTHS, SURGEON_ID, monthIndex } from "../docs/caselog/js/caselog-core.js";

/** The made-up surgeon. */
export const SURGEON = Object.freeze({ id: SURGEON_ID, name: "Dr. Alex" });

/** The three procedures, as the codes both sides agree on. */
export const PROCEDURES = Object.freeze([
  { code: 1, name: "laparoscopic gallbladder removal (cholecystectomy)" },
  { code: 2, name: "laparoscopic appendix removal (appendectomy)" },
  { code: 3, name: "inguinal hernia repair" },
]);

/**
 * The two made-up hospitals. Each key is the SHA-256 of its public sentence.
 * `startMonth` is the month of the first count (months since January 2000);
 * `counts[procedure code]` is 24 monthly counts.
 */
export const HOSPITALS = Object.freeze([
  {
    id: "A", name: "Demo General Hospital",
    seed: "caselog demo hospital A (made up), public on purpose",
    note: "Jan 2024 to Jun 2025",
    startMonth: monthIndex(2024, 1),
    counts: {
      1: [3, 2, 4, 3, 3, 2, 4, 3, 2, 3, 4, 3, 3, 2, 3, 4, 3, 2, 0, 0, 0, 0, 0, 0],
      2: [1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0],
      3: [2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    id: "B", name: "Demo Medical Center",
    seed: "caselog demo hospital B (made up), public on purpose",
    note: "Jul 2025 to now",
    startMonth: monthIndex(2025, 7),
    counts: {
      1: [2, 3, 3, 4, 2, 3, 3, 4, 3, 2, 3, 3, 4, 3, 3, 2, 3, 0, 0, 0, 0, 0, 0, 0],
      2: [2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0],
      3: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0],
    },
  },
]);

/** Builds circomlibjs's EdDSA and Poseidon once; both are slow to set up. */
let toolsPromise;
function tools() {
  toolsPromise ??= Promise.all([buildEddsa(), buildPoseidon()]);
  return toolsPromise;
}

/** A 32-byte private key from any seed sentence (SHA-256 of the sentence). */
export function keyFromSeed(seed) {
  return createHash("sha256").update(seed).digest();
}

/** The public key (Ax, Ay) for a private key, as decimal strings. */
export async function publicKey(privateKey) {
  const [eddsa] = await tools();
  const pub = eddsa.prv2pub(privateKey);
  return { Ax: eddsa.F.toObject(pub[0]).toString(), Ay: eddsa.F.toObject(pub[1]).toString() };
}

/**
 * Signs one record: EdDSA-Poseidon over
 * Poseidon(CASELOG_TYPE, surgeonId, category, startMonth, Poseidon(first 12), Poseidon(last 12)).
 * This is the same message the circuit rebuilds. Checked with circomlibjs's own verifier
 * before it is returned. Tests also call this with hostile values on purpose.
 */
export async function signRecord(privateKey, { surgeonId = SURGEON_ID, category, startMonth, counts }) {
  if (counts.length !== MONTHS) throw new Error(`a record holds exactly ${MONTHS} monthly counts`);
  const [eddsa, poseidon] = await tools();
  const chunks = [poseidon(counts.slice(0, 12)), poseidon(counts.slice(12, 24))];
  const message = poseidon([CASELOG_TYPE, surgeonId, category, startMonth, ...chunks]);
  const sig = eddsa.signPoseidon(privateKey, message);
  if (!eddsa.verifyPoseidon(message, sig, eddsa.prv2pub(privateKey))) throw new Error("signature self-check failed");
  return {
    R8x: eddsa.F.toObject(sig.R8[0]).toString(),
    R8y: eddsa.F.toObject(sig.R8[1]).toString(),
    S: sig.S.toString(),
  };
}

/** Signs every hospital's three records. Returns the document written to records.json. */
export async function issueAll() {
  const hospitals = [];
  const records = [];
  for (const h of HOSPITALS) {
    const privateKey = keyFromSeed(h.seed);
    hospitals.push({ id: h.id, name: h.name, note: h.note, ...(await publicKey(privateKey)), seed: h.seed });
    for (const p of PROCEDURES) {
      const counts = h.counts[p.code];
      const signature = await signRecord(privateKey, { category: p.code, startMonth: h.startMonth, counts });
      records.push({ hospital: h.id, procedure: p.code, startMonth: h.startMonth, counts, signature });
    }
  }
  return {
    warning: "Made-up hospitals, surgeon and counts. The hospital keys are public, so anyone can make more records.",
    surgeon: SURGEON,
    hospitals,
    procedures: PROCEDURES,
    records,
  };
}

/** Writes the two files the page needs. Only runs when called as a script. */
async function main() {
  const doc = await issueAll();
  writeFileSync("docs/caselog/issuer/records.json", JSON.stringify(doc, null, 2) + "\n");

  const trusted = doc.hospitals.map(({ id, name, Ax, Ay }) => ({ id, name, Ax, Ay }));
  const keyModule =
    "// issuer-keys.js (written by scripts/issue-caselog.mjs; do not edit by hand)\n" +
    "//\n" +
    "// What this file is for: the hospital public keys every requester on the Case Count Proof\n" +
    "// page trusts. They are hard-coded, so a phone cannot swap in a key of its own choosing.\n" +
    "// These are DEMO keys: their private halves are public (see scripts/issue-caselog.mjs).\n" +
    `export const TRUSTED_HOSPITALS = Object.freeze(${JSON.stringify(trusted, null, 2)});\n`;
  writeFileSync("docs/caselog/js/issuer-keys.js", keyModule);

  console.log(`wrote ${doc.records.length} records from ${doc.hospitals.length} hospitals`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
  process.exit(0); // circomlibjs keeps worker threads alive; exit once the files are written
}
