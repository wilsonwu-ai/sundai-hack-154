pragma circom 2.1.0;

// caselog.circom (Case Count Proof, Sundai Hack 154)
//
// What this file is for: the rules a surgeon's phone must satisfy to make a
// case-volume proof for a new hospital. A proof made from these rules convinces the
// new hospital of exactly one fact:
//   "Hospitals whose public keys you can see signed my monthly case counts for this
//    procedure, and inside the months you asked about, those counts add up to at
//    least your threshold."
// The new hospital never learns the exact count, which months, or anything about a
// patient: no names, no record numbers, no dates of surgery.
//
// It is the Over18 Proof circuit with a sum and a threshold in place of a date check.
// Same unmodified circomlib parts (Poseidon hash, EdDSA-Poseidon signatures); we
// write no custom cryptography, only the wiring between those parts.

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/eddsaposeidon.circom";

// HospitalSlot checks one hospital's signed record and returns how many cases it
// holds inside the requested window.
//
// An empty slot is marked by an issuer key whose x coordinate is 0. It adds nothing
// and checks no signature, so a surgeon who worked at one hospital can still prove.
//
// MONTHS is how many monthly counts one record holds. It must be a multiple of 12,
// because the counts are hashed twelve at a time.
template HospitalSlot(MONTHS) {
    assert(MONTHS % 12 == 0);
    var CHUNKS = MONTHS \ 12;

    // Shared public values, passed in by the main template.
    signal input credentialType;  // fixed number for the text "caselog-v1"
    signal input surgeonId;       // who the record is about (an NPI in real life)
    signal input category;        // which procedure, as a code both sides agree on
    signal input windowStart;     // first month the new hospital counts (month index)
    signal input windowEnd;       // last month the new hospital counts (month index)
    signal input issuerAx;        // this hospital's public key; x = 0 means "empty slot"
    signal input issuerAy;

    // Private values: they stay on the surgeon's phone.
    signal input startMonth;      // month index of counts[0] (months since Jan 2000)
    signal input counts[MONTHS];  // cases per month, exactly as the hospital signed them
    signal input sigR8x;          // the hospital's signature: point R8 and scalar S
    signal input sigR8y;
    signal input sigS;

    signal output enabled;        // 1 if this slot holds a record, 0 if it is empty
    signal output total;          // cases inside the window (always 0 for an empty slot)

    // 0. Empty exactly when the public key's x coordinate is 0. Tying this to the
    //    public key means the new hospital sees which slots were used, and a real
    //    hospital's key can never sit in a slot whose signature was skipped.
    component empty = IsZero();
    empty.in <== issuerAx;
    enabled <== 1 - empty.out;

    // 1. Range checks, so the comparisons below cannot be fooled by huge numbers
    //    that wrap around the field.
    component startBits = Num2Bits(15);
    startBits.in <== startMonth;
    component countBits[MONTHS];
    for (var m = 0; m < MONTHS; m++) {
        countBits[m] = Num2Bits(16);
        countBits[m].in <== counts[m];
    }

    // 2. Add up the months that fall inside [windowStart, windowEnd].
    component afterStart[MONTHS];
    component beforeEnd[MONTHS];
    signal inside[MONTHS];
    signal running[MONTHS + 1];
    running[0] <== 0;
    for (var m = 0; m < MONTHS; m++) {
        afterStart[m] = GreaterEqThan(16);
        afterStart[m].in[0] <== startMonth + m;
        afterStart[m].in[1] <== windowStart;
        beforeEnd[m] = LessEqThan(16);
        beforeEnd[m].in[0] <== startMonth + m;
        beforeEnd[m].in[1] <== windowEnd;
        inside[m] <== afterStart[m].out * beforeEnd[m].out;
        running[m + 1] <== running[m] + inside[m] * counts[m];
    }
    total <== enabled * running[MONTHS];

    // 3. The record the hospital signed:
    //    Poseidon(credentialType, surgeonId, category, startMonth, hashes of the counts).
    component chunk[CHUNKS];
    for (var c = 0; c < CHUNKS; c++) {
        chunk[c] = Poseidon(12);
        for (var i = 0; i < 12; i++) {
            chunk[c].inputs[i] <== counts[c * 12 + i];
        }
    }
    component record = Poseidon(4 + CHUNKS);
    record.inputs[0] <== credentialType;
    record.inputs[1] <== surgeonId;
    record.inputs[2] <== category;
    record.inputs[3] <== startMonth;
    for (var c = 0; c < CHUNKS; c++) {
        record.inputs[4 + c] <== chunk[c].out;
    }

    // 4. The hospital's EdDSA signature over that record (skipped for an empty slot).
    //    circomlib's verifier also rejects an oversized S and a low-order public key.
    component signature = EdDSAPoseidonVerifier();
    signature.enabled <== enabled;
    signature.Ax <== issuerAx;
    signature.Ay <== issuerAy;
    signature.S <== sigS;
    signature.R8x <== sigR8x;
    signature.R8y <== sigR8y;
    signature.M <== record.out;
}

// CaseLog combines up to SLOTS hospitals' records and checks the total against the
// new hospital's threshold.
template CaseLog(SLOTS, MONTHS) {
    // ---- Public inputs: the new hospital sets or knows every one of these. ----
    // Declared in this order, so the proof's public list always reads:
    // [surgeonId, category, windowStart, windowEnd, threshold,
    //  issuerAx[0..SLOTS-1], issuerAy[0..SLOTS-1], domain, nonce]
    signal input surgeonId;
    signal input category;
    signal input windowStart;
    signal input windowEnd;
    signal input threshold;
    signal input issuerAx[SLOTS];
    signal input issuerAy[SLOTS];
    signal input domain;          // the new hospital's domain, hashed to a number
    signal input nonce;           // a fresh random number from the new hospital, used once

    // ---- Private inputs: they stay on the surgeon's phone. ----
    signal input startMonth[SLOTS];
    signal input counts[SLOTS][MONTHS];
    signal input sigR8x[SLOTS];
    signal input sigR8y[SLOTS];
    signal input sigS[SLOTS];

    // The text "caselog-v1" written as a number. It stops a signature the same
    // hospital made for any other purpose from being reused here.
    var CREDENTIAL_TYPE = 469311931150757440353841;

    // Range checks on the new hospital's own numbers.
    component windowStartBits = Num2Bits(16);
    windowStartBits.in <== windowStart;
    component windowEndBits = Num2Bits(16);
    windowEndBits.in <== windowEnd;
    component thresholdBits = Num2Bits(32);
    thresholdBits.in <== threshold;

    // Check every hospital's record and add up what falls inside the window.
    component slot[SLOTS];
    signal sum[SLOTS + 1];
    sum[0] <== 0;
    for (var s = 0; s < SLOTS; s++) {
        slot[s] = HospitalSlot(MONTHS);
        slot[s].credentialType <== CREDENTIAL_TYPE;
        slot[s].surgeonId <== surgeonId;
        slot[s].category <== category;
        slot[s].windowStart <== windowStart;
        slot[s].windowEnd <== windowEnd;
        slot[s].issuerAx <== issuerAx[s];
        slot[s].issuerAy <== issuerAy[s];
        slot[s].startMonth <== startMonth[s];
        for (var m = 0; m < MONTHS; m++) {
            slot[s].counts[m] <== counts[s][m];
        }
        slot[s].sigR8x <== sigR8x[s];
        slot[s].sigR8y <== sigR8y[s];
        slot[s].sigS <== sigS[s];
        sum[s + 1] <== sum[s] + slot[s].total;
    }

    // Each hospital may appear once, so one record can never be counted twice.
    // (A hospital issues one record per surgeon and procedure, replacing the last.)
    var PAIRS = SLOTS * (SLOTS - 1) \ 2;
    component sameX[PAIRS];
    component sameY[PAIRS];
    signal sameKey[PAIRS];
    signal bothUsed[PAIRS];
    var p = 0;
    for (var s = 0; s < SLOTS; s++) {
        for (var t = s + 1; t < SLOTS; t++) {
            sameX[p] = IsEqual();
            sameX[p].in[0] <== issuerAx[s];
            sameX[p].in[1] <== issuerAx[t];
            sameY[p] = IsEqual();
            sameY[p].in[0] <== issuerAy[s];
            sameY[p].in[1] <== issuerAy[t];
            sameKey[p] <== sameX[p].out * sameY[p].out;
            bothUsed[p] <== slot[s].enabled * slot[t].enabled;
            sameKey[p] * bothUsed[p] === 0;
            p++;
        }
    }

    // The total must reach the threshold. It always fits in 32 bits:
    // SLOTS * MONTHS * 65535 is far below 2^32 for the sizes we use.
    component enough = GreaterEqThan(32);
    enough.in[0] <== sum[SLOTS];
    enough.in[1] <== threshold;
    enough.out === 1;

    // Bind the domain and the nonce into the constraints, as Over18 Proof does, so a
    // proof made for one hospital and one request never verifies for another.
    signal domainSquared;
    domainSquared <== domain * domain;
    signal nonceSquared;
    nonceSquared <== nonce * nonce;
}

// Two hospitals, 24 monthly counts each: the "moved hospitals mid-window" case.
component main {public [surgeonId, category, windowStart, windowEnd, threshold, issuerAx, issuerAy, domain, nonce]} = CaseLog(2, 24);
