/* Many saves at once, on a real disk (#215).

   Two test runs saw `PUT /state` answer 500 with ENOENT from the rename in
   `writeAtomic` (server/store.mjs). These tests put the write path under the
   load a busy class gives it — several pupils, two devices each, saving and
   reloading at the same time, while other files (sessions, the audit trail)
   are written too — and check that no write fails, none is lost and every
   file on the disk is whole. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { createApp } from "../../server/server.mjs";
import { createStore, writeAtomic } from "../../server/store.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { STATE_VERSION } from "../../src/js/core/slices.js";
import { slow } from "../slow.js";

const PW = "lykilordid-mitt";

async function tempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-stress-"));
}

test("writeAtomic: 600 unqueued writes to the same and to different files, none fails, every file whole", async () => {
  const dir = await tempDir();
  try {
    const tmp = path.join(dir, "tmp");
    await fs.mkdir(tmp);
    await fs.mkdir(path.join(dir, "states"));
    const files = ["a", "b", "c", "d", "e", "f"].map((n) => path.join(dir, "states", n + ".json"));
    const big = "x".repeat(20000);  // large enough that writes overlap on the disk
    const jobs = [];
    for (let i = 0; i < 600; i++) {
      const f = files[i % files.length];
      jobs.push(writeAtomic(f, JSON.stringify({ i, f: path.basename(f), big }), tmp));
    }
    const res = await Promise.allSettled(jobs);
    const failed = res.filter((r) => r.status === "rejected").map((r) => String(r.reason));
    assert.deepEqual(failed, [], "a write failed");
    for (const f of files) {
      const v = JSON.parse(await fs.readFile(f, "utf8"));
      assert.equal(v.f, path.basename(f), "a file holds another file's data");
      assert.equal(v.big, big, "a file is cut short");
    }
    assert.deepEqual(await fs.readdir(tmp), [], "temporary files were left behind");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/** A device: its own cookie, the revision it last saw, the xp it believes in. */
function device(base) {
  let cookie = null;
  const call = async (method, p, body, headers = {}) => {
    const r = await fetch(base + p, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: r.status, data, headers: r.headers };
  };
  return call;
}

test("1,200 saves from 6 pupils on 2 devices each, with reloads: no 500, nothing lost, every file whole", slow(), async () => {
  const dir = await tempDir();
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  const lines = [];
  const app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {},
    log: (evt, fields = {}) => lines.push({ evt, ...fields }) });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    const { salt, hash } = await hashPassword(PW);
    const pupils = [];
    await app.store.updateUsers((users) => {
      for (let k = 0; k < 6; k++) {
        const u = { id: newId(), username: "nemi" + k, name: "nemi" + k, role: "learner", status: "active",
          group: "default", salt, hash, created: new Date().toISOString(), share: { board: false, minutes: false },
          consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
        users.push(u); pupils.push(u);
      }
      return users;
    });

    const PER_DEVICE = 100;  // 6 pupils × 2 devices × 100 = 1,200 writes that land
    const statuses = {};
    const count = (s) => { statuses[s] = (statuses[s] || 0) + 1; };
    /* What each pupil's state must hold at the end: every landed write adds 1. */
    const landed = new Map(pupils.map((u) => [u.id, 0]));

    const runDevice = async (u, d) => {
      const call = device(base);
      const login = await call("POST", "/auth/login", { username: u.username, password: PW });
      assert.equal(login.status, 200, "login");
      let rev = null, xp = 0, done = 0, n = 0;
      const reload = async () => {
        const r = await call("GET", "/state/" + u.id);
        count("GET " + r.status);
        if (r.status === 200) { rev = Number(r.headers.get("x-state-rev") ?? r.headers.get("etag")?.replace(/\D/g, "")); xp = r.data.xp || 0; }
        else { rev = null; xp = 0; }
      };
      await reload();
      while (done < PER_DEVICE) {
        n++;
        /* Now and then the page is reloaded (or a second tab opens). */
        if (n % 9 === d * 4) await reload();
        const headers = { "X-Write-Id": `w${d}x${n}x${u.id.slice(0, 8)}`.replace(/[^A-Za-z0-9_-]/g, "") };
        if (rev != null) headers["If-Match"] = `"${rev}"`; else headers["If-None-Match"] = "*";
        const r = await call("PUT", "/state/" + u.id, { v: STATE_VERSION, xp: xp + 1 }, headers);
        count("PUT " + r.status);
        if (r.status === 200) {
          done++; xp++;
          landed.set(u.id, landed.get(u.id) + 1);
          rev = Number(r.data?.rev ?? r.headers.get("x-state-rev"));
        } else if (r.status === 409) {
          /* The other device wrote first: take what is stored and go on. */
          rev = r.data.rev; xp = r.data.state?.xp || 0;
        } else {
          assert.fail(`PUT /state answered ${r.status}: ${JSON.stringify(r.data)}`);
        }
      }
    };

    /* Meanwhile, other files are written too. */
    let stop = false;
    const others = (async () => {
      let i = 0;
      while (!stop) {
        await app.store.appendAudit({ by: "stress", act: "tick", note: String(i++) });
        await new Promise((r) => setImmediate(r));
      }
      return i;
    })();

    await Promise.all(pupils.flatMap((u) => [runDevice(u, 0), runDevice(u, 1)]));
    stop = true;
    const audits = await others;

    const errors = lines.filter((l) => l.evt === "error" || l.status >= 500);
    assert.deepEqual(errors, [], "the server logged an error");
    assert.ok(!statuses["PUT 500"], "a save answered 500: " + JSON.stringify(statuses));
    const total = [...landed.values()].reduce((a, b) => a + b, 0);
    assert.equal(total, 6 * 2 * PER_DEVICE);

    /* Every file on the disk parses, and holds every landed write. A fresh
       store (a restarted server) reads the same. */
    const fresh = createStore(path.join(dir, "data"));
    for (const u of pupils) {
      const raw = JSON.parse(await fs.readFile(path.join(dir, "data", "states", u.id + ".json"), "utf8"));
      assert.equal(raw.state.xp, landed.get(u.id), `${u.username}: a landed write is missing on the disk`);
      assert.equal(raw.rev, landed.get(u.id), `${u.username}: the revision does not count the writes`);
      const rec = await fresh.stateRec(u.id);
      assert.equal(rec.state.xp, landed.get(u.id));
    }
    const audit = await fresh.audit();
    assert.equal(audit.filter((a) => a.act === "tick").at(-1)?.note, String(audits - 1), "the last audit line is lost");
    assert.ok(statuses["PUT 409"] > 0 && statuses["GET 200"] > 0, "the two devices never met: " + JSON.stringify(statuses));
    for (const n of ["users.json", "sessions.json", "audit.json"])
      JSON.parse(await fs.readFile(path.join(dir, "data", n), "utf8"));
    assert.deepEqual(await fs.readdir(path.join(dir, "data", "tmp")), [], "temporary files were left behind");
  } finally {
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ---------- the queues: one per file, and a restore alone ---------- */

test("a slow write to one file holds up that file only; settle() waits for them all", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    const done = [];
    /** @type {() => void} */
    let go = () => {};
    const hold = new Promise((r) => { go = () => r(undefined); });
    const slow1 = store.updateGroups(async (g) => { await hold; done.push("groups 1"); return { ...g, a: { name: "A" } }; });
    const slow2 = store.updateGroups((g) => { done.push("groups 2"); return { ...g, b: { name: "B" } }; });
    const settled = store.settle().then(() => done.push("settled"));
    await store.putState("nemi1", /** @type {any} */ ({ v: STATE_VERSION, xp: 1 }));
    await store.saveUsers(/** @type {any} */ ([{ id: "a", name: "Anna" }]));
    assert.deepEqual(done, [], "the save and the users did not wait for the groups");
    go();
    await Promise.all([slow1, slow2, settled]);
    assert.deepEqual(done, ["groups 1", "groups 2", "settled"], "one file's writes stay in order");
    assert.deepEqual(Object.keys(await store.groups()), ["a", "b"], "and neither is lost");
    /* A write that fails holds up nothing after it. */
    await assert.rejects(store.updateGroups(() => { throw new Error("bilað"); }), /bilað/);
    await store.updateGroups((g) => ({ ...g, c: { name: "C" } }));
    assert.deepEqual(Object.keys(await store.groups()), ["a", "b", "c"]);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("a restore waits for the writes before it, and the writes after it wait for the restore", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    const state = (xp) => /** @type {any} */ ({ v: STATE_VERSION, xp });
    await store.putState("nemi1", state(5));
    const backup = JSON.parse(JSON.stringify({ ...(await store.exportAll()), users: [{ id: "a", name: "Anna" }] }));
    await store.putState("nemi1", state(6));

    const order = [];
    /** @type {() => void} */
    let go = () => {};
    const hold = new Promise((r) => { go = () => r(undefined); });
    const before = store.updateGroups(async () => { await hold; order.push("before"); return { x: { name: "X" } }; });
    const restore = store.importAll(backup).then(() => order.push("restore"));
    /* Queued during the restore, on a file with nothing else waiting. Based on
       the revision the backup holds: it must meet the restored progress. */
    const after = store.putState("nemi1", state(7), { expectRev: 1 }).then((r) => { order.push("after"); return r; });
    const users = store.updateUsers((l) => [...l, /** @type {any} */ ({ id: "b", name: "Björn" })]);
    go();
    const [, , put] = await Promise.all([before, restore, after, users]);
    assert.deepEqual(order.slice(0, 1), ["before"]);
    assert.ok(order.indexOf("restore") >= 0 && order.length === 3);
    assert.deepEqual(put, { ok: true, rev: 2 }, "the save met the restored revision, not the one before it");
    assert.deepEqual((await store.users()).map((u) => u.id), ["a", "b"]);
    assert.deepEqual(await store.groups(), {}, "the write before the restore was replaced by it");
    const fresh = createStore(root);
    assert.equal((await fresh.state("nemi1"))?.xp, 7);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

/* ---------- users and sessions: read without a copy ---------- */

test("users() and sessions() hand out one frozen copy; an update gets its own to edit", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    await store.saveUsers(/** @type {any} */ ([{ id: "a", name: "Anna", consent: { by: "self" } }]));
    await store.updateSessions((s) => ({ ...s, h: { userId: "a", exp: 1 } }));

    const users = await store.users();
    assert.equal(await store.users(), users, "a second read copies nothing");
    assert.throws(() => { users[0].name = "Bára"; }, TypeError);
    assert.throws(() => { /** @type {any} */ (users[0].consent).by = "x"; }, TypeError);
    assert.throws(() => { users.push(users[0]); }, TypeError);
    const sessions = await store.sessions();
    assert.equal(await store.sessions(), sessions);
    assert.throws(() => { delete sessions.h; }, TypeError);

    /* An update that gives up after editing has changed nothing. */
    await store.updateUsers((list) => { list[0].name = "Bára"; return null; });
    assert.equal((await store.users())[0].name, "Anna");
    /* One that goes through is seen by the next read, not by the list handed out before. */
    await store.updateUsers((list) => { list[0].name = "Bára"; return list; });
    assert.equal((await store.users())[0].name, "Bára");
    assert.equal(users[0].name, "Anna");

    /* A file another process wrote (admin.mjs) is read afresh, and frozen too. */
    await fs.writeFile(store.file.users, JSON.stringify([{ id: "b", name: "Björn Ari" }]));
    const again = await store.users();
    assert.equal(again[0].name, "Björn Ari");
    assert.throws(() => { again[0].name = "x"; }, TypeError);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("an older backup that holds uploaded definitions restores without them (#348)", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    await store.saveUsers(/** @type {any} */ ([{ id: "a", name: "Anna" }]));
    const old = { ...JSON.parse(JSON.stringify(await store.exportAll())),
      dataset: { 1: { def: "hús" } }, datasetStatus: { uploaded: true, count: 1 } };
    assert.deepEqual(await store.importAll(old), { users: 1, states: 0 });
    assert.equal((await store.users())[0].name, "Anna");
    assert.deepEqual((await fs.readdir(root)).filter((n) => /dataset/.test(n)), []);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

/* ---------- the cause: a data folder removed under a live server ---------- */

test("writeAtomic: a file or folder that vanishes before the rename is named as that, with the ENOENT kept", async () => {
  const gone = Object.assign(new Error("ENOENT: no such file or directory, rename 'a' -> 'b'"), { code: "ENOENT" });
  const io = {
    open: async () => ({ writeFile: async () => {}, sync: async () => {}, close: async () => {} }),
    rename: async () => { throw gone; },
    rm: async () => {},
  };
  const err = await writeAtomic("/x/states/a.json", "{}", "/x/tmp", /** @type {any} */ (io)).catch((e) => e);
  assert.equal(err.name, "DataFolderChanged");
  assert.equal(err.code, "ENOENT");
  assert.match(err.message, /ENOENT/);
  assert.match(err.message, /removed while the server was running/);
  assert.equal(err.cause, gone);
  assert.match(err.stack, /^DataFolderChanged: ENOENT/, "the logged stack names it");
  /* Any other failure is passed on as it was. */
  io.rename = async () => { throw Object.assign(new Error("EIO"), { code: "EIO" }); };
  const other = await writeAtomic("/x/states/a.json", "{}", "/x/tmp", /** @type {any} */ (io)).catch((e) => e);
  assert.equal(other.name, "Error");
});

test("app.settle(): waits for a save still being handled after its connection was dropped", async () => {
  const dir = await tempDir();
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  const app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {}, log: () => {} });
  await app.store.init();
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username: "nemi", name: "nemi", role: "learner", status: "active", group: "default",
    salt, hash, share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + app.server.address().port;
  /* The save is held at the store until the test lets it go. */
  let release, reached;
  const gate = new Promise((r) => { release = r; });
  const atStore = new Promise((r) => { reached = r; });
  const put = app.store.putState;
  app.store.putState = async (...a) => { reached(); await gate; return put.apply(app.store, a); };
  try {
    const call = device(base);
    assert.equal((await call("POST", "/auth/login", { username: "nemi", password: PW })).status, 200);
    const saving = call("PUT", "/state/" + u.id, { v: STATE_VERSION, xp: 7 }).catch(() => "dropped");
    await atStore;
    /* What tools/server-test.mjs does to take the server down. */
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    assert.equal(await saving, "dropped");
    let settled = false;
    const s = app.settle().then(() => { settled = true; });
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(settled, false, "settle() did not wait for the save in hand");
    release();
    await s;
    assert.deepEqual(await app.settle(), [], "nothing is still in hand");
    const raw = JSON.parse(await fs.readFile(path.join(dir, "data", "states", u.id + ".json"), "utf8"));
    assert.equal(raw.state.xp, 7, "the save in hand was written before settle() returned");
  } finally {
    release();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("app.settle(): a request that never ends is waited for no longer than asked, and named", async () => {
  const dir = await tempDir();
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  const app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {}, log: () => {} });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const users = app.store.users;
  app.store.users = () => new Promise(() => {});  // a request that hangs in the store
  try {
    const call = device("http://127.0.0.1:" + app.server.address().port);
    call("POST", "/auth/login", { username: "x", password: PW }).catch(() => {});
    await new Promise((r) => setTimeout(r, 200));
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    const t0 = Date.now();
    assert.deepEqual(await app.settle({ within: 300 }), ["POST /auth/login"]);
    assert.ok(Date.now() - t0 < 3000, "settle() waited too long");
  } finally {
    app.store.users = users;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("a save whose connection drops before its body is read does not stay in hand for ever", async () => {
  const dir = await tempDir();
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  const app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {}, log: () => {} });
  await app.store.init();
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username: "nemi", name: "nemi", role: "learner", status: "active", group: "default",
    salt, hash, share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const port = app.server.address().port;
  let cookie = "";
  {
    const r = await fetch("http://127.0.0.1:" + port + "/auth/login", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "nemi", password: PW }) });
    cookie = r.headers.get("set-cookie").split(";")[0];
  }
  /* The handler is held while it looks up who is asking (before it reads
     the body); meanwhile the connection drops, as in an outage. */
  let release, reached;
  const gate = new Promise((r) => { release = r; });
  const atUsers = new Promise((r) => { reached = r; });
  const users = app.store.users;
  app.store.users = async () => { reached(); await gate; return users(); };
  try {
    const s = net.connect(port, "127.0.0.1");
    await new Promise((r) => s.on("connect", r));
    const body = JSON.stringify({ v: STATE_VERSION, xp: 3 });
    s.write(`PUT /state/${u.id} HTTP/1.1\r\nHost: x\r\nCookie: ${cookie}\r\nContent-Type: application/json\r\n` +
      `Content-Length: ${body.length}\r\n\r\n${body}`);
    await atUsers;
    s.destroy();
    await new Promise((r) => setTimeout(r, 100));
    release();
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    assert.deepEqual(await app.settle({ within: 2000 }), [], "the dropped save is still in hand");
  } finally {
    release();
    app.store.users = users;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/** A server with one pupil, logged in; `log` collects the log lines. */
async function onePupil() {
  const dir = await tempDir();
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  const lines = [];
  const app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {},
    log: (evt, fields = {}) => lines.push({ evt, ...fields }) });
  await app.store.init();
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username: "nemi", name: "nemi", role: "learner", status: "active", group: "default",
    salt, hash, share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const port = app.server.address().port;
  const r = await fetch("http://127.0.0.1:" + port + "/auth/login", { method: "POST",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "nemi", password: PW }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  return { dir, app, u, port, cookie, lines };
}

test("a save whose connection drops in the middle of its body: a quiet 400, not a logged 500", async () => {
  const { dir, app, u, port, cookie, lines } = await onePupil();
  try {
    const s = net.connect(port, "127.0.0.1");
    await new Promise((r) => s.on("connect", r));
    s.write(`PUT /state/${u.id} HTTP/1.1\r\nHost: x\r\nCookie: ${cookie}\r\nContent-Type: application/json\r\n` +
      `Content-Length: 1000\r\n\r\n{"v":`);
    await new Promise((r) => setTimeout(r, 300));  // the handler is reading the body
    s.destroy();
    await new Promise((r) => setTimeout(r, 200));
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    assert.deepEqual(await app.settle({ within: 2000 }), []);
    assert.deepEqual(lines.filter((l) => l.evt === "error" || l.status >= 500), [], "a dropped upload was logged as a server error");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("one unreadable progress file stops that pupil only, is never written over, and works again once mended", async () => {
  const { dir, app, u, port, cookie, lines } = await onePupil();
  const file = path.join(dir, "data", "states", u.id + ".json");
  const at = "http://127.0.0.1:" + port;
  const get = (p) => fetch(at + p, { headers: { Cookie: cookie } });
  const save = () => fetch(at + "/state/" + u.id, { method: "PUT", headers: { Cookie: cookie, "If-None-Match": "*" },
    body: JSON.stringify({ v: STATE_VERSION, xp: 1 }) });
  try {
    await app.store.putState(u.id, /** @type {any} */ ({ v: STATE_VERSION, xp: 70 }));
    await app.store.putState("annar", /** @type {any} */ ({ v: STATE_VERSION, xp: 5 }));
    const whole = await fs.readFile(file, "utf8");
    const cut = whole.slice(0, 20);
    await fs.writeFile(file, cut);
    app.store.forget();   // as after a restart

    /* Everybody else is as before, and pages about the whole class still open. */
    assert.equal((await app.store.state("annar"))?.xp, 5);
    assert.deepEqual((await app.store.allStates()).map((x) => x.id), ["annar"]);
    assert.equal((await get("/badges/stats")).status, 200);
    /* The pupil's own page is told it failed, not that there is no progress:
       it would start afresh. And nothing is written over the file. */
    assert.equal((await get("/state/" + u.id)).status, 500);
    assert.equal((await get("/account/export")).status, 500);
    assert.equal((await save()).status, 500);
    assert.equal(await fs.readFile(file, "utf8"), cut);
    assert.equal(app.store.damaged(), 1);
    assert.doesNotMatch(JSON.stringify(lines), new RegExp(u.id), "the log names the pupil");
    /* A backup without them would lose them at a restore: refused, as before. */
    await assert.rejects(app.store.exportAll(), /ólæsileg/);

    /* Put right by hand: read again, without a restart. */
    await fs.writeFile(file, whole);
    assert.equal((await (await get("/state/" + u.id)).json()).xp, 70);
    assert.equal(app.store.damaged(), 0);
    assert.equal(Object.keys((await app.store.exportAll()).states).length, 2);
  } finally {
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("an unreadable progress file goes with a reset and with the account", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    const file = (id) => path.join(root, "states", id + ".json");
    await fs.writeFile(file("a"), "{");
    await fs.writeFile(file("b"), "{");
    await store.deleteState("a", { reset: true });
    await store.eraseUser("b");
    assert.deepEqual(await fs.readdir(path.join(root, "states")), []);
    assert.equal(store.damaged(), 0);
    assert.equal((await store.putState("a", /** @type {any} */ ({ v: STATE_VERSION, xp: 1 }))).ok, true);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("a states folder that cannot be read is an error, not a school without progress, and is tried again", async () => {
  const root = await tempDir();
  try {
    const store = createStore(root);
    await store.init();
    await store.putState("a", /** @type {any} */ ({ v: STATE_VERSION, xp: 9 }));
    store.forget();
    const states = path.join(root, "states");
    await fs.rename(states, states + "-x");
    await fs.writeFile(states, "ekki mappa");
    await assert.rejects(store.stateRec("a"), /ENOTDIR/);
    await fs.rm(states);
    await fs.rename(states + "-x", states);
    assert.equal((await store.state("a"))?.xp, 9);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("app.settle(): a store write that never finishes is waited for no longer than asked, and named", async () => {
  const { dir, app } = await onePupil();
  try {
    app.store.updatePolicies(() => new Promise(() => {}));  // holds the write queue for ever
    await new Promise((r) => { app.server.close(r); app.server.closeAllConnections(); });
    const t0 = Date.now();
    assert.deepEqual(await app.settle({ within: 300 }), ["store queue"]);
    assert.ok(Date.now() - t0 < 3000, "settle() waited too long");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
