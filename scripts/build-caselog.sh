#!/usr/bin/env bash
# build-caselog.sh
#
# What this is for: turns circuits/caselog.circom into the three files the Case Count
# Proof page loads, and does the one-time Groth16 setup for them:
#   docs/caselog/zk/caselog.wasm                     (computes the proof's hidden values on the phone)
#   docs/caselog/zk/caselog_groth16.zkey             (the proving key)
#   docs/caselog/zk/verification_key_groth16.json    (what a new hospital uses to check a proof)
# It is build-circuit.sh and groth16-setup.sh joined into one script, for one circuit.
#
# Groth16 only, on purpose. Over18's PLONK key was 72 MB at 8,708 constraints, and this
# circuit is about three times larger, so a PLONK key would be far too heavy for a phone.
#
# The Groth16 setup needs a circuit-specific secret ("toxic waste"). This script adds ONE
# contribution with entropy piped from /dev/urandom (never printed, never stored) and runs
# `snarkjs zkey verify`. It CANNOT prove the secret was destroyed: one person made this
# setup, so treat it as "trust the person who ran this script". Rerunning makes a different
# key, so the script will not overwrite the committed key unless you pass --replace.
#
# Tools: set CIRCOM to the circom binary if it is not on your PATH (circom 2.2.3, built
# from https://github.com/iden3/circom). Never run `npm install circom`: that npm package
# is the deprecated 1.x compiler.
set -euo pipefail

# Run from the repo root, whatever folder the script was called from.
cd "$(dirname "$0")/.."

CIRCOM="${CIRCOM:-circom}"
OUT_DIR=docs/caselog/zk
ZKEY_OUT="$OUT_DIR/caselog_groth16.zkey"

# Same powers-of-tau file and hash as scripts/build-circuit.sh. Its 2^15 size fits this
# circuit's constraints (the setup step refuses a file that is too small).
PTAU_POWER=15
PTAU_FILE="build/powersOfTau28_hez_final_${PTAU_POWER}.ptau"
PTAU_URL="https://circom.info/powersOfTau28_hez_final_${PTAU_POWER}.ptau"
PTAU_BLAKE2B="982372c867d229c236091f767e703253249a9b432c1710b4f326306bfa2428a17b06240359606cfe4d580b10a5a1f63fbed499527069c18ae17060472969ae6e"

# Refuse to overwrite the committed key by accident (checked first, before any work).
if [ -f "$ZKEY_OUT" ] && [ "${1:-}" != "--replace" ]; then
  echo "error: $ZKEY_OUT already exists; a new setup would change it. Pass --replace to make a new one." >&2
  exit 1
fi

# 0. Refuse to build with any other compiler version, so the output is reproducible.
"$CIRCOM" --version | grep -q "circom compiler 2.2.3" || {
  echo "error: need circom 2.2.3 (set CIRCOM=/path/to/circom)." >&2
  exit 1
}

mkdir -p build "$OUT_DIR"

# 1. Compile. -l node_modules lets the circuit include circomlib by package name.
echo "== 1/5 compile"
"$CIRCOM" circuits/caselog.circom --r1cs --wasm --sym -l node_modules -o build/

# 2. Check the powers-of-tau file's hash every run (download it only if it is missing).
echo "== 2/5 powers of tau (2^${PTAU_POWER})"
if [ ! -f "$PTAU_FILE" ]; then
  curl --fail --location --proto '=https' --tlsv1.2 --silent --show-error \
    -o "$PTAU_FILE.part" "$PTAU_URL"
  mv "$PTAU_FILE.part" "$PTAU_FILE"
fi
GOT=$(python3 -I -c '
import hashlib, sys
h = hashlib.blake2b()                      # BLAKE2b-512, the hash the snarkjs README lists
with open(sys.argv[1], "rb") as f:         # open() follows the symlink to the real file
    for chunk in iter(lambda: f.read(1 << 20), b""):
        h.update(chunk)
print(h.hexdigest())' "$PTAU_FILE")
if [ "$GOT" != "$PTAU_BLAKE2B" ]; then
  echo "error: $PTAU_FILE does not match the hash in the snarkjs README. Delete it and rerun." >&2
  exit 1
fi
echo "ptau hash OK"

# 3. Groth16 setup from the circuit and the public ptau file, then one contribution.
echo "== 3/5 groth16 setup and one contribution (entropy from /dev/urandom, piped, never stored)"
npx --no-install snarkjs groth16 setup build/caselog.r1cs "$PTAU_FILE" build/caselog_g16_0000.zkey
head -c 64 /dev/urandom | base64 | npx --no-install snarkjs zkey contribute \
  build/caselog_g16_0000.zkey build/caselog_g16_final.zkey \
  --name="Sundai Hack 154 case count demo setup, single contributor"
rm -f build/caselog_g16_0000.zkey

# 4. Anyone can rerun this check: the key must match this circuit and the public ceremony file.
echo "== 4/5 verify the key against the circuit and the ptau file"
npx --no-install snarkjs zkey verify build/caselog.r1cs "$PTAU_FILE" build/caselog_g16_final.zkey

# 5. Export the verification key and copy what the website needs.
echo "== 5/5 export and copy to $OUT_DIR"
npx --no-install snarkjs zkey export verificationkey build/caselog_g16_final.zkey "$OUT_DIR/verification_key_groth16.json"
cp build/caselog_js/caselog.wasm "$OUT_DIR/caselog.wasm"
cp build/caselog_g16_final.zkey "$ZKEY_OUT"
npx --no-install snarkjs r1cs info build/caselog.r1cs
ls -l "$OUT_DIR"
echo "done"
