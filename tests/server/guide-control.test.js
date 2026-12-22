/* Námsleiðin: what a teacher or guardian decides for a pupil
 * (server/guidecontrol.mjs, #285; spec #278 section 6). Through real HTTP
 * requests, like tests/server/teacher.test.js.
 *
 * What these hold: WHO (the group's own guardian and the administrator;
 * another group's guardian, a pupil and nobody get nothing, and nothing is
 * written for them), WHAT is accepted (a flokkur that exists, one pupil or
 * the whole group), that the audit trail gets a line only when something
 * changed, that the decision reaches the pupil with the ceiling and from
 * nowhere else, what the later of "back" and "open" does, and that a "back"
 * holds until a teacher or guardian lifts it ("open" or "free"). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { blankState, migrate, fullPolicy } from "../../src/js/core/state.js";
import { guideOf, standing, openEverything } from "../../src/js/core/guide-record.js";
import { throwawayPupil, frontLands, FRONT_SKILLS, bypassOffered } from "../../src/js/core/guide-control.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { skillById } from "../../src/js/core/skills.js";
import { utcDay } from "../../src/js/core/calendar.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";

let base, dir, app;
const PW = "lykilordid-mitt";
const TODAY = utcDay();
const U = {}, C = {};
const GA = "ga", GB = "gb";
const YEAR8 = sanitisePolicy(presetPolicy(8));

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
    user = { id: newId(), username, name: username, role: "learner", status: "active",
      group: "default", salt, hash, created: new Date().toISOString(), lastSeen: TODAY,
      consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" }, ...extra };
    users.push(user);
    return users;
  });
  return user;
}

/** A pupil's stored progress: a year-8 pupil `n` sittings into Námsleiðin. */
const onGuide = (n) => throwawayPupil(8, n, TODAY).S;
const userRec = async (id) => (await app.store.users()).find((u) => u.id === id);
const trail = async () => (await app.store.audit()).filter((a) => /Námsleið/.test(a.act));
const lineOf = async (who, id, group) =>
  (await who("GET", `/teacher/guide${group ? `?group=${group}` : ""}`)).data.pupils.find((p) => p.id === id);

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-guidectl-"));
  const html = path.join(dir, "app.html");
  await fs.writeFile(html, "<!DOCTYPE html><title>x</title>");
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false,
    env: { FALLASKOLI_CONTROLLER: "Prófari", FALLASKOLI_CONTACT: "p@example.is" } });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, r));
  base = "http://127.0.0.1:" + app.server.address().port;

  await app.store.updateGroups(() => ({ ga: { name: "Bekkur A" }, gb: { name: "Bekkur B" } }));
  /* Everybody's ceiling is year 8: the path is computed under the ceiling
     the SERVER holds, never under the one cached in a pupil's progress. */
  await app.store.updatePolicies((p) => { p["*"] = YEAR8; return p; });
  U.admin = await makeUser("stjori", { role: "admin", consent: undefined });
  U.kennA = await makeUser("kennari-a", { role: "guardian", group: GA, name: "Kennari A", consent: undefined });
  U.kennB = await makeUser("kennari-b", { role: "guardian", group: GB, name: "Kennari B", consent: undefined });
  U.anna = await makeUser("anna", { group: GA, name: "Anna" });          // six sittings in
  U.bjarni = await makeUser("bjarni", { group: GA, name: "Bjarni" });    // on the guide, nothing done
  U.dora = await makeUser("dora", { group: GA, name: "Dóra" });          // progress from before the guide: no record
  U.nyr = await makeUser("nyr", { group: GA, name: "Nýr" });             // never practised
  U.bidur = await makeUser("bidur", { group: GA, status: "pending", name: "Bíður" });
  U.lokad = await makeUser("lokad", { group: GA, status: "blocked", name: "Lokaður" });
  U.cecilia = await makeUser("cecilia", { group: GB, name: "Cecilía" });
  await app.store.putState(U.anna.id, onGuide(6));
  await app.store.putState(U.bjarni.id, onGuide(0));
  await app.store.putState(U.dora.id, { ...blankState(), xp: 120 });
  await app.store.putState(U.cecilia.id, onGuide(2));
  await app.store.putState(U.lokad.id, onGuide(2));

  C.anon = client();
  for (const [k, name] of [["admin", "stjori"], ["kennA", "kennari-a"], ["kennB", "kennari-b"], ["anna", "anna"],
    ["bjarni", "bjarni"], ["cecilia", "cecilia"]]) C[k] = await client().login(name);
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

/* ---------- the teacher's line ------------------------------------------------------- */

test("one line per pupil on the guide; nothing for a pupil without a record; no day, nothing else", async () => {
  const r = await C.kennA("GET", "/teacher/guide");
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.group, { id: GA, name: "Bekkur A" });
  assert.deepEqual(r.data.may, ["back", "front", "open", "free"]);
  /* learners only, active only, by name */
  assert.deepEqual(r.data.pupils.map((p) => p.name), ["Anna", "Bjarni", "Dóra", "Nýr"]);
  const by = Object.fromEntries(r.data.pupils.map((p) => [p.name, p.guide]));
  assert.equal(by["Dóra"], null, "a pupil with progress from before the guide has no line");
  assert.equal(by["Nýr"], null, "a pupil who never practised has no line");
  const S = onGuide(6), st = standing(S, fullPolicy(S), null);
  const next = skillById(st.next.sitting.skill).nm;
  /* Where each flokkur would come if moved to the front now (review N4):
     the pupil's own road, flokkar whose guided sittings are behind left out. */
  const lands = Object.fromEntries(FRONT_SKILLS.map((k) => [k, frontLands(S, fullPolicy(S), k)]).filter(([, n]) => n));
  assert.ok(Object.values(lands).every((n) => n >= 7) && lands.sagnord === 7, JSON.stringify(lands));
  assert.deepEqual(by.Anna, { on: true, opened: false, openedBy: null, line: `Kynningaráfangi 7 af ${st.m} · Næst: ${next}`,
    n: 7, m: st.m, finished: false, front: null, held: false });
  /* Where each flokkur would land is worked out only when asked for (the owner's D14). */
  const one = await C.kennA("GET", `/teacher/guide?lands=${U.anna.id}`);
  assert.equal(one.status, 200);
  const byOne = Object.fromEntries(one.data.pupils.map((p) => [p.name, p.guide]));
  assert.deepEqual(byOne.Anna.lands, lands);
  assert.equal("lands" in byOne.Bjarni, false, "only the pupil asked for");
  assert.equal(by.Bjarni.line, `Kynningaráfangi 1 af ${st.m} · Næst: Nafnorð`);
  assert.deepEqual(Object.keys(r.data.pupils[0]).sort(), ["guide", "id", "name"]);
  assert.doesNotMatch(r.text, /\d{4}-\d{2}-\d{2}/, "a day left the pupil's progress");
  /* the administrator, for any group */
  assert.deepEqual((await C.admin("GET", `/teacher/guide?group=${GB}`)).data.pupils.map((p) => p.name), ["Cecilía"]);
});

test("who may look and decide: the group's own guardian and the administrator, nobody else", async () => {
  assert.equal((await C.anon("GET", "/teacher/guide")).status, 401);
  assert.equal((await C.anna("GET", "/teacher/guide")).status, 403);
  assert.equal((await C.kennB("GET", `/teacher/guide?group=${GA}`)).status, 403);
  assert.equal((await C.admin("GET", "/teacher/guide?group=enginn")).status, 404);

  const forms = [
    { pupil: U.anna.id, action: "back" }, { pupil: U.anna.id, action: "open" },
    { pupil: U.anna.id, action: "front", skill: "fallstjorn" }, { all: true, action: "front", skill: "fallstjorn" },
  ];
  for (const form of forms) {
    assert.equal((await C.anon("POST", "/teacher/guide", form)).status, 401, JSON.stringify(form));
    assert.equal((await C.anna("POST", "/teacher/guide", form)).status, 403, "a pupil decided: " + JSON.stringify(form));
    assert.equal((await C.bjarni("POST", "/teacher/guide", { ...form, pupil: U.bjarni.id })).status, 403, "a pupil decided for themselves");
    /* another group's guardian: naming the group is refused … */
    assert.equal((await C.kennB("POST", "/teacher/guide", { ...form, group: GA })).status, 403);
    /* … and without it they act in their own group, where this pupil is not (the whole group: only their own) */
    if (form.pupil) assert.equal((await C.kennB("POST", "/teacher/guide", form)).status, 404);
  }
  /* The same 404 for everybody who is not an active learner of the group. */
  for (const id of [U.cecilia.id, U.kennA.id, U.bidur.id, U.lokad.id, U.admin.id, "enginn", ""]) {
    const r = await C.kennA("POST", "/teacher/guide", { pupil: id || "x", action: "back" });
    assert.equal(r.status, 404, id);
    assert.equal(r.data.error, "Nemandinn er ekki í þessum hópi.");
  }
  for (const u of Object.values(U))
    assert.equal((await userRec(u.id)).guide, undefined, `${u.username} got a decision from somebody who may not`);
  /* A guardian's "whole group" is their own group and no other. */
  const own = await C.kennB("POST", "/teacher/guide", { all: true, action: "front", skill: "fallstjorn" });
  assert.deepEqual([own.status, own.data.changed, own.data.pupils.map((p) => p.name)], [200, 1, ["Cecilía"]]);
  for (const u of Object.values(U))
    assert.deepEqual((await userRec(u.id)).guide, u.id === U.cecilia.id ? { front: ["fallstjorn"] } : undefined, u.username);
  await C.kennB("POST", "/teacher/guide", { all: true, action: "front", skill: null });
  assert.equal((await userRec(U.cecilia.id)).guide, undefined);
});

test("what is refused: an action that does not exist, a flokkur that does not, no pupil, or both a pupil and the group", async () => {
  const bad = [
    { pupil: U.anna.id, action: "loka" }, { pupil: U.anna.id },
    { pupil: U.anna.id, action: "front", skill: "bull" }, { pupil: U.anna.id, action: "front", skill: ["fallstjorn"] },
    { pupil: U.anna.id, action: "front", skill: "namsord" },        // no question type: no sitting to move
    { pupil: U.anna.id, action: "front", skill: "__proto__" },
    { all: true, action: "front", skill: "bull" },
    { action: "back" }, { pupil: U.anna.id, all: true, action: "back" }, { all: "yes", action: "back" },
  ];
  const before = (await trail()).length;
  for (const form of bad) assert.equal((await C.kennA("POST", "/teacher/guide", form)).status, 400, JSON.stringify(form));
  assert.equal((await userRec(U.anna.id)).guide, undefined);
  assert.equal((await trail()).length, before, "a refused decision is in the audit trail");
});

/* ---------- one flokkur to the front --------------------------------------------------- */

test("one flokkur to the front: for a pupil, replaced by the next choice, cleared by none; audited only on a change", async () => {
  const t0 = (await trail()).length;
  let r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: "stafsetning" });
  assert.equal(r.status, 200);
  assert.deepEqual([r.data.ok, r.data.changed], [true, 1]);
  assert.deepEqual((await userRec(U.anna.id)).guide, { front: ["stafsetning"] });
  /* the answer carries the fresh lines */
  const anna = r.data.pupils.find((p) => p.id === U.anna.id).guide;
  assert.equal(anna.front, "stafsetning");
  assert.match(anna.line, /^Kynningaráfangi 7 af \d+ · Næst: Stafsetning$/);
  let log = await trail();
  assert.equal(log.length, t0 + 1);
  assert.deepEqual([log.at(-1).by, log.at(-1).act, log.at(-1).target, log.at(-1).note],
    [U.kennA.id, "færði flokk fremst á Námsleiðinni", U.anna.id, "Stafsetning"]);

  /* again: nothing changed, nothing written, nothing audited */
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: "stafsetning" });
  assert.deepEqual([r.status, r.data.changed], [200, 0]);
  assert.equal((await trail()).length, t0 + 1);

  /* ONE: the next choice replaces it */
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: "fallstjorn" });
  assert.deepEqual((await userRec(U.anna.id)).guide, { front: ["fallstjorn"] });
  assert.equal((await trail()).length, t0 + 2);
  /* none clears it, and the record is gone from the account */
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: null });
  assert.equal(r.data.changed, 1);
  assert.equal("guide" in (await userRec(U.anna.id)), false);
  assert.doesNotMatch((await lineOf(C.kennA, U.anna.id)).guide.line, /Fallstjórn|Stafsetning/);
  assert.equal((await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front" })).data.changed, 0);
  assert.equal((await trail()).length, t0 + 3);
});

test("one flokkur to the front for the whole group: every active learner, one audit line, only those it changed", async () => {
  await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "front", skill: "fallstjorn" });
  const t0 = (await trail()).length;
  const r = await C.kennA("POST", "/teacher/guide", { all: true, action: "front", skill: "fallstjorn" });
  assert.equal(r.status, 200);
  assert.equal(r.data.changed, 3, "Anna, Dóra and Nýr; Bjarni had it already");
  for (const u of [U.anna, U.bjarni, U.dora, U.nyr]) assert.deepEqual((await userRec(u.id)).guide, { front: ["fallstjorn"] }, u.username);
  for (const u of [U.bidur, U.lokad, U.cecilia, U.kennA]) assert.equal((await userRec(u.id)).guide, undefined, u.username);
  const log = await trail();
  assert.equal(log.length, t0 + 1, "one line for the group, not one per pupil");
  assert.equal(log.at(-1).target, undefined);
  assert.equal(log.at(-1).note, `Fallstjórn · allur hópurinn ${GA}: 3`);
  /* A pupil without a record still shows nothing; it waits for the day they start. */
  assert.equal((await lineOf(C.kennA, U.dora.id)).guide, null);
  assert.equal((await C.kennA("POST", "/teacher/guide", { all: true, action: "front", skill: "fallstjorn" })).data.changed, 0);
  assert.equal((await trail()).length, t0 + 1);
  /* the administrator clears it, naming the group */
  assert.equal((await C.admin("POST", "/teacher/guide", { group: GA, all: true, action: "front", skill: "" })).data.changed, 4);
  assert.equal((await C.admin("POST", "/teacher/guide", { all: true, action: "back", group: "enginn" })).status, 404);
});

/* ---------- delivery: with the ceiling, and from nowhere else ---------------------------- */

test("the decision reaches the pupil with the ceiling, and only from the pupil's account", async () => {
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: "stafsetning" });
  assert.deepEqual((await C.anna("GET", "/policy")).data.policy.guide, { front: ["stafsetning"] });
  assert.equal((await C.bjarni("GET", "/policy")).data.policy.guide, undefined);
  /* …and in the state the server stores, whatever the device sent up. */
  const mine = onGuide(6);
  mine.allowed = { ...mine.allowed, guide: { open: "2020-01-01", front: ["sagnord"] } };
  const put = await C.anna("PUT", `/state/${U.anna.id}`, mine);
  assert.ok(put.status === 200 || put.status === 409, String(put.status));
  const got = await C.anna("GET", `/state/${U.anna.id}`);
  assert.deepEqual(got.data.allowed.guide, { front: ["stafsetning"] }, "the device wrote itself a decision");
  /* A ceiling cannot carry one: a guardian writes ceilings too, for their own group only —
     and the default ceiling reaches everybody. */
  await app.store.updatePolicies((p) => { p[U.bjarni.id] = { ...YEAR8, guide: { open: TODAY } }; p["*"] = { ...YEAR8, guide: { open: TODAY } }; return p; });
  assert.equal((await C.bjarni("GET", "/policy")).data.policy.guide, undefined);
  assert.equal((await C.cecilia("GET", "/policy")).data.policy.guide, undefined);
  assert.deepEqual((await C.anna("GET", "/policy")).data.policy.guide, { front: ["stafsetning"] });
  const set = await C.kennA("PUT", `/admin/users/${U.bjarni.id}/policy`, { policy: { ...YEAR8, guide: { open: TODAY, back: TODAY } } });
  assert.equal(set.status, 200);
  assert.equal((await C.bjarni("GET", "/policy")).data.policy.guide, undefined, "a ceiling carried a decision");
  await app.store.updatePolicies((p) => { delete p[U.bjarni.id]; p["*"] = YEAR8; return p; });
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: null });
});

/* ---------- open everything, and back ----------------------------------------------------- */

test("a teacher opens everything for a pupil, once; the pupil's progress is not touched", async () => {
  const t0 = (await trail()).length;
  const stored = JSON.stringify((await app.store.stateRec(U.bjarni.id)).state.guide);
  let r = await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "open" });
  assert.deepEqual([r.status, r.data.changed], [200, 1]);
  assert.deepEqual((await userRec(U.bjarni.id)).guide, { open: TODAY });
  assert.deepEqual(r.data.pupils.find((p) => p.id === U.bjarni.id).guide, { on: false, opened: true, openedBy: "teacher",
    line: TEXTS.control.teacher.openedTeacher, n: 0, m: 0, finished: true, front: null, held: false });
  assert.equal(JSON.stringify((await app.store.stateRec(U.bjarni.id)).state.guide), stored);
  assert.deepEqual([(await trail()).length, (await trail()).at(-1).act, (await trail()).at(-1).target],
    [t0 + 1, "opnaði allt efni á Námsleiðinni", U.bjarni.id]);
  /* again: nothing */
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "open" });
  assert.equal(r.data.changed, 0);
  assert.equal((await trail()).length, t0 + 1);
  /* On the pupil's device: nothing is held back. */
  const S = migrate((await app.store.stateRec(U.bjarni.id)).state);
  S.allowed = (await C.bjarni("GET", "/policy")).data.policy;
  assert.deepEqual([guideOf(S).on, guideOf(S).openedBy], [false, "teacher"]);
});

test("back after open: on the guide again where they were, audited once; open after back opens again", async () => {
  const t0 = (await trail()).length;
  let r = await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "back" });
  assert.deepEqual([r.status, r.data.changed], [200, 1]);
  assert.deepEqual((await userRec(U.bjarni.id)).guide, { back: TODAY }, "the opening is taken away, not kept beside the way back");
  assert.deepEqual([(await trail()).length, (await trail()).at(-1).act], [t0 + 1, "setti nemanda aftur á Námsleiðina"]);
  const b = r.data.pupils.find((p) => p.id === U.bjarni.id).guide;
  assert.deepEqual([b.on, b.opened, b.n], [true, false, 1]);
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "back" });
  assert.equal(r.data.changed, 0);
  assert.equal((await trail()).length, t0 + 1, "a second press was audited");

  /* open after back */
  r = await C.admin("POST", "/teacher/guide", { group: GA, pupil: U.bjarni.id, action: "open" });
  assert.equal(r.data.changed, 1);
  assert.deepEqual((await userRec(U.bjarni.id)).guide, { open: TODAY });
  assert.equal((await lineOf(C.kennA, U.bjarni.id)).guide.opened, true);
  assert.equal((await trail()).at(-1).by, U.admin.id);
  await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "back" });
  assert.equal((await trail()).length, t0 + 3);
});

test("the pupil's own opening: put back, it HOLDS across days, a forged future opening included (owner's D6)", async () => {
  /* Anna opened everything herself yesterday (her device wrote it). */
  const yesterday = utcDay(Date.now() - 86400000), tomorrow = utcDay(Date.now() + 86400000);
  const mine = onGuide(6);
  openEverything(mine, yesterday);
  await app.store.putState(U.anna.id, mine);
  let a = (await lineOf(C.kennA, U.anna.id)).guide;
  assert.deepEqual([a.on, a.opened, a.openedBy, a.line, a.held], [false, true, "pupil", TEXTS.control.teacher.openedPupil, false]);

  const r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "back" });
  assert.equal(r.data.changed, 1);
  a = r.data.pupils.find((p) => p.id === U.anna.id).guide;
  assert.deepEqual([a.on, a.opened, a.n, a.held], [true, false, 7, true], "done sittings stay done; held");
  const S = migrate((await app.store.stateRec(U.anna.id)).state);
  S.allowed = (await C.anna("GET", "/policy")).data.policy;
  assert.deepEqual(S.allowed.guide, { back: TODAY });
  assert.equal(guideOf(S).on, true);
  assert.equal(bypassOffered(S, TODAY), false);
  assert.equal(bypassOffered(S, tomorrow), false, "nor the next day");
  /* Her own opening, today or any later day, opens nothing … */
  openEverything(S, TODAY);
  openEverything(S, tomorrow);
  assert.equal(guideOf(S).on, true);
  /* … nor when her device sends one up, dated as far ahead as it likes. */
  const forged = onGuide(6);
  openEverything(forged, "2999-12-31");
  const put = await C.anna("PUT", `/state/${U.anna.id}`, forged);
  assert.ok(put.status === 200 || put.status === 409, String(put.status));
  await app.store.putState(U.anna.id, forged);
  a = (await lineOf(C.kennA, U.anna.id)).guide;
  assert.deepEqual([a.on, a.opened, a.held], [true, false, true], "a forged opening does not stand on the server either");
  const T = migrate((await app.store.stateRec(U.anna.id)).state);
  T.allowed = (await C.anna("GET", "/policy")).data.policy;
  assert.equal(guideOf(T).on, true);
  /* The server's duels read the same: still not opened by her. */
  assert.deepEqual((await userRec(U.anna.id)).guide, { back: TODAY });
});

test("lifting the way back: letting the pupil choose again, with confirmation's action \"free\", audited once (owner's D6)", async () => {
  const t0 = (await trail()).length;
  /* Nobody but the group's own adult may. */
  for (const who of [C.kennB, C.anna, C.anon]) {
    const r = await who("POST", "/teacher/guide", { group: GA, pupil: U.anna.id, action: "free" });
    assert.ok([401, 403, 404].includes(r.status), String(r.status));
  }
  assert.deepEqual((await userRec(U.anna.id)).guide, { back: TODAY });
  /* A pupil not put back: nothing to lift, nothing written. */
  let r = await C.kennA("POST", "/teacher/guide", { pupil: U.nyr.id, action: "free" });
  assert.deepEqual([r.status, r.data.changed], [200, 0]);
  assert.equal((await userRec(U.nyr.id)).guide, undefined);
  assert.equal((await trail()).length, t0);
  /* Anna: lifted. */
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "free" });
  assert.deepEqual([r.status, r.data.changed], [200, 1]);
  assert.deepEqual((await userRec(U.anna.id)).guide, { free: TODAY });
  assert.deepEqual([(await trail()).length, (await trail()).at(-1).act, (await trail()).at(-1).target],
    [t0 + 1, "leyfði nemanda að velja sjálfur aftur á Námsleiðinni", U.anna.id]);
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "free" });
  assert.equal(r.data.changed, 0);
  assert.equal((await trail()).length, t0 + 1, "a second press was audited");
  /* On her device: offered again, and the forged opening from before stands only as a new choice would. */
  const S = migrate(onGuide(6));
  S.allowed = (await C.anna("GET", "/policy")).data.policy;
  assert.deepEqual(S.allowed.guide, { free: TODAY });
  assert.equal(guideOf(S).on, true);
  assert.equal(bypassOffered(S, TODAY), true);
  openEverything(S, TODAY);
  assert.deepEqual([guideOf(S).on, guideOf(S).openedBy], [false, "pupil"]);
  /* The teacher can put her back again; then "Opna allt" lifts it too. */
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "back" });
  assert.deepEqual((await userRec(U.anna.id)).guide, { back: TODAY });
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "open" });
  assert.deepEqual((await userRec(U.anna.id)).guide, { open: TODAY });
  await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "back" });
  /* For the whole group at once, too: only those put back change. */
  r = await C.kennA("POST", "/teacher/guide", { all: true, action: "free" });
  assert.equal(r.status, 200);
  assert.ok(r.data.changed >= 1);
  assert.deepEqual((await userRec(U.anna.id)).guide, { free: TODAY });
  await app.store.putState(U.anna.id, onGuide(6));
});

test("erasing the account erases the decision with it", async () => {
  await C.kennA("POST", "/teacher/guide", { pupil: U.nyr.id, action: "front", skill: "fallstjorn" });
  assert.deepEqual((await userRec(U.nyr.id)).guide, { front: ["fallstjorn"] });
  await app.store.eraseUser(U.nyr.id);
  assert.equal(await userRec(U.nyr.id), undefined);
  assert.ok(!(await C.kennA("GET", "/teacher/guide")).data.pupils.some((p) => p.id === U.nyr.id));
});

/* ---------- where a flokkur would land, only when asked (the owner's D14) ---------- */

test("lands: only with ?lands=, for one pupil of the group or all of it; same rights; a POST never works it out", async () => {
  /* Not asked: no pupil carries it, and a POST's answer neither. */
  let r = await C.kennA("GET", "/teacher/guide");
  assert.ok(r.data.pupils.every((p) => !p.guide || !("lands" in p.guide)));
  r = await C.kennA("POST", "/teacher/guide", { pupil: U.anna.id, action: "front", skill: null });
  assert.ok(r.data.pupils.every((p) => !p.guide || !("lands" in p.guide)));
  /* The whole group: every pupil with a record; one opened has nothing to move. */
  r = await C.kennA("GET", "/teacher/guide?lands=all");
  assert.equal(r.status, 200);
  for (const p of r.data.pupils.filter((x) => x.guide)) {
    assert.ok("lands" in p.guide, p.name);
    if (!p.guide.on) assert.deepEqual(p.guide.lands, {});
  }
  /* What it says is the pupil's own road. */
  const bj = r.data.pupils.find((p) => p.id === U.bjarni.id);
  const S = migrate((await app.store.stateRec(U.bjarni.id)).state);
  S.allowed = (await C.bjarni("GET", "/policy")).data.policy;
  const want = Object.fromEntries(FRONT_SKILLS.map((k) => [k, frontLands(S, fullPolicy(S), k)]).filter(([, n]) => n));
  assert.deepEqual(bj.guide.lands, bj.guide.on ? want : {});
  /* The administrator, for any group. */
  r = await C.admin("GET", `/teacher/guide?group=${GB}&lands=${U.cecilia.id}`);
  assert.equal(r.status, 200);
  assert.ok(r.data.pupils[0].guide.lands);
  /* Another group's pupil, an unknown id, a pupil not active: the same 404; nobody else gets anything. */
  for (const id of [U.cecilia.id, "nobody", U.bidur.id, U.lokad.id]) {
    r = await C.kennA("GET", `/teacher/guide?lands=${encodeURIComponent(id)}`);
    assert.equal(r.status, 404, id);
  }
  for (const who of [C.kennB, C.anna, C.anon]) {
    r = await who("GET", `/teacher/guide?group=${GA}&lands=all`);
    assert.ok([401, 403, 404].includes(r.status), String(r.status));
  }
});

test("the pupil's own export carries what an adult decided, and null when nobody did", async () => {
  await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "front", skill: "fornofn" });
  const mine = (await C.bjarni("GET", "/account/export")).data;
  assert.deepEqual(mine.account.guideByAdult, (await userRec(U.bjarni.id)).guide);
  assert.deepEqual(mine.account.guideByAdult.front, ["fornofn"]);
  assert.equal((await C.cecilia("GET", "/account/export")).data.account.guideByAdult, null);
  await C.kennA("POST", "/teacher/guide", { pupil: U.bjarni.id, action: "front", skill: null });
});

/* ---------- the notice says it (the owner's D12) ---------- */

test("the privacy notice and docs/PRIVACY.md say what a teacher sees and does on Námsleiðin, what is kept, and what a classmate is told", async () => {
  const { privacyPage, privacyConfig } = await import("../../server/privacy.mjs");
  const page = privacyPage(privacyConfig({ FALLASKOLI_CONTROLLER: "X", FALLASKOLI_CONTACT: "x@x.is" })).replace(/\s+/g, " ");
  /* The short version, and the teacher's part of "Hver sér hvað?". */
  assert.match(page, /færnikortið þitt og séð hvar þú stendur á Námsleiðinni/);
  assert.match(page, /„Kynningaráfangi 7 af 19 · Næst: Fornöfn“\) og hvort þú eða fullorðinn hafi opnað allt efnið/);
  /* The four things an adult can do, each named (ACTIONS, core/guide-control.js). */
  assert.match(page, /fært einn flokk fremst, opnað allt efnið fyrir þig, sett þig aftur á Námsleiðina og síðar leyft þér að velja sjálf\(ur\) aftur/);
  assert.match(page, /Á Námsleiðinni sér hann ekkert af svörunum þínum og ekkert sem þú skrifar/);
  /* What is kept: the pupil's record of the guide, and the adult's decision. */
  assert.match(page, /verið á Námsleiðinni líka hvaða tegundum spurninga þú hefur kynnst þar/);
  assert.match(page, /Ef kennari eða forsjáraðili hópsins þíns breytir Námsleiðinni þinni/);
  /* What a classmate is told: the server's own words, nothing more. */
  assert.match(page, /aðeins sagt að þú sért ekki komin\(n\) að einvígjum enn/);
  assert.match(page, /kynnst nógu mörgum sömu tegundum spurninga er honum aðeins sagt það/);
  const doc = (await fs.readFile(new URL("../../docs/PRIVACY.md", import.meta.url), "utf8")).replace(/\s+/g, " ");
  assert.match(doc, /\*\*Where a pupil stands on Námsleiðin\*\* \(`GET \/teacher\/guide`/);
  assert.match(doc, /let a pupil who was put back choose for themselves again/);
  assert.ok(doc.includes(TEXTS.practiceDuel.notYet.replace(/\.$/, "")), "the doc quotes what the server says");
  assert.ok(doc.includes(TEXTS.practiceDuel.few.split(". ")[0]), "the doc quotes what the server says");
  assert.match(doc, /what the group's guardian decided about the learner's Námsleiðin/);
});
