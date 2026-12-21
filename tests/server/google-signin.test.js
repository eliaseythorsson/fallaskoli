/* Google sign-in, from the redirect to the callback (#323).
 *
 * The callback must only finish a sign-in for the browser that started it.
 * Otherwise somebody can start a sign-in with their own Google account, stop
 * at the callback, and send the link to a pupil, whose browser is then signed
 * in to the other person's account (login CSRF; security review of 28 Nov,
 * finding 5). The state is kept in a short cookie as well as on the server,
 * and the two must match.
 *
 * Google itself is not called: the token exchange is handed a fake `fetch`
 * (createApp's `googleFetch`) that answers with an id_token for `SUB`.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../server/server.mjs";
import { OAUTH_COOKIE } from "../../server/auth.mjs";

const SUB = "google-sub-1234567890";
let base, dir, app, exchanges = 0;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const fakeGoogle = async () => {
  exchanges++;
  return { ok: true, status: 200, json: async () => ({ id_token: `${b64({ alg: "none" })}.${b64({ sub: SUB })}.sig` }) };
};

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-google-"));
  app = createApp({ dataDir: dir, secureCookies: false, googleFetch: fakeGoogle,
    env: { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" } });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, r));
  base = "http://127.0.0.1:" + app.server.address().port;
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

const get = (p, cookie) => fetch(base + p, { redirect: "manual", headers: cookie ? { Cookie: cookie } : {} });

/** Start a sign-in as a browser would: the state Google is sent, and the cookie set. */
async function start() {
  const r = await get("/auth/google");
  assert.equal(r.status, 302);
  const state = new URL(r.headers.get("location")).searchParams.get("state");
  const set = r.headers.get("set-cookie") || "";
  const cookie = set.split(";")[0];
  return { state, cookie, set };
}

const googleUsers = async () => (await app.store.users()).filter((u) => u.google === SUB);

test("the redirect to Google sets a short, HttpOnly, Lax cookie with the state, for /auth/google only", async () => {
  const { state, cookie, set } = await start();
  assert.ok(state && state.length >= 32);
  assert.equal(cookie, `${OAUTH_COOKIE}=${state}`);
  for (const part of ["HttpOnly", "SameSite=Lax", "Path=/auth/google", "Max-Age=600"])
    assert.ok(set.includes(part), `the cookie says ${part}: ${set}`);
});

test("over https the state cookie is Secure, when it is set and when it is cleared; over plain http it is not", async () => {
  /* A server of its own: the one above has Secure switched off. */
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-google-https-"));
  const a = createApp({ dataDir: d, googleFetch: fakeGoogle,
    env: { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" } });
  await a.store.init();
  await new Promise((r) => a.server.listen(0, r));
  try {
    const cookieOf = async (p, proto) => {
      const r = await fetch(`http://127.0.0.1:${a.server.address().port}${p}`,
        { redirect: "manual", headers: { "X-Forwarded-Proto": proto } });
      const set = r.headers.get("set-cookie") || "";
      assert.ok(set.startsWith(`${OAUTH_COOKIE}=`), `${p} sets the state cookie: ${set}`);
      return set;
    };
    for (const p of ["/auth/google", "/auth/google/callback?state=x&code=y"]) {
      assert.match(await cookieOf(p, "https"), /;\s*Secure/, `${p} over https`);
      assert.doesNotMatch(await cookieOf(p, "http"), /;\s*Secure/, `${p} over http`);
    }
  } finally {
    await new Promise((r) => a.server.close(r));
    await fs.rm(d, { recursive: true, force: true });
  }
});

test("a callback link opened in a browser that did not start the sign-in finishes nothing", async () => {
  /* The other person's sign-in, stopped at the callback. */
  const theirs = await start();
  const link = `/auth/google/callback?state=${theirs.state}&code=c1`;

  /* The pupil opens it: no cookie at all. */
  const before = exchanges;
  const r = await get(link);
  assert.equal(r.status, 400);
  assert.ok(!(r.headers.get("set-cookie") || "").startsWith("fallaskoli="), "no session was started");
  assert.equal(exchanges, before, "the code was not even exchanged");
  assert.deepEqual(await googleUsers(), []);

  /* The pupil had started a sign-in of their own: their cookie, the other state. */
  const theirs2 = await start();
  const mine = await start();
  const r2 = await get(`/auth/google/callback?state=${theirs2.state}&code=c2`, mine.cookie);
  assert.equal(r2.status, 400);
  assert.equal(exchanges, before);
  assert.deepEqual(await googleUsers(), []);
});

test("the browser that started the sign-in finishes it, once, and the cookie is cleared", async () => {
  const { state, cookie } = await start();
  const r = await get(`/auth/google/callback?state=${state}&code=c3`, cookie);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), "/?bid=1", "a new Google account waits to be admitted");
  assert.match(r.headers.get("set-cookie") || "", new RegExp(`${OAUTH_COOKIE}=;.*Max-Age=0`));
  assert.equal((await googleUsers()).length, 1);

  /* The same state again, cookie and all: spent. */
  assert.equal((await get(`/auth/google/callback?state=${state}&code=c4`, cookie)).status, 400);
  assert.equal((await googleUsers()).length, 1);
});

test("an admitted account signs in: the session cookie is set and the state cookie cleared", async () => {
  await app.store.updateUsers((users) => {
    const u = users.find((x) => x.google === SUB);
    u.status = "active";
    return users;
  });
  const { state, cookie } = await start();
  const r = await get(`/auth/google/callback?state=${state}&code=c5`, cookie);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), "/");
  const set = r.headers.getSetCookie();
  assert.ok(set.some((c) => /^fallaskoli=[0-9a-f]{64};/.test(c)), "a session was started");
  assert.ok(set.some((c) => c.startsWith(`${OAUTH_COOKIE}=;`) && c.includes("Max-Age=0")), "the state cookie was cleared");
  const session = set.find((c) => c.startsWith("fallaskoli=")).split(";")[0];
  const me = await fetch(base + "/auth/me", { headers: { Cookie: session } });
  assert.equal(me.status, 200);
});
