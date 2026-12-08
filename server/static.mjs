// @ts-check
/* Files that are the same for every visitor, compressed once (#159).
 *
 * The program is one 8 MB file. Compressing it is about two seconds of CPU
 * (gzip and Brotli), which used to be spent when the first visitor after a
 * start asked for it — on Fly, right after a sleeping machine woke, while that
 * visitor waited. `precompress` starts the work at once, off the main thread
 * (node:zlib's asynchronous functions run in libuv's thread pool, so /health
 * still answers meanwhile): gzip first, because it is quick, then Brotli.
 * Every answer after that sends a buffer made here; nothing is compressed per
 * request.
 *
 * A request that comes before Brotli is done gets gzip rather than waiting.
 * The ETag is weak (`W/"…"`): the bytes differ by Content-Encoding, the
 * content does not, and one tag for all of them lets any of them answer 304.
 * Nothing here is about anybody: no cookie, no user, no state. */

import crypto from "node:crypto";
import zlib from "node:zlib";

/** Does the request's Accept-Encoding allow `enc`? `enc;q=0` refuses it;
    `*` stands for every encoding the header does not name (RFC 9110 12.5.3). */
export function accepts(req, enc) {
  /** @type {boolean|null} */
  let star = null;
  for (const part of String(req?.headers["accept-encoding"] || "").split(",")) {
    const [name, ...params] = part.split(";").map((x) => x.trim().toLowerCase());
    const qp = params.find((p) => /^q\s*=/.test(p));
    const q = qp ? Number(qp.replace(/^q\s*=\s*/, "")) : 1;
    const ok = !(q <= 0) && !Number.isNaN(q);
    if (name === enc.toLowerCase()) return ok;
    if (name === "*") star = ok;
  }
  return star === true;
}

const run = (fn, raw, opts) => new Promise((resolve, reject) =>
  zlib[fn](raw, opts, (err, out) => (err ? reject(err) : resolve(out))));

/**
 * `raw` → an entry whose `gzip` and `br` fill in as they are made.
 * `gzipReady` and `ready` (both) settle when they are; `ms` is how long both took.
 * @param {Buffer} raw
 */
export function precompress(raw) {
  const t0 = Date.now();
  const entry = {
    raw,
    etag: 'W/"' + crypto.createHash("sha256").update(raw).digest("hex").slice(0, 20) + '"',
    /** @type {Buffer|null} */ gzip: null,
    /** @type {Buffer|null} */ br: null,
    ms: 0,
    /** @type {Promise<unknown>} */ gzipReady: Promise.resolve(),
    /** @type {Promise<unknown>} */ ready: Promise.resolve(),
  };
  entry.gzipReady = run("gzip", raw, {}).then((b) => { entry.gzip = b; });
  entry.ready = entry.gzipReady
    .then(() => run("brotliCompress", raw, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
                [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }))
    .then((b) => { entry.br = b; entry.ms = Date.now() - t0; });
  /* Seen by whoever awaits `ready`; not an unhandled rejection meanwhile. */
  entry.ready.catch(() => {});
  return entry;
}

/**
 * Answers with `entry`: 304 when the browser already has it, otherwise the
 * best encoding that is ready and accepted. `headers` are added to both
 * (Content-Type, Cache-Control, the security headers).
 */
export async function sendStatic(req, res, entry, headers) {
  const common = { ETag: entry.etag, Vary: "Accept-Encoding", ...headers };
  /* `*` or any list naming this content's hash: the strong form an earlier
     version of this server sent (`"…"`) still matches. */
  const inm = String(req.headers["if-none-match"] || "").trim();
  if (inm === "*" || inm.includes(entry.etag.slice(2))) {
    res.writeHead(304, common);
    return res.end();
  }
  let body = entry.raw;
  /** @type {string|null} */
  let enc = null;
  if (accepts(req, "br") && entry.br) [body, enc] = [entry.br, "br"];
  else if (accepts(req, "gzip")) {
    if (!entry.gzip) await entry.gzipReady;
    [body, enc] = [entry.gzip, "gzip"];
  } else if (accepts(req, "br")) {
    await entry.ready;
    [body, enc] = [entry.br, "br"];
  }
  res.writeHead(200, {
    "Content-Length": body.length, ...(enc ? { "Content-Encoding": enc } : {}), ...common,
  });
  res.end(body);
}
