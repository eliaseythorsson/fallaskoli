/* The administrator's routes: who is refused, and the rules of groups and
 * invitations (#327). Real HTTP against a server of its own, as http.test.js.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp, DEFAULT_GROUP } from "../../server/server.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { blankState } from "../../src/js/core/state.js";

const PW = "lykilordid-mitt";
const SERVER = new URL("../../server/", import.meta.url);
let base, dir, app, admin;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-admin-"));
  app = createApp({ dataDir: dir, secureCookies: false, env: {} });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, r));
  base = "http://127.0.0.1:" + app.server.address().port;
  admin = await loggedIn("umsjon", "admin");
});
after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

function client() {
  let cookie = null;
  return async (method, p, body) => {
    const r = await fetch(base + p, { method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await r.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: r.status, data };
  };
}
async function makeUser(username, role, group) {
  const { salt, hash } = await hashPassword(PW);
  const user = { id: newId(), username, name: username, role, status: "active", salt, hash, ...(group ? { group } : {}),
    share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, user]);
  return user;
}
async function loggedIn(username, role) {
  await makeUser(username, role);
  const c = client();
  assert.equal((await c("POST", "/auth/login", { username, password: PW })).status, 200);
  return c;
}

/* Every `on("METHOD", "/admin/…"` or `on("METHOD", /^\\/admin\\/…$/` in
   server/, read from the source, so a new route is here the day it is written. */
async function adminRoutes() {
  const out = [];
  for (const f of (await fs.readdir(SERVER)).filter((x) => x.endsWith(".mjs"))) {
    const src = await fs.readFile(new URL(f, SERVER), "utf8");
    for (const m of src.matchAll(/\bon\("([A-Z]+)",\s*(?:"(\/admin[^"]*)"|\/\^(\\\/admin.*?)\$\/)/g))
      out.push([m[1], m[2] || m[3].replace(/\([^)]*\)/g, "abcdef123456").replaceAll("\\/", "/")]);
  }
  return out;
}

test("every /admin route refuses a learner, a guardian and somebody not logged in", async () => {
  const routes = await adminRoutes();
  const named = routes.map(([m, p]) => `${m} ${p}`);
  for (const r of ["GET /admin/audit", "DELETE /admin/groups/abcdef123456", "PUT /admin/users/abcdef123456/policy"])
    assert.ok(named.includes(r), `${r} was not found in the source: ${named.join(", ")}`);
  const learner = await loggedIn("nemandi", "learner"), guardian = await loggedIn("forsja", "guardian");
  for (const [m, p] of routes) {
    const body = m === "GET" || m === "DELETE" ? undefined : {};
    assert.equal((await client()(m, p, body)).status, 401, `${m} ${p}, not logged in`);
    assert.equal((await learner(m, p, body)).status, 403, `${m} ${p}, a learner`);
    assert.equal((await guardian(m, p, body)).status, 403, `${m} ${p}, a guardian`);
  }
});

const newGroup = async (name) => (await admin("POST", "/admin/groups", { name })).data.group.id;
const groupsNow = async () => (await admin("GET", "/admin/groups")).data;

test("the default group is not deleted", async () => {
  assert.equal((await admin("DELETE", `/admin/groups/${DEFAULT_GROUP}`)).status, 400);
  assert.ok((await groupsNow()).some((g) => g.id === DEFAULT_GROUP));
  /* With nobody in it, too: the rule is its own, not the one about users. */
  const users = await app.store.users();
  const elsewhere = await newGroup("Allir hinir");
  await app.store.updateUsers((list) => list.map((u) => ({ ...u, group: elsewhere })));
  const r = await admin("DELETE", `/admin/groups/${DEFAULT_GROUP}`);
  await app.store.updateUsers(() => users);
  assert.equal(r.status, 400);
  assert.match(r.data.error, /aðalhópnum/);
  assert.ok((await groupsNow()).some((g) => g.id === DEFAULT_GROUP));
});

test("a group that still has users is not deleted, and keeps its invitations and assignments", async () => {
  const id = await newGroup("Bekkur með nemanda");
  await makeUser("ibekknum", "learner", id);
  const invite = (await admin("POST", "/admin/invites", { group: id, max: 3 })).data.invite;
  const due = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  assert.equal((await admin("POST", "/teacher/assignments",
    { group: id, target: { kind: "skill", id: "nafnord" }, n: 5, due })).status, 200);

  const r = await admin("DELETE", `/admin/groups/${id}`);
  assert.equal(r.status, 400);
  assert.match(r.data.error, /annan hóp/);
  assert.deepEqual((await groupsNow()).find((g) => g.id === id), { id, name: "Bekkur með nemanda", users: 1 });
  assert.ok((await app.store.invites()).some((i) => i.id === invite.id), "its invitation is gone");
  assert.equal((await app.store.assignments()).filter((a) => a.group === id).length, 1, "its assignment is gone");
});

test("a group's name is 2 to 40 characters without angle brackets, when made and when renamed", async () => {
  const id = await newGroup("Upphaflegt");
  const count = (await groupsNow()).length;
  for (const name of [undefined, "", "a", "  a  ", "a".repeat(41), "<b>hópur", "a>b"]) {
    assert.equal((await admin("POST", "/admin/groups", { name })).status, 400, `made: ${name}`);
    assert.equal((await admin("POST", `/admin/groups/${id}`, { name })).status, 400, `renamed: ${name}`);
  }
  assert.equal((await groupsNow()).length, count);
  assert.equal((await groupsNow()).find((g) => g.id === id).name, "Upphaflegt");
  for (const name of ["ab", "a".repeat(40)]) {
    assert.equal((await admin("POST", `/admin/groups/${id}`, { name })).status, 200, name);
    assert.equal((await groupsNow()).find((g) => g.id === id).name, name);
  }
});

test("renaming a group that does not exist is 404 and makes none", async () => {
  const count = (await groupsNow()).length;
  assert.equal((await admin("POST", "/admin/groups/enginn", { name: "Enginn hópur" })).status, 404);
  assert.equal((await groupsNow()).length, count);
});

test("an invitation is good for 1 to 40 accounts, and an unknown group means the default one", async () => {
  const id = await newGroup("Boðshópur");
  const make = async (body) => (await admin("POST", "/admin/invites", body)).data.invite;
  for (const [max, want] of [[-3, 1], [0, 1], [1, 1], [40, 40], [41, 40], [9999, 40], ["bull", 1]])
    assert.equal((await make({ group: id, max })).max, want, `max ${max}`);
  assert.equal((await make({ group: id })).group, id);
  for (const group of ["enginn", undefined]) {
    const made = await make({ group });
    assert.equal(made.group, DEFAULT_GROUP, `group ${group}`);
    assert.equal((await app.store.invites()).find((i) => i.id === made.id).group, DEFAULT_GROUP);
  }
});

/* What the trail holds after `before` lines, without the times, newest last. */
const trailSince = async (before) => (await app.store.audit()).slice(before).map(({ at, ...e }) => e);
const trailLength = async () => (await app.store.audit()).length;

test("resetting or writing somebody else's progress is in the trail; one's own is not", async () => {
  const me = (await app.store.users()).find((u) => u.username === "umsjon").id;
  const pupil = await loggedIn("slodi", "learner");
  const id = (await app.store.users()).find((u) => u.username === "slodi").id;
  let n = await trailLength();
  assert.equal((await pupil("PUT", `/state/${id}`, { ...blankState(), xp: 5 })).status, 200);
  assert.equal((await pupil("DELETE", `/state/${id}`)).status, 204);
  assert.deepEqual(await trailSince(n), []);

  assert.equal((await admin("PUT", `/state/${id}`, { ...blankState(), xp: 7, nickname: "Leynigestur" })).status, 200);
  assert.equal((await admin("DELETE", `/state/${id}`)).status, 204);
  assert.deepEqual(await trailSince(n), [
    { by: me, act: "skrifaði yfir framvindu", target: id },
    { by: me, act: "núllstillti framvindu", target: id },
  ]);
  /* A refused write changed nothing. */
  n = await trailLength();
  assert.equal((await admin("PUT", `/state/${newId()}`, blankState())).status, 404);
  assert.deepEqual(await trailSince(n), []);
});

test("a new name for a user or a group is in the trail by id, and never the name", async () => {
  const u = await makeUser("nafnlaus", "learner");
  const group = await newGroup("Gamla heitið");
  const n = await trailLength();
  assert.equal((await admin("POST", `/admin/users/${u.id}`, { name: "Leynigestur" })).status, 200);
  assert.equal((await admin("POST", `/admin/users/${u.id}`, { name: "Leynigestur" })).status, 200);
  assert.equal((await admin("POST", `/admin/groups/${group}`, { name: "Nýja heitið" })).status, 200);
  assert.equal((await admin("POST", `/admin/groups/${group}`, { name: "Nýja heitið" })).status, 200);
  const lines = (await trailSince(n)).map(({ by, ...e }) => e);
  assert.deepEqual(lines, [{ act: "breytti nafni", target: u.id }, { act: "breytti heiti hóps", note: group }],
    "one line each, and none for a name that was the same");
});

test("judging an error report is in the trail: which report and what it became, never the note", async () => {
  const pupil = await loggedIn("tilkynnir", "learner");
  const { id } = (await pupil("POST", "/reports", { kind: "villa", note: "Leyndarmál" })).data;
  const n = await trailLength();
  const say = (body) => admin("POST", `/admin/reports/${id}`, body);
  assert.equal((await say({ status: "ekkivilla", adminNote: "Trúnaðarmál" })).status, 200);
  assert.equal((await say({ status: "ekkivilla", adminNote: "Trúnaðarmál" })).status, 200);
  assert.equal((await say({ adminNote: "Annað trúnaðarmál" })).status, 200);
  assert.deepEqual((await trailSince(n)).map(({ by, ...e }) => e), [
    { act: "breytti stöðu villutilkynningar", note: `${id}: Ekki villa` },
    { act: "breytti athugasemd við villutilkynningu", note: id },
  ]);
});
