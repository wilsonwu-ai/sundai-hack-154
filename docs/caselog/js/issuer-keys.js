// issuer-keys.js (written by scripts/issue-caselog.mjs; do not edit by hand)
//
// What this file is for: the hospital public keys every requester on the Case Count Proof
// page trusts. They are hard-coded, so a phone cannot swap in a key of its own choosing.
// These are DEMO keys: their private halves are public (see scripts/issue-caselog.mjs).
export const TRUSTED_HOSPITALS = Object.freeze([
  {
    "id": "A",
    "name": "Demo General Hospital",
    "Ax": "4591428906086733019890587363401010047011863893351794421197754073795985776927",
    "Ay": "17665904767093840269986680945578348497589344517669504905244271640554046445925"
  },
  {
    "id": "B",
    "name": "Demo Medical Center",
    "Ax": "12297003861749901081693980055789657479574859078958230633175165913190924530404",
    "Ay": "17900135903978018365265985911582120023003224802006389682500392904777944147616"
  }
]);
