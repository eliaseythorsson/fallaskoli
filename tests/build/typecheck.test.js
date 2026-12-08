/* The type check stays switched on.
 *
 * `npm run typecheck` runs tsc over two projects: tsconfig.json (the app, which
 * runs in a browser) and server/tsconfig.json (the server, with Node's types;
 * #179). With `checkJs: false` there,
 * a file is checked only if its first line is `// @ts-check` — so deleting
 * that one line would quietly take a module out of the check while
 * `npm run typecheck` stayed green. These tests stop that, and keep the list
 * in tsconfig.json, the files themselves and docs/TYPES.md saying the same
 * thing. Apart from the last test (that the app cannot see Node's globals),
 * they do not run tsc (that is `npm run typecheck`, in scripts/build.sh and in
 * .github/workflows/ci.yml). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const config = JSON.parse(read("tsconfig.json"));
const serverConfig = JSON.parse(read("server/tsconfig.json"));
/* Every file of both projects, as a path from the root. */
const files = [...config.files, ...serverConfig.files.map((f) => `server/${f}`)];
const listed = files.filter((f) => /\.m?js$/.test(f));

/* The modules under the check. A file may be added to the list
   (docs/TYPES.md says how); none of these may leave it. */
const REQUIRED = [
  "src/js/core/answer.js", "src/js/core/review.js", "src/js/core/difficulty.js",
  "src/js/core/mastery.js", "src/js/core/skillmap.js", "src/js/core/today.js",
  "src/js/core/curriculum.js", "src/js/core/diagnosis.js", "src/js/core/merge.js",
  "src/js/core/state.js", "src/js/core/catalogue.js", "src/js/tasks/registry.js", "src/js/tasks/shared.js",
  /* #179: the server modules that hold accounts, sessions, pupils'
     progress and the texts they write. */
  "server/auth.mjs", "server/store.mjs", "server/guard.mjs", "server/privacy.mjs",
  "server/reader.mjs", "server/reader-claude.mjs", "server/reader-fake.mjs", "server/reader-greynir.mjs",
  /* #235: the server itself, which holds the authorisation rules. */
  "server/server.mjs",
];

const PRAGMA = /^\/\/ @ts-check\s*$/;

function walk(dir, out = []) {
  for (const e of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (rel !== "server/data") walk(rel, out); }
    else if (/\.m?js$/.test(e.name)) out.push(rel);
  }
  return out;
}
/* Where a module may carry the pragma: the app and the server. */
const CODE = () => [...walk("src/js"), ...walk("server")];

test("tsconfig: checks by the per-file pragma, emits nothing, and lists the shared types", () => {
  const o = config.compilerOptions;
  assert.equal(o.allowJs, true);
  assert.equal(o.noEmit, true, "the type check must never write a file: the build is tools/build.mjs");
  /* checkJs: true would check every file the listed ones import (the
     renderers included), and the pragma would mean nothing. */
  assert.equal(o.checkJs, false, "a file is checked by its own // @ts-check, not by checkJs");
  assert.ok(config.files.includes("src/js/types.d.ts"));
  for (const f of files) assert.ok(existsSync(path.join(ROOT, f)), `${f} is listed but missing`);
});

test("two projects: the app sees no Node types, the server sees them and its shapes", () => {
  /* One program for both would hand `process` and `Buffer` to code that
     runs in a browser. */
  assert.deepEqual(config.compilerOptions.types, [], "tsconfig.json must load no global types (Node's would reach the app)");
  assert.ok(!config.files.some((f) => f.startsWith("server/")), "server modules are checked by server/tsconfig.json");
  assert.equal(serverConfig.extends, "../tsconfig.json", "the server project keeps the app's options");
  assert.deepEqual(serverConfig.compilerOptions.types, ["node"]);
  assert.ok(!(serverConfig.compilerOptions.lib || ["dom"]).includes("dom"), "the server runs in Node, not a browser");
  assert.ok(serverConfig.files.includes("types.d.ts"));
  /* strictNullChecks (#242): on for the app, whose modules are clean. The
     server project inherits the app's options and switches it off again
     until its own modules are clean (docs/TYPES.md, "Stricter, later");
     step 5 of that plan deletes the server's line and this one. */
  assert.equal(config.compilerOptions.strictNullChecks, true, "the app is checked with strictNullChecks");
  assert.equal(serverConfig.compilerOptions.strictNullChecks, false);
  assert.match(JSON.parse(read("package.json")).scripts.typecheck, /tsc -p tsconfig\.json && tsc -p server\/tsconfig\.json/);
});

test("every module item 74 put under the check is still listed", () => {
  for (const f of REQUIRED) assert.ok(listed.includes(f), `${f} was taken out of tsconfig.json "files"`);
});

test("every server module is under the check", () => {
  /* Since #235 all of server/*.mjs is checked, so a new one is too:
     add it to server/tsconfig.json "files" with // @ts-check. */
  const mods = readdirSync(path.join(ROOT, "server")).filter((f) => f.endsWith(".mjs"));
  for (const f of mods) assert.ok(serverConfig.files.includes(f), `server/${f} is not in server/tsconfig.json "files"`);
});

test("every listed module starts with // @ts-check", () => {
  for (const f of listed) {
    const first = read(f).split("\n", 1)[0];
    assert.match(first, PRAGMA, `${f} has lost its first line, // @ts-check — without it tsc skips the file`);
  }
});

test("no checked module switches the check off inside", () => {
  for (const f of listed) {
    const src = read(f);
    assert.ok(!/@ts-nocheck/.test(src), `${f}: @ts-nocheck`);
    assert.ok(!/@ts-ignore/.test(src), `${f}: @ts-ignore hides an error without saying why; ` +
      "fix the type, or use @ts-expect-error with a reason");
  }
});

test("no type tag is hidden in a plain /* */ comment, where tsc ignores it", () => {
  /* tsc reads @type, @param … only in a JSDoc block (slash and two stars).
     In a plain comment the tag looks like a type and checks nothing (found twice while the check was
     added: registry.js `enabled`, mastery.js `reviewFigures`). */
  for (const f of listed) {
    const src = read(f);
    const re = /\/\*(?!\*)[\s\S]*?\*\//g;
    for (let m; (m = re.exec(src));) {
      const line = src.slice(0, m.index).split("\n").length;
      assert.ok(!/@(type|param|returns|typedef|template)\b/.test(m[0]),
        `${f}:${line}: a type tag in a plain comment — open it with two stars`);
    }
  }
});

test("every module with // @ts-check is listed, so the list is the whole truth", () => {
  const marked = CODE().filter((f) => PRAGMA.test(read(f).split("\n", 1)[0]));
  for (const f of marked) assert.ok(listed.includes(f), `${f} says // @ts-check but is not in tsconfig.json "files"`);
});

test("the shared types are never imported at run time", () => {
  /* types.d.ts exists for tsc only. A JS `import` of it would break the
     bundle; the modules name it inside JSDoc comments, as import("../types"). */
  for (const f of CODE()) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.ok(!/(?:^|\n)\s*import[^;]*["'][./]*types(?:\.d\.ts|\.js)?["']/.test(code), `${f} imports the types at run time`);
  }
});

test("docs/TYPES.md names every checked module", () => {
  const doc = read("docs/TYPES.md");
  for (const f of listed) assert.ok(doc.includes(f.replace(/^src\/js\//, "")), `docs/TYPES.md does not mention ${f}`);
});

test("CI runs the type check, from the lockfile", () => {
  /* Since 24 Nov 2026 the type check is a step of ci.yml (a workflow of its
     own cost a billed minute per run). `npm ci` so the pinned typescript is
     the one used. */
  /* Since #173 it is one of the guards (.github/actions/guards), which ci.yml
     and deploy.yml both run. */
  assert.match(read(".github/workflows/ci.yml"), /uses: \.\/\.github\/actions\/guards/);
  const wf = read(".github/actions/guards/action.yml");
  assert.match(wf, /npm ci\b/);
  assert.match(wf, /npm run typecheck\b/);
  assert.match(read("scripts/build.sh"), /npm run -s typecheck\b/, "scripts/build.sh no longer runs the type check");
});

test("browser code cannot use Node's globals; server code can", () => {
  /* A planted module, checked once under each project's options. */
  const tsc = path.join(ROOT, "node_modules/.bin/tsc");
  if (!existsSync(tsc)) return assert.fail("npm ci first: the pinned typescript is not installed");
  /* Inside the clone, so that tsc finds node_modules/@types the way the real
     projects do; node_modules is never committed. */
  const dir = mkdtempSync(path.join(ROOT, "node_modules", ".typecheck-planted-"));
  try {
    writeFileSync(path.join(dir, "planted.js"),
      "// @ts-check\nexport const home = process.env.HOME;\nexport const n = Buffer.byteLength(\"x\");\n");
    const run = (project) => {
      writeFileSync(path.join(dir, "tsconfig.json"),
        JSON.stringify({ extends: path.join(ROOT, project), files: ["planted.js"] }));
      const r = spawnSync(tsc, ["-p", path.join(dir, "tsconfig.json")], { encoding: "utf8" });
      return { status: r.status, out: r.stdout + r.stderr };
    };
    const app = run("tsconfig.json");
    assert.notEqual(app.status, 0, "tsconfig.json let browser code use process and Buffer");
    assert.match(app.out, /planted\.js.*'process'/);
    assert.match(app.out, /planted\.js.*'Buffer'/);
    const server = run("server/tsconfig.json");
    assert.equal(server.status, 0, server.out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
