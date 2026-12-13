// fields.js
//
// What this file is for: turning everyday values (a date, a website's domain, a random
// one-time number) into the numbers the circuit works with. The web page and the Node
// tests both import this one file, so the two can never compute these values differently.
//
// It uses only WebCrypto (crypto.subtle and crypto.getRandomValues), which every current
// browser and Node 20+ provide. No other library is involved.

/** BN254's scalar field order. Every number fed to the circuit must be smaller than this. */
export const FIELD_ORDER =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/** "over18-v1" written as a number: the credential type the issuer signs. The circuit
 *  hard-codes the same constant (circuits/over18.circom, CREDENTIAL_TYPE). */
export const CREDENTIAL_TYPE = 2056119942806604969521n;

/**
 * Converts "2008-12-13" to 20081213.
 * Written as YYYYMMDD, dates sort as plain numbers, which is what the circuit compares.
 */
export function dateToNumber(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(`not a YYYY-MM-DD date: ${iso}`);
  return Number(iso.replaceAll("-", ""));
}

/** True when `year` has a February 29. */
function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * The cutoff a website uses on a given day: the same calendar day `years` years earlier,
 * as YYYYMMDD. Anyone born on or before it is at least `years` old today.
 * When today is February 29 and that earlier year has no February 29, it uses the 28th.
 * Reads the local calendar date of `today` (a Date).
 */
export function cutoffFor(today, years = 18) {
  const year = today.getFullYear() - years;
  const month = today.getMonth() + 1;
  let day = today.getDate();
  if (month === 2 && day === 29 && !isLeapYear(year)) day = 28;
  return year * 10000 + month * 100 + day;
}

/** Reads bytes as one big-endian whole number. */
function bytesToBigInt(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  return n;
}

/**
 * Turns a domain name into a circuit number: SHA-256 of the trimmed, lower-case name,
 * keeping the first 31 bytes (248 bits), which is always below FIELD_ORDER.
 * Prover and verifier both run this, so a proof made for one domain names that domain.
 */
export async function domainToField(domain) {
  const bytes = new TextEncoder().encode(domain.trim().toLowerCase());
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return bytesToBigInt(digest.subarray(0, 31));
}

/** A fresh one-time number (nonce): 31 bytes from the system's secure random generator. */
export function randomNonce() {
  const bytes = new Uint8Array(31);
  crypto.getRandomValues(bytes);
  return bytesToBigInt(bytes);
}

/**
 * The exact list of public values a proof must carry, in the circuit's order:
 * [issuerAx, issuerAy, cutoff, domain, nonce], each as a decimal string.
 * A website builds this list from ITS OWN values and checks the proof against it, so it
 * never has to trust public values sent by the phone.
 */
export function expectedPublicSignals({ issuer, cutoff, domainField, nonce }) {
  return [issuer.Ax, issuer.Ay, cutoff, domainField, nonce].map((v) => BigInt(v).toString());
}
