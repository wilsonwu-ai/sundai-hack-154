// issue.mjs
//
// What this file is for: playing the issuer, a stand-in for a DMV or a bank. It signs the
// birthdates of a few made-up test people with a demo key and writes the results for the
// website:
//   docs/issuer/credentials.json   the signed test credentials the phone panel can pick from
//   docs/js/issuer-key.js          the issuer's public key, hard-coded into the website panel
//
// The demo key is derived from a sentence printed below, so it is PUBLIC ON PURPOSE:
// anyone can sign a credential with it. That is why this is a demo and not a real age
// check. A real issuer keeps its private key secret.
//
// Signing happens here, in Node, ahead of time. The web page never signs anything, and it
// has no field where anyone could type a real birthdate.
//
// Run: node scripts/issue.mjs   (the tests also import issueCredential from here)

import { buildEddsa, buildPoseidon } from "circomlibjs";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CREDENTIAL_TYPE, dateToNumber } from "../docs/js/fields.js";

/** The sentence the demo issuer key comes from. Public, so the key is public too. */
export const DEMO_KEY_SEED =
  "over18-proof demo issuer key. Public on purpose: anyone can sign with it.";

/** Made-up test people. Their birthdates are chosen around the hack day, 2026-12-13. */
export const TEST_PEOPLE = [
  { id: "alex", name: "Alex", birthdate: "1998-03-21", note: "an adult" },
  { id: "sam", name: "Sam", birthdate: "2008-12-13", note: "turns 18 on 2026-12-13" },
  { id: "jordan", name: "Jordan", birthdate: "2008-12-14", note: "turns 18 on 2026-12-14" },
  { id: "riley", name: "Riley", birthdate: "2012-06-30", note: "14 in December 2026" },
];

/** Builds circomlib's EdDSA and Poseidon once; both are slow to set up. */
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
 * Signs one credential: EdDSA-Poseidon over Poseidon(CREDENTIAL_TYPE, birthdate).
 * `birthdateNumber` is normally YYYYMMDD; tests also pass hostile values on purpose.
 * Returns the signature as decimal strings, after checking it with circomlibjs's own verifier.
 */
export async function signBirthdate(privateKey, birthdateNumber) {
  const [eddsa, poseidon] = await tools();
  const message = poseidon([CREDENTIAL_TYPE, BigInt(birthdateNumber)]);
  const sig = eddsa.signPoseidon(privateKey, message);
  if (!eddsa.verifyPoseidon(message, sig, eddsa.prv2pub(privateKey))) {
    throw new Error("signature self-check failed");
  }
  return {
    R8x: eddsa.F.toObject(sig.R8[0]).toString(),
    R8y: eddsa.F.toObject(sig.R8[1]).toString(),
    S: sig.S.toString(),
  };
}

/** Issues the full credential for one test person with the demo key. */
export async function issueCredential(person, privateKey = keyFromSeed(DEMO_KEY_SEED)) {
  const birthdateNumber = dateToNumber(person.birthdate);
  return {
    id: person.id,
    name: person.name,
    note: person.note,
    birthdate: person.birthdate,
    birthdateNumber,
    issuer: await publicKey(privateKey),
    signature: await signBirthdate(privateKey, birthdateNumber),
  };
}

/** Writes the website's issuer files. Only runs when called as a script. */
async function main() {
  const privateKey = keyFromSeed(DEMO_KEY_SEED);
  const issuer = await publicKey(privateKey);
  const credentials = [];
  for (const person of TEST_PEOPLE) credentials.push(await issueCredential(person, privateKey));

  const doc = {
    issuer: { name: "Demo DMV (public test key)", ...issuer, seed: DEMO_KEY_SEED },
    warning: "Test credentials for made-up people. The issuer key is public, so anyone can make more.",
    credentials,
  };
  writeFileSync("docs/issuer/credentials.json", JSON.stringify(doc, null, 2) + "\n");

  const keyModule =
    "// issuer-key.js (written by scripts/issue.mjs; do not edit by hand)\n" +
    "//\n" +
    "// What this file is for: the one issuer public key the website panel accepts. It is\n" +
    "// hard-coded, so a phone cannot swap in a key of its own choosing.\n" +
    "// This is the DEMO key: its private half is public (see scripts/issue.mjs).\n" +
    `export const TRUSTED_ISSUER = Object.freeze(${JSON.stringify({ name: doc.issuer.name, ...issuer }, null, 2)});\n`;
  writeFileSync("docs/js/issuer-key.js", keyModule);

  console.log(`issuer Ax=${issuer.Ax.slice(0, 12)}... wrote ${credentials.length} credentials`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
  process.exit(0); // circomlibjs keeps worker threads alive; exit once the files are written
}
