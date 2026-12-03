/* #180: whose address the server believes, and writes that survive a crash. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { clientIp } from "../../server/auth.mjs";
import { writeAtomic, createStore } from "../../server/store.mjs";

const req = (headers = {}, remoteAddress = "10.0.0.9") => ({ headers, socket: { remoteAddress } });

/* ---------- client address ---------- */

test("without FALLASKOLI_TRUST_PROXY no forwarding header is believed", () => {
  const r = req({ "fly-client-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2, 3.3.3.3" });
  assert.equal(clientIp(r, {}), "10.0.0.9");
  assert.equal(clientIp(r, { FALLASKOLI_TRUST_PROXY: "0" }), "10.0.0.9");
  assert.equal(clientIp(r, { FALLASKOLI_TRUST_PROXY: "yes" }), "10.0.0.9", "only the documented values");
});

test("TRUST_PROXY=1: the address the proxy added, the LAST in X-Forwarded-For", () => {
  const env = { FALLASKOLI_TRUST_PROXY: "1" };
  assert.equal(clientIp(req({ "x-forwarded-for": "203.0.113.7" }), env), "203.0.113.7");
  /* A visitor who sends their own header gets the proxy's entry appended:
     the first value is theirs to choose, the last is not. */
  assert.equal(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }), env), "203.0.113.7");
  assert.equal(clientIp(req({ "x-forwarded-for": " 6.6.6.6 ,203.0.113.7 , " }), env), "203.0.113.7");
  assert.equal(clientIp(req({}), env), "10.0.0.9", "no header: the socket");
  assert.equal(clientIp(req({ "x-forwarded-for": " , " }), env), "10.0.0.9");
});

test("TRUST_PROXY=1 ignores Fly-Client-IP: a proxy like Caddy passes it through from the visitor", () => {
  const env = { FALLASKOLI_TRUST_PROXY: "1" };
  assert.equal(clientIp(req({ "fly-client-ip": "6.6.6.6", "x-forwarded-for": "203.0.113.7" }), env), "203.0.113.7");
  assert.equal(clientIp(req({ "fly-client-ip": "6.6.6.6" }), env), "10.0.0.9");
});

test("TRUST_PROXY=fly: Fly-Client-IP, and no other header", () => {
  const env = { FALLASKOLI_TRUST_PROXY: "fly" };
  assert.equal(clientIp(req({ "fly-client-ip": " 198.51.100.4 ", "x-forwarded-for": "6.6.6.6, 203.0.113.7" }), env),
    "198.51.100.4");
  assert.equal(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }), env), "10.0.0.9",
    "without Fly-Client-IP the socket, not X-Forwarded-For");
  assert.equal(clientIp(req({}), env), "10.0.0.9");
  assert.equal(clientIp(req({}), { FALLASKOLI_TRUST_PROXY: "Fly" }), "10.0.0.9");
});

test("fly.toml says it runs behind Fly's edge; the image believes no header by default", async () => {
  const root = path.dirname(path.dirname(path.dirname(new URL(import.meta.url).pathname)));
  const toml = await fs.readFile(path.join(root, "fly.toml"), "utf8");
  assert.match(toml, /^\s*FALLASKOLI_TRUST_PROXY\s*=\s*"fly"/m);
  const docker = await fs.readFile(path.join(root, "Dockerfile"), "utf8");
  assert.doesNotMatch(docker.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n"),
    /FALLASKOLI_TRUST_PROXY/, "an image with nothing in front must not trust forwarding headers");
});

/* ---------- durable writes ---------- */

/** node:fs/promises, recording what is done in what order. */
function spyIo({ dirSync } = {}) {
  const log = [];
  const handle = (name) => ({
    writeFile: async (text) => { log.push(["write", name, text]); },
    sync: async () => {
      log.push(["sync", name]);
      if (name.endsWith("dir") && dirSync) throw Object.assign(new Error(dirSync), { code: dirSync });
    },
    close: async () => { log.push(["close", name]); },
  });
  return {
    log,
    open: async (p, flags) => {
      const name = path.basename(p);
      log.push(["open", name, flags]);
      return handle(name);
    },
    rename: async (a, b) => { log.push(["rename", path.dirname(a) === "/x/tmp" ? "tmp" : a, path.basename(b)]); },
    rm: async (p) => { log.push(["rm", path.basename(p)]); },
  };
}

test("writeAtomic: the data reaches the disk before the rename, the folder after it", async () => {
  const io = spyIo();
  await writeAtomic("/x/states/dir/a.json", "{}", "/x/tmp", /** @type {any} */ (io));
  const tmp = io.log[0][1];
  assert.match(tmp, /^[0-9a-f]{16}\.json$/);
  assert.deepEqual(io.log, [
    ["open", tmp, "w"], ["write", tmp, "{}"], ["sync", tmp], ["close", tmp],
    ["rename", "tmp", "a.json"],
    ["open", "dir", "r"], ["sync", "dir"], ["close", "dir"],
  ]);
});

test("writeAtomic: where a folder cannot be flushed the write still succeeds; other errors are not hidden", async () => {
  for (const code of ["EISDIR", "EPERM", "EINVAL"]) {
    const io = spyIo({ dirSync: code });
    await writeAtomic("/x/states/dir/a.json", "{}", "/x/tmp", /** @type {any} */ (io));
    assert.deepEqual(io.log.at(-1), ["close", "dir"], "the folder is closed again");
  }
  await assert.rejects(writeAtomic("/x/states/dir/a.json", "{}", "/x/tmp",
    /** @type {any} */ (spyIo({ dirSync: "EIO" }))), /EIO/);
});

test("writeAtomic: a failed write leaves the old file and closes the temporary one", async () => {
  const io = spyIo();
  const open = io.open;
  io.open = async (p, f) => {
    const h = await open(p, f);
    h.sync = async () => { throw Object.assign(new Error("disk full"), { code: "ENOSPC" }); };
    return h;
  };
  await assert.rejects(writeAtomic("/x/states/dir/a.json", "{}", "/x/tmp", /** @type {any} */ (io)), /disk full/);
  assert.ok(io.log.some((e) => e[0] === "close"));
  assert.ok(!io.log.some((e) => e[0] === "rename"), "nothing renamed over the old file");
  const tmp = io.log[0][1];
  assert.deepEqual(io.log.at(-1), ["rm", tmp], "the temporary file is removed");
});

test("writeAtomic on a real disk: the file is there, mode 600, no temporary left", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fs-durable-"));
  try {
    await fs.mkdir(path.join(dir, "tmp"));
    const f = path.join(dir, "a.json");
    await fs.writeFile(f, "old");
    await writeAtomic(f, '{"n":1}', path.join(dir, "tmp"));
    assert.equal(await fs.readFile(f, "utf8"), '{"n":1}');
    if (process.platform !== "win32") assert.equal((await fs.stat(f)).mode & 0o777, 0o600);
    assert.deepEqual(await fs.readdir(path.join(dir, "tmp")), []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("writeAtomic on a real disk: a failed rename leaves no temporary file", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fs-durable-"));
  try {
    await fs.mkdir(path.join(dir, "tmp"));
    await assert.rejects(writeAtomic(path.join(dir, "missing", "a.json"), "{}", path.join(dir, "tmp")), /ENOENT/);
    assert.deepEqual(await fs.readdir(path.join(dir, "tmp")), []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("the store writes through writeAtomic (users, states)", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fs-durable-"));
  try {
    const store = createStore(dir);
    await store.init();
    await store.saveUsers([{ id: "u1", username: "a" }]);
    assert.deepEqual((await store.users()).map((u) => u.id), ["u1"]);
    assert.deepEqual(await fs.readdir(path.join(dir, "tmp")), []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
