/* Stopping on a deploy (#220): the real server, as Fly runs it, in a child
 * process on a data folder of its own.
 *
 *   - a save in hand when the signal comes is finished and stored, and its
 *     connection is not used for another request;
 *   - a handler that never ends is waited for about 4 s, counted, and the
 *     process exits (slow); under that, a hard limit of 8 s whatever happens;
 *   - a second signal ends it at once;
 *   - the exit code is 0 every time (1 is a crash, server/log.mjs).
 *
 * Each child-process test takes two seconds or more: slow().
 *
 * Timing is checked against the settle window and the hard limit, and upper
 * bounds with the `ms` of the stop line (first signal to leaving, measured in
 * the server): a wall-clock time in this process also holds signal delivery
 * and scheduling, which a loaded machine stretches (#225).
 *
 * tests/fixtures/hold-saves.mjs holds the save at the store so that it is in
 * hand when the signal is sent. server/shutdown.mjs is what is tested. */
import { test } from "node:test";
import { EventEmitter } from "node:events";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createApp } from "../../server/server.mjs";
import { stopOnSignal, SETTLE_MS, HARD_MS } from "../../server/shutdown.mjs";
import { hashPassword, newId } from "../../server/auth.mjs";
import { STATE_VERSION } from "../../src/js/core/slices.js";
import { slow } from "../slow.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HOLD = pathToFileURL(path.join(ROOT, "tests", "fixtures", "hold-saves.mjs")).href;
const PW = "lykilordid-mitt";

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().listen(0, "127.0.0.1", () => {
    const { port } = /** @type {net.AddressInfo} */ (s.address());
    s.close(() => resolve(port));
  }).on("error", reject);
});

/** A data folder with one pupil in it, made by the app itself. */
async function dataFolder() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-stop-"));
  const app = createApp({ dataDir: dir, htmlFile: path.join(dir, "none.html"), secureCookies: false, env: {}, log: () => {} });
  await app.store.init();
  const { salt, hash } = await hashPassword(PW);
  const u = { id: newId(), username: "nemi", name: "nemi", role: "learner", status: "active", group: "default",
    salt, hash, share: { board: false, minutes: false },
    consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } };
  await app.store.updateUsers((users) => [...users, u]);
  await app.settle({ within: 2000 });
  return { dir, id: u.id };
}

/** `node server/server.mjs` with saves held for `hold` ("forever" or ms). */
async function startServer(dir, hold) {
  const port = await freePort();
  const child = spawn(process.execPath, ["--import", HOLD, path.join(ROOT, "server", "server.mjs")], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: process.env.PATH, HOME: process.env.HOME, PORT: String(port), FALLASKOLI_HOST: "127.0.0.1",
      FALLASKOLI_DATA: dir, FALLASKOLI_WRITING: "off", HOLD_SAVES_MS: String(hold) },
  });
  let out = "", err = "";
  const waiters = [];
  const check = () => { for (const w of [...waiters]) if (w.test(out, err)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(); } };
  child.stdout.on("data", (d) => { out += d; check(); });
  child.stderr.on("data", (d) => { err += d; check(); });
  const exited = new Promise((resolve) => child.on("exit", (code, signal) => resolve({ code, signal, at: Date.now() })));
  /** @param {(out: string, err: string) => boolean} t */
  const until = (t, what) => Promise.race([
    new Promise((resolve) => { waiters.push({ test: t, resolve }); check(); }),
    exited.then(() => { throw new Error(`server exited before ${what}:\n${out}\n${err}`); }),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`no ${what} in 15 s:\n${out}\n${err}`)), 15000).unref()),
  ]);
  await until((o) => o.includes("þjónar á"), "listening");
  const stopLine = () => out.split("\n").filter((l) => l.includes('"evt":"stop"')).map((l) => JSON.parse(l));
  return { child, base: `http://127.0.0.1:${port}`, until, exited, stopLine, output: () => out + err };
}

function device(base) {
  let cookie = null;
  return async (method, p, body) => {
    const r = await fetch(base + p, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    await r.text();
    return r.status;
  };
}

/** Logs in and starts a save that the fixture holds; resolves once it is held,
    with the save's own promise inside an object (an async function returning
    a promise would wait for it). */
async function saveInHand(srv, id) {
  const call = device(srv.base);
  assert.equal(await call("POST", "/auth/login", { username: "nemi", password: PW }), 200);
  const saving = call("PUT", "/state/" + id, { v: STATE_VERSION, xp: 7 }).catch(() => "dropped");
  await srv.until((o, e) => e.includes("hold-saves: held"), "the save held");
  return { saving };
}

test("a save in hand when SIGTERM comes is finished and stored; the server then exits 0", slow(), async () => {
  const { dir, id } = await dataFolder();
  const srv = await startServer(dir, 600);
  try {
    const { saving } = await saveInHand(srv, id);
    srv.child.kill("SIGTERM");
    assert.equal(await saving, 200, "the save was answered, not cut off");
    const { code } = await srv.exited;
    assert.equal(code, 0, srv.output());
    const raw = JSON.parse(await fs.readFile(path.join(dir, "states", id + ".json"), "utf8"));
    assert.equal(raw.state.xp, 7, "the save was stored");
    const [line, ...more] = srv.stopLine();
    assert.equal(more.length, 0, "one stop line");
    assert.equal(line.signal, "SIGTERM");
    assert.equal(line.inHand, 0);
    assert.equal(line.storeQueue, false);
    assert.equal(line.forced, undefined);
    /* Counts only: nothing about who was saving. */
    assert.deepEqual(Object.keys(line).sort(), ["evt", "inHand", "ms", "signal", "storeQueue", "t"]);
  } finally {
    srv.child.kill("SIGKILL");
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("SIGINT does the same, and a server with nothing in hand stops at once", async () => {
  const { dir } = await dataFolder();
  const srv = await startServer(dir, 0);
  try {
    srv.child.kill("SIGINT");
    const { code } = await srv.exited;
    assert.equal(code, 0, srv.output());
    const [line] = srv.stopLine();
    assert.equal(line.signal, "SIGINT");
    assert.equal(line.inHand, 0);
    /* At once: nothing to wait for, so nowhere near the settle window. */
    assert.ok(line.ms < SETTLE_MS / 2, `stopped ${line.ms} ms after the signal`);
  } finally {
    srv.child.kill("SIGKILL");
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("a handler that never ends is waited for 4 s, counted, and the process exits", slow({ timeout: 30000 }), async () => {
  const { dir, id } = await dataFolder();
  const srv = await startServer(dir, "forever");
  try {
    const { saving } = await saveInHand(srv, id);
    const t0 = Date.now();
    srv.child.kill("SIGTERM");
    const { code, at } = await srv.exited;
    const took = at - t0;
    assert.equal(code, 0, srv.output());
    /* A lower bound on the wall clock is safe under load: load only adds. */
    assert.ok(took >= SETTLE_MS - 500, `exited after ${took} ms, before the settle window ended`);
    assert.equal(await saving, "dropped");
    const [line] = srv.stopLine();
    assert.equal(line.inHand, 1, "the save still in hand is counted");
    assert.equal(line.forced, undefined, "the settle window ended it, not the hard limit");
    assert.ok(line.ms >= SETTLE_MS - 500 && line.ms < HARD_MS, `stopped ${line.ms} ms after the signal`);
  } finally {
    srv.child.kill("SIGKILL");
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* app.settle bounds itself, so the hard limit is the net under it: tested
   here with a settle that never returns, in this process. */
test("the hard limit: a settle that never returns cannot keep the process alive", async () => {
  const proc = new EventEmitter();
  const lines = [], exits = [];
  let closed = 0, idle = 0, workerStopped = 0;
  const app = {
    server: /** @type {any} */ (Object.assign(new EventEmitter(),
      { close: () => { closed++; }, closeIdleConnections: () => { idle++; } })),
    settle: () => new Promise(() => {}),
    writing: { checker: { stop: () => { workerStopped++; } } },
  };
  stopOnSignal({ app, proc, log: (evt, f) => lines.push({ evt, ...f }), exit: (c) => exits.push(c), settleMs: 20, hardMs: 80 });
  proc.emit("SIGTERM");
  assert.equal(closed, 1, "no new connections");
  assert.equal(idle, 1, "idle connections closed");
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual(exits, [0], "asked to stop, so 0: forced is in the line");
  assert.equal(lines.length, 1);
  assert.equal(lines[0].evt, "stop");
  assert.equal(lines[0].forced, "hard limit");
  assert.equal(workerStopped, 1, "the Greynir worker is stopped on the way out");
  proc.emit("SIGINT");
  assert.deepEqual(exits, [0], "nothing more once gone");
});

test("a second signal while stopping exits at once", slow(), async () => {
  const { dir, id } = await dataFolder();
  const srv = await startServer(dir, "forever");
  try {
    const { saving } = await saveInHand(srv, id);
    srv.child.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 200));
    srv.child.kill("SIGINT");
    const { code } = await srv.exited;
    assert.equal(code, 0, srv.output());
    await saving;
    const [line, ...more] = srv.stopLine();
    assert.equal(more.length, 0, "one stop line");
    assert.equal(line.forced, "second signal");
    assert.equal(line.signal, "SIGINT");
    /* The save is held for ever, so without the second signal the server
       would wait out the whole settle window: it left well before that. */
    assert.ok(line.ms < SETTLE_MS, `stopped ${line.ms} ms after the first signal`);
  } finally {
    srv.child.kill("SIGKILL");
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("a keep-alive connection busy when the signal comes is closed after its answer, not used again", slow(), async () => {
  const { dir, id } = await dataFolder();
  const srv = await startServer(dir, 600);
  /* One socket, kept alive: the second request goes down the first one's
     connection if the server lets it — as a pooling proxy would send it. */
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    const login = await fetch(srv.base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "nemi", password: PW }) });
    assert.equal(login.status, 200);
    const cookie = String(login.headers.get("set-cookie")).split(";")[0];
    const { port } = new URL(srv.base);
    /** @returns {Promise<{ status: number, connection: string|undefined, socket: object }|string>} */
    const ask = (method, p, body) => new Promise((resolve) => {
      const req = http.request({ host: "127.0.0.1", port, method, path: p, agent,
        headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) } }, (res) => {
        res.resume();
        res.on("end", () => resolve({ status: res.statusCode, connection: res.headers.connection, socket: req.socket }));
      });
      req.on("error", (e) => resolve(e.code || "error"));
      req.end(body ? JSON.stringify(body) : undefined);
    });
    /* The connection is opened and kept alive by a first, quick request. */
    const warm = await ask("GET", "/health");
    assert.equal(typeof warm, "object");
    const first = ask("PUT", "/state/" + id, { v: STATE_VERSION, xp: 9 });
    await srv.until((o, e) => e.includes("hold-saves: held"), "the save held");
    srv.child.kill("SIGTERM");
    const second = ask("GET", "/health");
    const a = await first;
    assert.equal(typeof a, "object", String(a));
    assert.equal(a.status, 200, "the save in hand completes");
    assert.equal(a.connection, "close", "its answer closes the connection");
    assert.equal(a.socket, warm.socket, "it was the kept-alive connection");
    const b = await second;
    assert.equal(typeof b, "string", "the next request is not served after the signal: " + JSON.stringify(b?.status));
    const { code } = await srv.exited;
    assert.equal(code, 0, srv.output());
    const raw = JSON.parse(await fs.readFile(path.join(dir, "states", id + ".json"), "utf8"));
    assert.equal(raw.state.xp, 9);
  } finally {
    agent.destroy();
    srv.child.kill("SIGKILL");
    await fs.rm(dir, { recursive: true, force: true });
  }
});
