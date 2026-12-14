// challenge.js
//
// What this file is for: the age limit on a request (a challenge). Both demos use it:
// Over18 Proof (docs/js/app.js) and Case Count Proof (docs/caselog/js/app.js). Each
// request records when it was made (issuedAt, in milliseconds since 1970) and stops being
// accepted CHALLENGE_LIFETIME_MS later, so a proof cannot be made now and used much later.
// This sits on top of the one-time number, which already stops a proof being used twice.
//
// The idea of short-lived, single-use challenges comes from Sealed Message, another Sundai
// Hack 154 project (https://github.com/tedschw/sealed-message). No code was copied from it.
//
// The functions are pure: the time is passed in (`now`), so tests can pick any moment
// without waiting. Nothing here touches the page.

/**
 * How long a request stays valid: 10 minutes, in milliseconds. Long enough to make a
 * proof on a slow phone (a few seconds) and read the page; short enough that a request
 * left open in an old tab is not answered much later.
 */
export const CHALLENGE_LIFETIME_MS = 10 * 60 * 1000;

/** The same limit in whole minutes, for the words on screen ("10 minutes"). */
export const CHALLENGE_LIFETIME_MINUTES = CHALLENGE_LIFETIME_MS / 60000;

/**
 * True when a request is too old to answer, or has no usable issuedAt (for example one
 * saved by an older version of the page). A request exactly CHALLENGE_LIFETIME_MS old is
 * still valid; one millisecond later it is expired. `now` defaults to the current time
 * but tests pass their own.
 */
export function isExpired(challenge, now = Date.now()) {
  const issuedAt = challenge?.issuedAt;
  if (typeof issuedAt !== "number" || !Number.isFinite(issuedAt)) return true;
  if (issuedAt > now) return true; // a request "from the future" means a wrong clock or a forged value
  return now - issuedAt > CHALLENGE_LIFETIME_MS;
}

/** The moment a request expires, in milliseconds since 1970. Used to show the time on screen. */
export const expiresAt = (challenge) => challenge.issuedAt + CHALLENGE_LIFETIME_MS;

/**
 * The words shown beside the one-time number, for example
 * "Expires in 10 minutes, at 14:32". `formatTime` turns a Date into a short clock time;
 * the page passes the browser's own, tests can pass a fixed one.
 */
export function expiryText(challenge, formatTime = (d) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })) {
  return `Expires ${CHALLENGE_LIFETIME_MINUTES} minutes after it was made, at ${formatTime(new Date(expiresAt(challenge)))}`;
}

/** The plain reason shown when a proof answers a request that has expired. `who` is
 *  "The new hospital" (Case Count Proof) or "The website" (Over18 Proof). */
export const expiredReason = (who) =>
  `This request expired: it is more than ${CHALLENGE_LIFETIME_MINUTES} minutes old. ${who} made a fresh one, so make the proof again.`;
