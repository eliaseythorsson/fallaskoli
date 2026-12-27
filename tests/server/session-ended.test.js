/* A login that ends while the page is open: after SESSION_DAYS, or when a new
 * password logs the pupil out. The page's own saving code (core/server.js,
 * storage/) against the real server: what the pupil has just answered is kept
 * on the device, and the page goes to the login.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { blankState } from "../../src/js/core/state.js";
import { createServer, serverDriver } from "../../src/js/core/server.js";
import { createStore } from "../../src/js/storage/index.js";
import { createUnsaved } from "../../src/js/storage/unsaved.js";

const PW = "lykilordid-mitt";
let base, dir, app;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-ended-"));
  app = createApp({ dataDir: dir, secureCookies: false, env: {} });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.server.address().port;
});
after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

async function pupil(username) {
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username, name: username, role: "learner", status: "active", group: "default", salt, hash,
    share: { board: false, minutes: false }, lastSeen: new Date().toISOString().slice(0, 10),
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  const r = await fetch(base + "/auth/login", { method: "POST", body: JSON.stringify({ username, password: PW }) });
  return { id: u.id, cookie: r.headers.get("set-cookie").split(";")[0] };
}

test("the login ends in the middle of practice: the answers are kept and the page goes to the login", async () => {
  const u = await pupil("anna");
  const server = createServer(base, { fetchImpl: (url, o) =>
    fetch(url, { ...o, headers: { ...(o.headers || {}), Cookie: u.cookie } }) });
  const m = new Map();
  const unsaved = createUnsaved({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k), keys: () => [...m.keys()] }, { tab: "t1", locks: null });
  let logins = 0, last = null;
  const store = createStore(serverDriver(server, { unsaved }), { key: (x) => x, retry: true,
    onLogin: () => { logins++; }, onStatus: (s) => { last = s; },
    /* The page's one-minute heartbeat must not keep the test alive. */
    timers: { now: () => Date.now(), setTimeout: (fn, ms) => setTimeout(fn, ms).unref(), clearTimeout } });
  await store.load(u.id);
  await store.save(u.id, { ...blankState(), xp: 10 }, { immediate: true });
  assert.equal((await app.store.state(u.id)).xp, 10);

  await app.store.updateSessions(() => ({}));
  await store.save(u.id, { ...blankState(), xp: 25 }, { immediate: true });
  assert.equal(logins, 1, "the page was not told that the login had ended");
  assert.equal(unsaved.load(u.id)?.state.xp, 25, "the answers were thrown away");
  assert.equal(last.unsaved, true);
});

test("/state answers 401 to nobody and 403 to somebody else", async () => {
  const a = await pupil("bjarni"), b = await pupil("cecilia");
  for (const method of ["GET", "PUT", "DELETE"]) {
    const as = async (cookie) => (await fetch(base + "/state/" + a.id, { method, headers: cookie ? { Cookie: cookie } : {},
      ...(method === "PUT" ? { body: JSON.stringify(blankState()) } : {}) })).status;
    assert.equal(await as(null), 401, method);
    assert.equal(await as(b.cookie), 403, method);
  }
});
