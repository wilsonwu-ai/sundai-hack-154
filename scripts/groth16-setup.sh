#!/usr/bin/env bash
# groth16-setup.sh
#
# What this is for: the ONE-TIME Groth16 setup for the fast proof option.
#
# Why it exists: the PLONK key for this circuit is 72 MB and a proof took about 16 seconds
# on a laptop, too slow and too heavy for a phone. Groth16 makes a key of a few MB and
# proves in a few seconds, but it needs a circuit-specific setup secret ("toxic waste").
# Whoever knows that secret can forge proofs.
#
# What this script does about that, and what it does not:
#   - it adds ONE contribution, with entropy read from the operating system's random
#     generator and piped straight into snarkjs (never printed, never written to disk;
#     snarkjs also mixes in its own random bytes);
#   - it then runs `snarkjs zkey verify`, which anyone can rerun to confirm the key matches
#     this circuit and the public Hermez ceremony file;
#   - it CANNOT prove the secret was destroyed. One person made this setup. Treat the
#     Groth16 option as "trust the person who ran this script". The PLONK option needs no
#     such trust. (In this demo the issuer key is public too, which is a bigger gap.)
#
# Unlike PLONK, rerunning this makes a DIFFERENT key, so it refuses to overwrite the
# committed key unless you pass --replace.
set -euo pipefail

cd "$(dirname "$0")/.."

PTAU_FILE="build/powersOfTau28_hez_final_15.ptau"
OUT=docs/zk/over18_groth16.zkey

[ -f build/over18.r1cs ] && [ -f "$PTAU_FILE" ] || {
  echo "error: run scripts/build-circuit.sh first (it compiles the circuit and checks the ptau file)" >&2
  exit 1
}
if [ -f "$OUT" ] && [ "${1:-}" != "--replace" ]; then
  echo "error: $OUT already exists; a new setup would change it. Pass --replace to make a new one." >&2
  exit 1
fi

echo "== 1/4 groth16 setup from the circuit and the public ptau file"
npx --no-install snarkjs groth16 setup build/over18.r1cs "$PTAU_FILE" build/over18_g16_0000.zkey

echo "== 2/4 one contribution (entropy from /dev/urandom, piped, never stored)"
head -c 64 /dev/urandom | base64 | npx --no-install snarkjs zkey contribute \
  build/over18_g16_0000.zkey build/over18_g16_final.zkey \
  --name="Sundai Hack 154 demo setup, single contributor"
rm -f build/over18_g16_0000.zkey

echo "== 3/4 verify the key against the circuit and the ptau file"
npx --no-install snarkjs zkey verify build/over18.r1cs "$PTAU_FILE" build/over18_g16_final.zkey

echo "== 4/4 export the verification key and copy to docs/zk"
npx --no-install snarkjs zkey export verificationkey build/over18_g16_final.zkey docs/zk/verification_key_groth16.json
cp build/over18_g16_final.zkey "$OUT"
ls -l docs/zk
