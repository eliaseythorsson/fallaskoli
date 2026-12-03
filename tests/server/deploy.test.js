/* Deploys the pupil does not notice (#157).
 *
 * Every deploy restarts the one server: for 10–30 s nothing answers. These
 * tests hold the four promises made about that:
 *
 *   1. nothing unsaved is lost — the server going away mid-session, and the
 *      tab being closed while it is away (storage/index.js, core/server.js,
 *      storage/unsaved.js);
 *   2. nothing is shown unless the outage lasts about a minute (ui/saving.js);
 *   3. a new build is taken at a safe moment and never mid-question
 *      (core/safemoment.js, ui/pwa.js `createUpdater`);
 *   4. an old page never overwrites a newer state, and the server refuses it
 *      too (PUT /state answers 426) — without breaking the merges between
 *      two devices on the same build, or a device that was offline.
 *
 * tools/server-test.mjs does the same with a real server stopped and started
 * under real Chrome. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { createLog } from "../../server/log.mjs";
import { createServer, serverDriver, recoverUnsaved, recoverAll, ownWrite, asksFor, liftLocalState, COUNTED, FOLLOWS, KEEPALIVE_MAX } from "../../src/js/core/server.js";
import { SLICES } from "../../src/js/core/slices.js";
import { createStore } from "../../src/js/storage/index.js";
import { createUnsaved, unsavedKey, EXPIRE_MS } from "../../src/js/storage/unsaved.js";
import { createQuietLine, QUIET_AFTER } from "../../src/js/ui/saving.js";
import { safeMoment } from "../../src/js/core/safemoment.js";
import { createUpdater, retryUntilBack } from "../../src/js/ui/pwa.js";
import { STATE_VERSION } from "../../src/js/core/slices.js";
import { migrate } from "../../src/js/core/state.js";
import { fullProgress } from "../fixtures/full-progress.js";

const copy = (x) => JSON.parse(JSON.stringify(x));
const flushMicrotasks = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/* ---------- a clock the tests turn by hand ---------- */

function manualClock() {
  let t = 0, seq = 0;
  const q = new Map();
  return {
    now: () => t,
    setTimeout: (fn, ms) => { const id = ++seq; q.set(id, { at: t + ms, fn }); return id; },
    clearTimeout: (id) => { q.delete(id); },
    setInterval: (fn, ms) => { const id = ++seq; q.set(id, { at: t + ms, fn, every: ms }); return id; },
    clearInterval: (id) => { q.delete(id); },
    /** Move the clock on, running what falls due, in order, with the
        promises they start settled in between. */
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        await flushMicrotasks();
        const due = [...q.entries()].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, x] = due;
        t = Math.max(t, x.at);
        if (x.every) x.at += x.every; else q.delete(id);
        x.fn();
      }
      t = end;
      await flushMicrotasks();
    },
  };
}

/* ---------- a server in memory that can be switched off ---------- */

/** What core/server.js `createServer` offers the driver, with revisions,
    the 409 of a stale write and the 426 of an older state format — and a
    switch that makes every request fail the way a fetch to a restarting
    server does (a TypeError with no status). */
function fakeServer(initial, { format = STATE_VERSION, reset = null } = {}) {
  /* `initial` null: nothing stored — after a reset at revision `reset`, if given. */
  let state = copy(initial), rev = initial ? 1 : reset ?? 0, w = [];
  const puts = [];
  const self = {
    down: false,
    /* The write is stored, but its answer never reaches the page. */
    loseAnswer: false,
    /* Answer every write with this status instead (401, 404, 413 …). */
    status: null,
    get writes() { return w; },
    get held() { return state; },
    get rev() { return rev; },
    puts,
    elsewhere(next) { state = copy(next); rev++; w = [...w, { id: "-", rev }].slice(-1000); },
    /* Only the revisions asked about are named, as the server does. */
    async getStateRec(id, ask = []) {
      if (self.down) throw new TypeError("fetch failed");
      if (!state) return reset == null ? null : { state: null, rev: null, reset, writes: w.filter((x) => ask.includes(x.rev)) };
      return { state: copy(state), rev, format: state.v, writes: w.filter((x) => ask.includes(x.rev)), ...(reset == null ? {} : { reset }) };
    },
    async putState(id, next, ifMatch, wid = null) {
      if (self.down) throw new TypeError("fetch failed");
      puts.push({ ifMatch, v: next.v, wid });
      if (self.status) throw Object.assign(new Error(String(self.status)), { status: self.status, data: { error: "x" } });
      if (state && (next.v ?? 0) < (state.v ?? 0))
        throw Object.assign(new Error("426"), { status: 426, data: { stateVersion: state.v } });
      if (!state && typeof ifMatch === "number")
        throw Object.assign(new Error("409"), { status: 409, data: { rev, reset } });
      if (ifMatch === "*" && !state) ifMatch = rev;
      if (ifMatch != null && ifMatch !== rev)
        throw Object.assign(new Error("409"), { status: 409, data: { state: copy(state), rev },
          writes: w.filter((x) => ifMatch != null && x.rev === ifMatch + 1) });
      state = copy({ ...next, v: Math.max(next.v ?? 0, format) }); rev++;
      w = [...w, { id: wid || "-", rev }].slice(-1000);
      if (self.loseAnswer) throw new TypeError("network changed");
      return { ok: true, rev };
    },
  };
  return self;
}

/** localStorage, in memory. */
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    keys: () => [...m.keys()],
  };
}

const start = () => { const S = migrate(fullProgress()); S.xp = 100; return S; };

/** Web Locks, in memory: what `navigator.locks` does for the tabs of one
    browser. A tab is open while it holds its lock (`open`). */
function fakeLocks() {
  const held = new Set();
  const locks = {
    held,
    request(name, opts, cb) {
      if (typeof opts === "function") { cb = opts; opts = {}; }
      if (held.has(name)) return Promise.resolve(opts.ifAvailable ? cb(null) : undefined);
      held.add(name);
      return Promise.resolve(cb({ name })).finally(() => held.delete(name));
    },
    async query() { return { held: [...held].map((name) => ({ name })) }; },
    /** A tab that is open, as `claimTab` leaves it. */
    open(tab) { held.add("fallaskoli.tab." + tab); },
    close(tab) { held.delete("fallaskoli.tab." + tab); },
  };
  return locks;
}

/** A page opened again, as app.js `init` does it: claim and take the
    copies, ask the server about each one's revision, merge, adopt, and move
    the result into the new page's own copy at once. */
let pageNo = 0;
async function reopen(storage, server, { locks = fakeLocks(), tab = "page" + ++pageNo } = {}) {
  locks.open(tab);
  const u = createUnsaved(storage, { tab, locks });
  const copies = await u.take("u1");
  const rec = await server.getStateRec("u1", asksFor(copies));
  const r = recoverAll(copies, rec ? rec.state : null, rec ? rec.rev : null,
    { writes: rec ? rec.writes : [], reset: rec ? rec.reset : null });
  u.adopt(r.used);
  const d = serverDriver(server, { unsaved: u, normalize: migrate });
  if (rec) d.prime(rec.state, rec.rev, rec.reset);
  /* Writes of the copies the server has not yet moved past: they may still land. */
  d.carry(r.open);
  if (copies.length) d.keep("u1", migrate(r.state));
  return { u, d, copies, ...r };
}
const anyCopy = (storage) => storage.keys().filter((k) => k.startsWith("fallaskoli.unsaved.u1."));

/* One answer: ten XP and one more answer counted, the way the program's
   counters move. */
function answer(S) { S.xp += 10; S.totalAnswers = (S.totalAnswers || 0) + 1; return S; }

/* ==================== 1 and 2: the server goes away ==================== */

test("a deploy mid-session: the server goes away and comes back, and no answer is lost", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const driver = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  const statuses = [];
  const store = createStore(driver, { key: (id) => id, retry: true, timers: clock,
    onStatus: (s) => statuses.push(s) });
  const S = await driver.get("u1");
  const answers0 = S.totalAnswers || 0;

  answer(S); await store.save("u1", S, { immediate: true });
  assert.equal(server.held.xp, 110);

  /* The deploy: nothing answers. Three more answers. */
  server.down = true;
  for (let i = 0; i < 3; i++) { answer(S); store.save("u1", S); await clock.advance(5000); }
  assert.equal(server.held.xp, 110, "the server was down; nothing could have reached it");
  assert.ok(statuses.at(-1).unsaved, "the store did not notice that the save failed");
  assert.ok(anyCopy(storage).length, "the unsaved answers are not kept on the device");

  /* Back after 25 s. The store tries again by itself (no answer needed). */
  await clock.advance(10000);
  server.down = false;
  await clock.advance(31000);
  assert.equal(server.held.xp, 140, "an answer given during the outage was lost");
  assert.equal(server.held.totalAnswers, answers0 + 4);
  assert.equal(statuses.at(-1).unsaved, false);
  assert.equal(anyCopy(storage).length, 0, "the confirmed copy was not cleared");

  /* The retries back off: a down server is not asked every second. */
  const during = server.puts.length;
  assert.ok(during <= 4, `${during} writes reached the server in one outage of 25 s`);
});

test("the quiet line: nothing for a short outage, one line after about a minute, gone when saved", async () => {
  const clock = manualClock();
  const shown = [];
  const line = createQuietLine({ timers: clock, show: () => shown.push("on"), hide: () => shown.push("off") });
  assert.equal(QUIET_AFTER, 60000);

  /* 30 s outage: nothing at all. */
  line({ unsaved: true, since: clock.now() });
  await clock.advance(30000);
  line({ unsaved: false, since: null });
  await clock.advance(60000);
  assert.deepEqual(shown.filter((x) => x === "on"), [], "a short outage showed something");

  /* 70 s outage: the line after 60 s, and away when a write succeeds. */
  line({ unsaved: true, since: clock.now() });
  await clock.advance(59000);
  assert.ok(!shown.includes("on"));
  line({ unsaved: true, since: clock.now() - 59000 });     // another failure: the clock is not reset
  await clock.advance(2000);
  assert.ok(shown.includes("on"), "after a minute the pupil was not told the answers are kept");
  line({ unsaved: false, since: null });
  assert.equal(shown.at(-1), "off");
});

test("the quiet line's words: for a teenager, in Icelandic, saying the answers are safe", async () => {
  const { QUIET_TEXT } = await import("../../src/js/ui/saving.js");
  assert.match(QUIET_TEXT, /geymd/);
  assert.match(QUIET_TEXT, /vistuð|vistast/);
  assert.ok(QUIET_TEXT.length < 120, "one quiet line, not a paragraph");
});

test("the tab is closed during the outage and opened after it: the answers are kept", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  answer(S); await s1.save("u1", S, { immediate: true });

  server.down = true;
  answer(S); answer(S); s1.save("u1", S);
  /* The tab goes away before even the debounce ran: `pagehide`. */
  s1.stash();
  /* …and the page is gone: no timers of it run again. */

  /* While it was closed, the pupil practised on the laptop (same build). */
  server.down = false;
  const laptop = copy(server.held); laptop.xp += 50; laptop.totalAnswers += 5;
  server.elsewhere(laptop);

  /* The tab is opened again. */
  assert.equal(anyCopy(storage).length, 1, "nothing was kept on the device");
  const { d: d2, state } = await reopen(storage, server);
  assert.equal(state.xp, 110 + 20 + 50, "the two answers of the closed tab, or the laptop's, are gone");
  assert.equal(state.totalAnswers, laptop.totalAnswers + 2, "counted twice or lost");

  const s2 = createStore(d2, { key: (id) => id, retry: true, timers: clock });
  await s2.save("u1", migrate(state), { immediate: true });
  assert.equal(server.held.xp, 180);
  assert.equal(anyCopy(storage).length, 0, "the copy stayed after the server confirmed it");
});

test("a write that landed but whose answer was lost is not counted twice", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const d = serverDriver(server);
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  /* The answer to this write is lost on the way back… */
  server.loseAnswer = true;
  answer(S); await store.save("u1", S, { immediate: true });
  assert.equal(server.held.xp, 110, "the write did land");
  server.loseAnswer = false;
  /* …so the page tries again from the old revision: 409, and the merge must
     know that the server already has its first answer. */
  answer(S); store.save("u1", S);
  await clock.advance(5000);
  assert.equal(server.held.xp, 120, "the first answer was added a second time");
  assert.equal(server.held.totalAnswers, start().totalAnswers + 2);
});

test("the tab closed while its last write was on the way: the copy is not merged in twice", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  answer(S); s1.save("u1", S);
  /* pagehide: the copy is kept, then the write goes (keepalive) and lands —
     but the page is gone before the answer comes back. */
  server.loseAnswer = true;
  s1.stash(); await s1.flush();
  assert.equal(server.held.xp, 110);
  /* The laptop writes after it. */
  server.loseAnswer = false;
  const laptop = copy(server.held); laptop.xp += 50; server.elsewhere(laptop);

  const { state } = await reopen(storage, server);
  assert.equal(state.xp, 160, "the closed tab's answer was counted twice (or the laptop's lost)");
});

test("an unsaved copy whose server has not moved is taken as it is", () => {
  const remote = start();
  const local = answer(copy(remote));
  assert.equal(recoverUnsaved({ state: local, base: remote, rev: 7 }, remote, 7).state.xp, 110);
  /* Kept without its base (a full device): each number the larger of the two. */
  assert.equal(recoverUnsaved({ state: local, base: null, rev: 7 }, remote, 7).state.xp, 110);
});

test("the unsaved copy is per account, and logging out removes it", () => {
  const storage = memoryStorage();
  const u = createUnsaved(storage);
  u.keep("a", { state: { xp: 1 }, base: null, rev: 1 });
  u.keep("b", { state: { xp: 2 }, base: null, rev: 1 });
  assert.equal(u.load("a").state.xp, 1);
  assert.equal(u.load("b").state.xp, 2);
  u.clear("a");
  assert.equal(u.load("a"), null);
  assert.equal(u.load("b").state.xp, 2);
});

test("a full device: the copy is kept without its base rather than not at all", () => {
  const storage = memoryStorage();
  const tight = { ...storage, setItem: (k, v) => { if (String(v).length > 200) throw new Error("QuotaExceededError"); storage.setItem(k, v); } };
  const u = createUnsaved(tight);
  u.keep("a", { state: { xp: 1 }, base: { xp: 0, pad: "x".repeat(300) }, rev: 3 });
  const kept = u.load("a");
  assert.equal(kept.state.xp, 1);
  assert.equal(kept.base, null);
});

/* ==================== 4: the version rule, on the page ==================== */

/** A page one STATE_VERSION older than this one: its migrate does not know
    the newest slice (here the word cards) and saves the older number. */
const oldMigrate = (s) => { const c = migrate(s); delete c.wordCards; c.v = STATE_VERSION - 1; return c; };

test("a page older than the stored state does not write, and asks for the new version", async () => {
  const clock = manualClock();
  const stored = start();                         // newest format, with word cards
  assert.ok(Object.keys(stored.wordCards).length, "the fixture has word cards");
  const server = fakeServer(stored);
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage), normalize: oldMigrate,
    version: STATE_VERSION - 1 });
  let newer = 0;
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock, onNewer: () => newer++ });
  const raw = await d.get("u1");
  assert.equal(d.newer, true, "the driver did not see that the stored state is newer");

  /* What the old page has in memory: its own migrate of it, without the cards. */
  const S = oldMigrate(raw);
  answer(S); await store.save("u1", S, { immediate: true });
  assert.equal(server.puts.length, 0, "an old page wrote over a newer state");
  assert.equal(newer, 1, "the page was not told to fetch the new version");
  answer(S); await store.save("u1", S, { immediate: true });
  await clock.advance(120000);
  assert.equal(server.puts.length, 0, "a frozen store tried again");
  assert.equal(newer, 1, "asked for the new version more than once");

  /* The new page opens: it merges what the old page kept, and the word
     cards the old page never knew are still there. */
  assert.equal(anyCopy(storage).length, 1, "the old page's answers were not kept for the new page");
  const { d: d2, state } = await reopen(storage, server);
  assert.equal(d2.newer, false);
  assert.equal(state.xp, 120, "the old page's answers are lost");
  assert.deepEqual(state.wordCards, stored.wordCards, "the newer slice was lost on the way");
});

test("the server's 426 freezes an old page: no merge into the older format, no retry", async () => {
  const clock = manualClock();
  const server = fakeServer({ ...start(), v: STATE_VERSION - 1 });
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage), normalize: oldMigrate,
    version: STATE_VERSION - 1 });
  let newer = 0;
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock, onNewer: () => newer++ });
  const S = oldMigrate(await d.get("u1"));
  assert.equal(d.newer, false);
  /* A new page writes the newest format in the meantime. */
  server.elsewhere(answer(start()));
  answer(S);
  await store.save("u1", S, { immediate: true });
  /* The 409 brought back a newer state: the old page must not merge into it. */
  assert.equal(server.puts.length, 1);
  assert.equal(newer, 1);
  assert.equal(server.held.wordCards && Object.keys(server.held.wordCards).length > 0, true);
  await clock.advance(120000);
  assert.equal(server.puts.length, 1);

  /* And the server's own refusal, met head-on, is read the same way. */
  const server2 = fakeServer(start());
  const d3 = serverDriver(server2, { version: STATE_VERSION - 1 });
  d3.prime({ ...start(), v: STATE_VERSION - 1 }, server2.rev);
  assert.equal(await d3.set("u1", oldMigrate(start())), "newer");
});

test("two devices on the same build still merge, and a newer page may write over an older state", async () => {
  const server = fakeServer({ ...start(), v: STATE_VERSION - 1 });
  const d = serverDriver(server);
  const S = await d.get("u1");
  server.elsewhere({ ...answer(copy(server.held)) });
  answer(S);
  assert.equal(await d.set("u1", migrate(S)), true, "the newer page was refused");
  assert.equal(server.held.xp, 120, "the two devices' answers were not merged");
  assert.equal(server.held.v, STATE_VERSION);
});

test("a copy kept by a newer page is never written over or removed by an older one", async () => {
  const storage = memoryStorage();
  const u = createUnsaved(storage);
  u.keep("u1", { state: { ...answer(start()), v: STATE_VERSION + 1 }, base: null, rev: 1 });
  const server = fakeServer({ ...start(), v: STATE_VERSION });
  const d = serverDriver(server, { unsaved: u });
  const store = createStore(d, { key: (id) => id, retry: true, timers: manualClock() });
  const S = await d.get("u1");
  assert.equal(recoverUnsaved(u.load("u1"), S, server.rev).from, "newer");
  answer(S); await store.save("u1", S, { immediate: true });
  store.stash();
  assert.equal(u.load("u1").state.v, STATE_VERSION + 1, "the newer page's copy is gone");
});


/* ==================== review of #197 ==================== */

test("keepalive is used only under its limit in BYTES, and a refused keepalive is sent again without it", async () => {
  const calls = [];
  const fetchImpl = async (u, o) => {
    calls.push({ keepalive: !!o.keepalive, bytes: new TextEncoder().encode(o.body || "").length });
    if (o.keepalive && new TextEncoder().encode(o.body).length > 65536) throw new TypeError("Failed to fetch");
    return { status: 200, ok: true, headers: { get: (h) => (h === "x-state-rev" ? "2" : null) }, json: async () => ({ ok: true }) };
  };
  const c = createServer("", { fetchImpl });
  assert.ok(KEEPALIVE_MAX <= 48 * 1024, "the limit must leave room under Chrome's 64 KB");
  /* 30,000 characters, a third of them þ: 40 KB — under the limit. */
  await c.putState("u", { t: "aaþ".repeat(10000) }, 1);
  assert.equal(calls.at(-1).keepalive, true);
  /* 59,000 characters with þ: 78 KB in bytes — not sent with keepalive. */
  await c.putState("u", { t: "aaþ".repeat(19666) }, 1);
  assert.equal(calls.at(-1).keepalive, false, "a body over the limit in bytes went with keepalive");
  /* If the browser refuses a keepalive request anyway, the same write goes once more without it. */
  const tight = []; let first = true;
  const c2 = createServer("", { fetchImpl: async (u, o) => {
    tight.push(!!o.keepalive);
    if (o.keepalive && first) { first = false; throw new TypeError("Failed to fetch"); }
    return { status: 200, ok: true, headers: { get: () => "3" }, json: async () => ({ ok: true }) };
  } });
  assert.equal((await c2.putState("u", { xp: 1 }, 1)).ok, true);
  assert.deepEqual(tight, [true, false]);
});

test("a closed tab's copy, then eight and more writes on another device: not counted twice", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  answer(S); s1.save("u1", S);
  server.loseAnswer = true;
  s1.stash(); await s1.flush();
  server.loseAnswer = false;
  const d3 = serverDriver(server);
  const s3 = createStore(d3, { key: (id) => id, retry: true, timers: clock });
  const P = await d3.get("u1");
  for (let i = 0; i < 12; i++) { answer(P); await s3.save("u1", P, { immediate: true }); }
  const expected = server.held.xp;
  assert.equal((await reopen(storage, server)).state.xp, expected);
});

test("whether a write landed is read off the one revision it could land as", () => {
  const A = { ...start(), xp: 110 };
  /* Sent with If-Match 4: it can only have become revision 5. */
  assert.equal(ownWrite([{ wid: "minn0001", state: A }], [{ id: "annar001", rev: 5 }, { id: "minn0001", rev: 9 }], 4, 9), null,
    "revision 5 is somebody else's: the same id later cannot be this write");
  assert.equal(ownWrite([{ wid: "minn0001", state: A }], [{ id: "minn0001", rev: 5 }, { id: "-", rev: 6 }], 4, 6).state.xp, 110);
  assert.equal(ownWrite([{ wid: "minn0001", state: A }], [], 4, 4), null, "the server has not moved: nothing landed");
  /* The list no longer reaches back to revision 5: unknown. */
  assert.equal(ownWrite([{ wid: "minn0001", state: A }], [{ id: "-", rev: 300 }], 4, 300), "unknown");
});

test("when it cannot be known whether the copy's write landed: each number the larger, never dropped", () => {
  const remote = { ...start(), xp: 500, totalAnswers: 10 };
  const kept = { state: { ...start(), xp: 110, totalAnswers: 90 }, base: start(), rev: 4, wid: "minn0001" };
  const r = recoverUnsaved(kept, remote, 300, { writes: [] });
  assert.equal(r.state.xp, 500, "a write that may already be on the server was added again");
  assert.equal(r.state.totalAnswers, 90, "the copy's answers were dropped");
});

test("the server remembers every write for 30 days (at most 1,000) and names the one asked about", async () => {
  const { createStore: diskStore } = await import("../../server/store.mjs");
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-w-"));
  const st = diskStore(d); await st.init();
  let rev = 0;
  for (let i = 0; i < 1100; i++)
    rev = (await st.putState("u1", { v: 1, xp: i }, { expectRev: rev || null, writeId: i % 2 ? "skrif" + String(i).padStart(4, "0") : null })).rev;
  const rec = await st.stateRec("u1");
  assert.equal(rec.w.length, 1000);
  assert.equal(rec.w[0].rev, rev - 999, "a write without an id left a gap");
  assert.deepEqual(await st.writeAt("u1", [rev, rev - 1, 5]), { [rev]: "skrif1099", [rev - 1]: "-" },
    "a revision no longer remembered must be left out, not guessed");
  /* Older than 30 days: forgotten at the next write. */
  const old = { ...rec, w: rec.w.map((x) => ({ ...x, t: Date.now() - 31 * 86400000 })) };
  await fs.writeFile(path.join(d, "states", "u1.json"), JSON.stringify(old));
  st.forget();
  await st.putState("u1", { v: 1, xp: 0 }, { expectRev: rev, writeId: "nyjasta1" });
  assert.equal((await st.stateRec("u1")).w.length, 1);
  await fs.rm(d, { recursive: true, force: true });
});

test("no base: each counter the larger of the two, never one side's work dropped or doubled", () => {
  const remote = { ...start(), xp: 300, totalAnswers: 40 };
  const local = { ...start(), xp: 150, totalAnswers: 60 };
  const r = recoverUnsaved({ state: local, base: null, rev: 1 }, remote, 5).state;
  assert.equal(r.xp, 300, "the other device's XP was overwritten");
  assert.equal(r.totalAnswers, 60);
  /* A damaged base is no base. */
  const full = migrate(fullProgress());
  for (const base of [{ stats: "x", words: 7, v: STATE_VERSION }, [1, 2], "x", { v: "13" }]) {
    const out = recoverUnsaved({ state: full, base, rev: 3 }, full, 4, { writes: [] }).state;
    assert.equal(out.xp, full.xp, "a damaged base doubled the XP: " + JSON.stringify(base));
  }
  /* A damaged copy is no copy; damaged entries of `sent` are ignored. */
  assert.equal(recoverUnsaved({ state: [1, 2], base: null, rev: 1 }, full, 1).state.xp, full.xp);
  assert.equal(recoverUnsaved({ state: { xp: "abc" }, base: null, rev: 1 }, full, 1).state.xp, full.xp);
  const odd = recoverUnsaved({ state: full, base: full, wid: 5, sent: [null, { wid: "x", state: "y" }] }, full, 1,
    { writes: [{ id: "x", rev: 2 }] }).state;
  assert.equal(odd.xp, full.xp);
});

test("the copy expires after thirty days", async () => {
  const storage = memoryStorage();
  let now = 1_000_000_000_000;
  const u = createUnsaved(storage, { now: () => now, tab: "t1", locks: null });
  u.keep("a", { state: { ...start() }, base: null, rev: 1 });
  now += EXPIRE_MS - 1000;
  assert.equal((await createUnsaved(storage, { now: () => now, tab: "t2", locks: fakeLocks() }).take("a")).length, 1);
  now += 2000;
  assert.equal((await createUnsaved(storage, { now: () => now, tab: "t3", locks: fakeLocks() }).take("a")).length, 0);
  assert.equal(storage.keys().length, 0, "the expired copy is still on the device");
});

test("401: no retries under the wrong message — the page goes to the login, the copy is kept", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  let login = 0; const statuses = [];
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock, onLogin: () => login++,
    onStatus: (x) => statuses.push(x) });
  const S = await d.get("u1");
  server.status = 401;
  answer(S); await store.save("u1", S, { immediate: true });
  await clock.advance(300000);
  assert.equal(server.puts.length, 1, "a write without a login was tried again and again");
  assert.equal(login, 1);
  assert.equal(anyCopy(storage).length, 1, "the answers were not kept for after the login");
});

test("404/403: the account is gone — the copy goes and nothing is retried", async () => {
  for (const status of [403, 404]) {
    const clock = manualClock();
    const server = fakeServer(start());
    const storage = memoryStorage();
    const d = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
    const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
    const S = await d.get("u1");
    server.down = true; answer(S); await store.save("u1", S, { immediate: true });
    assert.equal(anyCopy(storage).length, 1);
    server.down = false; server.status = status;
    await clock.advance(300000);
    assert.equal(anyCopy(storage).length, 0, `${status}: the copy of an account that is gone stayed`);
    const n = server.puts.length;
    await clock.advance(300000);
    assert.equal(server.puts.length, n, `${status}: retried`);
  }
});

test("413: not retried for ever; the pupil is told plainly at once, and the answers stay on the device", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage), normalize: migrate });
  const statuses = [];
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock, onStatus: (x) => statuses.push(x) });
  const S = await d.get("u1");
  server.status = 413;
  answer(S); await store.save("u1", S, { immediate: true });
  await clock.advance(300000);
  assert.equal(server.puts.length, 1);
  assert.equal(statuses.at(-1).problem, "refused");
  assert.equal(anyCopy(storage).length, 1);
  const shown = [];
  const line = createQuietLine({ timers: clock, show: (t) => shown.push(t), hide: () => shown.push(null) });
  line(statuses.at(-1));
  assert.equal(shown.length, 1, "a save that will never work was not said at once");
  assert.notEqual(shown[0], undefined);
});

test("two tabs of one account: neither copy overwrites the other, and an open tab's copy is not taken", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const tabA = createUnsaved(storage, { tab: "aaaa" }), tabB = createUnsaved(storage, { tab: "bbbb" });
  const dA = serverDriver(server, { unsaved: tabA, normalize: migrate });
  const dB = serverDriver(server, { unsaved: tabB, normalize: migrate });
  const sA = createStore(dA, { key: (id) => id, retry: true, timers: clock });
  const sB = createStore(dB, { key: (id) => id, retry: true, timers: clock });
  const A = await dA.get("u1"), B = await dB.get("u1");
  server.down = true;
  answer(A); sA.save("u1", A); sA.stash();
  answer(answer(B)); sB.save("u1", B); sB.stash();
  assert.equal(anyCopy(storage).length, 2, "one tab's copy overwrote the other's");
  server.down = false;
  /* Tab A is still open (its lock is held): a third tab leaves A's copy
     alone, and takes B's in — moving it into its own copy. */
  const locks = fakeLocks();
  locks.open("aaaa");
  const third = await reopen(storage, server, { locks, tab: "cccc" });
  assert.equal(third.state.xp, 120, "only B's two answers belong to the new tab");
  assert.equal(third.used.length, 1);
  assert.deepEqual(anyCopy(storage).sort(), ["fallaskoli.unsaved.u1.aaaa", "fallaskoli.unsaved.u1.cccc"],
    "B's copy was not moved into the new tab's own");
  /* With every tab closed, the answers come in, each once. */
  locks.close("aaaa"); locks.close("cccc");
  const both = await reopen(storage, server, { locks });
  assert.equal(both.state.xp, 130);
  assert.equal(both.state.totalAnswers, start().totalAnswers + 3);
});

test("a server away during a deploy: the offline card tries again by itself for about a minute", async () => {
  const clock = manualClock();
  let tries = 0, back = 0, up = false;
  retryUntilBack({ probe: async () => { tries++; return up ? { server: true } : { server: false, offline: true }; },
    onBack: () => back++, timers: clock });
  await clock.advance(20000);
  assert.ok(tries >= 3, "it did not try again by itself: " + tries);
  assert.equal(back, 0);
  up = true;
  await clock.advance(40000);
  assert.equal(back, 1, "the server came back and the page did not notice");
  const n = tries;
  await clock.advance(600000);
  assert.equal(tries, n, "it went on asking after it was back");
});


/* ==================== second review of #197 ==================== */

test("two pages opened at once cannot both take in one closed tab's copy (probe C)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "dead", locks: null }), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  server.down = true; answer(S); answer(S); s1.save("u1", S); await clock.advance(700); s1.stash();
  server.down = false;
  const locks = fakeLocks();
  const pages = await Promise.all(["p1", "p2"].map((tab) => reopen(storage, server, { locks, tab })));
  for (const p of pages) {
    const st = createStore(p.d, { key: (id) => id, retry: true, timers: clock });
    const T = migrate(p.state); answer(T); await st.save("u1", T, { immediate: true });
  }
  assert.equal(server.held.xp, 100 + 20 + 20, "the closed tab's answers were counted by both pages");
});

test("a duplicated tab inherits the id in sessionStorage, finds it held, and takes a new one (probe B)", async () => {
  const { claimTab } = await import("../../src/js/storage/unsaved.js");
  const locks = fakeLocks();
  const session = memoryStorage();
  const first = await claimTab({ locks, session });
  const dup = await claimTab({ locks, session: { ...session, getItem: () => first, setItem: () => {} } });
  assert.notEqual(dup, first, "the duplicate took the original's id");
  assert.ok(locks.held.has("fallaskoli.tab." + first) && locks.held.has("fallaskoli.tab." + dup));
  /* A reload of the same tab (its lock released) keeps its id. */
  locks.held.delete("fallaskoli.tab." + first);
  assert.equal(await claimTab({ locks, session: { ...session, getItem: () => first, setItem: () => {} } }), first);

  /* And so the duplicate never takes the open original's copy. */
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage, { tab: first, locks }), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  server.down = true; answer(S); answer(S); s1.save("u1", S); await clock.advance(700);
  server.down = false;
  locks.open(first);
  const p = await reopen(storage, server, { locks, tab: dup });
  const st = createStore(p.d, { key: (id) => id, retry: true, timers: clock });
  const T = migrate(p.state); answer(T); await st.save("u1", T, { immediate: true });
  await clock.advance(60000);
  assert.equal(server.held.xp, 100 + 20 + 10, "the original's answers were counted twice");
});

test("an offline copy after 300 writes elsewhere keeps its answers (probe A)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d1 = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  server.down = true;
  for (let i = 0; i < 5; i++) { answer(S); s1.save("u1", S); await clock.advance(700); }
  s1.stash();
  server.down = false;
  const d3 = serverDriver(server); const s3 = createStore(d3, { key: (id) => id, retry: true, timers: clock });
  const P = await d3.get("u1");
  for (let i = 0; i < 300; i++) { answer(P); await s3.save("u1", P, { immediate: true }); }
  const expected = server.held.xp + 50;
  assert.equal((await reopen(storage, server)).state.xp, expected);
});

test("an open page offline through 300 writes elsewhere keeps its answers when it reconnects (probe A2)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const d1 = serverDriver(server);
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  server.down = true;
  for (let i = 0; i < 5; i++) { answer(S); s1.save("u1", S); await clock.advance(700); }
  server.down = false;
  const d3 = serverDriver(server); const P = await d3.get("u1");
  const s3 = createStore(d3, { key: (id) => id, timers: clock });
  for (let i = 0; i < 300; i++) { answer(P); await s3.save("u1", P, { immediate: true }); }
  const expected = server.held.xp + 50;
  await clock.advance(60000);
  assert.equal(server.held.xp, expected);
});

test("an open page whose write the server no longer remembers: each number the larger, never dropped", async () => {
  const server = fakeServer(start());
  const forgetful = { ...server,
    async getStateRec(id, ask) { return { ...(await server.getStateRec(id, ask)), writes: [] }; },
    async putState(id, next, ifMatch, wid) {
      try { return await server.putState(id, next, ifMatch, wid); }
      catch (e) { if (e.status === 409) e.writes = []; throw e; }
    } };
  const d = serverDriver(forgetful);
  const S = await d.get("u1");
  server.down = true;
  S.totalAnswers += 40; answer(S);
  assert.equal(await d.set("u1", S), false);
  server.down = false;
  server.elsewhere({ ...copy(server.held), xp: 900 });
  answer(S);
  assert.equal(await d.set("u1", S), true);
  assert.equal(server.held.xp, 900, "the other device's XP was lost");
  assert.equal(server.held.totalAnswers, S.totalAnswers, "this page's answers were dropped");
});

test("without Web Locks an open tab keeps its copy fresh, so it is not taken for a closed one (probe D)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const u1 = createUnsaved(storage, { tab: "old", now: clock.now, locks: null });
  const d1 = serverDriver(server, { unsaved: u1, normalize: migrate });
  const s1 = createStore(d1, { key: (id) => id, retry: true, timers: clock });
  const S = await d1.get("u1");
  server.down = true; answer(S); answer(S); s1.save("u1", S); await clock.advance(700);
  await clock.advance(11 * 60000);
  const u2 = createUnsaved(storage, { tab: "new", now: clock.now, locks: null });
  assert.equal((await u2.take("u1")).length, 0, "an open tab's copy was taken after ten quiet minutes");
  server.down = false;
  await clock.advance(60000);
  assert.equal(server.held.xp, 120);
});

/* ==================== 4: the version rule, on the server ==================== */

let dir, app, base, lines;
before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-deploy-"));
  const html = path.join(dir, "forrit.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>forritið</title>");
  lines = [];
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {},
    log: createLog({ write: (l) => lines.push(l) }) });
  await app.store.init();
  await app.warm();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.server.address().port;
});
after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

async function pupil(username) {
  const { hashPassword, newId } = await import("../../server/auth.mjs");
  const { salt, hash } = await hashPassword("lykilordid-mitt");
  const user = { id: newId(), username, name: username, role: "learner", status: "active", salt, hash,
    share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => { users.push(user); return users; });
  const r = await fetch(base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "lykilordid-mitt" }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  const call = (method, p, body, headers = {}) => fetch(base + p, { method,
    headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined });
  return { user, call };
}

test("the server says which state format it holds and which build it runs", async () => {
  const { user, call } = await pupil("snaeja");
  const put = await call("PUT", `/state/${user.id}`, start());
  assert.equal(put.status, 200);
  assert.equal(put.headers.get("x-state-version"), String(STATE_VERSION));
  const get = await call("GET", `/state/${user.id}`);
  assert.equal(get.status, 200);
  assert.equal(get.headers.get("x-state-version"), String(STATE_VERSION));
  const html = await fs.readFile(path.join(dir, "forrit.html"));
  const build = crypto.createHash("sha256").update(html).digest("hex").slice(0, 12);
  assert.equal(get.headers.get("x-build"), build, "X-Build is not the served program's hash");
});

test("PUT /state from an older page than the stored state is refused with 426, and nothing is stored", async () => {
  const { user, call } = await pupil("gamla");
  const put = await call("PUT", `/state/${user.id}`, start());
  const rev = Number(put.headers.get("x-state-rev"));
  const old = { ...answer(start()), v: STATE_VERSION - 1 };
  lines.length = 0;
  const r = await call("PUT", `/state/${user.id}`, old, { "If-Match": `"${rev}"` });
  assert.equal(r.status, 426);
  const body = await r.json();
  assert.equal(body.stateVersion, STATE_VERSION);
  assert.ok(!("state" in body), "a page from before #157 would merge a state it is sent with a 409-like body");
  assert.equal(r.headers.get("x-state-version"), String(STATE_VERSION));
  const held = await app.store.stateRec(user.id);
  assert.equal(held.rev, rev, "the refused write was stored");
  assert.equal(held.state.xp, 100);
  /* One line in the log, with the two versions and nothing about the pupil. */
  const refused = lines.map((l) => JSON.parse(l)).filter((l) => l.evt === "state-refused");
  assert.equal(refused.length, 1);
  assert.equal(refused[0].sent, STATE_VERSION - 1);
  assert.equal(refused[0].stored, STATE_VERSION);
  assert.ok(!lines.join("\n").includes(user.id) && !lines.join("\n").includes("gamla"), "the log names the pupil");
});

test("an old page may still write over a state as old as itself (offline, then synced)", async () => {
  const { user, call } = await pupil("hrafn");
  const old = { ...start(), v: STATE_VERSION - 1 };
  await app.store.putState(user.id, old);
  const rev = (await app.store.stateRec(user.id)).rev;
  const r = await call("PUT", `/state/${user.id}`, answer(copy(old)), { "If-Match": `"${rev}"` });
  assert.equal(r.status, 200);
  /* Stored now in this server's format: from here on that page is older. */
  assert.equal((await app.store.stateRec(user.id)).state.v, STATE_VERSION);
  const again = await call("PUT", `/state/${user.id}`, answer(copy(old)), { "If-Match": `"${rev + 1}"` });
  assert.equal(again.status, 426);
});

test("the version rule does not touch two devices on the same build: still 409 with the state", async () => {
  const { user, call } = await pupil("tvo");
  const put = await call("PUT", `/state/${user.id}`, start());
  const rev = Number(put.headers.get("x-state-rev"));
  await call("PUT", `/state/${user.id}`, answer(start()), { "If-Match": `"${rev}"` });
  const stale = await call("PUT", `/state/${user.id}`, answer(start()), { "If-Match": `"${rev}"` });
  assert.equal(stale.status, 409);
  assert.ok((await stale.json()).state, "the 409 lost its state: a device could not merge");
  /* A newer page over an older stored state: accepted. (A page newer than
     the server itself is not: 503, tested below.) */
  const held = await app.store.stateRec(user.id);
  await app.store.putState(user.id, { ...held.state, v: STATE_VERSION - 1 }, { expectRev: held.rev });
  const newer = await call("PUT", `/state/${user.id}`, { ...start(), v: STATE_VERSION });
  assert.equal(newer.status, 200);
});

test("the server names the write of the revision a page asks about — on GET, and on 409 the one after If-Match", async () => {
  const { user, call } = await pupil("audkenni");
  let rev = Number((await call("PUT", `/state/${user.id}`, start(), { "X-Write-Id": "skrif00001" })).headers.get("x-state-rev"));
  for (let i = 2; i <= 10; i++) {
    const r = await call("PUT", `/state/${user.id}`, start(), { "If-Match": `"${rev}"`, "X-Write-Id": "skrif" + String(i).padStart(5, "0") });
    rev = Number(r.headers.get("x-state-rev"));
  }
  const plain = await call("GET", `/state/${user.id}`);
  assert.equal(plain.headers.get("x-writes"), null, "nothing is sent that was not asked for");
  assert.equal(plain.headers.get("x-state-writes"), null, "the whole list is no longer sent");
  const get = await call("GET", `/state/${user.id}`, null, { "X-Ask-Writes": `${rev},${rev - 1}` });
  assert.equal(get.headers.get("x-writes"), `${rev - 1}=skrif00009,${rev}=skrif00010`);
  /* A stale write's 409 names the revision after its If-Match. */
  const stale = await call("PUT", `/state/${user.id}`, start(), { "If-Match": `"${rev - 1}"` });
  assert.equal(stale.status, 409);
  assert.equal(stale.headers.get("x-writes"), `${rev}=skrif00010`);
  /* What is not an id is not kept. */
  await call("PUT", `/state/${user.id}`, start(), { "If-Match": `"${rev}"`, "X-Write-Id": "<b>x</b>" });
  assert.equal((await call("GET", `/state/${user.id}`, null, { "X-Ask-Writes": String(rev + 1) })).headers.get("x-writes"),
    `${rev + 1}=-`);
});

test("a reset by an administrator stays reset: the revision goes on, an open page and a copy cannot bring it back", async () => {
  const { user, call } = await pupil("endurstillt");
  const admin = await pupil("umsjon157");
  await app.store.updateUsers((users) => { users.find((x) => x.id === admin.user.id).role = "admin"; return users; });
  let rev = Number((await call("PUT", `/state/${user.id}`, start())).headers.get("x-state-rev"));
  rev = Number((await call("PUT", `/state/${user.id}`, answer(start()), { "If-Match": `"${rev}"` })).headers.get("x-state-rev"));
  assert.equal((await admin.call("DELETE", `/state/${user.id}`)).status, 204);
  const gone = await call("GET", `/state/${user.id}`);
  assert.equal(gone.status, 404);
  assert.equal(gone.headers.get("x-state-reset"), String(rev + 1));
  /* The page that was open writes on from its revision: refused, nothing stored. */
  const stale = await call("PUT", `/state/${user.id}`, answer(answer(start())), { "If-Match": `"${rev}"` });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).reset, rev + 1);
  assert.equal(await app.store.state(user.id), null, "the open page brought the reset progress back");
  /* A fresh start (no If-Match) is a new progress, with revisions going on. */
  const fresh = await call("PUT", `/state/${user.id}`, start());
  assert.equal(fresh.status, 200);
  assert.equal(Number(fresh.headers.get("x-state-rev")), rev + 2);
  assert.equal((await call("GET", `/state/${user.id}`)).headers.get("x-state-reset"), String(rev + 1));
  /* Erasing the account leaves nothing at all. */
  await app.store.eraseUser(user.id);
  await assert.rejects(fs.access(path.join(dir, "data", "states", user.id + ".json")));
});

test("the page's side of a reset: the open page stops and drops its copy; an older copy is dropped on the next load", async () => {
  const clock = manualClock();
  const storage = memoryStorage();
  /* The open page meets the reset. */
  const resetServer = { async getStateRec() { return { state: start(), rev: 4, writes: [] }; },
    async putState() { throw Object.assign(new Error("409"), { status: 409, data: { rev: 5, reset: 5 } }); } };
  const d = serverDriver(resetServer, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  let reset = 0;
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock, onReset: () => reset++ });
  const S = await d.get("u1");
  store.stash();
  answer(S); await store.save("u1", S, { immediate: true });
  await clock.advance(300000);
  assert.equal(reset, 1);
  assert.equal(anyCopy(storage).length, 0, "the copy of a reset progress stayed");
  /* A copy counted from a revision, when the server has no state: dropped. */
  const kept = { state: answer(start()), base: start(), rev: 4, wid: "minn0001" };
  assert.equal(recoverUnsaved(kept, null, null).state, null, "a deleted progress came back from a copy");
  /* …and when the progress was reset after its revision and begun again. */
  assert.equal(recoverUnsaved(kept, { ...start(), xp: 30 }, 7, { reset: 5 }).state.xp, 30);
  /* A copy that never reached the server at all (no revision) is the pupil's first progress. */
  assert.equal(recoverUnsaved({ state: answer(start()), base: null, rev: null }, null, null).state.xp, 110);
});

test("a progress too large to store is refused with 413 and leaves one line in the log", async () => {
  const { user, call } = await pupil("storr");
  lines.length = 0;
  const r = await call("PUT", `/state/${user.id}`, { ...start(), pad: "x".repeat(2.2 * 1024 * 1024) });
  assert.equal(r.status, 413);
  const l = lines.map((x) => JSON.parse(x)).filter((x) => x.evt === "too-large");
  assert.equal(l.length, 1);
  assert.ok(!lines.join("").includes(user.id), "the log names the pupil");
});

/* ---------- the page reads it ---------- */

test("the page's client reads 426, and a server mid-restart is not a plain web host", async () => {
  const resp = (status, body, type = "application/json", headers = {}) => ({
    status, ok: status >= 200 && status < 300,
    headers: { get: (h) => ({ "content-type": type, ...headers })[h.toLowerCase()] ?? null },
    json: async () => body,
  });
  let next = null;
  const c = createServer("", { fetchImpl: async () => next });
  next = resp(426, { error: "x", stateVersion: 14 });
  await assert.rejects(c.putState("u", { v: 13 }, 3), (e) => e.status === 426);
  /* Fly's proxy answers a restarting machine with an error page: that is a
     server that is away, not "no server" (which would start a separate
     progress in this browser). */
  for (const status of [502, 503, 504]) {
    next = resp(status, null, "text/html");
    assert.deepEqual(await c.probe(), { server: false, offline: true }, `a ${status} was taken for a plain host`);
  }
  next = resp(404, null, "text/html");
  assert.deepEqual(await c.probe(), { server: false });
  /* The build the server names is passed on, so the page can look for it. */
  const seen = [];
  const c2 = createServer("", { fetchImpl: async () => resp(200, { v: 1 }, "application/json",
    { "x-state-rev": "4", "x-build": "abc123def456", "x-state-version": "13", "x-writes": "3=aaaaaaaa,4=-",
      "x-state-reset": "2" }),
    onBuild: (b) => seen.push(b) });
  const rec = await c2.getStateRec("u", [3, 4]);
  assert.equal(rec.rev, 4);
  assert.deepEqual(rec.writes, [{ rev: 3, id: "aaaaaaaa" }, { rev: 4, id: "-" }]);
  assert.equal(rec.reset, 2);
  assert.equal(rec.format, 13);
  assert.deepEqual(seen, ["abc123def456"]);
});

/* ==================== 3: a new build at a safe moment ==================== */

const calm = { busy: false, typing: false, modal: false, hidden: false, view: "practice", board: "picker" };

test("a safe moment: the picker, nothing open — never a question, a session, a duel or a text box", () => {
  assert.equal(safeMoment(calm), true);
  assert.equal(safeMoment({ ...calm, busy: true }), false, "during a question or a session");
  assert.equal(safeMoment({ ...calm, typing: true }), false, "an open text field");
  assert.equal(safeMoment({ ...calm, modal: true }), false, "a badge window");
  assert.equal(safeMoment({ ...calm, board: "summary" }), false, "the summary the pupil is reading");
  assert.equal(safeMoment({ ...calm, view: "lessons" }), false, "a Lesefni page");
  /* Out of sight, between sessions, is safe; out of sight mid-question is not. */
  assert.equal(safeMoment({ ...calm, board: "summary", hidden: true }), true);
  /* Out of sight on another tab is not safe: a teacher's half-filled form
     in Skólastofan, or Stillingar, would be lost. */
  assert.equal(safeMoment({ ...calm, view: "lessons", hidden: true }), false);
  assert.equal(safeMoment({ ...calm, view: "class", hidden: true }), false);
  assert.equal(safeMoment({ ...calm, view: "settings", hidden: true }), false);
  assert.equal(safeMoment({ ...calm, busy: true, hidden: true }), false);
  assert.equal(safeMoment({ ...calm, typing: true, hidden: true }), false);
});

/** A registration with a worker that can be made to wait, and a page around it. */
function fakeWorkers() {
  const posted = [];
  const listeners = {};
  const reg = {
    waiting: null, installing: null, updates: 0,
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    update: async () => { reg.updates++; },
  };
  const arrive = () => {
    reg.waiting = { postMessage: (m) => posted.push(m) };
    for (const fn of listeners.updatefound || []) fn();
  };
  return { reg, posted, arrive };
}

test("a waiting version is taken by itself at the first safe moment, never before", async () => {
  const clock = manualClock();
  const { reg, posted, arrive } = fakeWorkers();
  let safe = false, saved = 0, offered = 0;
  const u = createUpdater({ reg, safeNow: () => safe, timers: clock,
    beforeReload: async () => { saved++; }, reload: () => assert.fail("no reload with a worker"),
    offer: () => { offered++; } });
  arrive(); u.waiting();
  await clock.advance(30000);
  assert.equal(posted.length, 0, "the new version was taken mid-question");
  safe = true;
  await clock.advance(5000);
  assert.equal(saved, 1, "the last answer was not saved first");
  assert.deepEqual(posted, [{ type: "skip-waiting" }]);
  assert.equal(offered, 0, "the button was shown although the swap happened by itself");
});

test("a page without a safe moment for a long time gets the button as a fallback", async () => {
  const clock = manualClock();
  const { reg, posted, arrive } = fakeWorkers();
  let offered = 0;
  const u = createUpdater({ reg, safeNow: () => false, timers: clock, offer: () => { offered++; } });
  arrive(); u.waiting();
  await clock.advance(10 * 60000);
  assert.equal(offered, 0, "the button came too soon");
  await clock.advance(25 * 60000);
  assert.equal(offered, 1, "a page open for half an hour of questions was never offered the new version");
  assert.equal(posted.length, 0);
});

test("asked for the new version (the version rule): looks at once, swaps at a safe moment, never loops", async () => {
  const clock = manualClock();
  const { reg, posted, arrive } = fakeWorkers();
  const session = memoryStorage();
  let safe = false;
  const u = createUpdater({ reg, safeNow: () => safe, timers: clock, session });
  reg.update = async () => { reg.updates++; arrive(); u.waiting(); };
  u.upgrade();
  await clock.advance(1000);
  assert.equal(reg.updates, 1, "the page did not look for the new version");
  assert.equal(posted.length, 0, "swapped mid-question");
  safe = true;
  await clock.advance(3000);
  assert.deepEqual(posted, [{ type: "skip-waiting" }]);

  /* No newer version to be had (the server went back a version): the page
     does not reload over and over; it stays, and keeps its answers. */
  const w2 = fakeWorkers();
  let reloads = 0;
  const u2 = createUpdater({ reg: w2.reg, safeNow: () => true, timers: clock, session,
    reload: () => { reloads++; } });
  u2.upgrade();
  await clock.advance(10000);
  assert.equal(w2.posted.length + reloads, 0, "reloaded with no newer version to reload into");

  /* Without a worker at all: one plain reload, and not again soon after. */
  const plain = memoryStorage();
  let r3 = 0;
  createUpdater({ reg: null, safeNow: () => true, timers: clock, session: plain, reload: () => { r3++; } }).upgrade();
  await clock.advance(3000);
  assert.equal(r3, 1);
  createUpdater({ reg: null, safeNow: () => true, timers: clock, session: plain, reload: () => { r3++; } }).upgrade();
  await clock.advance(3000);
  assert.equal(r3, 1, "a second page load reloaded again at once: a loop");
});

test("a new build named by the server makes the page look for it at once", async () => {
  const clock = manualClock();
  const { reg } = fakeWorkers();
  const u = createUpdater({ reg, safeNow: () => false, timers: clock });
  u.build("aaa"); await clock.advance(10);
  assert.equal(reg.updates, 0, "the first build seen is the page's own");
  u.build("aaa"); await clock.advance(10);
  assert.equal(reg.updates, 0);
  u.build("bbb"); await clock.advance(10);
  assert.equal(reg.updates, 1, "a deploy was not looked for");
});

/* ==================== third review of #197 ====================
 * One rule underlies all of these: a stored copy's state, base and rev only
 * ever change together (core/server.js, docs/ARCHITECTURE.md). */

test("a 409, then the merged write fails (the deploy starts): the other device's work is not overwritten (P1)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  const lap = copy(server.held); lap.xp += 50; server.elsewhere(lap);
  const orig = server.putState; let n = 0;
  server.putState = async (...a) => { n++; if (n === 2) server.down = true; return orig(...a); };
  answer(S); store.save("u1", S, { immediate: true });
  await clock.advance(100);
  /* Kept on the device meanwhile: state, base and rev belong together. */
  const k = createUnsaved(storage, { tab: "t1", locks: null }).load("u1");
  server.down = false;
  const now = await server.getStateRec("u1", asksFor([k]));
  assert.equal(recoverUnsaved(k, now.state, now.rev, { writes: now.writes }).state.xp, 160, "the copy pairs the wrong base");
  server.down = false; server.putState = orig;
  await clock.advance(60000);
  assert.equal(server.held.xp, 100 + 50 + 10, "lost the laptop's or the page's work");
});

test("the page is closed while its merged write is on the way, and it did not land: merged right on reopen (P2)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  const lap = copy(server.held); lap.xp += 50; server.elsewhere(lap);
  const orig = server.putState; let n = 0;
  server.putState = async (...a) => {
    n++;
    if (n === 2) { store.stash(); throw new TypeError("aborted: page gone"); }
    return orig(...a);
  };
  answer(S); store.save("u1", S, { immediate: true });
  await clock.advance(100);
  server.putState = orig;
  const { state } = await reopen(storage, server, { tab: "new" });
  assert.equal(state.xp, 160, "reopened state lost work: " + state.xp);
});

test("the merged write lands but its answer is lost, then the page closes: not counted twice on reopen", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  answer(S);
  d.keep("u1", S);                                   // a copy holds it already (an earlier outage)
  const lap = copy(server.held); lap.xp += 50; server.elsewhere(lap);
  const orig = server.putState; let n = 0;
  /* The page dies while the merged write is on the way, without a pagehide:
     what is on the device is what was written before the send. */
  const left = memoryStorage();
  server.putState = async (...a) => {
    n++;
    if (n === 2) {
      server.loseAnswer = true;
      try { return await orig(...a); } finally {
        server.loseAnswer = false;
        for (const k of storage.keys()) left.setItem(k, storage.getItem(k));
      }
    }
    return orig(...a);
  };
  store.save("u1", S, { immediate: true });
  await clock.advance(100);
  server.putState = orig;
  assert.equal(server.held.xp, 160);
  const { state } = await reopen(left, server, { tab: "new2" });
  assert.equal(state.xp, 160, "the merged write was counted twice: " + state.xp);
});

test("all four tries answered 409: the copy still pairs this page's state with the base it is counted from", async () => {
  const server = fakeServer(start());
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  const S = await d.get("u1");
  const orig = server.putState;
  server.putState = async (...a) => { const x = copy(server.held); x.xp += 50; server.elsewhere(x); return orig(...a); };
  answer(S);
  assert.equal(await d.set("u1", S), false);
  server.putState = orig;
  d.keep("u1", S);
  const k = createUnsaved(storage, { tab: "t1", locks: null }).load("u1");
  const now = await server.getStateRec("u1", asksFor([k]));
  assert.equal(recoverUnsaved(k, now.state, now.rev, { writes: now.writes }).state.xp, server.held.xp + 10);
  assert.equal(await d.set("u1", S), true);
  assert.equal(server.held.xp, 100 + 4 * 50 + 10);
});

test("no base: only counters take the larger of the two; a lowered goal and a lowered level stay (P3)", () => {
  const remote = start(); remote.xp = 500;
  const local = copy(remote);
  local.goal = 5; local.settingsRev = (local.settingsRev || 0) + 1;
  local.difficulty.nafnord.d = 1;
  local.xp = 120;
  const r = recoverUnsaved({ state: local, base: null, rev: 1, wid: "x1234567" }, remote, 1, { writes: [] });
  assert.equal(r.state.goal, 5, "the lowered goal was raised again");
  assert.equal(r.state.difficulty.nafnord.d, 1, "the demoted level was raised again");
  assert.equal(r.state.xp, 500, "a counter fell");
});

test("a page open since before a reset, after a fresh start: its old progress is not merged in (P4)", async () => {
  const { user, call } = await pupil("p4reset");
  const admin = await pupil("p4admin");
  await app.store.updateUsers((users) => { users.find((x) => x.id === admin.user.id).role = "admin"; return users; });
  const old = start(); old.read = { ...old.read, extra_lesson: true };
  const rev = Number((await call("PUT", `/state/${user.id}`, old)).headers.get("x-state-rev"));
  assert.equal((await admin.call("DELETE", `/state/${user.id}`)).status, 204);
  const fresh = migrate({}); fresh.xp = 10;
  assert.equal((await call("PUT", `/state/${user.id}`, fresh)).status, 200);
  const stale = await call("PUT", `/state/${user.id}`, answer(copy(old)), { "If-Match": `"${rev}"` });
  assert.equal(stale.status, 409);
  const body = await stale.json();
  assert.equal(typeof body.reset, "number", "the stale page was asked to merge into the fresh start");
  assert.equal(body.state, undefined);
});

test("the reset record holds no activity history (P5)", async () => {
  const { user, call } = await pupil("p5reset");
  const admin = await pupil("p5admin");
  await app.store.updateUsers((users) => { users.find((x) => x.id === admin.user.id).role = "admin"; return users; });
  let rev = Number((await call("PUT", `/state/${user.id}`, start())).headers.get("x-state-rev"));
  for (let i = 0; i < 3; i++)
    rev = Number((await call("PUT", `/state/${user.id}`, answer(start()), { "If-Match": `"${rev}"`, "X-Write-Id": "abcdefgh" + i })).headers.get("x-state-rev"));
  await admin.call("DELETE", `/state/${user.id}`);
  const raw = JSON.parse(await fs.readFile(path.join(dir, "data", "states", user.id + ".json"), "utf8"));
  assert.deepEqual(raw.w || [], [], "kept after the reset: " + JSON.stringify(raw.w));
});

test("two pages on an account with no state yet: the second first write does not overwrite the first (P6)", async () => {
  const server = fakeServer(start());
  const a = serverDriver(server), b = serverDriver(server);
  a.prime(null, null); b.prime(null, null);
  const A = start(); A.xp = 30; const B = start(); B.xp = 20;
  assert.equal(await a.set("u1", A), true);
  assert.equal(await b.set("u1", B), true);
  assert.ok(server.held.xp >= 30, "the first page's work was overwritten: " + server.held.xp);
  /* On the server: a first write is sent with If-None-Match: *, and a second one is refused with the state. */
  const { user, call } = await pupil("p6first");
  const one = await call("PUT", `/state/${user.id}`, { ...start(), xp: 30 }, { "If-None-Match": "*" });
  assert.equal(one.status, 200);
  const two = await call("PUT", `/state/${user.id}`, { ...start(), xp: 20 }, { "If-None-Match": "*" });
  assert.equal(two.status, 409);
  assert.equal((await two.json()).state.xp, 30);
  assert.equal((await app.store.state(user.id)).xp, 30);
  /* …and the client sends it when the driver knows nothing is stored. */
  const seen = [];
  const c = createServer("", { fetchImpl: async (u, o) => { seen.push(o.headers); return { status: 200, ok: true,
    headers: { get: (h) => (h === "x-state-rev" ? "1" : null) }, json: async () => ({ ok: true }) }; } });
  await serverDriver(c).set("u1", start());
  assert.equal(seen[0]["If-None-Match"], "*");
  assert.equal(seen[0]["If-Match"], undefined);
});

test("a newer page's copy in this tab: the closed tab's copy taken in is dropped all the same (P7)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const newer = start(); newer.v = STATE_VERSION + 1;
  storage.setItem(unsavedKey("u1", "me"), JSON.stringify({ state: newer, base: start(), rev: 1, wid: "nnnnnnnn", at: Date.now() }));
  const dead = answer(answer(start()));
  storage.setItem(unsavedKey("u1", "dead"), JSON.stringify({ state: dead, base: start(), rev: 1, wid: "dddddddd", at: Date.now() }));
  const locks = fakeLocks();
  const p = await reopen(storage, server, { locks, tab: "me" });
  const st = createStore(p.d, { key: (id) => id, retry: true, timers: clock });
  await st.save("u1", migrate(p.state), { immediate: true });
  assert.equal(server.held.xp, 120);
  locks.close("me"); locks.held.delete("fallaskoli.tab.dead");
  const q = await reopen(storage, server, { locks, tab: "other" });
  assert.equal(q.state.xp, 120, "the closed tab's answers were counted twice");
  /* The newer page's copy is still on the device, for a page that can read it. */
  assert.ok(storage.keys().some((k) => JSON.parse(storage.getItem(k)).state.v === STATE_VERSION + 1),
    "the newer page's copy was lost");
});

/* ==================== fourth review of #197 ==================== */

test("answer, then reload within the save delay: the old page's write lands late and is not counted twice (L1)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const storage = memoryStorage();
  const locks = fakeLocks(); locks.open("t1");
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks }), normalize: migrate });
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  answer(S); store.save("u1", S);
  /* pagehide: the copy, then the keepalive write, which is slow. */
  const orig = server.putState; let held = null;
  server.putState = async (...a) => { held = a; return new Promise(() => {}); };
  store.stash(); store.flush();
  await flushMicrotasks();
  server.putState = orig;
  locks.close("t1");
  const p = await reopen(storage, server, { locks, tab: "t1" });
  assert.equal(p.state.xp, 110);
  await orig(...held);                       // the old page's write lands now
  const st = createStore(p.d, { key: (id) => id, retry: true, timers: clock });
  await st.save("u1", migrate(p.state), { immediate: true });
  await clock.advance(60000);
  assert.equal(server.held.xp, 110, "the answer was counted twice");
  assert.equal(server.held.totalAnswers, start().totalAnswers + 1);
});

test("an open page whose failed write lands after it asked: not counted twice (L1b)", async () => {
  const clock = manualClock();
  const server = fakeServer(start());
  const d = serverDriver(server);
  const store = createStore(d, { key: (id) => id, retry: true, timers: clock });
  const S = await d.get("u1");
  const orig = server.putState; let held = null, n = 0;
  server.putState = async (...a) => {
    n++;
    if (n === 1) { held = a; throw new TypeError("network changed"); }
    if (n === 2) await orig(...held);
    return orig(...a);
  };
  answer(S); await store.save("u1", S, { immediate: true });
  await clock.advance(60000);
  assert.equal(server.held.xp, 110, "the answer was counted twice");
});

test("a 409 names the write that took the revision; the client reads it (S3)", async () => {
  const { user, call } = await pupil("s3pupil");
  const rev = Number((await call("PUT", `/state/${user.id}`, start())).headers.get("x-state-rev"));
  await call("PUT", `/state/${user.id}`, answer(start()), { "If-Match": `"${rev}"`, "X-Write-Id": "latewrite1" });
  const via = (u, o) => call(o.method, u.replace(base, ""), o.body ? JSON.parse(o.body) : undefined, o.headers || {});
  const c = createServer(base, { fetchImpl: via });
  const e = await c.putState(user.id, answer(start()), rev, "secondwr1").catch((x) => x);
  assert.equal(e.status, 409);
  assert.deepEqual(e.writes, [{ rev: rev + 1, id: "latewrite1" }]);
});

test("every slice says what it does without a base, and no counted slice falls below the server's", () => {
  for (const s of SLICES)
    assert.equal(Number(COUNTED.includes(s.key)) + Number(FOLLOWS.includes(s.key)), 1,
      `core/server.js: put the slice "${s.key}" in exactly one of COUNTED and FOLLOWS`);
  const R = migrate(fullProgress());
  /* An older copy of the same history: every count halved. */
  const halve = (x, k) => (typeof x === "number" ? (k === "v" || k === "at" || x > 1e9 ? x : Math.floor(x / 2))
    : Array.isArray(x) ? x.map((y) => halve(y)) : x && typeof x === "object"
      ? Object.fromEntries(Object.entries(x).map(([kk, v]) => [kk, halve(v, kk)])) : x);
  const L = migrate(halve(copy(R)));
  const out = recoverUnsaved({ state: L, base: null, rev: 3, wid: "abcdefgh" }, R, 3, { writes: [] }).state;
  const sum = (x) => (typeof x === "number" ? x : Array.isArray(x) ? x.reduce((a, v) => a + sum(v), 0)
    : x && typeof x === "object" ? Object.entries(x).reduce((a, [k, v]) =>
      a + (k === "at" || (typeof v === "number" && v > 1e9) ? 0 : sum(v)), 0) : 0);
  for (const k of COUNTED) assert.ok(sum(out[k]) >= sum(R[k]), `${k}: ${sum(R[k])} on the server, ${sum(out[k])} recovered`);
  /* …and none doubled: the same copy on both sides is the same state. */
  const same = recoverUnsaved({ state: R, base: null, rev: 3, wid: "abcdefgh" }, R, 3, { writes: [] }).state;
  for (const k of COUNTED) assert.deepEqual(same[k], R[k], k + " doubled");
});

test("a lost first write (If-None-Match) is asked about: the first revision after the reset", async () => {
  const server = fakeServer(null, { reset: 5 });
  const storage = memoryStorage();
  const d = serverDriver(server, { unsaved: createUnsaved(storage, { tab: "t1", locks: null }), normalize: migrate });
  assert.equal(await d.get("u1"), null);
  /* The first write lands, its answer is lost. */
  server.loseAnswer = true;
  const A = answer(migrate({}));
  assert.equal(await d.set("u1", A), false);
  server.loseAnswer = false;
  assert.equal(server.puts[0].ifMatch, "*");
  d.keep("u1", A);
  const k = createUnsaved(storage, { tab: "t1", locks: null }).load("u1");
  assert.deepEqual(asksFor([k]), [6]);
  const now = await server.getStateRec("u1", asksFor([k]));
  assert.equal(recoverUnsaved(k, now.state, now.rev, { writes: now.writes, reset: 5 }).state.xp, 10,
    "the first write was counted twice");
  /* The open page, too. */
  assert.equal(await d.set("u1", A), true);
  assert.equal(server.held.xp, 10);
});

test("after a reset, old progress kept in the browser before the account is not lifted again (S1)", async () => {
  const { user, call } = await pupil("s1pupil");
  const admin = await pupil("s1admin");
  await app.store.updateUsers((users) => { users.find((x) => x.id === admin.user.id).role = "admin"; return users; });
  await call("PUT", `/state/${user.id}`, { ...start(), xp: 900 });
  assert.equal((await admin.call("DELETE", `/state/${user.id}`)).status, 204);
  const via = (u, o) => call(o.method, u.replace(base, ""), o.body ? JSON.parse(o.body) : undefined, o.headers || {});
  const c = createServer(base, { fetchImpl: via });
  const r = await liftLocalState(c, user.id, { ...start(), xp: 700 });
  assert.equal(r.lifted, false);
  assert.equal(r.state, null);
  assert.equal(typeof r.reset, "number");
  assert.equal(await app.store.state(user.id), null, "the old progress came back with the reset");
});

test("a copy kept while the account had no state is dropped after a reset, unless kept since it (R1)", () => {
  const before = { state: answer(start()), base: null, rev: null, wid: "abcdefgh" };
  assert.equal(recoverUnsaved(before, null, null, { writes: [], reset: 5 }).from, "reset");
  assert.equal(recoverUnsaved({ ...before, fresh: 2 }, { ...start(), xp: 30 }, 7, { writes: [], reset: 5 }).from, "reset");
  const since = { ...before, fresh: 5 };
  assert.equal(recoverUnsaved(since, null, null, { writes: [], reset: 5 }).state.xp, 110);
});

test("a state newer than the server's own format is refused with 503, and nothing is stored (S2)", async () => {
  const { user, call } = await pupil("s2pupil");
  const s = start(); s.v = STATE_VERSION + 1; s.futureSlice = { important: 42 };
  const r = await call("PUT", `/state/${user.id}`, s);
  assert.equal(r.status, 503);
  assert.equal(await app.store.state(user.id), null);
  /* The page keeps its copy and tries again later: an outage, not a refusal. */
  const fetchImpl = async () => ({ status: 503, ok: false, headers: { get: () => null }, json: async () => ({ error: "x" }) });
  const d = serverDriver(createServer("", { fetchImpl }));
  d.prime(start(), 1);
  assert.equal(await d.set("u1", s), false);
});

test("the server forgets writes older than 30 days when it loads them, not only at the next write", async () => {
  const { createStore: diskStore } = await import("../../server/store.mjs");
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-w2-"));
  const st = diskStore(d); await st.init();
  await st.putState("u1", { v: 1, xp: 1 }, { writeId: "gamalt01" });
  const raw = JSON.parse(await fs.readFile(path.join(d, "states", "u1.json"), "utf8"));
  raw.w = raw.w.map((x) => ({ ...x, t: Date.now() - 31 * 86400000 }));
  await fs.writeFile(path.join(d, "states", "u1.json"), JSON.stringify(raw));
  st.forget();
  assert.deepEqual((await st.stateRec("u1")).w, []);
  await fs.rm(d, { recursive: true, force: true });
});

test("expired copies of any account are removed when the program opens, also of an account nobody logs in to", () => {
  const storage = memoryStorage();
  let now = 1_000_000_000_000;
  storage.setItem(unsavedKey("gone", "t9"), JSON.stringify({ state: start(), at: now - EXPIRE_MS - 1 }));
  storage.setItem(unsavedKey("u1", "t8"), JSON.stringify({ state: start(), at: now - 1000 }));
  createUnsaved(storage, { tab: "t1", locks: null, now: () => now }).sweep();
  assert.deepEqual(storage.keys(), [unsavedKey("u1", "t8")]);
});
