/* #155 — what the first setup run and every deploy rely on: a generated
 * password long enough, the administrator made from a password that is never
 * printed, and workflows that cannot print one either.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  WORDS, PASSWORD_BITS, makePassword, makeInviteCode, passwordProblem, verifyPassword,
} from "../../server/auth.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

test("a generated password has at least 40 bits and can still be read aloud", () => {
  assert.equal(new Set(WORDS).size, WORDS.length, "a word twice in WORDS gives fewer bits than counted");
  assert.ok(PASSWORD_BITS >= 40, `generated passwords have ${PASSWORD_BITS.toFixed(1)} bits`);
  for (let i = 0; i < 200; i++) {
    const pw = makePassword();
    const parts = pw.split("-");
    assert.equal(parts.length, 6, pw);
    parts.slice(0, 5).forEach((w) => assert.ok(WORDS.includes(w), pw));
    assert.match(parts[5], /^[1-9]\d{3}$/, pw);
    assert.equal(passwordProblem(pw), null, pw);
  }
  /* invite codes are unchanged: three words and a number (auth.mjs says why) */
  assert.match(makeInviteCode(), /^[^-]+-[^-]+-[^-]+-\d{3}$/);
});

/* admin.mjs in a data folder of its own, as `fly ssh console -C` runs it. */
function admin(dataDir, args, input) {
  const env = { ...process.env, FALLASKOLI_DATA: dataDir };
  delete env.FALLASKOLI_UID;
  return spawnSync(process.execPath, [path.join(ROOT, "server/admin.mjs"), ...args],
    { cwd: ROOT, env, input, encoding: "utf8" });
}

test("setup's administrator: a chosen password read from stdin, never printed, made once", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-admin-"));
  try {
    const count = () => admin(dir, ["fjoldi"], "").stdout.trim();
    assert.equal(count(), "0");

    const pw = "Langt lykilorð eigandans 2026";
    const made = admin(dir, ["nyr", "elias", "--umsjon", "--lesa-lykilord"], pw + "\n");
    assert.equal(made.status, 0, made.stderr);
    assert.equal(made.stdout.includes(pw), false, "the password was printed");
    assert.equal(made.stderr.includes(pw), false, "the password was printed");
    assert.match(made.stdout, /Búinn til: elias {2}\(admin\)/);
    assert.equal(count(), "1");
    const [user] = JSON.parse(fs.readFileSync(path.join(dir, "users.json"), "utf8"));
    assert.equal(user.role, "admin");
    assert.equal(await verifyPassword(pw, user.salt, user.hash), true);

    /* a second run makes no second administrator */
    const again = admin(dir, ["nyr", "elias", "--umsjon", "--lesa-lykilord"], pw + "\n");
    assert.notEqual(again.status, 0);
    assert.equal(count(), "1");

    /* a weak or missing password is refused before anything is written */
    const weak = admin(dir, ["nyr", "annar", "--umsjon", "--lesa-lykilord"], "1234567890\n");
    assert.notEqual(weak.status, 0);
    assert.match(weak.stderr, /bara tölur/);
    assert.equal(admin(dir, ["nyr", "annar", "--umsjon", "--lesa-lykilord"], "").status, 1);
    /* only for an administrator: a learner's password is always generated */
    const learner = admin(dir, ["nyr", "barn", "--16", "--lesa-lykilord"], pw + "\n");
    assert.notEqual(learner.status, 0);
    assert.equal(count(), "1");

    /* the default is unchanged: generated, and printed once */
    const gen = admin(dir, ["nyr", "barn", "--16"]);
    assert.equal(gen.status, 0, gen.stderr);
    assert.match(gen.stdout, /Lykilorð: {2}\S+-\S+-\S+-\S+-\S+-\d{4}/);
    assert.equal(count(), "2");

    /* #273: a printed password is handed over, so the user chooses their own
       at the first login; one typed in on stdin, or a test account, is not. */
    const marks = () => Object.fromEntries(JSON.parse(fs.readFileSync(path.join(dir, "users.json"), "utf8"))
      .map((u) => [u.username, u.mustChange === true]));
    assert.equal(marks().barn, true, "a printed password is not marked to be replaced");
    assert.equal(marks().elias, false, "the administrator's own chosen password is marked to be replaced");
    assert.equal(admin(dir, ["nyr", "prufa", "--16", "--prufa"]).status, 0);
    assert.equal(marks().prufa, false, "--prufa still marks the test account");
    assert.equal(admin(dir, ["lykilord", "prufa"]).status, 0);
    assert.equal(marks().prufa, true, "a reset does not ask the user to choose their own");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const WORKFLOWS = fs.readdirSync(path.join(ROOT, ".github/workflows"))
  .filter((f) => f.endsWith(".yml")).map((f) => ".github/workflows/" + f);

test("no workflow can print a secret or a password", () => {
  for (const f of WORKFLOWS) {
    const lines = read(f).split("\n");
    lines.forEach((line, i) => {
      const where = `${f}:${i + 1}: ${line.trim()}`;
      /* a secret's VALUE ($ADMIN_PASSWORD, ${{ secrets.X }}) next to echo or
         printf is allowed only where it is piped into the server, not the log */
      if (/\b(echo|printf)\b/.test(line) && /secrets\.|\$\{?(ADMIN_PASSWORD|FLY_API_TOKEN)\b|\$pw\b/.test(line)) {
        assert.match(line, /^\s*printf '%s\\n' "\$ADMIN_PASSWORD" \| flyctl ssh console /, where);
      }
    });
  }
  const setup = read(".github/workflows/setup-website.yml");
  /* the password goes to admin.mjs on stdin, never as an argument */
  assert.match(setup, /printf '%s\\n' "\$ADMIN_PASSWORD" \| flyctl ssh console/);
  assert.match(setup, /admin\.mjs nyr \$ADMIN --umsjon --lesa-lykilord/);
  assert.doesNotMatch(setup, /jq '\.users'/, "setup must not read counts from /health");
  assert.match(setup, /admin\.mjs fjoldi/);
});

test("flyctl's GitHub action is pinned to a commit", () => {
  for (const f of [".github/workflows/deploy.yml", ".github/workflows/setup-website.yml"]) {
    const uses = read(f).match(/superfly\/flyctl-actions\/setup-flyctl@\S+/g) || [];
    assert.ok(uses.length > 0, f);
    uses.forEach((u) => assert.match(u, /@[0-9a-f]{40}$/, `${f}: ${u}`));
  }
});

test("a deploy takes a snapshot of the data first, and stops if it fails", () => {
  const deploy = read(".github/workflows/deploy.yml");
  /* The snapshot is asked for by scripts/fly-snapshot.sh (#270); which of its
   * failures stop the deploy is tested in tests/build/ci-guards.test.js. */
  assert.match(read("scripts/fly-snapshot.sh"), /flyctl volumes snapshots create/);
  const snap = deploy.indexOf("scripts/fly-snapshot.sh \"$vol\"");
  const send = deploy.indexOf("flyctl deploy");
  assert.ok(snap > 0 && send > snap, "the snapshot comes before flyctl deploy");
  assert.doesNotMatch(deploy.slice(snap, send), /continue-on-error/);
});

test("fly.toml builds the image with the writing check, on 1 GB", () => {
  const toml = read("fly.toml");
  assert.match(toml, /^\[build\][^[]*^\s*build-target = "greynir"/m);
  assert.match(toml, /^\s*memory = "1gb"/m);
  assert.match(toml, /^\s*auto_stop_machines = "stop"/m);
});
