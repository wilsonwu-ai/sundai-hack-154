// Each run uses fresh keys. The site uses a disposable module worker for the
// whole experiment. The functions are separate roles, not isolated principals.
const encode = (text) => new TextEncoder().encode(text);
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
export const vocabulary = ['apple', 'pear', 'plum', 'lime', 'kiwi', 'mango'];

export async function digest(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encode(text))));
}

export async function attest(age, threshold, edit = false) {
  const { slh } = await import('./vendor/slh.js');
  const { secretKey, publicKey } = slh.keygen();
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  const message = (pass) => encode(JSON.stringify(['demo.store', nonce, threshold, pass]));
  // The fictional issuer knows the age and signs only a site-specific predicate.
  const pass = age >= threshold;
  const signature = slh.sign(message(pass), secretKey);
  secretKey.fill(0);
  const valid = slh.verify(signature, message(edit ? !pass : pass), publicKey);
  return { pass: valid && pass, valid, bytes: signature.length, nonce };
}

export async function encrypted(run) {
  const { default: initialize } = await import('./vendor/seal_throws.js');
  const S = await initialize();
  const handles = [];
  function keep(x) {
    handles.push(x);
    return x;
  }
  try {
    const N = 8192,
      level = S.SecLevelType.tc128;
    const parameters = keep(new S.EncryptionParameters(S.SchemeType.bfv));
    parameters.setPolyModulusDegree(N);
    parameters.setCoeffModulus(keep(S.CoeffModulus.BFVDefault(N, level)));
    parameters.setPlainModulus(keep(S.PlainModulus.Batching(N, 20)));
    const ctx = keep(new S.SEALContext(parameters, true, level));
    if (!ctx.parametersSet()) throw new Error(ctx.parameterErrorMessage());
    const keys = keep(new S.KeyGenerator(ctx));
    const encoder = keep(new S.BatchEncoder(ctx));
    const encryptor = keep(new S.Encryptor(ctx, keep(keys.createPublicKey())));
    const decryptor = keep(new S.Decryptor(ctx, keep(keys.secretKey())));
    const evaluator = keep(new S.Evaluator(ctx));
    function pack(numbers) {
      const p = keep(new S.Plaintext());
      encoder.encode(BigInt64Array.from(numbers, BigInt), p);
      return p;
    }
    function encrypt(numbers) {
      const c = keep(new S.Ciphertext());
      encryptor.encrypt(pack(numbers), c);
      return c;
    }
    const circuit = { evaluator, pack };
    let result, index;
    if (run.kind === 'keywords') {
      index = vocabulary.indexOf(run.target);
      if (index < 0 || run.words.length > 4 || run.words.some((w) => !vocabulary.includes(w))) {
        throw new Error('Choose up to four words from the dictionary.');
      }
      const rows = Array.from({ length: 4 }, (_, i) => encrypt(vocabulary.map((w) => +(run.words[i] === w))));
      result = anyMatch(circuit, rows, index, keep(keys.createRelinKeys()));
    } else if (run.kind === 'forms') {
      index = run.field;
      if (![0, 1, 2].includes(index)) throw new Error('Unknown field');
      result = selectField(circuit, encrypt([154, 427, 861]), index);
    } else throw new Error('Unknown experiment');
    const noise = decryptor.invariantNoiseBudget(result);
    if (noise <= 0) throw new Error('Decryption budget exhausted');
    const plain = keep(new S.Plaintext());
    decryptor.decrypt(result, plain);
    const values = encoder.decodeBigInt64(plain);
    if (values.some((x, i) => i !== index && x !== 0n)) throw new Error('Unexpected output slots');
    const value = Number(values[index]);
    if (run.kind === 'keywords') return { value };
    return { value, bytes: result.saveToArray(S.ComprModeType.none).length };
  } finally {
    handles.reverse().forEach((obj) => obj.delete());
  }
}

// Only public masks, ciphertexts and evaluation keys enter these functions.
function selectField({ evaluator, pack }, encryptedRow, field) {
  evaluator.multiplyPlainInplace(encryptedRow, pack([0, 1, 2].map((i) => +(field === i))));
  return encryptedRow;
}

function anyMatch({ evaluator, pack }, rows, target, relin) {
  // OR over four encrypted words = 1 - product(1 - bit). Select just
  // the requested slot, so neither counts nor other matches are returned.
  const one = pack(vocabulary.map(() => 1));
  for (const row of rows) {
    evaluator.negateInplace(row);
    evaluator.addPlainInplace(row, one);
  }
  function product(a, b) {
    evaluator.multiplyInplace(a, b);
    evaluator.relinearizeInplace(a, relin);
    return a;
  }
  const out = product(product(rows[0], rows[1]), product(rows[2], rows[3]));
  evaluator.negateInplace(out);
  evaluator.addPlainInplace(out, one);
  evaluator.multiplyPlainInplace(out, pack(vocabulary.map((_, i) => +(i === target))));
  return out;
}

export async function rustHash(text) {
  const input = encode(text);
  if (input.length > 1024) throw new Error('Limit the message to 1,024 UTF-8 bytes.');
  const { instance } = await WebAssembly.instantiateStreaming(fetch(new URL('sha256.wasm', import.meta.url)));
  const { memory, buffer, hash } = instance.exports;
  new Uint8Array(memory.buffer, buffer(), input.length).set(input);
  const output = hash(input.length);
  return hex(new Uint8Array(memory.buffer, output, 32));
}
