// manifest.mjs
//
// What this file is for: writing docs/manifest.json, the size and SHA-256 hash of every
// file the website serves. The page's "Hash the files" button re-hashes what it loaded and
// compares; the README lists the hashes of the key files, so anyone can check the live
// site against the repository.
//
// Run: node scripts/manifest.mjs   (after any change under docs/)

import { createHash } from "node:crypto";
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = "docs";
// Pages only serves docs/. Keep the site's MIT notice identical to the repository license.
copyFileSync("LICENSE", join(ROOT, "LICENSE.txt"));
const SKIP = new Set(["manifest.json", ".nojekyll"]);

/** Every file under `dir`, depth first, skipping macOS folder metadata. */
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === ".DS_Store") return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(ROOT)
  .map((path) => relative(ROOT, path).split(sep).join("/"))
  .filter((path) => !SKIP.has(path))
  .sort()
  .map((path) => {
    const data = readFileSync(join(ROOT, path));
    return { path, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") };
  });

writeFileSync(
  join(ROOT, "manifest.json"),
  JSON.stringify({ note: "SHA-256 of every file this site serves. Written by scripts/manifest.mjs.", files }, null, 2) + "\n",
);
console.log(`manifest: ${files.length} files`);
