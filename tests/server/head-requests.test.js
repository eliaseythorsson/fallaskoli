/* HEAD is answered as GET is, without the body (#194, RFC 9110 9.3.2).
 *
 * Uptime monitors and some caches ask with HEAD; a 404 there reads as "the
 * site is down". Every GET route answers HEAD with the same status and the
 * same headers (Content-Length, ETag, Content-Encoding, Vary included) and no
 * body. Node's http server drops the body of a HEAD answer by itself, so the
 * route's own code runs unchanged; the few GET routes that must not run for a
 * HEAD are registered with `{ head: false }` and answer 405 (server.mjs `on`).
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { PRIVACY_VERSION } from "../../server/privacy.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";

let base, port, dir, app, cookie;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-head-"));
  const html = path.join(dir, "forrit.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>forrit</title>\n"
    + Array.from({ length: 2000 }, (_, i) => `<p>orð ${i} — hestur, hest, hesti, hests</p>`).join("\n"));
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false,
    env: { FALLASKOLI_CONTROLLER: "Prófari", FALLASKOLI_CONTACT: "p@example.is" } });
  await app.store.init();
  /* Brotli ready before anything is asked, so GET and HEAD pick the same encoding. */
  await (await app.warm()).ready;
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  port = app.server.address().port;
  base = "http://127.0.0.1:" + port;

  const { salt, hash } = await hashPassword("lykilordid-mitt");
  await app.store.updateUsers((users) => {
    users.push({ id: newId(), username: "nemandi", name: "nemandi", role: "learner", status: "active",
      salt, hash, lastSeen: new Date().toISOString().slice(0, 10),
      consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin", notice: PRIVACY_VERSION } });
    return users;
  });
  const r = await fetch(base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "nemandi", password: "lykilordid-mitt" }) });
  assert.equal(r.status, 200);
  cookie = r.headers.get("set-cookie").split(";")[0];
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

/** One request; the bytes of the body as they came (nothing decompressed). */
const ask = (method, pathname, headers = {}) => new Promise((resolve, reject) => {
  http.request(base + pathname, { method, headers }, (res) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c));
    res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
  }).on("error", reject).end();
});

/** What a HEAD put on the wire after the headers: must be nothing. */
const rawHead = (pathname) => new Promise((resolve, reject) => {
  const s = net.connect(port, "127.0.0.1", () =>
    s.write(`HEAD ${pathname} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nAccept-Encoding: br, gzip\r\nConnection: close\r\n\r\n`));
  const chunks = [];
  s.on("data", (c) => chunks.push(c));
  s.on("end", () => {
    const all = Buffer.concat(chunks).toString("latin1");
    const at = all.indexOf("\r\n\r\n");
    resolve({ head: all.slice(0, at), after: all.slice(at + 4) });
  });
  s.on("error", reject);
});

/** Every header but the ones that differ per request by design. */
const comparable = (h) => {
  const { date, "x-request-id": _id, connection, "keep-alive": _ka, ...rest } = h;
  return rest;
};

async function sameAsGet(pathname, headers = {}) {
  const g = await ask("GET", pathname, headers);
  const h = await ask("HEAD", pathname, headers);
  assert.equal(h.status, g.status, pathname + ": status");
  assert.deepEqual(comparable(h.headers), comparable(g.headers), pathname + ": headers");
  assert.equal(h.body.length, 0, pathname + ": no body");
  assert.ok(g.body.length > 0, pathname + ": GET has a body");
  return { g, h };
}

for (const enc of ["br", "gzip", "identity"]) {
  test(`HEAD / answers as GET / does (Accept-Encoding: ${enc})`, async () => {
    const { h } = await sameAsGet("/", { "Accept-Encoding": enc });
    assert.equal(h.status, 200);
    assert.ok(Number(h.headers["content-length"]) > 0);
    assert.ok(h.headers.etag);
    assert.equal(h.headers.vary, "Accept-Encoding");
    assert.equal(h.headers["content-encoding"], enc === "identity" ? undefined : enc);
  });
}

test("HEAD / with the ETag the browser has is a 304, as for GET", async () => {
  const etag = (await ask("HEAD", "/")).headers.etag;
  const r = await ask("HEAD", "/", { "If-None-Match": etag });
  assert.equal(r.status, 304);
  assert.equal(r.headers.etag, etag);
});

test("HEAD /health, /heilsa and /personuvernd answer as GET does", async () => {
  for (const p of ["/health", "/heilsa"]) {
    const { h } = await sameAsGet(p);
    assert.equal(h.status, 200);
    assert.match(h.headers["content-type"], /^application\/json/);
  }
  const { h } = await sameAsGet("/personuvernd", { "Accept-Encoding": "gzip" });
  assert.equal(h.status, 200);
  assert.equal(h.headers["content-encoding"], "gzip");
  assert.ok(h.headers.etag);
});

test("HEAD on an API route: the same status and headers, logged in or not", async () => {
  await sameAsGet("/auth/config");
  const { h } = await sameAsGet("/account", { Cookie: cookie });
  assert.equal(h.status, 200);
  /* Not logged in: the same refusal as GET gets. */
  const { h: anon } = await sameAsGet("/account");
  assert.equal(anon.status, 401);
});

test("HEAD on the program's other files (manifest, worker) answers as GET does", async () => {
  await sameAsGet("/manifest.webmanifest");
  await sameAsGet("/sw.js");
});

test("HEAD on an unknown path, or a path with no GET, is still 404", async () => {
  for (const p of ["/finnst-ekki", "/auth/login"]) {
    const { h } = await sameAsGet(p);
    assert.equal(h.status, 404, p);
  }
});

test("nothing follows the headers of a HEAD on the wire", async () => {
  for (const p of ["/", "/health", "/personuvernd", "/account", "/finnst-ekki"]) {
    const r = await rawHead(p);
    assert.match(r.head, /^HTTP\/1\.1 (200|401|404) /, p);
    assert.match(r.head, /\r\ncontent-length: [1-9]\d*/i, p);
    assert.equal(r.after, "", p + ": no body");
  }
});

test("HEAD /calibration does not start the weekly calibration run; GET does", async () => {
  const lastRun = async () => (await app.store.calibration())?.lastRun ?? null;
  assert.equal(await lastRun(), null);
  const h = await ask("HEAD", "/calibration", { Cookie: cookie });
  assert.equal(h.status, 200);
  assert.equal(h.body.length, 0);
  assert.equal(await lastRun(), null, "HEAD ran it");
  const g = await ask("GET", "/calibration", { Cookie: cookie });
  assert.equal(g.status, 200);
  assert.notEqual(await lastRun(), null, "GET did not run it");
});

test("GET routes that must not run for a HEAD answer 405 with Allow: GET", async () => {
  for (const p of ["/auth/google", "/auth/google/callback?state=x&code=y",
    "/live/abcdef123/events", "/teacher/live/abcdef123/events"]) {
    const r = await ask("HEAD", p, { Cookie: cookie });
    assert.equal(r.status, 405, p);
    assert.equal(r.headers.allow, "GET", p);
    assert.equal(r.body.length, 0, p);
  }
});

/* A GET route added later must not audit or write on a mere HEAD. Every
   route module is read; each `on("GET", …)` registration runs up to the next
   `on(` (or the end of the file). One that audits or writes must pass
   `{ head: false }` or check `req.method` itself (server.mjs, at `on`). */
const WRITES = /(?<![.\w])audit\(|\bstore\.(update\w*|save\w*|put\w*|set\w*|erase\w*|write\w*|import\w*)\(|\bfs\.(writeFile|rename|rm|unlink)\b/;

/** The GET registrations of one source text: `{ line, pattern, text }`, comments removed. */
function getRoutes(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, pre) => pre);
  const starts = [...code.matchAll(/^\s*on\("(GET|POST|PUT|DELETE|HEAD)",\s*([^,]+),/gm)];
  return starts.filter((m) => m[1] === "GET").map((m) => {
    const next = starts.find((x) => x.index > m.index);
    let text = code.slice(m.index, next ? next.index : undefined);
    /* A handler written over several lines ends where a line at the
       registration's own indentation closes it. */
    const indent = m[0].slice(0, m[0].indexOf("on(")).split("\n").pop();
    const close = new RegExp("\\n" + indent + "\\}[^\\n]*\\);").exec(text);
    if (close) text = text.slice(0, close.index + close[0].length);
    return { line: code.slice(0, m.index + m[0].indexOf("on(")).split("\n").length, pattern: m[2].trim(), text };
  });
}

test("the check sees writes and audits, and an opt-out", () => {
  const src = `
  on("GET", "/a", async (req, res) => { await audit(me.id, "x"); });
  on("GET", "/b", async (req, res) => { await store.updateUsers(f); }, { head: false });
  on("GET", "/c", async (req, res) => { if (req.method !== "HEAD") await store.updateGroups(f); });
  on("POST", "/d", async (req, res) => { await audit(me.id, "y"); });
  on("GET", "/e", async (req, res) => json(res, 200, {}));`;
  const bad = getRoutes(src).filter((r) => WRITES.test(r.text) && !/\{\s*head:\s*false\s*\}|req\.method/.test(r.text));
  assert.deepEqual(bad.map((r) => r.pattern), ['"/a"']);
});

test("no GET route audits or writes on HEAD (every route module)", async () => {
  const dirOf = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "..", "server");
  const files = (await fs.readdir(dirOf)).filter((f) => f.endsWith(".mjs"));
  const bad = [];
  let seen = 0;
  for (const f of files) {
    for (const r of getRoutes(await fs.readFile(path.join(dirOf, f), "utf8"))) {
      seen++;
      if (WRITES.test(r.text) && !/\{\s*head:\s*false\s*\}|req\.method/.test(r.text))
        bad.push(`server/${f}:${r.line} GET ${r.pattern}`);
    }
  }
  assert.ok(seen > 40, "found the GET routes (" + seen + ")");
  assert.deepEqual(bad, [], "a GET route that audits or writes: pass { head: false } or check req.method");
});

test("HEAD on an administrator's export of a user writes no audit entry (405)", async () => {
  const users = await app.store.users();
  const pupil = users.find((u) => u.username === "nemandi");
  const r = await ask("HEAD", "/admin/users/" + pupil.id + "/export", { Cookie: cookie });
  assert.equal(r.status, 405);
  assert.equal(r.headers.allow, "GET");
  assert.equal(JSON.stringify(await app.store.audit()).includes("sótti gögn notanda"), false);
  for (const p of ["/account/export", "/admin/classifier/samples.json"])
    assert.equal((await ask("HEAD", p, { Cookie: cookie })).status, 405, p);
});
