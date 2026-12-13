#!/usr/bin/env bash
# build-circuit.sh
#
# What this is for: turns circuits/over18.circom into the three files the website loads:
#   docs/zk/over18.wasm              (computes the proof's hidden values on the phone)
#   docs/zk/over18_plonk.zkey        (the proving key)
#   docs/zk/verification_key_plonk.json   (what a website uses to check a PLONK proof)
# The fast Groth16 option has its own one-time script: scripts/groth16-setup.sh.
#
# Steps:
#   1. compile the circuit with circom 2.2.3;
#   2. download the public Hermez powers-of-tau file once, and check its BLAKE2b-512 hash
#      against the hash printed in the README of the snarkjs version we pin (0.7.6);
#   3. run the PLONK setup. PLONK needs no secret, circuit-specific ceremony, so this step
#      has no toxic waste: anyone can rerun it and must get a byte-identical proving key;
#   4. export the verification key and copy the website files into docs/zk/.
#
# Tools: set CIRCOM to the circom binary if it is not on your PATH. Build circom from
# https://github.com/iden3/circom (tag v2.2.3) with cargo. Never run `npm install circom`:
# that npm package is the deprecated 1.x compiler.
set -euo pipefail

# Run from the repo root, whatever folder the script was called from.
cd "$(dirname "$0")/.."

CIRCOM="${CIRCOM:-circom}"

# The smallest Hermez file that fits this circuit's PLONK gates (checked by the setup step,
# which refuses a file that is too small).
# Hash: the ptau table in the snarkjs 0.7.6 README (the version we pin). The URL is the one in
# the current snarkjs README (circom.info): the 0.7.6 README's Google Cloud link now answers
# 403. Both README versions list the same hash, and the check below rejects any other file.
PTAU_POWER=15
PTAU_FILE="build/powersOfTau28_hez_final_${PTAU_POWER}.ptau"
PTAU_URL="https://circom.info/powersOfTau28_hez_final_${PTAU_POWER}.ptau"
PTAU_BLAKE2B="982372c867d229c236091f767e703253249a9b432c1710b4f326306bfa2428a17b06240359606cfe4d580b10a5a1f63fbed499527069c18ae17060472969ae6e"

# 0. Refuse to build with any other compiler version, so the output is reproducible.
"$CIRCOM" --version | grep -q "circom compiler 2.2.3" || {
  echo "error: need circom 2.2.3 (set CIRCOM=/path/to/circom). See README, 'Build it yourself'." >&2
  exit 1
}

mkdir -p build docs/zk

# 1. Compile. -l node_modules lets the circuit include circomlib by package name.
echo "== 1/4 compile"
"$CIRCOM" circuits/over18.circom --r1cs --wasm --sym -l node_modules -o build/

# 2. Fetch the public powers-of-tau file once (HTTPS only), then check its hash every run.
echo "== 2/4 powers of tau (2^${PTAU_POWER})"
if [ ! -f "$PTAU_FILE" ]; then
  curl --fail --location --proto '=https' --tlsv1.2 --silent --show-error \
    -o "$PTAU_FILE.part" "$PTAU_URL"
  mv "$PTAU_FILE.part" "$PTAU_FILE"
fi
GOT=$(python3 -I -c '
import hashlib, sys
h = hashlib.blake2b()                      # BLAKE2b-512, the hash the snarkjs README lists
with open(sys.argv[1], "rb") as f:
    for chunk in iter(lambda: f.read(1 << 20), b""):
        h.update(chunk)
print(h.hexdigest())' "$PTAU_FILE")
if [ "$GOT" != "$PTAU_BLAKE2B" ]; then
  echo "error: $PTAU_FILE does not match the hash in the snarkjs README. Delete it and rerun." >&2
  exit 1
fi
echo "ptau hash OK"

# 3. PLONK setup: deterministic, so there is nothing secret to destroy afterwards.
echo "== 3/4 plonk setup"
npx --no-install snarkjs plonk setup build/over18.r1cs "$PTAU_FILE" build/over18_plonk.zkey

# 4. Export the verification key and copy what the website needs.
echo "== 4/4 export and copy to docs/zk"
npx --no-install snarkjs zkey export verificationkey build/over18_plonk.zkey build/verification_key_plonk.json
cp build/over18_js/over18.wasm docs/zk/over18.wasm
cp build/over18_plonk.zkey docs/zk/over18_plonk.zkey
cp build/verification_key_plonk.json docs/zk/verification_key_plonk.json

ls -l docs/zk
echo "done"
