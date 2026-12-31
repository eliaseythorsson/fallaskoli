// @ts-check
/* Authentication: passwords, sessions and Google.
 *
 * The rules everything here serves:
 *   - logging in with a username and password **or** with Google,
 *   - passwords stored safely,
 *   - **one** administrator account that admits, excludes and sees everyone,
 *   - registration yields `pending`, not access.
 *
 * Three things are deliberately as they are and must not be "simplified" later:
 *
 * 1. **Passwords are never stored.** Only scrypt hashes with a per-user salt.
 *    scrypt is in Node itself (`node:crypto`), so no third-party package holds
 *    this.
 *
 * 2. **The access token goes into an HttpOnly cookie.** Javascript in the
 *    browser cannot reach it, so it cannot leak through XSS. That is why
 *    `createServer` in core/server.js uses `credentials: "include"` and stores
 *    no token of its own.
 *
 * 3. **Comparison is constant-time** (`timingSafeEqual`). An ordinary `===` on
 *    a password hash leaks information about where it stopped matching.
 */

import crypto from "node:crypto";

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/** @typedef {{ salt: string, hash: string }} PasswordHash scrypt, both hex */

/**
 * @param {unknown} pw
 * @param {string} [salt]  a new random one by default
 * @returns {Promise<PasswordHash>}
 */
export const hashPassword = (pw, salt = crypto.randomBytes(16).toString("hex")) =>
  new Promise((res, rej) => {
    crypto.scrypt(String(pw), salt, SCRYPT.keylen, SCRYPT, (e, key) =>
      e ? rej(e) : res({ salt, hash: key.toString("hex") }));
  });

/** @param {unknown} pw @param {string|undefined} salt @param {string|undefined} hash @returns {Promise<boolean>} */
export async function verifyPassword(pw, salt, hash) {
  if (!salt || !hash) return false;
  const got = await hashPassword(pw, salt);
  const a = Buffer.from(got.hash, "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** The same rule as `passwordProblem` in core/profile.js. The browser check is
    a courtesy; this is the defence. Both have to exist.
    @param {unknown} pw @returns {string|null} */
export function passwordProblem(pw) {
  const s = String(pw || "");
  if (s.length < 10) return "Lykilorðið þarf að vera að minnsta kosti tíu stafir.";
  if (/^\d+$/.test(s)) return "Lykilorð sem er bara tölur er auðvelt að giska á.";
  if (/^(.)\1+$/.test(s)) return "Lykilorðið má ekki vera sami stafurinn aftur og aftur.";
  return null;
}

/** @returns {string} 64 hex digits */
export const newToken = () => crypto.randomBytes(32).toString("hex");
/** @returns {string} 18 hex digits */
export const newId = () => crypto.randomBytes(9).toString("hex");

/* Sessions are stored under the HASH of the token, not the token. The
   token is a password in everything but name: whoever reads `sessions.json` —
   or a backup of it — would otherwise be logged in as every child at once. */
/** @param {unknown} token @returns {string} */
export const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

/* Readable secrets: words a child can read aloud down the phone to a parent.

   A generated password is five words out of these 64 and a four-digit number:
   5 × 6 bits + log2(9000) ≈ 43 bits (PASSWORD_BITS; tests/server/accounts.test.js
   holds it at 40 or more). That is enough even for somebody who has a copy of
   `users.json` and tries scrypt hashes offline, not only for the login form,
   whose throttle below lets a handful of guesses through per quarter of an
   hour. A longer list would mean words a child stumbles over; one more word and
   a number keep it something you can say aloud.

   Invite codes stay three words and a number (about 28 bits): a code works
   for a few days and a set number of people, is checked through the same
   throttle, and is worth nothing once used — nobody can guess it offline. */
export const WORDS = `hestur fjall alda gluggi kaffi bátur sæti lampi refur máfur
  steinn bryggja vetur sumar himinn tunga skógur mosi lauf greni fura elgur
  kanna diskur skeið gaffall panna ofn stigi hurð gólf loft veggur speki
  saga ljóð staka hnífur fiskur lax silungur bleikja hvalur selur örn valur
  smyrill þröstur stari lóa spói kría ugla hrafn krummi gæs önd svanur máni
  sól stjarna`.trim().split(/\s+/);

const pick = () => WORDS[crypto.randomInt(WORDS.length)];
const PASSWORD_WORDS = 5;
/** @type {[number, number]} */
const PASSWORD_NUMBER = [1000, 10000]; // four digits, never a leading zero to mishear
export const PASSWORD_BITS = PASSWORD_WORDS * Math.log2(WORDS.length)
  + Math.log2(PASSWORD_NUMBER[1] - PASSWORD_NUMBER[0]);
export const makePassword = () => [
  ...Array.from({ length: PASSWORD_WORDS }, pick),
  String(crypto.randomInt(...PASSWORD_NUMBER)),
].join("-");
export const makeInviteCode = () =>
  [pick(), pick(), pick(), String(crypto.randomInt(100, 1000))].join("-");

/* Whoever is on the other end of the connection. Behind a proxy (Fly, Caddy)
   the socket's address is the proxy's, the same for everybody — which turned
   the per-address login limit into a per-username one: eight wrong guesses
   from anywhere locked a child out for a quarter of an hour. So the proxy's
   word is taken, but only where the administrator has said there is one,
   because on a server reached directly anybody can type these headers:

     FALLASKOLI_TRUST_PROXY unset or "0"  the socket's address; headers ignored.
     FALLASKOLI_TRUST_PROXY=1             one proxy in front (Caddy, nginx):
                                          the LAST X-Forwarded-For entry, the
                                          one that proxy added. Earlier entries
                                          are whatever the visitor sent.
                                          Fly-Client-IP is ignored: Caddy passes
                                          it through untouched from the visitor.
     FALLASKOLI_TRUST_PROXY=fly           Fly.io's edge (fly.toml): Fly-Client-IP,
                                          which the edge sets itself, and no
                                          other header; the socket if it is
                                          absent (a request from inside Fly). */
/**
 * @param {{ headers: Record<string, string|string[]|undefined>, socket?: { remoteAddress?: string } }} req
 *   an http.IncomingMessage, or what a test makes of one
 * @param {Record<string, string|undefined>} [env]
 * @returns {string}
 */
export function clientIp(req, env = process.env) {
  const mode = String(env.FALLASKOLI_TRUST_PROXY || "").trim().toLowerCase();
  if (mode === "fly") {
    const fly = String(req.headers["fly-client-ip"] || "").trim();
    if (fly) return fly;
  }
  if (mode === "1") {
    const xff = lastForwardedFor(req.headers["x-forwarded-for"]);
    if (xff) return xff;
  }
  return req.socket?.remoteAddress || "";
}

/* The last address in X-Forwarded-For. Node joins repeated headers with ", ",
   so a second header line the visitor sent is earlier in the list, not later. */
/** @param {string|string[]|undefined} header @returns {string} */
function lastForwardedFor(header) {
  const parts = String(header || "").split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

export const SESSION_DAYS = 30;
export const COOKIE = "fallaskoli";

/** @param {string} token @param {{ secure?: boolean, maxAge?: number }} [opts] @returns {string} */
export function cookieHeader(token, { secure = true, maxAge = SESSION_DAYS * 86400 } = {}) {
  const bits = [
    `${COOKIE}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

/** @param {boolean} [secure] @returns {string} */
export const clearCookie = (secure) => cookieHeader("", { secure, maxAge: 0 });

/** @param {string|undefined} header @param {string} [name] @returns {string|null} */
export function readCookie(header, name = COOKIE) {
  const raw = String(header || "");
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/* ---------- Login attempt throttle --------------------------------------
 *
 * Without it, anybody can guess passwords as fast as the network allows. The
 * counting is in memory: it is lost on restart, and that is fine — this is a
 * brake, not an audit log.
 */
/** @param {{ max?: number, windowMs?: number }} [opts] */
export function createThrottle({ max = 8, windowMs = 15 * 60 * 1000 } = {}) {
  /** @type {Map<string, { n: number, until: number }>} key -> failures in this window */
  const hits = new Map();
  /** @type {Map<string, Promise<unknown>>} key -> its last attempt, while one is under way */
  const turns = new Map();
  const sweep = () => {
    if (hits.size < 5000) return;
    const now = Date.now();
    for (const [k, v] of hits) if (now > v.until) hits.delete(k);
  };
  return {
    /** `limit` lets one throttle hold keys with different ceilings (a name and
        address together get few guesses; an address alone gets more).
        @param {string} key @param {number} [limit] @returns {boolean} */
    blocked(key, limit = max) {
      const rec = hits.get(key);
      if (!rec) return false;
      if (Date.now() > rec.until) { hits.delete(key); return false; }
      return rec.n >= limit;
    },
    /** @param {string} key */
    fail(key) {
      sweep();
      const rec = hits.get(key) || { n: 0, until: Date.now() + windowMs };
      rec.n += 1;
      if (Date.now() > rec.until) { rec.n = 1; rec.until = Date.now() + windowMs; }
      hits.set(key, rec);
    },
    /** @param {string} key */
    ok(key) { hits.delete(key); },
    /** Attempts with the same key, one after another. A password takes a
        moment to check, and the failure is counted only after it: asked all
        at once, every one of a thousand guesses would find the limit not yet
        reached. So `blocked`, the check and `fail` go in here together. They
        wait rather than being turned away, because a class logging in at the
        same moment comes from one address.
        @template T @param {string} key @param {() => Promise<T>} fn @returns {Promise<T>} */
    turn(key, fn) {
      const run = (turns.get(key) || Promise.resolve()).then(fn);
      const last = run.catch(() => {}).then(() => { if (turns.get(key) === last) turns.delete(key); });
      turns.set(key, last);
      return run;
    },
  };
}

/* ---------- Google ------------------------------------------------------
 *
 * The flow is ordinary OAuth 2.0 with a `code`: the browser goes to Google,
 * Google sends it back with a code, and **the server** exchanges that code for
 * an identity over its own TLS connection. The secret never enters the browser.
 *
 * On `id_token`: it is a JWT, and here it is read without verifying the
 * signature. That is safe **here and only here**, because it did not come from
 * the browser but straight from `oauth2.googleapis.com` over a TLS connection
 * the server opened itself. If it came from the browser the signature would have
 * to be verified against Google's keys — that day arrives if an `id_token` is
 * ever accepted from the front end.
 */
/** @typedef {{ id: string, secret: string, enabled: boolean }} GoogleConfig */

/** @param {Record<string, string|undefined>} [env] @returns {GoogleConfig} */
export function googleConfig(env = process.env) {
  const id = env.GOOGLE_CLIENT_ID || "";
  const secret = env.GOOGLE_CLIENT_SECRET || "";
  return { id, secret, enabled: !!(id && secret) };
}

/* The state is kept in the browser as well as on the server (#323): the
   callback finishes a sign-in only for the browser that started it, or
   somebody could start one with their own account, stop at the callback and
   send the link to a pupil (login CSRF). SameSite=Lax is sent on Google's
   top-level redirect back; the path keeps it off every other request. */
export const OAUTH_COOKIE = "fallaskoli_oauth";
export const OAUTH_MINUTES = 10;

/** The state cookie, or (no state) the header that clears it.
    @param {string} state @param {boolean} [secure] @returns {string} */
export function oauthCookie(state, secure = true) {
  const bits = [`${OAUTH_COOKIE}=${state}`, "Path=/auth/google", "HttpOnly", "SameSite=Lax",
    `Max-Age=${state ? OAUTH_MINUTES * 60 : 0}`];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

/** @param {GoogleConfig} cfg @param {string} redirectUri @param {string} state @returns {string} */
export function googleAuthUrl(cfg, redirectUri, state) {
  const q = new URLSearchParams({
    client_id: cfg.id,
    redirect_uri: redirectUri,
    response_type: "code",
    /* Identity only. `email` and `profile` handed the server a child's
       address and real name, and the name went straight onto the leaderboard. */
    scope: "openid",
    state,
    prompt: "select_account",
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + q;
}

/**
 * @param {GoogleConfig} cfg @param {string} code @param {string} redirectUri
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<{ sub: string }>}
 */
export async function googleExchange(cfg, code, redirectUri, fetchImpl = globalThis.fetch) {
  const r = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: cfg.id, client_secret: cfg.secret,
      redirect_uri: redirectUri, grant_type: "authorization_code",
    }),
  });
  if (!r.ok) throw new Error("Google hafnaði kóðanum (" + r.status + ")");
  /** @type {any} Google's token answer */
  const data = await r.json();
  const payload = decodeJwtPayload(data.id_token);
  if (!payload || !payload.sub) throw new Error("Google skilaði engu auðkenni");
  return { sub: payload.sub };
}

/** @param {unknown} jwt @returns {any} the payload, or null */
export function decodeJwtPayload(jwt) {
  const parts = String(jwt || "").split(".");
  if (parts.length !== 3) return null;
  try { return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")); }
  catch { return null; }
}
