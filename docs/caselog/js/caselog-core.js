// caselog-core.js
//
// What this file is for: the plain values and rules that the Case Count Proof page, its
// background workers and the Node tests all share, so they can never disagree:
//   - month numbers and month names (month index = months since January 2000),
//   - the three made-up requests a new hospital can make,
//   - how a phone lays its signed records into the circuit's two slots,
//   - how a new hospital builds the public values it expects from a proof.
// No cryptography lives here. It only arranges numbers.
//
// Imported by docs/caselog/js/app.js, scripts/issue-caselog.mjs and test/caselog.test.mjs.

import { domainToField } from "../../js/fields.js";

/** "caselog-v1" written as a number. The circuit hard-codes the same constant
 *  (circuits/caselog.circom, CREDENTIAL_TYPE); a test checks they match. */
export const CASELOG_TYPE = 469311931150757440353841n;

/** How many hospitals one proof can combine, and how many monthly counts one record holds. */
export const SLOTS = 2;
export const MONTHS = 24;

/** The slot for "no hospital here": key x = 0 (which switches the signature check off), y = 1. */
export const EMPTY_KEY = Object.freeze({ Ax: "0", Ay: "1" });

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Month index for a calendar month: months since January 2000, so Dec 2026 is 323. */
export const monthIndex = (year, month) => (year - 2000) * 12 + (month - 1);

/** Month index back to a short name: 323 -> "Dec 2026". */
export const monthName = (index) => `${MONTH_NAMES[index % 12]} ${2000 + Math.floor(index / 12)}`;

/**
 * The three made-up requests a new hospital can make. Each asks for "at least `threshold`
 * cases of procedure `procedure` between month `windowStart` and month `windowEnd`".
 * `domain` is the requester's own name, which the proof is bound to. Both hospitals A
 * and B are trusted by all three requesters.
 */
export const REQUESTERS = [
  {
    id: "r1", name: "Demo Valley Hospital", role: "general surgery privileges",
    domain: "valley-hospital.example", procedure: 1, what: "laparoscopic gallbladder removals",
    threshold: 60, windowStart: monthIndex(2024, 12), windowEnd: monthIndex(2026, 11),
  },
  {
    id: "r2", name: "Demo Locum Partners", role: "a staffing agency",
    domain: "locum-partners.example", procedure: 2, what: "laparoscopic appendix removals",
    threshold: 15, windowStart: monthIndex(2025, 12), windowEnd: monthIndex(2026, 11),
  },
  {
    id: "r3", name: "Demo Valley Hospital", role: "hernia privileges",
    domain: "valley-hospital.example", procedure: 3, what: "inguinal hernia repairs",
    threshold: 40, windowStart: monthIndex(2024, 12), windowEnd: monthIndex(2026, 11),
  },
];

/** The surgeon every demo request is about (a made-up id, not shaped like a real one). */
export const SURGEON_ID = 1001;

/** The cases one record holds inside [windowStart, windowEnd]. Same sum the circuit makes. */
export function windowTotal(record, windowStart, windowEnd) {
  return record.counts.reduce((sum, count, i) => {
    const month = record.startMonth + i;
    return sum + (month >= windowStart && month <= windowEnd ? count : 0);
  }, 0);
}

/** An empty slot: the empty key, a zero start month, all counts zero, a null signature. */
export const EMPTY_SLOT = Object.freeze({
  Ax: "0", Ay: "1", startMonth: 0, counts: Object.freeze(Array(MONTHS).fill(0)),
  R8x: "0", R8y: "1", S: "0",
});

/**
 * Lays the phone's chosen records into the circuit's two slots. `records` are entries from
 * records.json joined with their hospital's key: {Ax, Ay, startMonth, counts, R8x, R8y, S}.
 * Unused slots are filled with the empty slot.
 */
export function toSlots(records) {
  if (records.length < 1 || records.length > SLOTS) throw new Error(`need 1 to ${SLOTS} records`);
  return [...records, ...Array(SLOTS - records.length).fill(EMPTY_SLOT)];
}

/**
 * The circuit input for one request. `slots` come from toSlots(). Values are decimal
 * strings, because snarkjs reads them that way.
 */
export function circuitInput({ request, surgeonId = SURGEON_ID, domainField, nonce, slots }) {
  return {
    surgeonId: String(surgeonId),
    category: String(request.procedure),
    windowStart: String(request.windowStart),
    windowEnd: String(request.windowEnd),
    threshold: String(request.threshold),
    issuerAx: slots.map((s) => String(s.Ax)),
    issuerAy: slots.map((s) => String(s.Ay)),
    domain: domainField.toString(),
    nonce: nonce.toString(),
    startMonth: slots.map((s) => String(s.startMonth)),
    counts: slots.map((s) => s.counts.map(String)),
    sigR8x: slots.map((s) => String(s.R8x)),
    sigR8y: slots.map((s) => String(s.R8y)),
    sigS: slots.map((s) => String(s.S)),
  };
}

/**
 * The new hospital's check of the two hospital keys a phone claims. `claimed` is
 * [{Ax, Ay}, {Ax, Ay}] read from the phone's proof. `trusted` is the list of hospital keys
 * this requester trusts. Each claimed key must be the empty slot or a trusted hospital,
 * and the same hospital may not appear twice. Returns {ok, reasons}.
 */
export function checkClaimedKeys(claimed, trusted) {
  const reasons = [];
  const same = (a, b) => a.Ax === b.Ax && a.Ay === b.Ay;
  if (!Array.isArray(claimed) || claimed.length !== SLOTS) return { ok: false, reasons: ["It does not list two hospital slots."] };
  for (const key of claimed) {
    const isEmpty = key.Ax === EMPTY_KEY.Ax && key.Ay === EMPTY_KEY.Ay;
    if (!isEmpty && !trusted.some((t) => same(t, key))) reasons.push("It names a hospital this requester does not trust.");
  }
  if (claimed.length === 2 && same(claimed[0], claimed[1])) reasons.push("It uses the same hospital twice.");
  if (claimed.every((k) => k.Ax === EMPTY_KEY.Ax)) reasons.push("It names no hospital at all.");
  return { ok: reasons.length === 0, reasons };
}

/** Reads the two claimed hospital keys out of a proof's public values (order below). */
export function claimedKeysOf(publicSignals) {
  const s = publicSignals ?? [];
  return [{ Ax: s[5], Ay: s[7] }, { Ax: s[6], Ay: s[8] }];
}

/**
 * The exact list of public values a proof must carry, in the circuit's order:
 * [surgeonId, category, windowStart, windowEnd, threshold,
 *  issuerAx[0], issuerAx[1], issuerAy[0], issuerAy[1], domain, nonce].
 * The new hospital builds this from ITS OWN request, so it never trusts what the phone
 * says about the surgeon, procedure, window, threshold, domain or one-time number. Only
 * the two hospital keys come from the phone, and checkClaimedKeys() vets them first.
 */
export function expectedPublicSignals({ request, surgeonId = SURGEON_ID, claimed, domainField, nonce }) {
  return [
    surgeonId, request.procedure, request.windowStart, request.windowEnd, request.threshold,
    claimed[0].Ax, claimed[1].Ax, claimed[0].Ay, claimed[1].Ay,
    domainField, nonce,
  ].map((v) => BigInt(v).toString());
}

/** A requester's own name turned into a circuit number (shared with Over18 Proof). */
export const requesterDomainField = (request) => domainToField(request.domain);
