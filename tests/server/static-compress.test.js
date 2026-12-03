/* The program is compressed once, not on every visit (#159).
 *
 * The built program is 8 MB. Compressing it costs about two seconds of CPU,
 * and it used to be done when the first visitor asked for it — right after a
 * sleeping machine woke, when that visitor was already waiting. It is now
 * done when the server starts (`app.warm()`), off the main thread, and every
 * answer after that is a buffer made then: these tests count the calls into
 * node:zlib while the program and the privacy notice are served. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createApp } from "../../server/server.mjs";
import { accepts, precompress, sendStatic } from "../../server/static.mjs";

let base, dir, app, html, text;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-static-"));
  html = path.join(dir, "forrit.html");
  /* Big enough that compressing it would be worth doing, small enough to be quick. */
  text = "<!DOCTYPE html><title>forrit</title>\n"
    + Array.from({ length: 4000 }, (_, i) => `<p>orð ${i} — maður, mann, manni, manns</p>`).join("\n");
  await fs.writeFile(html, text);
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false,
    env: { FALLASKOLI_CONTROLLER: "Prófari", FALLASKOLI_CONTACT: "p@example.is" } });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.server.address().port;
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

/** A GET that sees the bytes on the wire (fetch would decompress them). */
const get = (pathname, headers = {}) => new Promise((resolve, reject) => {
  http.get(base + pathname, { headers }, (res) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c));
    res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
  }).on("error", reject);
});

/** Runs `fn` with every compressing function of node:zlib counting its calls. */
async function countingZlib(fn) {
  const names = ["gzip", "gzipSync", "deflate", "deflateSync", "brotliCompress", "brotliCompressSync",
    "createGzip", "createBrotliCompress", "createDeflate"];
  /* Some of them are read-only properties, but all are configurable. */
  const saved = Object.fromEntries(names.map((n) => [n, Object.getOwnPropertyDescriptor(zlib, n)]));
  let calls = 0;
  for (const n of names) Object.defineProperty(zlib, n, { ...saved[n], value: (...a) => {
    calls++; return saved[n].value(...a);
  } });
  try {
    zlib.gzipSync("x"); // the counting itself works
    assert.equal(calls, 1);
    calls = 0;
    await fn();
  } finally { for (const n of names) Object.defineProperty(zlib, n, saved[n]); }
  return calls;
}

test("after warm(), the program and the privacy notice are served without compressing anything", async () => {
  const entry = await app.warm();
  await entry.ready;
  await get("/personuvernd", { "Accept-Encoding": "gzip" }); // made once, on its first visit
  const calls = await countingZlib(async () => {
    for (let i = 0; i < 3; i++) {
      for (const enc of ["br", "gzip", "gzip, deflate, br", "identity"]) {
        const r = await get("/", { "Accept-Encoding": enc });
        assert.equal(r.status, 200);
        const body = r.headers["content-encoding"] === "br" ? zlib.brotliDecompressSync(r.body)
          : r.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(r.body) : r.body;
        assert.equal(body.toString("utf8"), text, enc);
        assert.equal(Number(r.headers["content-length"]), r.body.length);
      }
      assert.equal((await get("/personuvernd", { "Accept-Encoding": "gzip" })).status, 200);
    }
  });
  assert.equal(calls, 0, "something was compressed while it was being served");
});

test("the compressed program is the same buffer on every request", async () => {
  const a = await app.warm();
  const b = await app.warm();
  assert.equal(a, b, "loading the program again made a new copy");
  await a.ready;
  assert.ok(a.gzip.length < a.raw.length / 4);
  assert.ok(a.br.length < a.raw.length / 4);
});

test("a browser that has this build gets a 304; Vary: Accept-Encoding on both answers", async () => {
  for (const pathname of ["/", "/personuvernd"]) {
    const first = await get(pathname, { "Accept-Encoding": "br" });
    assert.equal(first.status, 200);
    assert.equal(first.headers.vary, "Accept-Encoding", pathname);
    assert.equal(first.headers["cache-control"], "no-cache", pathname);
    const etag = first.headers.etag;
    assert.ok(etag, pathname);
    for (const enc of ["br", "gzip", "identity"]) {
      const again = await get(pathname, { "Accept-Encoding": enc, "If-None-Match": etag });
      assert.equal(again.status, 304, pathname + " " + enc);
      assert.equal(again.body.length, 0);
      assert.equal(again.headers.vary, "Accept-Encoding");
      assert.equal(again.headers.etag, etag);
    }
    assert.equal((await get(pathname, { "If-None-Match": '"something-else"' })).status, 200);
    assert.equal((await get(pathname, { "If-None-Match": "*" })).status, 304, pathname + " *");
  }
});

test("a request that comes before Brotli is done is answered at once with gzip, not made to wait", async () => {
  const raw = Buffer.from(text.repeat(20));
  const entry = precompress(raw);
  await entry.gzipReady;
  const got = { headers: null, body: null };
  const res = {
    writeHead(code, headers) { got.code = code; got.headers = headers; },
    end(body) { got.body = body; },
  };
  /* Brotli starts only after gzip is done, in the thread pool, and its
     callback cannot have run before this synchronous line. */
  assert.equal(entry.br, null);
  await sendStatic({ headers: { "accept-encoding": "br, gzip" } }, res, entry, {});
  assert.equal(got.headers["Content-Encoding"], "gzip");
  assert.equal(got.body, entry.gzip, "not the buffer that was made at start");
  await entry.ready;
  await sendStatic({ headers: { "accept-encoding": "br, gzip" } }, res, entry, {});
  assert.equal(got.headers["Content-Encoding"], "br");
  assert.equal(got.body, entry.br);
  assert.equal(zlib.brotliDecompressSync(got.body).toString(), raw.toString());
});

test("a new build on disk is compressed afresh, and the old ETag no longer matches", async () => {
  const before = await get("/", { "Accept-Encoding": "gzip" });
  await fs.writeFile(html, text + "\n<p>ný útgáfa</p>");
  const after = await get("/", { "Accept-Encoding": "gzip", "If-None-Match": before.headers.etag });
  assert.equal(after.status, 200);
  assert.match(zlib.gunzipSync(after.body).toString(), /ný útgáfa/);
  await fs.writeFile(html, text);
});

test("Accept-Encoding: q=0 refuses an encoding, `*` stands for the ones not named", async () => {
  const ae = (v) => ({ headers: { "accept-encoding": v } });
  assert.equal(accepts(ae("gzip, deflate, br"), "br"), true);
  assert.equal(accepts(ae("br;q=0, gzip"), "br"), false);
  assert.equal(accepts(ae("br;q=0, gzip"), "gzip"), true);
  assert.equal(accepts(ae("gzip;q=0"), "gzip"), false);
  assert.equal(accepts(ae("gzip; q=0.000"), "gzip"), false);
  assert.equal(accepts(ae("GZIP;Q=0.5"), "gzip"), true);
  assert.equal(accepts(ae("*"), "br"), true);
  assert.equal(accepts(ae("*;q=0"), "gzip"), false);
  assert.equal(accepts(ae("gzip, *;q=0"), "br"), false);
  assert.equal(accepts(ae("br;q=0, *"), "br"), false, "a named q=0 is not undone by *");
  assert.equal(accepts(ae("xbr"), "br"), false);
  assert.equal(accepts(ae(""), "gzip"), false);
  assert.equal(accepts({ headers: {} }, "gzip"), false);

  const entry = precompress(Buffer.from(text));
  await entry.ready;
  const send = async (v) => {
    const got = {};
    await sendStatic(ae(v), { writeHead: (c, h) => { got.h = h; }, end: () => {} }, entry, {});
    return got.h["Content-Encoding"] || "identity";
  };
  assert.equal(await send("br;q=0, gzip"), "gzip");
  assert.equal(await send("gzip;q=0, br"), "br");
  assert.equal(await send("gzip;q=0"), "identity");
  assert.equal(await send("br;q=0, gzip;q=0, *"), "identity");
});
