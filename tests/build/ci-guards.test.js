/* #173 — the CI and the container: what they check, and that what they name
 * exists.
 *
 *   - Every path filter in a workflow matches a file git tracks. After #144
 *     moved requirements*.txt into requirements/, the reproducible-data check
 *     still listed the old names and so no longer ran when the grammar
 *     libraries changed; nothing failed.
 *   - The guards (no personal data or built files, the data manifest, the type
 *     check) are one composite action that both ci.yml (every pull request)
 *     and deploy.yml (every push to main) call, so the two lists cannot drift,
 *     and in deploy.yml they run before anything else, website set up or not.
 *   - Every action from outside the repository is pinned to a commit, with its
 *     version in a comment; every workflow says what its token may do.
 *   - Every stage of both Dockerfiles is on the pinned images, by digest.
 *   - #270: the snapshot before a deploy lets through only Fly's refusal to
 *     snapshot a disk that has never been used; any other failure stops it.
 *   - Only Fly's own "Could not find App" means "not set up yet"; any other
 *     failure to ask is red. Only main can be deployed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { forbidden } from "../../tools/guard-commit.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const WORKFLOWS = fs.readdirSync(path.join(ROOT, ".github/workflows"))
  .filter((f) => f.endsWith(".yml")).map((f) => ".github/workflows/" + f);
const GUARDS = ".github/actions/guards/action.yml";

/** The files git tracks, or null outside a git checkout (an unpacked zip). */
function tracked() {
  const r = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
  return r.status === 0 ? r.stdout.split("\0").filter(Boolean) : null;
}

/** A GitHub path filter as a RegExp: `**` crosses folders, `*` does not. */
function glob(pattern) {
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "*" && pattern[i + 1] === "*") { re += ".*"; i++; if (pattern[i + 1] === "/") i++; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** The entries of every `paths:` / `paths-ignore:` list in a workflow. */
function pathFilters(text) {
  const out = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const head = /^(\s*)paths(-ignore)?:\s*$/.exec(lines[i]);
    if (!head) continue;
    for (let j = i + 1; j < lines.length; j++) {
      const item = /^(\s*)-\s*["']?([^"'#]+?)["']?\s*(#.*)?$/.exec(lines[j]);
      if (!item || item[1].length <= head[1].length) break;
      out.push(item[2]);
    }
  }
  return out;
}

test("every path filter in a workflow matches a file git tracks", (t) => {
  const files = tracked();
  if (!files) return t.skip("not a git checkout");
  const dead = [];
  for (const wf of WORKFLOWS) {
    for (const p of pathFilters(read(wf))) {
      const re = glob(p.replace(/^!/, ""));
      if (!files.some((f) => re.test(f))) dead.push(`${wf}: "${p}" matches nothing`);
    }
  }
  assert.deepEqual(dead, []);
});

test("the reproducible-data check runs when the grammar libraries or what writes data change", () => {
  const filters = pathFilters(read(".github/workflows/reproducible.yml"));
  const runsFor = (f) => filters.some((p) => glob(p).test(f));
  for (const f of ["requirements/build.txt", "requirements/build.lock.txt", "tools/licenses.mjs",
    "tools/manifest.mjs", "content/x/y.tsv", "pipeline/build_lexicon.py", "data/lexicon.json",
    "docker/build.Dockerfile", ".github/workflows/reproducible.yml"])
    assert.ok(runsFor(f), `a pull request touching only ${f} must run "Reproducible data"`);
  assert.ok(!filters.includes("requirements*.txt"), "the old name, from before requirements/ (#144)");
});

test("the personal-data guard refuses accounts, progress and built files", () => {
  assert.deepEqual(forbidden([
    "server/data/users.json", "_prufa/progress/a.json", "dist/fallaskoli-v6.16.html",
    "fallaskoli-v6.12.0.html", "src/fallaskoli-v6.1.html", "_backup/x", "_to_delete/y", "_archive/z",
    ".env", "server/.env", "store.sqlite", "x.sqlite3", "progress.db",
    ".env.local", ".env.production", "server/.env.local", ".env.example",
  ]).length, 17);
  assert.deepEqual(forbidden(["server/server.mjs", "data/lexicon.json", "docs/SERVER.md",
    "src/js/core/store.js", "server/store.mjs", "docs/env.md", "server/dotenv.mjs",
    "tests/data/x.json", "src/.envelope.js"]), []);
  /* What is committed now passes. */
  const files = tracked();
  if (files) assert.deepEqual(forbidden(files), []);
});

test("the guard, run as CI runs it, fails on a commit with a file under server/data/", (t) => {
  /* The build container (docker/build.Dockerfile) has no git; CI's runner does. */
  if (spawnSync("git", ["--version"]).status !== 0) return t.skip("no git here");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-guard-"));
  const git = (...a) => spawnSync("git", a, { cwd: dir, encoding: "utf8" });
  const guard = () => spawnSync(process.execPath, [path.join(ROOT, "tools/guard-commit.mjs")], { cwd: dir, encoding: "utf8" });
  try {
    git("init", "-q");
    fs.mkdirSync(path.join(dir, "server/data"), { recursive: true });
    fs.writeFileSync(path.join(dir, "server/server.mjs"), "\n");
    git("add", "server/server.mjs");
    const ok = guard();
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    fs.writeFileSync(path.join(dir, "server/data/users.json"), "{}\n");
    git("add", "-f", "server/data/users.json");        // past .gitignore, as a careless `add -f` would
    const bad = guard();
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /server\/data\/users\.json/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** The steps of a workflow or action, as text blocks starting at `- ` under `steps:`. */
function steps(text) {
  const at = text.indexOf("steps:");
  return text.slice(at).split(/\n(?=\s*- (?:name|uses|run|id|if):)/).slice(1);
}

test("the guards are one action, run on every pull request and on every push to main before deploy", () => {
  const g = read(GUARDS);
  assert.match(g, /using:\s*composite/);
  assert.match(g, /node tools\/guard-commit\.mjs/);
  assert.match(g, /node tools\/manifest\.mjs/);
  assert.match(g, /npm ci\b/);
  assert.match(g, /npm run typecheck\b/);
  /* No one copy of the steps elsewhere. */
  for (const wf of WORKFLOWS) {
    const text = read(wf);
    if (text.includes("uses: ./.github/actions/guards")) {
      assert.doesNotMatch(text, /npm run typecheck|tools\/manifest\.mjs|tools\/guard-commit\.mjs/, `${wf} repeats a guard`);
    }
  }
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /^\s*pull_request:/m);
  assert.match(ci, /uses: \.\/\.github\/actions\/guards/);

  const deploy = read(".github/workflows/deploy.yml");
  assert.match(deploy, /^\s*push:\s*\n\s*branches: \[main\]/m);
  const s = steps(deploy);
  const iGuard = s.findIndex((b) => /uses: \.\/\.github\/actions\/guards/.test(b));
  const iToken = s.findIndex((b) => /FLY_API_TOKEN/.test(b));
  const iDeploy = s.findIndex((b) => /flyctl deploy/.test(b));
  assert.ok(iGuard >= 0, "deploy.yml must run the guards");
  assert.ok(iGuard < iToken && iGuard < iDeploy, "the guards come before the website check and the deploy");
  /* Only the checkout may come before them, and nothing makes them optional. */
  assert.ok(s.slice(0, iGuard).every((b) => /uses: actions\/checkout@/.test(b)), "only the checkout before the guards");
  for (const b of s.slice(0, iGuard + 1)) {
    assert.doesNotMatch(b, /^\s*if:/m, "the checkout and the guards run on every push, website set up or not");
    assert.doesNotMatch(b, /continue-on-error/);
  }
});

test("every workflow limits its token, and every outside action is pinned to a commit", () => {
  const files = [...WORKFLOWS, GUARDS];
  for (const f of WORKFLOWS) assert.match(read(f), /^permissions:\s*\n\s+contents: (read|write)/m, `${f}: no top-level permissions`);
  for (const f of files) {
    for (const line of read(f).split("\n")) {
      const u = /^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/.exec(line);
      if (!u || u[1].startsWith("./")) continue;
      assert.match(u[1], /@[0-9a-f]{40}$/, `${f}: ${u[1]} is not pinned to a commit`);
      assert.match(u[2], /#\s*v\d+\.\d+(\.\d+)?\s*$/, `${f}: ${u[1]} has no version comment`);
    }
  }
  /* The workflows that only read have read only. */
  for (const f of ["ci.yml", "deploy.yml", "reproducible.yml"])
    assert.match(read(".github/workflows/" + f), /^permissions:\s*\n\s+contents: read\s*$/m, f);
});

test("the CI, the deploy and the release run the build container's Node", () => {
  const node = /^ARG NODE_IMAGE=node:(\d+\.\d+\.\d+)-/m.exec(read("docker/build.Dockerfile"))[1];
  for (const f of [...WORKFLOWS, GUARDS]) {
    for (const m of read(f).matchAll(/node-version:\s*([^\s#]+)/g)) assert.equal(m[1], node, f);
  }
});

test("every Dockerfile stage is on a pinned image, by digest", () => {
  for (const f of ["Dockerfile", "docker/build.Dockerfile"]) {
    const df = read(f);
    for (const arg of ["NODE_IMAGE", "PYTHON_IMAGE"]) {
      const m = new RegExp(`^ARG ${arg}=(\\S+)`, "m").exec(df);
      assert.ok(m, `${f}: ARG ${arg}`);
      assert.match(m[1], /^[a-z]+:\d+\.\d+\.\d+-[a-z-]+@sha256:[0-9a-f]{64}$/, `${f}: ${arg} needs an exact tag and a digest`);
    }
    const stages = [];
    for (const line of df.split("\n").filter((l) => /^FROM /.test(l))) {
      const m = /^FROM (?:--platform=\S+ )?(\S+)(?: AS (\S+))?\s*$/.exec(line);
      assert.ok(m, `${f}: ${line}`);
      assert.ok(/^\$\{(NODE|PYTHON)_IMAGE\}$/.test(m[1]) || stages.includes(m[1]),
        `${f}: "${line}" is neither a pinned image nor an earlier stage`);
      if (m[2]) stages.push(m[2]);
    }
  }
});

test("the ignore files carry no dead lines", () => {
  const gi = read(".gitignore").split("\n");
  for (const l of gi.filter((x) => x.startsWith("!")))
    assert.ok(fs.existsSync(path.join(ROOT, l.slice(1))), `.gitignore lets in ${l.slice(1)}, which does not exist`);
  /* The "* 2" patterns are explained where they are. */
  const i = gi.findIndex((l) => l.trim() === "* 2");
  if (i >= 0) assert.match(gi.slice(Math.max(0, i - 4), i).join("\n"), /Finder/);
  /* Every comment block in .dockerignore is followed by a pattern before the next block. */
  const di = read(".dockerignore").split("\n");
  for (let k = 0; k < di.length; k++) {
    if (!di[k].startsWith("#")) continue;
    let j = k; while (j < di.length && di[j].startsWith("#")) j++;
    assert.ok(j < di.length && di[j].trim() !== "", `.dockerignore:${k + 1}: a comment with nothing under it`);
    k = j;
  }
});

/** The shell script of a step's `run: |`. */
function runOf(block) {
  const lines = block.split("\n");
  const body = lines.slice(lines.findIndex((l) => /^\s*run: \|\s*$/.test(l)) + 1);
  const indent = /^\s*/.exec(body.find((l) => l.trim()))[0].length;
  return body.map((l) => l.slice(indent)).join("\n");
}

/* #270 — the snapshot before a deploy. Fly cannot snapshot a disk no machine
 * has mounted yet ("uninitialized volume": a first setup that stopped half-way,
 * or a new disk from a restore), and such a disk holds nothing to protect, so
 * that one message lets the deploy go on. Every other failure still stops it.
 * flyctl is a stub here: it says what FAKE_CREATE_OUT says and exits with
 * FAKE_CREATE_STATUS, and writes each call to FAKE_LOG. */
const UNINIT = "Error: failed to snapshot vol_test123: invalid_argument: unable to perform backup against uninitialized volume";

function withFakeFly(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-fly-"));
  const log = path.join(dir, "calls.log");
  fs.writeFileSync(path.join(dir, "flyctl"), `#!/usr/bin/env bash
echo "$*" >> "$FAKE_LOG"
case "$1 $2 $3" in
  "volumes list "*) echo '[{"name":"fallaskoli_data","id":"vol_test123"}]';;
  "volumes snapshots create") printf '%s\\n' "$FAKE_CREATE_OUT"; exit "$FAKE_CREATE_STATUS";;
  "volumes snapshots list") echo '[{"created_at":"9999-01-01T00:00:00Z","status":"created"}]';;
  *) echo "unexpected: $*" >&2; exit 99;;
esac
`, { mode: 0o755 });
  const run = (cmd, args, out, status) => {
    fs.rmSync(log, { force: true });
    const r = spawnSync(cmd, args, {
      cwd: ROOT, encoding: "utf8",
      env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, FAKE_LOG: log,
        FAKE_CREATE_OUT: out, FAKE_CREATE_STATUS: String(status), FLY_API_TOKEN: "fake-secret-token" },
    });
    const calls = fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "";
    return { ...r, calls, all: r.stdout + r.stderr };
  };
  try { return fn(run); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test("the snapshot script lets through only Fly's 'uninitialized volume' refusal", (t) => {
  if (spawnSync("bash", ["--version"]).status !== 0) return t.skip("no bash here");
  withFakeFly((run) => {
    const snap = (out, status) => run("bash", ["scripts/fly-snapshot.sh", "vol_test123", "fallaskoli-test"], out, status);

    const ok = snap("Scheduled to snapshot volume vol_test123", 0);
    assert.equal(ok.status, 0, ok.all);
    assert.match(ok.calls, /^volumes snapshots create vol_test123 -a fallaskoli-test$/m);

    const fresh = snap(UNINIT, 1);
    assert.equal(fresh.status, 3, fresh.all);
    assert.match(fresh.stdout, /^::notice title=No snapshot: the disk has never been used::/m);
    assert.match(fresh.stdout, /uninitialized volume/, "Fly's own words are in the log");

    for (const [out, status] of [
      ["Error: failed to snapshot vol_test123: unauthorized", 1],
      ["Error: volume vol_test123 not found", 1],
      ["Error: could not reach api.fly.io: connection reset", 2],
      ["Error: uninitialized", 1],                                 // a near miss is not the message
      ["", 1],                                                      // nothing said at all
    ]) {
      const bad = snap(out, status);
      assert.equal(bad.status, 1, `${JSON.stringify(out)}: ${bad.all}`);
      assert.match(bad.stdout, /^::error title=No snapshot, no deploy::/m);
      assert.doesNotMatch(bad.all, /fake-secret-token/);
    }
    /* The message alone, from a command that succeeded, changes nothing. */
    assert.equal(snap(UNINIT, 0).status, 0);
    assert.doesNotMatch(fresh.all + ok.all, /fake-secret-token/);
  });
});

test("deploy.yml's snapshot step, run as GitHub runs it, deploys on a fresh disk and stops on any other failure", (t) => {
  for (const [cmd, args] of [["bash", ["--version"]], ["jq", ["--version"]], ["date", ["-u", "-d", "-1 minute"]]])
    if (spawnSync(cmd, args).status !== 0) return t.skip(`needs ${cmd} ${args.join(" ")} (GNU date, jq) as on the runner`);
  const block = steps(read(".github/workflows/deploy.yml")).find((b) => /name: A snapshot of the data disk/.test(b));
  assert.ok(block, "deploy.yml has the snapshot step");
  assert.doesNotMatch(block, /continue-on-error/);
  assert.doesNotMatch(block, /^\s*flyctl volumes snapshots create/m, "the create goes through scripts/fly-snapshot.sh");
  const script = runOf(block).replaceAll("${{ steps.app.outputs.name }}", "fallaskoli-test");
  withFakeFly((run) => {
    /* GitHub runs a step's `run:` with `bash -e {0}` when it names no shell. */
    const step = (out, status) => run("bash", ["-e", "-c", script], out, status);

    const ok = step("Scheduled", 0);
    assert.equal(ok.status, 0, ok.all);
    assert.match(ok.stdout, /Snapshot of vol_test123 made\./);

    const fresh = step(UNINIT, 1);
    assert.equal(fresh.status, 0, fresh.all);
    assert.match(fresh.stdout, /::notice title=No snapshot: the disk has never been used::/);
    assert.doesNotMatch(fresh.calls, /snapshots list/, "no waiting for a snapshot that was never asked for");

    const bad = step("Error: failed to snapshot vol_test123: unauthorized", 1);
    assert.equal(bad.status, 1, bad.all);
    assert.match(bad.stdout, /::error title=No snapshot, no deploy::/);
    assert.doesNotMatch(bad.calls, /snapshots list/);
  });
});

test("deploy.yml takes only Fly's \"Could not find App\" for a website that is not set up", (t) => {
  if (spawnSync("bash", ["--version"]).status !== 0) return t.skip("no bash here");
  const block = steps(read(".github/workflows/deploy.yml")).find((b) => /name: Does the app exist on Fly\?/.test(b));
  assert.ok(block, "deploy.yml asks whether the app exists");
  assert.doesNotMatch(block, /continue-on-error/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-status-"));
  const out = path.join(dir, "output");
  fs.writeFileSync(path.join(dir, "flyctl"), `#!/usr/bin/env bash
[ "$1 $2 $3" = "status -a $APP_NAME" ] || { echo "unexpected: $*" >&2; exit 99; }
printf '%s\\n' "$FAKE_OUT" >&2; exit "$FAKE_STATUS"
`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, "curl"), `#!/usr/bin/env bash
[ -n "$FAKE_HEALTH" ] || exit 6
printf '%s' "$FAKE_HEALTH"
`, { mode: 0o755 });
  const app = /^app = "(.*)"/m.exec(read("fly.toml"))[1];
  const ask = (said, status, health = "") => {
    fs.writeFileSync(out, "");
    const r = spawnSync("bash", ["-e", "-c", runOf(block)], { cwd: ROOT, encoding: "utf8",
      env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, GITHUB_OUTPUT: out, APP_NAME: app,
        FAKE_OUT: said, FAKE_STATUS: String(status), FAKE_HEALTH: health, FLY_API_TOKEN: "fake-secret-token" } });
    return { status: r.status, all: r.stdout + r.stderr, set: fs.readFileSync(out, "utf8") };
  };
  const NONE = `Error: failed to get app: Could not find App "${app}"`;
  try {
    const there = ask("App\n  Name = " + app, 0);
    assert.equal(there.status, 0, there.all);
    assert.match(there.set, /^ok=true$/m);
    assert.match(there.set, new RegExp(`^name=${app}$`, "m"));

    const none = ask(NONE, 1);
    assert.equal(none.status, 0, none.all);
    assert.match(none.set, /^ok=false$/m);
    assert.match(none.all, /::notice title=Website not set up yet::/);

    for (const said of ["Error: failed to get app: You must be authenticated to view this.",
      "Error: failed to get app: unauthorized", "Error: token expired", "Error: could not reach api.fly.io: connection reset",
      "Error: Could not find App \"another-app\"", "Error: command not found", ""]) {
      const bad = ask(said, 1);
      assert.equal(bad.status, 1, `${JSON.stringify(said)}: ${bad.all}`);
      assert.match(bad.all, /^::error title=/m);
      assert.doesNotMatch(bad.set, /^ok=/m);
      assert.ok(bad.all.includes(said), "Fly's own words are in the log");
    }
    /* Fly says the same to a key that may not see the app: a website that answers is set up. */
    const hidden = ask(NONE, 1, '{"ok":true,"privacy":true}');
    assert.equal(hidden.status, 1, hidden.all);
    assert.match(hidden.all, /^::error title=/m);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("only main is deployed: \"Run workflow\" on another branch fails, and does not push a deploy out of the queue", () => {
  const text = read(".github/workflows/deploy.yml");
  const jobs = Object.fromEntries(text.slice(text.indexOf("\njobs:") + 6).split(/\n(?= {2}[\w-]+:\s*$)/m).slice(1)
    .map((b) => [/^\s*([\w-]+):/.exec(b)[1], b]));
  assert.deepEqual(Object.keys(jobs).sort(), ["deploy", "not-main"]);
  assert.match(jobs.deploy, /^ {4}if: github\.ref == 'refs\/heads\/main'$/m);
  assert.match(jobs["not-main"], /^ {4}if: github\.ref != 'refs\/heads\/main'$/m);
  assert.match(jobs["not-main"], /::error title=[^\n]*\n\s*exit 1/);
  assert.doesNotMatch(jobs["not-main"], /secrets\./);
  /* GitHub keeps one waiting run per group, the newest: a run on a branch gets a group of its own. */
  assert.match(text, /^ {2}group: deploy-website\$\{\{ github\.ref != 'refs\/heads\/main' && '-not-main' \|\| '' \}\}$/m);
});
