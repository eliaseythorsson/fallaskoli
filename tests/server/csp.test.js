/* The program's policy allows its own inline script by hash, not every
 * inline script (#232); a writing request with `Origin: null` is refused;
 * a safety switch turned off is said at start-up.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, execFileSync } from "node:child_process";
import { createApp, safetyWarnings } from "../../server/server.mjs";
import { appPolicy, inlineScriptHashes } from "../../server/csp.mjs";
import { slow } from "../slow.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sha = (s) => "'sha256-" + crypto.createHash("sha256").update(s, "utf8").digest("base64") + "'";
const scriptSrc = (csp) => csp.split(";").map((x) => x.trim()).find((x) => x.startsWith("script-src"));

const SCRIPT = "\nwindow.x = 'þú';\n";
let base, dir, app, html;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-csp-"));
  html = path.join(dir, "forrit.html");
  await fs.writeFile(html, `<!DOCTYPE html><title>forrit</title><p>orð</p>\n<script>${SCRIPT}</script>\n`);
  app = createApp({ dataDir: path.join(dir, "data"), htmlFile: html, secureCookies: false, env: {} });
  await app.store.init();
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.server.address().port;
});

after(async () => {
  await new Promise((r) => app.server.close(r));
  await fs.rm(dir, { recursive: true, force: true });
});

test("inlineScriptHashes: every inline script once, as the browser hashes it; none for src=", () => {
  assert.deepEqual(inlineScriptHashes(Buffer.from(`<script>${SCRIPT}</script>`)), [sha(SCRIPT)]);
  assert.deepEqual(inlineScriptHashes("<SCRIPT type=module>a()</script >"), [sha("a()")]);
  assert.deepEqual(inlineScriptHashes('<script src="sw.js"></script><script defer src=x.js></script>'), []);
  assert.deepEqual(inlineScriptHashes("<script>a()</script><script>a()</script><script>b()</script>"),
    [sha("a()"), sha("b()")]);
  /* The HTML parser turns CR LF into LF before the script exists. */
  assert.deepEqual(inlineScriptHashes("<script>a();\r\nb();\r</script>"), [sha("a();\nb();\n")]);
  assert.deepEqual(inlineScriptHashes("<!DOCTYPE html><p>no script</p>"), []);
});

test("the program is served with its script's hash and no 'unsafe-inline' for scripts", async () => {
  const r = await fetch(base + "/");
  assert.equal(r.status, 200);
  const csp = r.headers.get("content-security-policy");
  const src = scriptSrc(csp);
  assert.equal(src, `script-src 'self' ${sha(SCRIPT)}`);
  assert.doesNotMatch(src, /unsafe-inline|unsafe-eval|unsafe-hashes/);
  /* An inline script an injection put into the page is not allowed by it. */
  assert.equal(src.includes(sha("fetch('/state/x', { method: 'PUT' })")), false);
  /* Everything else in the policy is as it was. */
  for (const d of ["default-src 'self'", "style-src 'self' 'unsafe-inline'", "connect-src 'self'",
    "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) assert.ok(csp.includes(d), d);
  assert.equal(csp, appPolicy([sha(SCRIPT)]));

  /* HEAD and a 304 carry the same policy. */
  const head = await fetch(base + "/", { method: "HEAD" });
  assert.equal(head.headers.get("content-security-policy"), csp);
  const again = await fetch(base + "/", { headers: { "If-None-Match": r.headers.get("etag") } });
  assert.equal(again.status, 304);
  assert.equal(again.headers.get("content-security-policy"), csp);
});

test("a new file on disk is served with its own hash, never the previous one", async () => {
  const other = "\nwindow.y = 2;\n";
  await fs.writeFile(html, `<!DOCTYPE html><title>forrit</title>\r\n<script>${other}</script>\r\n<p>lengri</p>`);
  const src = scriptSrc((await fetch(base + "/")).headers.get("content-security-policy"));
  assert.equal(src, `script-src 'self' ${sha(other)}`);
});

test("the page around the script has no inline event handlers and no javascript: links", async () => {
  /* A hash covers <script> elements only: an onclick="…" attribute in the
     markup, or in HTML the program writes, would be refused by the policy. */
  const parts = await Promise.all(["src/head.html", "src/body.html", "src/tail.html"]
    .map((f) => fs.readFile(path.join(ROOT, f), "utf8")));
  const page = parts[0] + parts[1] + "go();\n" + parts[2];
  assert.equal(inlineScriptHashes(page).length, 1, "the page has one inline script, the program");
  const markup = page.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.doesNotMatch(markup, /<[a-z][^<>]*\son[a-z]+\s*=/i);
  assert.doesNotMatch(markup, /javascript:/i);

  const files = (await fs.readdir(path.join(ROOT, "src/js"), { recursive: true }))
    .filter((f) => f.endsWith(".js"));
  for (const f of files) {
    const text = await fs.readFile(path.join(ROOT, "src/js", f), "utf8");
    assert.doesNotMatch(text, /<[a-z][^<>\n]*\son[a-z]+\s*=\s*["'`$\\]/i, f + " writes an inline event handler");
    assert.doesNotMatch(text, /["'`]javascript:/i, f + " writes a javascript: link");
  }
});

test("a writing request with Origin: null is refused; one without Origin is not", async () => {
  const login = (headers) => fetch(base + "/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ username: "enginn", password: "ekkert-hér" }) });
  const nul = await login({ Origin: "null" });
  assert.equal(nul.status, 403);
  /* Refused before any route: the same answer for PUT, DELETE and PATCH. */
  for (const method of ["PUT", "DELETE", "PATCH"]) {
    const r = await fetch(base + "/state/x", { method, headers: { Origin: "null" } });
    assert.equal(r.status, 403, method);
  }
  const none = await login({});
  assert.notEqual(none.status, 403, "a request without Origin is let through to the route");
  const same = await login({ Origin: base });
  assert.notEqual(same.status, 403);
  /* Reading is not writing. */
  assert.equal((await fetch(base + "/health", { headers: { Origin: "null" } })).status, 200);
});

test("FALLASKOLI_ORIGIN_CHECK=0 still lets Origin: null through (the switch is the switch)", async () => {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-csp-off-"));
  const a = createApp({ dataDir: d, htmlFile: html, secureCookies: false, env: { FALLASKOLI_ORIGIN_CHECK: "0" } });
  await a.store.init();
  await new Promise((r) => a.server.listen(0, "127.0.0.1", r));
  try {
    const r = await fetch("http://127.0.0.1:" + a.server.address().port + "/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json", Origin: "null" },
      body: JSON.stringify({ username: "enginn", password: "ekkert-hér" }) });
    assert.notEqual(r.status, 403);
  } finally {
    await new Promise((r) => a.server.close(r));
    await fs.rm(d, { recursive: true, force: true });
  }
});

test("start-up warns once for each safety switch that is off", () => {
  assert.deepEqual(safetyWarnings({}), []);
  assert.deepEqual(safetyWarnings({ FALLASKOLI_ORIGIN_CHECK: "1", FALLASKOLI_INSECURE: "0" }), []);
  const both = safetyWarnings({ FALLASKOLI_ORIGIN_CHECK: "0", FALLASKOLI_INSECURE: "1" });
  assert.deepEqual(both.map((w) => w.switch), ["FALLASKOLI_ORIGIN_CHECK", "FALLASKOLI_INSECURE"]);
  for (const w of both) assert.ok(w.effect && w.value);
});

test("node server/server.mjs writes one structured warning line for each switch that is off", async () => {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-csp-run-"));
  const child = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: process.env.PATH, HOME: process.env.HOME, PORT: "0", FALLASKOLI_HOST: "127.0.0.1",
      FALLASKOLI_DATA: d, FALLASKOLI_WRITING: "off",
      FALLASKOLI_ORIGIN_CHECK: "0", FALLASKOLI_INSECURE: "1" },
  });
  let out = "";
  child.stdout.on("data", (b) => { out += b; });
  child.stderr.on("data", (b) => { out += b; });
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("no start in 20 s:\n" + out)), 20000);
      child.stdout.on("data", () => { if (out.includes("þjónar á")) { clearTimeout(t); resolve(); } });
      child.on("exit", () => { clearTimeout(t); reject(new Error("exited:\n" + out)); });
    });
    const lines = out.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l))
      .filter((l) => l.evt === "warning");
    assert.deepEqual(lines.map((l) => l.switch).sort(), ["FALLASKOLI_INSECURE", "FALLASKOLI_ORIGIN_CHECK"]);
    for (const l of lines) assert.match(l.t, /^\d{4}-\d\d-\d\dT/);
  } finally {
    child.kill("SIGKILL");
    await fs.rm(d, { recursive: true, force: true });
  }
});

test("the real build has exactly one inline script, and the server warns when a file has another count", slow(), async () => {
  /* Built here, to a path of its own: CI runs the tests before it bundles. */
  const out = path.join(dir, "built.html");
  execFileSync(process.execPath, [path.join(ROOT, "tools", "build.mjs"), out], { cwd: ROOT, stdio: "ignore" });
  const raw = await fs.readFile(out);
  assert.equal(inlineScriptHashes(raw).length, 1, "the built program must be one inline script");

  const lines = [];
  const two = path.join(dir, "two.html");
  await fs.writeFile(two, "<!DOCTYPE html><script>a()</script><script>b()</script>");
  for (const [file, warned] of [[out, false], [two, true]]) {
    lines.length = 0;
    const d = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-csp-n-"));
    const a = createApp({ dataDir: d, htmlFile: file, secureCookies: false, env: {}, log: (evt, f) => lines.push({ evt, ...f }) });
    try {
      await (await a.warm()).ready;
      const w = lines.filter((l) => l.evt === "warning" && l.area === "csp");
      assert.equal(w.length, warned ? 1 : 0, file);
      if (warned) assert.equal(w[0].inlineScripts, 2);
    } finally {
      await new Promise((r) => a.server.close(r));
      await fs.rm(d, { recursive: true, force: true });
    }
  }
});
