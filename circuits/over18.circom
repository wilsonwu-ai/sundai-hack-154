pragma circom 2.1.0;

// over18.circom
//
// What this file is for: the rules a phone must satisfy to make an "over 18" proof.
// A proof made from these rules convinces a website of exactly one fact:
//   "An issuer whose public key you know signed my birthdate, and that birthdate
//    is on or before the cutoff date you gave me."
// The website never learns the birthdate or the signature.
//
// The building blocks come from circomlib (iden3), unmodified. We write no custom
// cryptography here: only the wiring between those audited parts.

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/eddsaposeidon.circom";

// Over18 checks four things at once, and a proof exists only if all four hold:
//   1. the birthdate and the cutoff are small numbers (32 bits), so step 2 is sound;
//   2. birthdate <= cutoff (dates are written as YYYYMMDD numbers, which sort like dates);
//   3. the issuer's EdDSA signature over the hashed credential is valid;
//   4. the website's domain and one-time nonce are part of the proof, so it cannot be
//      reused on another site or replayed.
template Over18() {
    // ---- Public inputs: the website sets or knows every one of these. ----
    // Declared first, in this order, so the proof's public list always reads:
    // [issuerAx, issuerAy, cutoff, domain, nonce].
    signal input issuerAx;   // issuer public key, x coordinate (Baby Jubjub curve)
    signal input issuerAy;   // issuer public key, y coordinate
    signal input cutoff;     // YYYYMMDD: the website's "today minus 18 years"
    signal input domain;     // the website's domain, hashed to a number
    signal input nonce;      // a fresh random number from the website, used once

    // ---- Private inputs: they stay on the phone and never leave it. ----
    signal input birthdate;  // YYYYMMDD, for example 19980321
    signal input sigR8x;     // the issuer's signature: point R8, x coordinate
    signal input sigR8y;     // the issuer's signature: point R8, y coordinate
    signal input sigS;       // the issuer's signature: scalar S

    // 1. Range checks. LessEqThan(32) below is only correct when both numbers fit in
    //    32 bits; without these checks a cheater could pick a huge field element that
    //    wraps around and passes the comparison.
    component birthdateBits = Num2Bits(32);
    birthdateBits.in <== birthdate;
    component cutoffBits = Num2Bits(32);
    cutoffBits.in <== cutoff;

    // 2. Born on or before the cutoff date. A person born exactly on the cutoff day
    //    turned 18 today, so "equal" passes.
    component bornInTime = LessEqThan(32);
    bornInTime.in[0] <== birthdate;
    bornInTime.in[1] <== cutoff;
    bornInTime.out === 1;

    // 3. The credential the issuer signed is Poseidon(TYPE, birthdate).
    //    TYPE is the text "over18-v1" written as a number. It keeps a signature the
    //    same issuer made for some other purpose from being reused here.
    var CREDENTIAL_TYPE = 2056119942806604969521;
    component credential = Poseidon(2);
    credential.inputs[0] <== CREDENTIAL_TYPE;
    credential.inputs[1] <== birthdate;

    // circomlib's verifier also checks that S is below the curve's group order and
    // that the public key is not a low-order point.
    component signature = EdDSAPoseidonVerifier();
    signature.enabled <== 1;
    signature.Ax <== issuerAx;
    signature.Ay <== issuerAy;
    signature.S <== sigS;
    signature.R8x <== sigR8x;
    signature.R8y <== sigR8y;
    signature.M <== credential.out;

    // 4. Bind the domain and the nonce into the constraints. snarkjs already ties every
    //    public input to the proof, but these two squares make that explicit (the same
    //    pattern Tornado Cash uses for its recipient), so a proof made for one site and
    //    one nonce never verifies with another.
    signal domainSquared;
    domainSquared <== domain * domain;
    signal nonceSquared;
    nonceSquared <== nonce * nonce;
}

component main {public [issuerAx, issuerAy, cutoff, domain, nonce]} = Over18();
