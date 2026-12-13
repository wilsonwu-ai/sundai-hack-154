// issuer-key.js (written by scripts/issue.mjs; do not edit by hand)
//
// What this file is for: the one issuer public key the website panel accepts. It is
// hard-coded, so a phone cannot swap in a key of its own choosing.
// This is the DEMO key: its private half is public (see scripts/issue.mjs).
export const TRUSTED_ISSUER = Object.freeze({
  "name": "Demo DMV (public test key)",
  "Ax": "17856616913286160033236764315760373250300621500225279333573853132982778350027",
  "Ay": "4934469458219023113706515371402624615420561771976274634542021055163952988263"
});
