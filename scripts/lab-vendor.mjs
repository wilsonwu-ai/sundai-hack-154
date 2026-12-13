import { build } from 'esbuild';
import { chmodSync, copyFileSync, mkdirSync } from 'node:fs';

const dir = 'docs/lab/vendor';
mkdirSync(dir, { recursive: true });
const copy = (from, to) => copyFileSync('node_modules/' + from, dir + '/' + to);
for (const file of ['seal_throws.js', 'seal_throws.wasm']) copy('node-seal/dist/' + file, file);
chmodSync(dir + '/seal_throws.wasm', 0o644);
copy('node-seal/LICENSE', 'node-seal-LICENSE.txt');
copy('@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2', 'public-sans.woff2');
copy('@fontsource-variable/public-sans/LICENSE', 'public-sans-LICENSE.txt');
copy('@noble/post-quantum/LICENSE', 'noble-post-quantum-LICENSE.txt');
copy('@noble/post-quantum/node_modules/@noble/hashes/LICENSE', 'noble-hashes-LICENSE.txt');
await build({
  stdin: {
    contents: "export { slh_dsa_sha2_128f as slh } from '@noble/post-quantum/slh-dsa.js'",
    resolveDir: process.cwd(),
  },
  format: 'esm',
  bundle: true,
  minify: true,
  outfile: dir + '/slh.js',
});
