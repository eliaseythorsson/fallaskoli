/* #164 — the restore rehearsal (scripts/restore-drill.sh).
 *
 * A backup nobody has restored is a hope. The script restores an encrypted
 * backup into a folder of its own and starts a local server on it; here it
 * is run as the owner would run it, on a backup made from a data folder with
 * one administrator and one pupil with progress:
 *   - --check says who is in the backup by role, never by name, and leaves
 *     nothing behind;
 *   - the full run serves the restored accounts: the pupil logs in with the
 *     password from before, and the progress is there;
 *   - a wrong passphrase stops it, and says the website is untouched;
 *   - the restored copy is deleted when the script ends, and the data folder
 *     the backup came from is never written.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "../../server/store.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { seal } from "../../server/backup.mjs";
import { blankState } from "../../src/js/core/state.js";
import { slow } from "../slow.js";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const SCRIPT = path.join(ROOT, "scripts", "restore-drill.sh");
const PASS = "löng lykilsetning fyrir æfingu";
const PW = "gott-lykilord-123";

/** A data folder with an administrator and a pupil with 777 XP, and an encrypted backup of it. */
async function backup() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-drilltest-"));
  const store = createStore(path.join(tmp, "data"));
  await store.init();
  const { salt, hash } = await hashPassword(PW);
  const user = (username, role) => ({ id: newId(), username, name: username, role, status: "active", group: "default",
    salt, hash, created: new Date().toISOString(), lastSeen: new Date().toISOString().slice(0, 10),
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } });
  const pupil = user("aefinganemi", "learner");
  await store.updateUsers((users) => { users.push(user("umsjon", "admin"), pupil); return users; });
  await store.putState(pupil.id, { ...blankState(), xp: 777 });
  const file = path.join(tmp, "fallaskoli-afrit-2026-12-08.json");
  fs.writeFileSync(file, JSON.stringify(await seal(await store.exportAll(), PASS)));
  return { tmp, file, dataDir: path.join(tmp, "data") };
}

const env = (tmp, extra = {}) => ({ PATH: process.env.PATH, HOME: process.env.HOME || tmp, TMPDIR: path.join(tmp, "t"), ...extra });
const leftovers = (tmp) => fs.readdirSync(path.join(tmp, "t")).filter((n) => n.startsWith("fallaskoli-restore."));
const snapshot = (dir) => fs.readdirSync(dir).sort().map((n) => n + ":" + fs.statSync(path.join(dir, n)).mtimeMs).join("|");

test("--check: the backup opens, the roles are counted without a name, and nothing is left behind", async () => {
  const { tmp, file, dataDir } = await backup();
  fs.mkdirSync(path.join(tmp, "t"));
  const before = snapshot(dataDir);
  const r = spawnSync("bash", [SCRIPT, "--check", file], { env: env(tmp, { FALLASKOLI_BACKUP_KEY: PASS }), encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /In the backup: 1 admin, 1 learner\./);
  assert.match(r.stdout, /opens with this passphrase and restores/);
  for (const secret of ["aefinganemi", "umsjon", PASS, PW]) assert.ok(!(r.stdout + r.stderr).includes(secret), "printed: " + secret);
  assert.deepEqual(leftovers(tmp), [], "the restored copy is deleted");
  assert.equal(snapshot(dataDir), before, "the folder the backup came from is not written");
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("a wrong passphrase: it stops, says the website is untouched, and leaves nothing behind", async () => {
  const { tmp, file } = await backup();
  fs.mkdirSync(path.join(tmp, "t"));
  const r = spawnSync("bash", [SCRIPT, "--check", file], { env: env(tmp, { FALLASKOLI_BACKUP_KEY: "ekki rétta setningin" }), encoding: "utf8", timeout: 60000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Röng lykilsetning/);
  assert.match(r.stderr, /the file and the website are untouched/);
  assert.deepEqual(leftovers(tmp), []);
  /* …and a file that is no backup is refused before any passphrase is asked for. */
  const junk = path.join(tmp, "not-a-backup.json");
  fs.writeFileSync(junk, JSON.stringify({ users: [] }));
  const j = spawnSync("bash", [SCRIPT, "--check", junk], { env: env(tmp), encoding: "utf8", timeout: 60000, input: "" });
  assert.notEqual(j.status, 0);
  assert.match(j.stderr, /not an encrypted Fallaskóli backup/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("the full rehearsal: the pupil logs in on the restored copy with the old password, and the progress is there", slow({ timeout: 120000 }), async () => {
  const { tmp, file } = await backup();
  fs.mkdirSync(path.join(tmp, "t"));
  const port = 20000 + Math.floor(process.pid % 20000);
  const child = spawn("bash", [SCRIPT, file], { env: env(tmp, { FALLASKOLI_BACKUP_KEY: PASS, PORT: String(port) }), stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { out += d; });
  const base = `http://127.0.0.1:${port}`;
  try {
    let up = false;
    for (let i = 0; i < 200 && !up; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try { up = (await fetch(base + "/health")).ok; } catch { /* not yet */ }
    }
    assert.ok(up, "the local server did not start:\n" + out);
    assert.match(out, new RegExp(`http://localhost:${port}`));
    const login = await fetch(base + "/auth/login", { method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ username: "aefinganemi", password: PW }) });
    assert.equal(login.status, 200, "the pupil's old password works on the restored copy");
    const cookie = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
    /* The pupil's own export (/account/export) holds the progress. */
    const mine = await fetch(base + "/account/export", { headers: { cookie } });
    assert.equal(mine.status, 200);
    assert.match(await mine.text(), /"xp":\s*777\b/, "the progress is there");
    assert.equal(leftovers(tmp).length, 1, "while it runs, one restored copy");
  } finally {
    child.kill("SIGINT");
    await new Promise((r) => child.on("exit", r));
  }
  assert.deepEqual(leftovers(tmp), [], "the restored copy is deleted when the script ends");
  fs.rmSync(tmp, { recursive: true, force: true });
});
