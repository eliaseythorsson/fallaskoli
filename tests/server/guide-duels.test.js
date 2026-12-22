/* Duels and Námsleiðin on the server (#283, spec #278 §5): a duel draws only
   on types BOTH pupils have met — worked out by the server from each one's
   STORED progress — a challenge to a pupil whose duels are not open is
   refused with nothing made (so nothing is forfeited), fewer than three
   types in common is refused with the reason, both sides build the same
   questions from what the server hands them, and two pupils with no guide
   record duel exactly as before. And GET /teacher/skillmap of a pupil on
   the guide: what waits is locked with its sitting, never "switched off". */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DATA } from "../../data/data_bundle.js";
import { createApp } from "../../server/server.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession, fullPolicy } from "../../src/js/core/state.js";
import { createPolicy, presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { nextTask, buildTask, makeView, applyEffects } from "../../src/js/tasks/index.js";
import { duelTasks, signature, DUEL } from "../../src/js/core/duel.js";
import { metTypes, featureOpen, standing, markExplained } from "../../src/js/core/guide-record.js";
import { throwawayPupil } from "../../src/js/core/guide-control.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { CATALOGUE_IDS } from "../../src/js/core/catalogue.js";
import { utcDay } from "../../src/js/core/calendar.js";

let base, dir, app;
const PW = "lykilordid-mitt";
const TODAY = utcDay();
const U = {}, C = {};
const YEAR8 = sanitisePolicy(presetPolicy(8));
const DEPS = { nextTask, buildTask, makeView, applyEffects, blankState, newSession, createPolicy };
const lex = buildLexicon(DATA, { hide: (DATA.blocked || []).length ? new Set(DATA.blocked) : null });
const PD = TEXTS.practiceDuel;

function client() {
  let cookie = null;
  const call = async (method, p, body) => {
    const r = await fetch(base + p, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: r.status, data, text };
  };
  call.login = async (username) => {
    const r = await call("POST", "/auth/login", { username, password: PW });
    assert.equal(r.status, 200, `${username} could not log in`);
    return call;
  };
  return call;
}

async function makeUser(username, extra = {}) {
  const { salt, hash } = await hashPassword(PW);
  let user;
  await app.store.updateUsers((users) => {
    user = { id: newId(), username, name: username, role: "learner", status: "active", share: { board: true },
      group: "default", salt, hash, created: new Date().toISOString(), lastSeen: TODAY,
      consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" }, ...extra };
    users.push(user);
    return users;
  });
  return user;
}

/** A year-8 pupil `n` sittings into Námsleiðin, as stored. */
const onGuide = (n) => throwawayPupil(8, n, TODAY).S;
const metOf = (S) => [...metTypes(S)];
const names = (r) => (r.data.canChallenge || []).map((p) => p.name).sort();

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-guideduel-"));
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false,
    env: { FALLASKOLI_CONTROLLER: "Prófari", FALLASKOLI_CONTACT: "p@example.is" } });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, r));
  base = "http://127.0.0.1:" + app.server.address().port;
  await app.store.updatePolicies((p) => { p["*"] = YEAR8; return p; });

  U.kenn = await makeUser("kennari", { role: "guardian", name: "Kennari", consent: undefined, share: undefined });
  U.gamli = await makeUser("gamli", { name: "Gamli" });       // progress from before the guide: no record
  U.eldri = await makeUser("eldri", { name: "Eldri" });       // the same
  U.langt = await makeUser("langt", { name: "Langt" });       // 14 sittings in: duels are open
  U.midja = await makeUser("midja", { name: "Miðja" });       // 13 sittings in: duels are open
  U.stutt = await makeUser("stutt", { name: "Stutt" });       // 3 sittings in: duels not open
  U.faar = await makeUser("faar", { name: "Fáar" });          // duels explained early (a challenge came), two types met
  await app.store.putState(U.gamli.id, { ...blankState(), xp: 300 });
  await app.store.putState(U.eldri.id, { ...blankState(), xp: 200 });
  await app.store.putState(U.langt.id, onGuide(14));
  await app.store.putState(U.midja.id, onGuide(13));
  await app.store.putState(U.stutt.id, onGuide(3));
  const few = onGuide(2);
  markExplained(few, "einvigi", TODAY);
  await app.store.putState(U.faar.id, few);
  for (const k of Object.keys(U)) C[k] = await client().login(U[k].username);
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

test("the fixtures are what the test says they are", () => {
  assert.equal(featureOpen({ ...onGuide(14), allowed: YEAR8 }, "einvigi"), true);
  assert.equal(featureOpen({ ...onGuide(13), allowed: YEAR8 }, "einvigi"), true);
  assert.equal(featureOpen({ ...onGuide(3), allowed: YEAR8 }, "einvigi"), false);
  assert.equal(metOf(onGuide(2)).length, 2);
});

test("who can be challenged: not a pupil whose duels have not opened on Námsleiðin", async () => {
  assert.deepEqual(names(await C.gamli("GET", "/duels")), ["Eldri", "Fáar", "Langt", "Miðja"]);
});

test("a challenge to a pupil whose duels are not open is refused, and nothing is made — so nothing can be forfeited", async () => {
  const r = await C.gamli("POST", "/duels", { opponent: U.stutt.id, topic: "nafnord", n: 10 });
  assert.equal(r.status, 409);
  assert.deepEqual([r.data.error, r.data.reason], [PD.notYet, "guide"]);
  assert.deepEqual((await C.stutt("GET", "/duels")).data.duels, []);
  assert.deepEqual((await C.gamli("GET", "/duels")).data.duels, []);
  assert.deepEqual(await app.store.duels(), []);
  /* …and a pupil whose own duels are not open sends none. */
  const mine = await C.stutt("POST", "/duels", { opponent: U.gamli.id, topic: "nafnord", n: 10 });
  assert.equal(mine.status, 409);
  assert.deepEqual([mine.data.error, mine.data.reason], [PD.notYetMe, "guide"]);
  assert.deepEqual(await app.store.duels(), []);
});

test("fewer than three types in common: no challenge, and the reason is said", async () => {
  const r = await C.gamli("POST", "/duels", { opponent: U.faar.id, topic: "nafnord", n: 10 });
  assert.equal(r.status, 409);
  assert.deepEqual([r.data.error, r.data.reason], [PD.few, "common"]);
  assert.equal(DUEL.minCommon, 3);
  assert.deepEqual(await app.store.duels(), []);
  /* Enough in common, but none of them in this topic's flokkur. */
  const none = await C.langt("POST", "/duels", { opponent: U.midja.id, topic: "toluord", n: 10 });
  assert.equal(none.status, 409, none.text);
  assert.equal(none.data.reason, "common");
});

test("two pupils on the guide: the duel carries the types both have met, and both sides build the server's questions", async () => {
  const a = metOf(onGuide(14)), b = metOf(onGuide(13));
  const common = CATALOGUE_IDS.filter((t) => a.includes(t) && b.includes(t));
  assert.ok(common.length >= DUEL.minCommon && a.length > b.length);
  const r = await C.langt("POST", "/duels", { opponent: U.midja.id, topic: "blandad", n: 10 });
  assert.equal(r.status, 200, r.text);
  const view = r.data.duel;
  /* In the catalogue's order — the duel order — and only what a duel asks. */
  assert.deepEqual(view.types, common.filter((t) => view.types.includes(t)));
  assert.ok(view.types.length >= 3 && view.types.every((t) => common.includes(t)));
  assert.ok(common.filter((t) => !view.types.includes(t)).length <= 2, "only types of flokkar that are not duelled are left out");
  const stored = (await app.store.duels()).find((d) => d.id === view.id);
  assert.deepEqual(stored.types, view.types);
  /* The other side is shown the same set. */
  const theirs = (await C.midja("GET", "/duels")).data.duels.find((d) => d.id === view.id);
  assert.deepEqual(theirs.types, view.types);
  assert.deepEqual(theirs.skills, view.skills);
  /* Each presses play: the browser builds from the view, the seed and its key, and it is what the server will grade. */
  for (const who of [C.langt, C.midja]) {
    const s = await who("POST", `/duels/${view.id}/start`);
    assert.equal(s.status, 200, s.text);
    const tasks = duelTasks(lex, { ...s.data.duel, seed: s.data.seed, key: s.data.key }, DEPS);
    assert.equal(signature(tasks), s.data.sig, "the browser's questions are the server's");
    assert.ok(tasks.every((t) => view.types.includes(t.typeId || t.type)), String(tasks.map((t) => t.typeId || t.type)));
    /* A browser that ignored the set would build other questions, and be told so before the first one. */
    const { types: _t, ...blind } = s.data.duel;
    assert.notEqual(signature(duelTasks(lex, { ...blind, seed: s.data.seed, key: s.data.key }, DEPS)), s.data.sig);
  }
});

test("one on the guide, one from before it: the guided pupil's types", async () => {
  const r = await C.gamli("POST", "/duels", { opponent: U.midja.id, topic: "nafnord", n: 10 });
  assert.equal(r.status, 200, r.text);
  const b = metOf(onGuide(13));
  assert.ok(r.data.duel.types.length >= 1 && r.data.duel.types.every((t) => b.includes(t)));
  assert.deepEqual(r.data.duel.skills, ["nafnord"]);
});

test("backward compatible: two pupils with no guide record duel as before, with no set at all", async () => {
  const r = await C.gamli("POST", "/duels", { opponent: U.eldri.id, topic: "blandad", n: 10 });
  assert.equal(r.status, 200, r.text);
  assert.equal("types" in r.data.duel, false);
  const stored = (await app.store.duels()).find((d) => d.id === r.data.duel.id);
  assert.equal("types" in stored, false);
  const s = await C.eldri("POST", `/duels/${r.data.duel.id}/start`);
  const tasks = duelTasks(lex, { ...s.data.duel, seed: s.data.seed, key: s.data.key }, DEPS);
  assert.equal(signature(tasks), s.data.sig);
  assert.ok(new Set(tasks.map((t) => t.typeId || t.type)).size > 3);
});

test("a teacher's decision counts: put back on the guide, the pupil's duels close again; opened, they open", async () => {
  /* A teacher opens everything for the pupil three sittings in. */
  let r = await C.kenn("POST", "/teacher/guide", { pupil: U.stutt.id, action: "open" });
  assert.equal(r.status, 200, r.text);
  assert.ok(names(await C.gamli("GET", "/duels")).includes("Stutt"));
  r = await C.kenn("POST", "/teacher/guide", { pupil: U.stutt.id, action: "back" });
  assert.equal(r.status, 200, r.text);
  assert.ok(!names(await C.gamli("GET", "/duels")).includes("Stutt"));
});

test("GET /teacher/skillmap of a pupil on the guide: what waits is locked with its sitting, never switched off", async () => {
  const r = await C.kenn("GET", `/teacher/skillmap?pupil=${U.midja.id}`);
  assert.equal(r.status, 200, r.text);
  const cats = Object.fromEntries(r.data.map.cats.map((c) => [c.id, c]));
  const S = { ...onGuide(13), allowed: YEAR8 };
  const st = standing(S, fullPolicy(S), null);
  const open = [...st.skills], waits = st.path.sittings.map((s) => s.skill).filter((s) => s && !st.skills.has(s));
  assert.ok(open.length >= 8 && waits.length >= 3);
  for (const id of open) {
    /* Námsorð has no question type: it opens with Orðin mín (below). */
    if (!cats[id] || cats[id].planned || id === "namsord") continue;
    assert.equal(cats[id].on, true, id);
    assert.ok(!cats[id].guide || !cats[id].guide.locked, `${id} is open`);
  }
  /* The flokkur of the sitting that is next is about to open: nothing waits for it. */
  const next = st.next.sitting.skill;
  for (const id of new Set(waits)) {
    assert.equal(cats[id].on, true, `${id}: waiting is not "slökkt"`);
    if (id === next) { assert.equal(cats[id].guide, null, id); continue; }
    assert.equal(cats[id].guide.locked, true, id);
    assert.match(cats[id].guide.text, /^Opnast í kynningaráfanga \d+$/);
  }
  assert.deepEqual([cats.namsord.on, cats.namsord.guide.locked], [true, true]);
  assert.match(cats.namsord.guide.text, /^Opnast í kynningaráfanga \d+$/, "Námsorð says when it opens, like the other lanes");
  /* A flokkur year 8 does not have is switched off, and nothing is promised of it. */
  assert.equal(cats.setningafraedi.on, false);
  assert.equal(cats.setningafraedi.guide, null);
  /* A teacher's move is in it at once: the ceiling is the server's own, not the copy saved with the progress. */
  const moved = [...new Set(waits)].find((id) => id !== next);
  assert.match(cats[moved].guide.text, /^Opnast í kynningaráfanga 1[5-9]$/);
  await C.kenn("POST", "/teacher/guide", { pupil: U.midja.id, action: "front", skill: moved });
  const again = Object.fromEntries((await C.kenn("GET", `/teacher/skillmap?pupil=${U.midja.id}`)).data.map.cats.map((c) => [c.id, c]));
  assert.equal(again[moved].guide, null, "the flokkur moved to the front is what opens next");
  assert.match(again[next].guide.text, /^Opnast í kynningaráfanga 1[56]$/, "…and the one that was next waits for the moved one's sittings, counted from where the pupil is (never from 1)");
  /* A pupil with no record: nothing is locked. */
  const old = (await C.kenn("GET", `/teacher/skillmap?pupil=${U.gamli.id}`)).data.map.cats;
  assert.ok(old.every((c) => !c.guide));
});
