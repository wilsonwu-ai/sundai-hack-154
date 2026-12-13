# SHA-256 in Rust

This is a small, dependency-free implementation of one digest algorithm available in OpenSSL. The reference is [FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final). Each browser calculation instantiates a fresh WebAssembly module and compares its output against Web Crypto.

From the repository root with Rust and the `wasm32-unknown-unknown` target installed, run the following. The published build used Rust 1.90.0.

```sh
mkdir -p build
rustc --edition 2021 --test prototypes/rust/sha256.rs -o build/test-rust
build/test-rust
rustc --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=s -C strip=symbols prototypes/rust/sha256.rs -o docs/lab/sha256.wasm
node --test test/lab.test.mjs
z3 prototypes/rust/lemmas.smt2
npm run manifest
```

**Proof boundary.** The two queries in `lemmas.smt2` ask for a triple of 32-bit words on which the optimized Choose or Majority expression differs from the corresponding standard definition. Each should print `unsat`. The expressions are hand-transcribed. These checks do not prove the whole digest, Rust source, compiled binary or other OpenSSL algorithms correct. The tests independently compare the compiled digest to Node and Web Crypto, including empty input, UTF-8 and lengths near block boundaries.

The 1,024-byte input ceiling and scratch buffer are for this single-threaded demonstration. Use a maintained cryptographic library in real software.
