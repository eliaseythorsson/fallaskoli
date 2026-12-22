/* The server's log (#161): a failure is one JSON line a person can read in
 * `fly logs`, with a request id the browser also got, and nothing in it about
 * who was asking or what they had done. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { createApp } from "../../server/server.mjs";
import { createLog, exitOnCrash, errorFields } from "../../server/log.mjs";
import { blankState } from "../../src/js/core/state.js";

let base, dir, app;
const lines = [];

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-log-"));
  app = createApp({ dataDir: dir, secureCookies: false, env: {},
    log: createLog({ write: (l) => lines.push(l) }) });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, r));
  base = "http://127.0.0.1:" + app.server.address().port;
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

async function makeUser(username, role = "learner") {
  const { hashPassword, newId } = await import("../../server/auth.mjs");
  const { salt, hash } = await hashPassword("lykilordid-mitt");
  let user;
  await app.store.updateUsers((users) => {
    user = { id: newId(), username, name: "Gælunafn Gunnu", role, status: "active", salt, hash,
      consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
    users.push(user);
    return users;
  });
  return user;
}

async function login(username) {
  const r = await fetch(base + "/auth/login", { method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "lykilordid-mitt" }) });
  assert.equal(r.status, 200);
  return r.headers.get("set-cookie").split(";")[0];
}

test("a thrown handler is one JSON line with the request id, and no personal data", async () => {
  const u = await makeUser("gunna_leynilega");
  const cookie = await login("gunna_leynilega");
  const state = { ...blankState(), nickname: "Sérstakt-gælunafn-123" };
  const real = app.store.putState;
  app.store.putState = async () => { throw new Error("diskurinn er fullur"); };
  lines.length = 0;
  let r;
  try {
    r = await fetch(base + "/state/" + encodeURIComponent(u.id) + "?code=oauth-kodi-xyz&state=leyndo", {
      method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(state) });
  } finally { app.store.putState = real; }
  assert.equal(r.status, 500);
  const id = r.headers.get("x-request-id");
  assert.ok(id && id.length >= 6, "no request id was sent back");

  const errors = lines.filter((l) => JSON.parse(l).evt === "error");
  assert.equal(errors.length, 1, "one failure, one line:\n" + lines.join("\n"));
  const line = errors[0];
  assert.ok(!line.includes("\n"), "the line has a raw newline in it");
  const e = JSON.parse(line);
  assert.equal(e.id, id);
  assert.equal(e.status, 500);
  assert.equal(e.method, "PUT");
  assert.match(e.route, /state/);
  assert.equal(e.message, "diskurinn er fullur");
  assert.ok(e.stack, "no stack");
  for (const secret of ["gunna_leynilega", u.id, encodeURIComponent(u.id), "Gælunafn Gunnu",
    "Sérstakt-gælunafn-123", "oauth-kodi-xyz", "leyndo", cookie.split("=")[1]])
    assert.ok(!line.includes(secret), `the log line carries ${JSON.stringify(secret)}: ${line}`);
  /* No field of a progress state, by name. */
  for (const field of Object.keys(blankState()))
    assert.ok(!(field in e), `the log line has the state field ${field}`);
});

test("an error message cannot carry a user id through a file name", () => {
  const enoent = new Error("ENOENT: no such file or directory, open '/data/states/u_8f3k2.json'");
  const f = errorFields(enoent);
  assert.ok(!JSON.stringify(f).includes("u_8f3k2"), JSON.stringify(f));
  assert.match(f.message, /states\//);
});

test("no JSON.parse message carries the text it could not read", () => {
  const long = '{"a":"' + "x".repeat(60) + 'Gunnudottir","b": Leyndo, "c":"' + "y".repeat(60) + '"}';
  const inputs = [
    '{"nickname": Gunna}',                 // Unexpected token 'G', "{"nickname": Gunna}" is not valid JSON
    long,                                  // V8 shortens it: ..."…Leyndo…"... is not valid JSON
    '"Gunna',                              // Unterminated string in JSON at position …
    '{"nickname" "Gunna"}',                // Expected ':' after property name in JSON at position …
    '{"Gunna":1,}',                        // Expected double-quoted property name …
    '{"n":"Gu\u0001nna"}',                 // Bad control character in string literal …
    '{"n":"Gunna"} Leyndo',                // Unexpected non-whitespace character after JSON …
    '{"n":"Gunna", "m": Leyndo is not valid JSON}', // the text names the words the scrub looks for
  ];
  let snippets = 0;
  for (const input of inputs) {
    let err;
    try { JSON.parse(input); } catch (e) { err = e; }
    assert.ok(err, "parsed: " + input);
    if (/Gunna|Leyndo/.test(err.message)) snippets++;
    const line = JSON.stringify(errorFields(err));
    assert.ok(!/Gunna|Leyndo|nickname/.test(line), `the input reached the log: ${line}`);
  }
  assert.ok(snippets >= 3, "the inputs no longer make V8 quote them; this test proves nothing");
});

test("5xx answers are counted on /admin/health, not on /health", async () => {
  await makeUser("umsjon_log", "admin");
  const cookie = await login("umsjon_log");
  const before = (await (await fetch(base + "/admin/health", { headers: { Cookie: cookie } })).json()).errors5xx;
  const real = app.store.rarityHistory;
  app.store.rarityHistory = async () => { throw new Error("bilað"); };
  try { assert.equal((await fetch(base + "/badges/stats", { headers: { Cookie: cookie } })).status, 500); }
  finally { app.store.rarityHistory = real; }
  const pub = await (await fetch(base + "/health")).json();
  assert.equal(pub.errors5xx, undefined, "the public /health shows the count");
  const now = (await (await fetch(base + "/admin/health", { headers: { Cookie: cookie } })).json()).errors5xx;
  assert.equal(now, before + 1);
});

test("every answer carries a request id", async () => {
  const r = await fetch(base + "/health");
  assert.ok(r.headers.get("x-request-id"));
});

test("an unhandled rejection is logged, then the process exits non-zero", () => {
  const proc = new EventEmitter();
  const got = [];
  let code = null;
  exitOnCrash({ proc, log: createLog({ write: (l) => got.push(l) }), exit: (c) => { code = c; } });
  proc.emit("unhandledRejection", new TypeError("x is undefined"));
  assert.equal(code, 1);
  assert.equal(got.length, 1);
  const e = JSON.parse(got[0]);
  assert.equal(e.evt, "crash");
  assert.equal(e.kind, "unhandledRejection");
  assert.equal(e.error, "TypeError");

  code = null;
  proc.emit("uncaughtException", new Error("boom"));
  assert.equal(code, 1);
  assert.equal(JSON.parse(got[1]).kind, "uncaughtException");
});

test("no console call in the server prints a URL, a body or a username", async () => {
  /* The request loop used to print req.url on a 500 (#170): an OAuth code, an
     invitation code or a user id could reach the log that way. A tripwire, not
     a proof: it reads the source with a regular expression, so it sees only
     single-statement calls in server.mjs and only these names. The tests
     above, which read the lines a failure really writes, are the check. */
  const src = await fs.readFile(new URL("../../server/server.mjs", import.meta.url), "utf8");
  for (const m of src.matchAll(/console\.(log|error|warn)\(([^;]*)\);/g)) {
    assert.ok(!/req\.url|username|body|nickname|\.name\b/.test(m[2]),
      "a console call prints personal data: " + m[0]);
  }
});
