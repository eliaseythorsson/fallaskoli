/* #158 — the weekly encrypted backup to Cloudflare R2 (.github/workflows/backup.yml,
 * tools/offsite-backup.mjs).
 *
 * The bucket, its keys and the passphrase do not exist yet (#162), so the
 * workflow is run here, step by step, as its own shell, with `flyctl`, `aws`
 * and `curl` replaced by stand-ins: `flyctl ssh console` runs the command on
 * this machine against a data folder made for the test, and the "bucket" is a
 * folder. What is checked:
 *   - without the secrets every step is skipped and the run is green, with a notice;
 *   - with them, the file in the bucket is encrypted, opens with the passphrase
 *     and holds the accounts and progress;
 *   - nothing the run prints holds the passphrase, a key, the bucket, a
 *     username or a password hash (the log of a public repository is public);
 *   - old backups are deleted by age so that none outlives what /personuvernd
 *     promises (server/privacy.mjs RETENTION.backupDays), and nothing else in
 *     the bucket is touched.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OFFSITE, objectKey, maxAgeDays, expired, checkEnvelope } from "../../tools/offsite-backup.mjs";
import { seal, open } from "../../server/backup.mjs";
import { privacyConfig, privacyPage, RETENTION } from "../../server/privacy.mjs";
import { createStore } from "../../server/store.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const WORKFLOW = fs.readFileSync(path.join(ROOT, ".github/workflows/backup.yml"), "utf8");
const DAY = 86400000;

/** The steps of the workflow: name, `if:` and the `run: |` block, as written. */
function steps(text) {
  const lines = text.slice(text.indexOf("    steps:")).split("\n");
  const out = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const start = /^ {6}- (name|uses): (.*)$/.exec(l);
    if (start) { cur = { name: start[2], uses: start[1] === "uses", if: null, run: null, env: {} }; out.push(cur); continue; }
    if (!cur) continue;
    if (/^ {8}env:\s*$/.test(l)) {
      while (i + 1 < lines.length && /^ {10}\w+: /.test(lines[i + 1])) {
        const m = /^ {10}(\w+): (.*)$/.exec(lines[++i]);
        cur.env[m[1]] = m[2];
      }
    }
    const cond = /^ {8}if: (.*)$/.exec(l);
    if (cond) cur.if = cond[1];
    if (/^ {8}run: \|\s*$/.test(l)) {
      const body = [];
      while (i + 1 < lines.length && (/^ {10}/.test(lines[i + 1]) || lines[i + 1].trim() === "")) body.push(lines[++i].slice(10));
      cur.run = body.join("\n");
    }
  }
  return out;
}
const STEPS = steps(WORKFLOW);

/** The job's own `env:` (not a step's). */
function jobEnvBlock(text) {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => /^ {4}env:\s*$/.test(l));
  const env = {};
  for (let i = at + 1; at >= 0 && i < lines.length; i++) {
    if (/^ {6}#/.test(lines[i])) continue;
    const m = /^ {6}(\w+): (.*)$/.exec(lines[i]);
    if (!m) break;
    env[m[1]] = m[2];
  }
  return env;
}
const JOB_ENV = jobEnvBlock(WORKFLOW);

/** A value as Actions would give it: `${{ secrets.X }}` / `${{ vars.X }}`, empty when unset. */
function resolve(env, { secrets = {}, vars = {} }) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    const m = /^\$\{\{ (secrets|vars)\.(\w+) \}\}$/.exec(v);
    out[k] = m ? ((m[1] === "secrets" ? secrets : vars)[m[2]] || "") : v.replace(/^"(.*)"$/, "$1");
  }
  return out;
}
const step = (name) => STEPS.find((s) => s.name === name);

/* ---------- the stand-ins for flyctl, aws and curl ---------- */

function standIns(dir) {
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  const write = (name, body) => fs.writeFileSync(path.join(bin, name), body, { mode: 0o755 });
  write("curl", `#!/bin/sh\necho '{"ok":true}'\n`);
  /* flyctl: `ssh console -a APP -C CMD` runs CMD here, in the repository, as the
     server would in /app; `ssh sftp get -a APP REMOTE LOCAL` copies. */
  write("flyctl", `#!/usr/bin/env node
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const a = process.argv.slice(2);
const drop = (xs) => xs.filter((x, i) => x !== "-a" && xs[i - 1] !== "-a");
if (a[0] === "ssh" && a[1] === "console") {
  const cmd = a[a.indexOf("-C") + 1];
  const r = spawnSync("sh", ["-c", cmd], { cwd: process.env.STANDIN_REPO, stdio: "inherit" });
  process.exit(r.status ?? 1);
}
if (a[0] === "ssh" && a[1] === "sftp" && a[2] === "get") {
  const [remote, local] = drop(a.slice(3));
  if (fs.existsSync(local)) { console.error("file exists"); process.exit(1); }
  fs.copyFileSync(remote, local);
  console.log(fs.statSync(local).size + " bytes written to " + local);
  process.exit(0);
}
console.error("flyctl stand-in: " + a.join(" ")); process.exit(2);
`);
  /* aws: the bucket is the folder $STANDIN_R2/<bucket>. */
  write("aws", `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
const a = process.argv.slice(2);
const opt = (k) => a[a.indexOf(k) + 1];
if (!opt("--endpoint-url").startsWith("https://")) { console.error("no endpoint"); process.exit(2); }
for (const k of ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"]) if (!process.env[k]) process.exit(3);
const root = process.env.STANDIN_R2;
if (a[0] === "s3" && a[1] === "cp") {
  const m = /^s3:\\/\\/([^/]+)\\/(.+)$/.exec(a[3]);
  if (!m) { console.error(JSON.stringify(a)); process.exit(4); }
  const to = path.join(root, m[1], m[2]);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(a[2], to);
  process.exit(0);
}
const bucket = path.join(root, opt("--bucket"));
if (a[1] === "head-object") { console.log(fs.statSync(path.join(bucket, opt("--key"))).size); process.exit(0); }
if (a[1] === "delete-object") { fs.rmSync(path.join(bucket, opt("--key"))); console.log("{}"); process.exit(0); }
if (a[1] === "list-objects-v2") {
  const prefix = opt("--prefix");
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const Contents = walk(bucket).map((f) => ({ Key: path.relative(bucket, f),
    LastModified: path.relative(bucket, f) === process.env.STANDIN_UNDATED ? "?" : fs.statSync(f).mtime.toISOString(),
    Size: fs.statSync(f).size })).filter((o) => o.Key.startsWith(prefix));
  console.log(JSON.stringify(Contents.length ? { Contents, RequestCharged: null } : { RequestCharged: null }));
  process.exit(0);
}
console.error("aws stand-in: " + a.join(" ")); process.exit(2);
`);
  return bin;
}

/** Run the workflow's steps in order, as Actions would: `if:` honoured, each
    `run:` in bash -eo pipefail, GITHUB_OUTPUT/GITHUB_ENV carried forward. */
function runWorkflow(dir, { secrets = {}, vars = {}, extra = {} }) {
  const work = path.join(dir, "work");
  fs.mkdirSync(work);
  for (const f of ["fly.toml", "tools", "server", "src", "package.json"]) fs.symlinkSync(path.join(ROOT, f), path.join(work, f));
  const files = Object.fromEntries(["out", "env", "summary"].map((k) => [k, path.join(dir, "gh-" + k)]));
  const outputs = {};
  let carried = {};
  let failed = false;
  const log = [];
  for (const s of STEPS) {
    let run = true;
    if (s.if) {
      const always = /always\(\)/.test(s.if);
      const okNeeded = /steps\.setup\.outputs\.ok == 'true'/.test(s.if);
      run = (!failed || always) && (!okNeeded || outputs.ok === "true");
    } else run = !failed;
    if (!run || !s.run) { log.push({ name: s.name, skipped: !run }); continue; }
    fs.writeFileSync(files.out, ""); fs.writeFileSync(files.env, "");
    const r = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", s.run], {
      cwd: work, encoding: "utf8",
      env: { PATH: path.join(dir, "bin") + ":" + process.env.PATH, HOME: dir,
        ...resolve(JOB_ENV, { secrets, vars }), ...carried, ...resolve(s.env, { secrets, vars }), ...extra,
        GITHUB_OUTPUT: files.out, GITHUB_ENV: files.env, GITHUB_STEP_SUMMARY: files.summary },
    });
    log.push({ name: s.name, status: r.status, stdout: r.stdout, stderr: r.stderr });
    if (r.status !== 0) failed = true;
    for (const l of fs.readFileSync(files.out, "utf8").split("\n")) { const m = /^(\w+)=(.*)$/.exec(l); if (m && s.name === "Is the backup set up?") outputs[m[1]] = m[2]; }
    for (const l of fs.readFileSync(files.env, "utf8").split("\n")) { const m = /^(\w+)=(.*)$/.exec(l); if (m) carried[m[1]] = m[2]; }
  }
  const summary = fs.existsSync(files.summary) ? fs.readFileSync(files.summary, "utf8") : "";
  return { log, failed, outputs, summary, text: log.map((l) => (l.stdout || "") + (l.stderr || "")).join("\n") + summary };
}

const PASS = "prufu-lykilsetning til að prófa afritið";
/** The repository's secrets, by their names on GitHub. */
const SECRETS = {
  FLY_API_TOKEN: "FlyV1 fm2_prufutokinn-sem-ma-ekki-sjast",
  R2_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
  R2_BUCKET: "leynifata-prufa",
  R2_ACCESS_KEY_ID: "AKIDPRUFAEKKISYNA",
  R2_SECRET_ACCESS_KEY: "leynilykill/sem+ma=aldrei-sjast",
};

/* ---------- the workflow ---------- */

test("the workflow: weekly and by hand, its GitHub token only reads the repository, and every step after the check depends on it", () => {
  assert.match(WORKFLOW, /^\s*schedule:\s*\n\s*- cron: "(\d+) (\d+) \* \* ([0-6])"/m, "once a week, on one day");
  assert.equal(OFFSITE.everyDays, 7);
  assert.match(WORKFLOW, /^\s*workflow_dispatch:/m);
  assert.match(WORKFLOW, /^permissions:\s*\n\s+contents: read\s*$/m);
  assert.equal(STEPS[0].name, "actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0");
  assert.equal(STEPS[1].name, "Is the backup set up?");
  assert.equal(STEPS[1].if, null, "the check itself always runs");
  for (const s of STEPS.slice(2)) assert.match(s.if || "", /steps\.setup\.outputs\.ok == 'true'/, `"${s.name}" must wait for the check`);
  assert.match(step("Delete backups older than the privacy notice allows").if, /always\(\)/, "old backups go even when today's failed");
  /* Each secret only where it is used: not job-wide, never to an outside action. */
  assert.doesNotMatch(JSON.stringify(JOB_ENV), /secrets\./, "a secret in the job's env reaches every action");
  assert.ok(Object.keys(JOB_ENV).length > 3, "the job's env was read");
  for (const s of STEPS.filter((x) => x.uses)) assert.deepEqual(s.env, {}, `${s.name} gets an env`);
  const uses = (s) => Object.values(s.env).filter((v) => /secrets\./.test(v)).map((v) => /secrets\.(\w+)/.exec(v)[1]).sort();
  assert.deepEqual(uses(step("Wake the website")), []);
  for (const n of ["Make the encrypted backup on the server", "Fetch it, without printing it", "Remove the copies"])
    assert.deepEqual(uses(step(n)), ["FLY_API_TOKEN"], n);
  for (const n of ["Upload it to R2", "Delete backups older than the privacy notice allows"])
    assert.deepEqual(uses(step(n)), ["R2_ACCESS_KEY_ID", "R2_ACCOUNT_ID", "R2_BUCKET", "R2_SECRET_ACCESS_KEY"], n);
  /* The passphrase is the server's: GitHub never has it. */
  assert.doesNotMatch(WORKFLOW, /secrets\.FALLASKOLI_BACKUP_KEY|FALLASKOLI_BACKUP_KEY=/);
  /* No shell tracing, which would print every expanded secret. */
  assert.doesNotMatch(WORKFLOW, /set -x|set -o xtrace|ACTIONS_STEP_DEBUG/);
  /* Plain shell in every step: an expression inside `run:` is pasted in before bash sees it. */
  for (const s of STEPS) if (s.run) assert.doesNotMatch(s.run, /\$\{\{/, `"${s.name}" puts an expression in its script`);
});

test("without the secrets, nothing is done and the run is green, with a notice naming what is missing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-offsite-"));
  try {
    standIns(dir);
    const r = runWorkflow(dir, { secrets: { FLY_API_TOKEN: SECRETS.FLY_API_TOKEN },
      extra: { STANDIN_REPO: ROOT, STANDIN_R2: path.join(dir, "r2") } });
    assert.equal(r.failed, false);
    assert.equal(r.outputs.ok, "false");
    assert.match(r.text, /::notice title=Backup not set up yet::Missing secret\(s\): R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET\./);
    assert.deepEqual(r.log.filter((l) => l.status !== undefined).map((l) => l.name), ["Is the backup set up?"]);
    assert.equal(fs.existsSync(path.join(dir, "r2")), false, "nothing uploaded");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a full run: the bucket gets one encrypted backup that restores everything, old ones go, and the log shows no secret or person", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-offsite-"));
  try {
    standIns(dir);
    /* The server's data. */
    const data = path.join(dir, "data");
    const store = createStore(data);
    await store.init();
    const user = { id: "u-prufa-1", username: "sigga-prufunemandi", nick: "Sigga Prufa",
      hash: "scrypt$16384$8$1$prufusalt$PRUFUHASH-SEM-MA-EKKI-SJAST", role: "learner", status: "active" };
    await store.saveUsers([user]);
    await store.putState(user.id, { xp: 424242, words: { "hestur": { c: 3 } } });
    /* The bucket: backups 21, 23 and 40 days old, and a file that is not ours. */
    const bucket = path.join(dir, "r2", SECRETS.R2_BUCKET);
    fs.mkdirSync(path.join(bucket, "afrit"), { recursive: true });
    const old = (days, name = objectKey(new Date(Date.now() - days * DAY))) => {
      const f = path.join(bucket, name);
      fs.writeFileSync(f, "{}");
      const t = new Date(Date.now() - days * DAY);
      fs.utimesSync(f, t, t);
      return name;
    };
    const k21 = old(21), k23 = old(23), k40 = old(40), other = old(100, "afrit/eitthvad-annad.txt");

    const remote = path.join(dir, "server-tmp", "fallaskoli-afrit.json");
    fs.mkdirSync(path.dirname(remote));
    const r = runWorkflow(dir, { secrets: SECRETS, extra: { STANDIN_REPO: ROOT, STANDIN_R2: path.join(dir, "r2"),
      REMOTE_FILE: remote,
      /* What the server has and GitHub does not: */
      FALLASKOLI_DATA: data, FALLASKOLI_BACKUP_KEY: PASS } });
    assert.equal(r.failed, false, JSON.stringify(r.log, null, 1));
    assert.equal(r.outputs.ok, "true");

    /* The bucket now: the new backup, the 21-day one, and the other file. */
    const now = fs.readdirSync(path.join(bucket, "afrit")).map((f) => "afrit/" + f).sort();
    const fresh = now.filter((k) => ![k21, k23, k40, other].includes(k));
    assert.equal(fresh.length, 1, now.join());
    assert.deepEqual(now, [k21, other, fresh[0]].sort());
    assert.match(fresh[0], /^afrit\/fallaskoli-afrit-\d{4}-\d{2}-\d{2}T\d{4}Z\.json$/);
    assert.match(r.text, new RegExp(`Deleted ${k23.replace(/[.]/g, "\\.")}\\.`));
    assert.match(r.text, new RegExp(`Deleted ${k40.replace(/[.]/g, "\\.")}\\.`));

    /* Encrypted; opens with the passphrase; holds the account and its progress. */
    const text = fs.readFileSync(path.join(bucket, fresh[0]), "utf8");
    for (const plain of [user.username, user.nick, user.hash, "hestur", "424242"]) assert.equal(text.includes(plain), false, plain);
    checkEnvelope(text);
    await assert.rejects(open(JSON.parse(text), "röng lykilsetning í prófinu"), /Röng lykilsetning/);
    const all = await open(JSON.parse(text), PASS);
    assert.deepEqual(all.users, [user]);
    assert.equal(all.states[user.id].state.xp, 424242);

    /* The log: no secret, no person, not even how many accounts there are. */
    for (const s of [PASS, ...Object.values(SECRETS), user.username, user.nick, user.hash, "prufusalt", "notendur"])
      assert.equal(r.text.includes(s), false, `the log shows "${s}"`);
    assert.match(r.summary, /Backup made: `afrit\/fallaskoli-afrit-/);
    /* No copy left on the server or the runner. */
    assert.equal(fs.existsSync(remote), false);
    assert.equal(fs.existsSync(path.join(dir, "work", "afrit.json")), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a passphrase that is too short: the run fails, says why, and does not print it", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-offsite-"));
  try {
    standIns(dir);
    const data = path.join(dir, "data");
    await createStore(data).init();
    const remote = path.join(dir, "fallaskoli-afrit.json");
    fs.mkdirSync(path.join(dir, "r2", SECRETS.R2_BUCKET), { recursive: true });
    const r = runWorkflow(dir, { secrets: SECRETS, extra: { STANDIN_REPO: ROOT, STANDIN_R2: path.join(dir, "r2"),
      REMOTE_FILE: remote, FALLASKOLI_DATA: data, FALLASKOLI_BACKUP_KEY: "stutt-lykil" } });
    assert.equal(r.failed, true);
    const made = r.log.find((l) => l.name === "Make the encrypted backup on the server");
    assert.notEqual(made.status, 0);
    assert.match(r.text, /FALLASKOLI_BACKUP_KEY/);
    assert.equal(r.text.includes("stutt-lykil"), false);
    assert.equal(r.log.find((l) => l.name === "Upload it to R2").skipped, true);
    assert.equal(r.log.find((l) => l.name === "Delete backups older than the privacy notice allows").status, 0, "the old ones go all the same");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("an object in the bucket without a readable date: the others are still deleted, it is left, and the run goes red", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-offsite-"));
  try {
    standIns(dir);
    const data = path.join(dir, "data");
    await createStore(data).init();
    const bucket = path.join(dir, "r2", SECRETS.R2_BUCKET, "afrit");
    fs.mkdirSync(bucket, { recursive: true });
    const put = (days) => {
      const name = objectKey(new Date(Date.now() - days * DAY));
      const t = new Date(Date.now() - days * DAY);
      fs.writeFileSync(path.join(bucket, path.basename(name)), "{}");
      fs.utimesSync(path.join(bucket, path.basename(name)), t, t);
      return name;
    };
    const k40 = put(40), odd = put(50);
    const r = runWorkflow(dir, { secrets: SECRETS, extra: { STANDIN_REPO: ROOT, STANDIN_R2: path.join(dir, "r2"),
      STANDIN_UNDATED: odd, REMOTE_FILE: path.join(dir, "fallaskoli-afrit.json"),
      FALLASKOLI_DATA: data, FALLASKOLI_BACKUP_KEY: PASS } });
    assert.equal(r.failed, true);
    assert.equal(r.log.find((l) => l.name === "Upload it to R2").status, 0, "today's backup was made");
    assert.equal(r.log.find((l) => l.name === "Delete backups older than the privacy notice allows").status, 1);
    assert.match(r.text, /::error title=An old backup may be left::/);
    assert.match(r.text, new RegExp(`No date the run can read on ${odd.replace(/[.]/g, "\\.")}`));
    const left = fs.readdirSync(bucket).map((f) => "afrit/" + f);
    assert.ok(!left.includes(k40), "the dated old one is deleted");
    assert.ok(left.includes(odd), "the undated one is left");
    assert.equal(r.log.find((l) => l.name === "Remove the copies").status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/* ---------- what may leave the server ---------- */

test("check: an encrypted backup passes; plain data, or an envelope with anything added, does not — and the error quotes nothing", async () => {
  const all = { v: 1, users: [{ username: "sigga-prufunemandi", hash: "scrypt$x" }], states: {} };
  const env = await seal(all, PASS);
  const ok = checkEnvelope(JSON.stringify(env));
  assert.equal(ok.at, env.at);
  const bad = [
    JSON.stringify(all),
    JSON.stringify({ ...env, users: all.users }),
    JSON.stringify({ ...env, data: "sigga-prufunemandi" }),
    JSON.stringify({ ...env, data: "" }),
    "sigga-prufunemandi is not JSON",
    JSON.stringify({ ...env, v: 2 }),
    /* Plain data dressed as the envelope: base64 of JSON, of text. */
    JSON.stringify({ ...env, data: Buffer.from(JSON.stringify(all)).toString("base64") }),
    JSON.stringify({ ...env, data: Buffer.from(" " + JSON.stringify(all)).toString("base64") }),
    JSON.stringify({ ...env, data: Buffer.from("sigga-prufunemandi scrypt$x ".repeat(5)).toString("base64") }),
  ];
  for (const t of bad) {
    assert.throws(() => checkEnvelope(t), (e) => !e.message.includes("sigga") && !e.message.includes("scrypt$"));
  }
  /* As the workflow runs it: a plain file stops the run before the upload. */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-offsite-"));
  try {
    const f = path.join(dir, "afrit.json");
    for (const [text, status] of [[bad[0], 1], [JSON.stringify(env), 0]]) {
      fs.writeFileSync(f, text);
      const r = spawnSync(process.execPath, [path.join(ROOT, "tools/offsite-backup.mjs"), "check", f], { encoding: "utf8" });
      assert.equal(r.status, status, r.stderr);
      assert.equal((r.stdout + r.stderr).includes("sigga"), false);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/* #207: ciphertext is noise, and noise sometimes starts with `{`, `[`, `"` or a
   space. The check used to refuse those, about one real backup in 80. */
const noiseEnvelope = (data) => ({ fallaskoli: "afrit", v: 1, at: new Date().toISOString(), kdf: "scrypt",
  cipher: "aes-256-gcm", salt: crypto.randomBytes(16).toString("base64"), iv: crypto.randomBytes(12).toString("base64"),
  tag: crypto.randomBytes(16).toString("base64"), data: data.toString("base64") });

test("check: ciphertext that happens to start like JSON or text is still a backup; every one of 10,000 passes", () => {
  for (const start of ["{", "[", "\"", " {", "\t[", "\r\n\"", "\u00a0{", " ", "\n"]) {
    const data = Buffer.concat([Buffer.from(start, "latin1"), crypto.randomBytes(200)]);
    assert.doesNotThrow(() => checkEnvelope(JSON.stringify(noiseEnvelope(data))), JSON.stringify(start));
  }
  /* The old check refused about 125 of these. */
  let refused = 0;
  for (let i = 0; i < 10000; i++) {
    try { checkEnvelope(JSON.stringify(noiseEnvelope(crypto.randomBytes(64 + (i % 500))))); } catch { refused++; }
  }
  assert.equal(refused, 0, `${refused} of 10,000 random ciphertexts refused`);
});

test("check: plain text is refused however it starts, Icelandic letters included, and so is a plain header on noise", () => {
  const icelandic = "Þórður og Guðrún æfðu sig í fallbeygingu á þriðjudögum: hestur, hest, hesti, hests. Ægir sá ýsu og þorsk. ";
  const plain = [
    Buffer.from(icelandic.repeat(5)),
    Buffer.from("þ" + JSON.stringify({ users: [{ username: "sigga-prufunemandi", nick: "Þóra Ýr Ásgeirsdóttir" }] }).repeat(4)),
    Buffer.from("ÞÆÐÖ".repeat(40)),
    /* Something plain first, noise after it: a plain start of 64 bytes alone gives it away. */
    Buffer.concat([Buffer.from('{"users":[{"username":"sigga-prufunemandi","nick":"Sigga","hash":"scrypt$x"}],'), crypto.randomBytes(400)]),
    Buffer.concat([Buffer.from("  sigga-prufunemandi Þóra Ýr Ásgeirsdóttir scrypt$16384$8$1$prufusalt$x"), crypto.randomBytes(400)]),
    /* Encrypted at the start, plain later: any plain stretch of 384 bytes is found, wherever it is. */
    ...[0, 1, 127, 300, 4096].map((noise) => Buffer.concat([crypto.randomBytes(noise),
      Buffer.from(JSON.stringify({ users: [{ username: "sigga-prufunemandi", nick: "Þóra Ýr Ásgeirsdóttir",
        hash: "scrypt$16384$8$1$prufusalt$PRUFUHASH" }], states: { "u-1": { xp: 424242, words: ["hestur", "kýr", "þúfa"] } } }).repeat(3)
        .slice(0, 384)),
      crypto.randomBytes(noise % 256)])),
  ];
  for (const data of plain)
    assert.throws(() => checkEnvelope(JSON.stringify(noiseEnvelope(data))), /not encrypted/, data.subarray(0, 20).toString());
});

/* ---------- retention: what /personuvernd promises ---------- */

test("the notice promises backups are gone within backupDays, and the retention follows that same number", () => {
  const cfg = privacyConfig({});
  assert.equal(cfg.backupDays, RETENTION.backupDays);
  const page = privacyPage({ ...cfg, controller: "Prófari", contact: "p@example.is", ready: true });
  assert.match(page, new RegExp(`Öryggisafrit sem\\s+innihalda hann eyðast innan <b>${cfg.backupDays} daga</b>`));
  assert.equal(maxAgeDays(30), 22);
  assert.equal(maxAgeDays(privacyConfig({ FALLASKOLI_BACKUP_DAYS: "60" }).backupDays), 52);
  assert.throws(() => maxAgeDays(8), /more often/);
});

test("run weekly for a year, no backup in the bucket is ever older than the notice allows; the newest four are kept", () => {
  for (const backupDays of [30, 14, 45]) {
    const max = maxAgeDays(backupDays);
    for (const hour of [0, 5, 23]) {
      let bucket = [];
      let oldest = 0;
      for (let week = 0; week < 52; week++) {
        /* A run up to `slackDays` late, every other week. */
        const t = Date.UTC(2027, 0, 4, hour) + week * 7 * DAY + (week % 2) * OFFSITE.slackDays * DAY;
        bucket.push({ Key: objectKey(new Date(t)), LastModified: new Date(t).toISOString() });
        const gone = expired({ Contents: bucket }, t, max).keys;
        bucket = bucket.filter((o) => !gone.includes(o.Key));
        /* Just before the next run, as late as it can be. */
        const next = t + 7 * DAY + OFFSITE.slackDays * DAY;
        for (const o of bucket) oldest = Math.max(oldest, (next - Date.parse(o.LastModified)) / DAY);
        if (backupDays === 30 && week > 4) assert.ok(bucket.length >= 3 && bucket.length <= 4, `${bucket.length} kept`);
      }
      assert.ok(oldest <= backupDays, `${backupDays}: a backup lived ${oldest} days`);
    }
  }
});

test("expire: only this workflow's names, by the bucket's own date", () => {
  const now = Date.UTC(2027, 1, 1);
  const at = (d) => new Date(now - d * DAY).toISOString();
  const list = { Contents: [
    { Key: objectKey(new Date(now - 30 * DAY)), LastModified: at(30) },
    { Key: objectKey(new Date(now - 22 * DAY)), LastModified: at(22) },
    { Key: objectKey(new Date(now - 1 * DAY)), LastModified: at(23) },   // the bucket's date wins over the name
    { Key: "afrit/handvirkt.json", LastModified: at(300) },
    { Key: "annad/fallaskoli-afrit-2020-01-01T0000Z.json", LastModified: at(300) },
  ] };
  assert.deepEqual(expired(list, now, 22), { keys: [list.Contents[0].Key, list.Contents[2].Key].sort(), undated: [] });
  assert.deepEqual(expired({ RequestCharged: null }, now, 22), { keys: [], undated: [] });
  assert.deepEqual(expired(null, now, 22), { keys: [], undated: [] });
  /* One object without a readable date: left and named; the others still go. */
  const odd = { Key: objectKey(new Date(now - 5 * DAY)), LastModified: "ekki dagsetning" };
  assert.deepEqual(expired({ Contents: [...list.Contents, odd] }, now, 22),
    { keys: [list.Contents[0].Key, list.Contents[2].Key].sort(), undated: [odd.Key] });
  assert.equal(objectKey(new Date(Date.UTC(2026, 11, 7, 3, 17, 42))), "afrit/fallaskoli-afrit-2026-12-07T0317Z.json");
});
