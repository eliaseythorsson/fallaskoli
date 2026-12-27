/* An account erased while one of its own requests is still being handled:
 * nothing about the person may be written after the erasure
 * (server/store.mjs `eraseUser`, docs/PRIVACY.md "Erasure").
 *
 * Each request is held half-way: the server has seen who is asking, and
 * waits for the rest of the body (or for the writing check) while the
 * account is erased. Real HTTP, as tests/server/http.test.js.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { blankState } from "../../src/js/core/state.js";

const PW = "lykilordid-mitt";
let base, dir, app;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-erase-"));
  app = createApp({ dataDir: dir, secureCookies: false, env: {} });
  await app.store.init();
  await app.store.updateGroups(() => ({ ga: { name: "Bekkur A" } }));
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.server.address().port;
});
after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

async function pupil(username) {
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username, name: username, role: "learner", status: "active", group: "ga", salt, hash,
    share: { board: false, minutes: false }, lastSeen: new Date().toISOString().slice(0, 10),
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  const r = await fetch(base + "/auth/login", { method: "POST", body: JSON.stringify({ username, password: PW }) });
  return { id: u.id, cookie: r.headers.get("set-cookie").split(";")[0] };
}

/** Send a request but stop in the middle of the body; `finish()` sends the
    rest and gives the status. Resolves once the server is reading the body,
    which is after it has looked up who is asking. */
async function half(method, p, cookie, body) {
  const text = JSON.stringify(body);
  const reading = new Promise((r) => app.server.once("request", (req) => {
    const on = req.on;
    req.on = function (evt, fn) { if (evt === "end") r(undefined); return on.call(this, evt, fn); };
  }));
  const req = http.request(base + p, { method,
    headers: { Cookie: cookie, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) } });
  const answer = new Promise((ok, no) => {
    req.on("response", (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
    req.on("error", no);
  });
  req.write(text.slice(0, 5));
  await reading;
  return { finish() { req.end(text.slice(5)); return answer; } };
}

test("a save still arriving when the account is erased is not stored", async () => {
  const u = await pupil("vistar");
  const save = await half("PUT", "/state/" + u.id, u.cookie, blankState());
  await app.store.eraseUser(u.id);
  assert.equal(await save.finish(), 404);
  assert.equal(await app.store.stateRec(u.id), null);
  assert.deepEqual(await fs.readdir(path.join(dir, "states")), [], "the pupil's progress is back on the disk");
});

test("an error report still arriving when the account is erased is not stored", async () => {
  const u = await pupil("tilkynnir");
  const report = await half("POST", "/reports", u.cookie, { kind: "villa", note: "Ég heiti Anna." });
  await app.store.eraseUser(u.id);
  assert.equal(await report.finish(), 401);
  assert.deepEqual(await app.store.reports(), []);
});

test("an assignment result still arriving when the account is erased is not stored", async () => {
  const u = await pupil("skilar");
  const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await app.store.updateAssignments(() => [{ id: "verkefni1", group: "ga", by: null, n: 10,
    target: { kind: "skill", id: "nafnord" }, due, created: Date.now(), res: {} }]);
  const result = await half("POST", "/assignments/verkefni1/result", u.cookie, { i: 10, j: 10, c: 5 });
  await app.store.eraseUser(u.id);
  assert.equal(await result.finish(), 404);
  assert.deepEqual((await app.store.assignments())[0].res, {});
});

/** Holds the writing check open while `meanwhile` runs; the check's answer. */
async function duringCheck(u, meanwhile) {
  const ck = app.writing.checker, real = ck.read;
  /** @type {(v?: any) => void} */ let go = () => {};
  /** @type {(v?: any) => void} */ let reached = () => {};
  const hold = new Promise((r) => { go = r; }), atCheck = new Promise((r) => { reached = r; });
  ck.read = async () => { reached(); await hold; return { sentences: 1, findings: [] }; };
  try {
    const sent = fetch(base + "/writing/check", { method: "POST", headers: { Cookie: u.cookie },
      body: JSON.stringify({ text: "Ég fór heim í gær." }) });
    await atCheck;
    await meanwhile();
    go();
    return await (await sent).json();
  } finally { go(); ck.read = real; }
}
const keeping = (keep) => app.store.updateGroups((g) => {
  g.ga.writing = { check: true, keep }; return g;
});

test("a text being checked when the account is erased is not kept", async () => {
  await keeping(true);
  const u = await pupil("skrifar");
  const out = await duringCheck(u, () => app.store.eraseUser(u.id));
  assert.equal(out.kept, false);
  assert.deepEqual(await app.store.writing(), []);
});

test("a text being checked when the teacher switches keeping off is not kept, and the pupil is told so", async () => {
  await keeping(true);
  const u = await pupil("skrifar2");
  const out = await duringCheck(u, async () => { await keeping(false); await app.writing.dropGroup("ga"); });
  assert.equal(out.kept, false);
  assert.deepEqual(await app.store.writing(), []);
  /* Kept as before when nothing changes meanwhile. */
  await keeping(true);
  assert.equal((await duringCheck(u, async () => {})).kept, true);
  assert.equal((await app.store.writing()).length, 1);
});
