// @ts-check
/* The program's Content-Security-Policy (#232).
 *
 * The program is one HTML file with its script inline. The policy used to
 * allow every inline script ('unsafe-inline'), which also allowed one that
 * an injection had put into the page. It now allows exactly the inline
 * scripts the served file contains, by their SHA-256 hash.
 *
 * The hashes are worked out from the bytes the server actually serves, each
 * time it reads the file (server.mjs `loadApp`), not written down at build
 * time: a rebuilt or replaced file can never be served with a stale hash.
 *
 * A hash covers <script> elements only. The built file has no event-handler
 * attributes (onclick=…) and no javascript: links; the program sets its
 * handlers from the script (`el.onclick = …`, addEventListener), which a
 * policy does not restrict. tests/server/csp.test.js holds both.
 *
 * Opened from disk (file:) there is no server and no policy at all. */

import crypto from "node:crypto";

/* The HTML tokenizer ends a script at `</script` followed by whitespace, `/`
   or `>`, in any case. tools/build.mjs refuses a bundle containing
   `</script`, so the first such end is the real one. */
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script[\s/>]/gi;

/**
 * The CSP hash sources (`'sha256-…'`) of every inline <script> in `raw`, in
 * document order, without repeats. A <script src=…> is not inline and has none.
 * @param {Buffer|string} raw
 * @returns {string[]}
 */
export function inlineScriptHashes(raw) {
  /* latin1 keeps one character per byte, so a slice re-encoded with latin1
     is exactly the bytes in the file — what the browser hashes (as UTF-8,
     which these bytes already are). */
  const s = Buffer.isBuffer(raw) ? raw.toString("latin1") : Buffer.from(raw, "utf8").toString("latin1");
  const out = [];
  for (const m of s.matchAll(SCRIPT)) {
    if (/\ssrc\s*=/i.test(" " + m[1])) continue;
    /* The parser turns CR LF and a lone CR into LF before the script exists. */
    const text = m[2].replace(/\r\n?/g, "\n");
    const h = "'sha256-" + crypto.createHash("sha256").update(Buffer.from(text, "latin1")).digest("base64") + "'";
    if (!out.includes(h)) out.push(h);
  }
  return out;
}

/**
 * The policy the program is served with. It allows scripts from this origin
 * (`'self'`: the service worker, sw.js, falls back to script-src) and the
 * inline scripts whose hashes are given — no other inline script, no eval.
 * Styles stay inline ('unsafe-inline' in style-src): the program sets
 * `style=` attributes throughout, and a style cannot run code.
 * Nothing may come from any other origin, and no other site may frame it.
 * @param {string[]} hashes
 */
export function appPolicy(hashes) {
  return [
    "default-src 'self'", ["script-src 'self'", ...hashes].join(" "),
    "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self' data:", "connect-src 'self'", "media-src 'self' data: blob:",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
