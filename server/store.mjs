// @ts-check
/* The server's storage — ordinary JSON files on disk.
 *
 * Why not a database: whoever runs the server should not have to install
 * Postgres, maintain it and back it up so that a few families can practise
 * Icelandic. Files in one folder can be backed up by copying the folder, and
 * that is a backup plan anyone can actually carry out.
 *
 * When that stops being enough (well past a hundred users), THIS file is the
 * one to replace and no other — everything the server does with data passes
 * through here. The natural next step is `node:sqlite`, which ships with Node.
 *
 * Writes are **atomic and durable** (`writeAtomic`): written to a temporary
 * file, flushed to the disk, then renamed over the real one, and the folder
 * flushed after the rename. If the power fails mid-write, the old file is left
 * intact rather than a half-written or empty one.
 *
 * On top of that, three things:
 *
 *   - **A cache.** Every leaderboard, roster and rarity request used to read
 *     every child's file from disk. The states now live in memory after the
 *     first read and are written through; this process is the only writer of
 *     them. `users.json` and `sessions.json` are cached too, but checked
 *     against the file's timestamp on every read, because `admin.mjs` edits
 *     them from another process.
 *   - **Revisions.** A state is stored as `{ rev, at, state }` and a write may
 *     say which revision it was based on. That is what stops a stale device
 *     overwriting a fresh one — see `putState` and core/merge.js.
 *   - **One erasure.** `eraseUser` removes a person from every file at once, so
 *     "delete" means the same thing whoever asks for it.
 */

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

/** @typedef {import("../src/js/types").State} State */
/** @typedef {import("./types").Account} Account */
/** @typedef {import("./types").Sessions} Sessions */
/** @typedef {import("./types").WriteMark} WriteMark */
/** @typedef {import("./types").StateRecord} StateRecord */
/** @typedef {import("./types").ResetRecord} ResetRecord */
/** @typedef {import("./types").StoredRecord} StoredRecord */
/** @typedef {import("./types").PutResult} PutResult */
/**
 * A JSON file read and changed whole. `update(fn)`: `fn` gets the contents
 * and returns the new contents, or null (or nothing) to write nothing.
 * @template T
 * @typedef {{ read: () => Promise<T>, update: (fn: (cur: T) => T|null|undefined|void|Promise<T|null|undefined|void>) => Promise<T|null|undefined|void> }} JsonFile
 */

/** What a store update's callback set whenever it reported no problem.
    tsc cannot see into the callback; this checks it at run time. Used by
    server.mjs and the route modules (server/duels.mjs).
    @template T @param {T|null|undefined} v @returns {T} */
export const setInUpdate = (v) => {
  if (v == null) throw new Error("a store update did not set what it should have");
  return v;
};

/**
 * Write `text` to `file` so that a crash at any moment leaves either the old
 * file or the new one, never an empty one. The temporary file is flushed to
 * the disk (fsync) BEFORE the rename: otherwise the rename can reach the disk
 * first, and after a power cut the name points at a file with no data yet.
 * The folder is flushed after the rename, so the new name itself survives.
 * Some systems cannot open a folder to flush it (Windows); there the rename
 * alone has to do. `io` is node:fs/promises, replaceable in tests.
 * @param {string} file
 * @param {string} text
 * @param {string} tmpDir  on the same disk as `file`
 * @param {typeof fs} [io]
 */
export async function writeAtomic(file, text, tmpDir, io = fs) {
  const tmp = path.join(tmpDir, crypto.randomBytes(8).toString("hex") + ".json");
  try {
    const fh = await io.open(tmp, "w", 0o600);
    try {
      await fh.writeFile(text, "utf8");
      await fh.sync();
    } finally {
      await fh.close();
    }
    try {
      await io.rename(tmp, file);
    } catch (e) {
      /* The folders were there a moment ago (`writeJSON` makes them): a
         missing one now means the data folder was removed or replaced
         under the running server, as a test's cleanup can do (#215). Said
         so in the log, rather than as a bare ENOENT. */
      if (e?.code !== "ENOENT") throw e;
      throw new DataFolderChanged(e);
    }
  } catch (e) {
    /* A full disk, say: no half-written temporary file left behind. */
    await io.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  /** @type {import("node:fs/promises").FileHandle|null} */
  let dh = null;
  try {
    dh = await io.open(path.dirname(file), "r");
    await dh.sync();
  } catch (e) {
    if (!["EISDIR", "EPERM", "EINVAL", "EACCES", "ENOTSUP"].includes(e?.code)) throw e;
  } finally {
    await dh?.close();
  }
}

/** A rename that found a file or folder of the data folder gone (#215).
    The name is the class's, so the logged stack starts with it. */
export class DataFolderChanged extends Error {
  /** @param {Error & { code?: string }} cause  the ENOENT */
  constructor(cause) {
    super(`${cause.message} (a file or folder of the data folder was removed while the server was running)`, { cause });
    this.code = "ENOENT";
  }
}
DataFolderChanged.prototype.name = "DataFolderChanged";

/** @template T @param {T} x @returns {T} */
const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

/** @template T @param {T} o @returns {T} */
function deepFreeze(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** @param {string} root  the data folder */
export function createStore(root) {
  const dir = {
    root,
    states: path.join(root, "states"),
    tmp: path.join(root, "tmp"),
  };
  const file = {
    users: path.join(root, "users.json"),
    sessions: path.join(root, "sessions.json"),
    hidden: path.join(root, "hidden.json"),
    policies: path.join(root, "policies.json"),
    rarity: path.join(root, "rarity-history.json"),
    invites: path.join(root, "invites.json"),
    groups: path.join(root, "groups.json"),
    audit: path.join(root, "audit.json"),
    duels: path.join(root, "duels.json"),
    reports: path.join(root, "reports.json"),
    assignments: path.join(root, "assignments.json"),
    teamDuels: path.join(root, "teamduels.json"),
    calibration: path.join(root, "calibration.json"),
    calibrationQuota: path.join(root, "calibration-quota.json"),
    samples: path.join(root, "samples.json"),
    writing: path.join(root, "writing.json"),       // server/writing.mjs
  };

  /* One queue per file. Node is single-threaded, but `await` gives other
     requests a chance to slip in between — two simultaneous users could
     otherwise read the same file, edit their own copy and both write, and the
     second write would erase the first. Writes to different files do not wait
     for each other, so a pupil's save does not stand behind somebody else's.
     No update relies on the order of writes to two files; what must have the
     whole folder to itself (a restore) goes through `alone`. */
  /** @type {Map<string, Promise<unknown>>} file -> its last write, while one is queued */
  const queues = new Map();
  /** The last `alone`: what a file with nothing queued waits for.
      @type {Promise<unknown>} */
  let gate = Promise.resolve();
  /** @template T @param {string} p  the file @param {() => T|Promise<T>} fn @returns {Promise<T>} */
  const serial = (p, fn) => {
    const run = (queues.get(p) || gate).then(fn);
    const last = run.catch(() => {}).then(() => { if (queues.get(p) === last) queues.delete(p); });
    queues.set(p, last);
    return run;
  };
  /** After every write queued so far, and before every later one.
      @template T @param {() => T|Promise<T>} fn @returns {Promise<T>} */
  const alone = (fn) => {
    const run = Promise.all([gate, ...queues.values()]).then(fn);
    gate = run.catch(() => {});
    queues.clear();
    return run;
  };

  /** @param {string} p @param {any} fallback  what a missing file reads as @returns {Promise<any>} */
  async function readJSON(p, fallback) {
    try { return JSON.parse(await fs.readFile(p, "utf8")); }
    catch (e) { if (e.code === "ENOENT") return fallback; throw e; }
  }

  /** @param {string} p @param {unknown} value */
  async function writeJSON(p, value) {
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.mkdir(dir.tmp, { recursive: true });
    await writeAtomic(p, JSON.stringify(value), dir.tmp);
  }

  /** A small file kept in memory and re-read only when its timestamp moves.
      `read` hands out the copy in memory itself, frozen: every request reads
      the users and the sessions, and copying them each time was the server's
      largest cost (docs/SERVER.md 4.4). `update` gives `fn` its own to edit.
      @template T @param {string} p @param {T} fallback
      @returns {JsonFile<T> & { write: (next: T) => Promise<void> }} */
  function cached(p, fallback) {
    /** @type {string|null} */
    let stamp = null;
    /** @type {T} never read before the first `read` or `write` sets it:
        `stamp` starts as null, which no stat matches */
    let value = fallback;
    const stat = async () => {
      try { const s = await fs.stat(p); return s.mtimeMs + ":" + s.size; }
      catch { return "none"; }
    };
    return {
      async read() {
        const now = await stat();
        if (now !== stamp) { value = deepFreeze(await readJSON(p, clone(fallback))); stamp = now; }
        return value;
      },
      async write(next) {
        await writeJSON(p, next);
        value = deepFreeze(clone(next));
        stamp = await stat();
      },
      update(fn) {
        return serial(p, async () => {
          const cur = clone(await this.read());
          const next = await fn(cur);
          if (next) await this.write(next);
          return next;
        });
      },
    };
  }

  const usersFile = cached(file.users, /** @type {Account[]} */ ([]));
  const sessionsFile = cached(file.sessions, /** @type {Sessions} */ ({}));
  /** @template T @param {string} p @param {T} fallback @returns {JsonFile<T>} */
  const smallFile = (p, fallback) => ({
    read: () => readJSON(p, clone(fallback)),
    update: (fn) => serial(p, async () => {
      const cur = await readJSON(p, clone(fallback));
      const next = await fn(cur);
      if (next) await writeJSON(p, next);
      return next;
    }),
  });
  /* A file that holds a list starts as [], which tsc would type never[]
     (strictNullChecks): each list is of plain JSON records. */
  /** @type {Record<string, any>[]} */
  const LIST = [];
  const policiesFile = smallFile(file.policies, {});
  const invitesFile = smallFile(file.invites, LIST);
  const groupsFile = smallFile(file.groups, {});
  const auditFile = smallFile(file.audit, LIST);
  const duelsFile = smallFile(file.duels, LIST);
  const reportsFile = smallFile(file.reports, LIST);
  const assignmentsFile = smallFile(file.assignments, LIST);
  const teamDuelsFile = smallFile(file.teamDuels, LIST);
  const calibrationFile = smallFile(file.calibration, {});
  const quotaFile = smallFile(file.calibrationQuota, {});
  const samplesFile = smallFile(file.samples, { list: [], seen: 0 });
  const writingFile = smallFile(file.writing, LIST);

  /* How many writes are remembered with a state (`putState`, #157): enough
     a page can ask about its own write for as long as its unsaved copy lives
     (storage/unsaved.js EXPIRE_MS), with a hard cap. Never sent whole: a page
     asks about one revision (`writeAt`). */
  const WRITE_DAYS = 30, WRITE_MAX = 1000;
  /** @param {WriteMark[]} w @param {number} now @returns {WriteMark[]} */
  const keepWrites = (w, now) => w.filter((x) => now - (x.t || now) < WRITE_DAYS * 86400000).slice(-WRITE_MAX);
  /** @param {unknown} id */
  const safeId = (id) => /^[a-zA-Z0-9_-]{1,64}$/.test(String(id));
  /** @param {string} id */
  const statePath = (id) => path.join(dir.states, id + ".json");

  /* ---------- the states, in memory ---------- */

  /** A file written before v6.3 is the bare state; it counts as revision 0.
      `{ rev, reset, state: null }` is a reset progress (`deleteState`). */
  /* Pruned when loaded too, not only at the next write (docs/PRIVACY.md). */
  /** @param {any} raw @returns {WriteMark[]} */
  const writesOf = (raw) => (Array.isArray(raw.w)
    ? keepWrites(raw.w.filter((x) => x && typeof x.id === "string" && typeof x.rev === "number"), Date.now()) : []);
  /** @param {any} raw  a file of states/ as read @returns {StoredRecord|null} */
  const unwrap = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const reset = typeof raw.reset === "number" ? { reset: raw.reset } : {};
    if (typeof raw.rev === "number" && raw.state === null && typeof raw.reset === "number")
      return { rev: raw.rev, at: raw.at || null, state: null, w: writesOf(raw), reset: raw.reset };
    if (typeof raw.rev === "number" && raw.state && typeof raw.state === "object")
      return { rev: raw.rev, at: raw.at || null, state: raw.state, w: writesOf(raw), ...reset };
    return { rev: 0, at: null, state: raw };
  };

  /** @type {Map<string, StateRecord>|null} id -> its record, once loaded */
  let states = null;
  /** @type {Map<string, ResetRecord>|null} id -> a reset progress, no state */
  let resets = null;
  /** The pupils whose file could not be read. Only they are stopped: nothing
      is written over such a file (`putState`), and it is tried again when the
      pupil is asked for, so mending or removing it needs no restart.
      @type {Set<string>} */
  const damaged = new Set();
  /** @param {Map<string, StateRecord>} m @param {Map<string, ResetRecord>} r
      @param {string} id @param {any} raw */
  const keep = (m, r, id, raw) => {
    const rec = unwrap(raw);
    if (!rec) return;
    if (rec.state === null) r.set(id, /** @type {ResetRecord} */ (deepFreeze(rec)));
    else m.set(id, /** @type {StateRecord} */ (deepFreeze(rec)));
  };
  /** @typedef {{ m: Map<string, StateRecord>, r: Map<string, ResetRecord> }} Loaded */
  /** @type {Promise<Loaded>|null} */
  let loading = null;
  /** Both maps, loaded together. @returns {Promise<Loaded>} */
  async function loadAll() {
    if (states && resets) return { m: states, r: resets };
    loading ||= (async () => {
      /** @type {Map<string, StateRecord>} */
      const m = new Map();
      /** @type {Map<string, ResetRecord>} */
      const r = new Map();
      let names = [];
      try { names = await fs.readdir(dir.states); }
      catch (e) { if (e.code !== "ENOENT") throw e; /* no folder yet */ }
      for (const n of names.filter((x) => x.endsWith(".json"))) {
        const id = n.replace(/\.json$/, "");
        try { keep(m, r, id, await readJSON(path.join(dir.states, n), null)); }
        catch { damaged.add(id); }
      }
      resets = r;
      states = m;
      return { m, r };
    })();
    /* A failure is not remembered: the next request tries again. */
    loading.catch(() => { loading = null; });
    return loading;
  }
  /** Throws if this pupil's file cannot be read; reads it again first.
      @param {string} id */
  async function readable(id) {
    const { m, r } = await loadAll();
    if (!damaged.has(id)) return;
    const raw = await readJSON(statePath(id), null);
    /* Still ours to settle? A save or an erasure may have got there first. */
    if (damaged.delete(id)) keep(m, r, id, raw);
  }
  /** @returns {Promise<Map<string, StateRecord>>} */
  async function loadStates() { return (await loadAll()).m; }

  const store = {
    dir, file,

    async init() {
      await fs.mkdir(dir.states, { recursive: true });
      await fs.mkdir(dir.tmp, { recursive: true });
    },

    /** Resolves once every write queued so far has finished (`app.settle`). */
    settle: () => Promise.all([gate, ...queues.values()]).then(() => {}),

    /** Forget everything held in memory — after a restore, and in tests. */
    forget() { states = null; resets = null; loading = null; damaged.clear(); },

    /* ---------- users ---------- */
    users: () => usersFile.read(),
    /** @param {Account[]} list */
    saveUsers: (list) => serial(file.users, () => usersFile.write(list)),
    /** Read-modify-write in one go, so two requests cannot tread on each other. */
    updateUsers: (fn) => usersFile.update(fn),
    /** Does this account still exist? Asked INSIDE the update that writes
        something about a person: a request can outlive its own account (a body
        still arriving, a text being checked), and what it wrote after
        `eraseUser` would stay for good. `eraseUser` takes the account away
        first and then cleans each file, so an update that still finds the
        account is cleaned after, and one that does not writes nothing.
        @param {string} id @returns {Promise<boolean>} */
    hasUser: async (id) => (await usersFile.read()).some((u) => u.id === String(id)),

    /* ---------- sessions (keyed on the HASH of the token) ---------- */
    sessions: () => sessionsFile.read(),
    updateSessions: (fn) => sessionsFile.update(fn),

    /* ---------- the children's state ---------- */
    /** How many progress files could not be read (/admin/health). */
    damaged: () => damaged.size,
    /** Throws if this pupil's progress is there but cannot be read. Whoever
        hands a pupil their own progress asks first: "none is stored" would
        make the page start afresh. To everybody else (the class's pages) such
        a pupil is one without progress. @param {string} id */
    async checkState(id) { if (safeId(id)) await readable(String(id)); },
    /** @param {string} id @returns {Promise<StateRecord|null>} */
    async stateRec(id) {
      if (!safeId(id)) return null;
      return (await loadStates()).get(String(id)) || null;
    },
    /** @param {string} id @returns {Promise<State|null>} */
    async state(id) {
      const rec = await this.stateRec(id);
      return rec ? rec.state : null;
    },
    /** The revision a reset (`deleteState`) left, or null: a page whose copy
        is older than it was counting from progress that is gone.
        @param {string} id @returns {Promise<number|null>} */
    async resetOf(id) {
      if (!safeId(id)) return null;
      const { m, r } = await loadAll();
      const rec = m.get(String(id)) || r.get(String(id));
      return rec && typeof rec.reset === "number" ? rec.reset : null;
    },
    /** The ids of the writes that became these revisions: `{ [rev]: id }`,
        "-" for a write without one; a revision no longer remembered is left out.
        @param {string} id @param {number[]} revs @returns {Promise<Record<number, string>>} */
    async writeAt(id, revs) {
      if (!safeId(id)) return {};
      const { m, r } = await loadAll();
      /** @type {StoredRecord|undefined} */
      const rec = m.get(String(id)) || r.get(String(id));
      /** @type {Record<number, string>} */
      const out = {};
      for (const r of revs) {
        const hit = rec && (rec.w || []).find((x) => x.rev === r);
        if (hit) out[r] = hit.id;
      }
      return out;
    },
    /**
     * Write a state. With `expectRev`, the write only happens if the stored
     * revision is still that one; otherwise nothing is written and the caller
     * gets what IS stored, to merge with (core/merge.js).
     *
     * `writeId` (#157) is the page's own name for this write. Every write is
     * remembered for 30 days with the state (`w`: `[{ id, rev, t }]`, "-" for
     * a write without a name), so a page whose write landed but whose answer
     * never came back (the tab closed, the network dropped) can ask
     * (`writeAt`) — and does not merge its own answers in a second time.
     *
     * After a reset (`deleteState`) the revisions go on counting, and a write
     * based on a revision from before the reset is refused with `reset` — also
     * once a fresh start has been written over the reset record: it was
     * counted from progress that is gone, and merging it into the fresh start
     * would bring that progress back. A write with no `expectRev` starts
     * afresh; with `fresh` (If-None-Match: *, a page's first write) only if no
     * state is stored, so two first writes cannot overwrite each other.
     *
     * With `account`, nothing is written if the account is gone (`hasUser`):
     * the answer is then `{ ok: false, gone: true }`.
     * @param {string} id @param {State} value
     * @param {{ expectRev?: number|null, writeId?: string|null, fresh?: boolean, account?: boolean }} [opts]
     * @returns {Promise<PutResult>}
     */
    async putState(id, value, { expectRev = null, writeId = null, fresh = false, account = false } = {}) {
      if (!safeId(id)) throw new Error("ógilt auðkenni");
      return serial(statePath(id), async () => {
        await readable(String(id));
        const { m, r } = await loadAll();
        const cur = m.get(String(id)) || null;
        const tomb = cur ? null : r.get(String(id)) || null;
        /** @type {StoredRecord|null} */
        const was = cur || tomb;
        const curRev = was ? was.rev : 0;
        const reset = was && typeof was.reset === "number" ? was.reset : null;
        if (account && !(await this.hasUser(id))) return { ok: false, rev: 0, state: null, gone: true };
        if (expectRev != null && (tomb || (reset != null && Number(expectRev) < reset)))
          return { ok: false, rev: curRev, state: null, reset };
        if (expectRev != null && cur && Number(expectRev) !== curRev)
          return { ok: false, rev: curRev, state: cur.state };
        if (fresh && cur) return { ok: false, rev: curRev, state: cur.state };
        const now = Date.now();
        const rec = { rev: curRev + 1, at: new Date(now).toISOString(), state: value,
          ...(was && typeof was.reset === "number" ? { reset: was.reset } : {}),
          /* Every write takes its revision's place, with or without an id
             ("-"): the page asks about one revision (core/server.js ownWrite). */
          w: keepWrites([...(was ? was.w || [] : []), { id: writeId ? String(writeId) : "-", rev: curRev + 1, t: now }], now) };
        await writeJSON(statePath(id), rec);
        m.set(String(id), deepFreeze(clone(rec)));
        r.delete(String(id));
        return { ok: true, rev: rec.rev };
      });
    },
    /**
     * Remove a pupil's progress. With `reset` (an administrator's reset, the
     * route `DELETE /state/:id`) a small record stays — the revision, which
     * goes on counting, and nothing about the pupil — so that a page still
     * open, or a copy kept on a device, cannot bring the old progress back
     * (`putState`). Without it (erasing the account) nothing stays.
     * @param {string} id @param {{ reset?: boolean }} [opts]
     */
    async deleteState(id, { reset = false } = {}) {
      if (!safeId(id)) return;
      await serial(statePath(id), async () => {
        const { m, r } = await loadAll();
        const cur = m.get(String(id)) || r.get(String(id)) || null;
        m.delete(String(id)); r.delete(String(id)); damaged.delete(String(id));
        if (reset && cur) {
          /* No write list: the times of a child's writes are activity
             history, and a reset leaves nothing about the pupil. */
          /** @type {ResetRecord} */
          const rec = { rev: cur.rev + 1, at: new Date().toISOString(), state: null, reset: cur.rev + 1, w: [] };
          await writeJSON(statePath(id), rec);
          r.set(String(id), deepFreeze(clone(rec)));
        } else await fs.rm(statePath(id), { force: true });
      });
    },
    /** Every state, from memory. The objects are frozen: read, never edit.
        @returns {Promise<{ id: string, state: State, rev: number }[]>} */
    async allStates() {
      return [...(await loadStates())].map(([id, rec]) => ({ id, state: rec.state, rev: rec.rev }));
    },

    /* ---------- the curriculum ceiling (core/policy.js) ----------
     * One small file rather than a field on each user: the DEFAULT lives here
     * too, under the key `*`. `{ "*": {...}, "<userId>": {...} }`. */
    policies: () => policiesFile.read(),
    updatePolicies: (fn) => policiesFile.update(fn),

    /* ---------- leaderboard: names the administrator took off it ---------- */
    hidden: () => readJSON(file.hidden, []),
    setHidden: (list) => serial(file.hidden, () => writeJSON(file.hidden, list)),

    /* ---------- invitations and groups ---------- */
    invites: () => invitesFile.read(),
    updateInvites: (fn) => invitesFile.update(fn),
    groups: () => groupsFile.read(),
    updateGroups: (fn) => groupsFile.update(fn),

    /* ---------- the audit trail ----------
     * Who did what to whom, as ids. Never a child's name: after an erasure
     * this file must not be the place the name survives. */
    audit: () => auditFile.read(),
    appendAudit(entry, keep = 2000) {
      return auditFile.update((list) =>
        [...list, { at: new Date().toISOString(), ...entry }].slice(-keep));
    },

    /* ---------- duels (core/duel.js) ---------- */
    duels: () => duelsFile.read(),
    updateDuels: (fn) => duelsFile.update(fn),

    /* ---------- error reports (ui/reports.js) ---------- */
    reports: () => reportsFile.read(),
    updateReports: (fn) => reportsFile.update(fn),

    /* ---------- assignments (core/assignment.js) ----------
     * Homework a teacher set for a group, with each pupil's result in it as
     * numbers. Pruned on every read and write (`prune`), so an assignment
     * is gone 30 days after its deadline without a job to run. */
    assignments: () => assignmentsFile.read(),
    updateAssignments: (fn) => assignmentsFile.update(fn),

    /* ---------- team duels (core/teamduel.js) ----------
     * One class against another, or two halves of one: the teams (user
     * ids), each pupil's key and each pupil's result as numbers. Pruned on
     * every read and write, as duels are. */
    teamDuels: () => teamDuelsFile.read(),
    updateTeamDuels: (fn) => teamDuelsFile.update(fn),

    /* ---------- calibration and the answer sample (server/calibrate.mjs) ----------
     * Three files, and the difference between them is the point:
     *
     *   calibration.json        ANONYMOUS. Counts of right and wrong answers
     *                           per question type, level, cell and
     *                           irregularity score; the published table; the
     *                           log of what each run changed. No user id, no
     *                           group, no time of an answer. Part of a backup.
     *   samples.json            ANONYMOUS. A bounded sample of wrong word
     *                           forms, kept only for groups whose teacher
     *                           switched it on. No id, no group; the month.
     *                           Part of a backup.
     *   calibration-quota.json  PERSONAL, for one day: how much each account
     *                           has contributed TODAY, so that the caps can
     *                           be held. It is replaced when the day changes,
     *                           an erased account is taken out of it at once
     *                           (`eraseUser`), and it is NOT part of a backup.
     */
    calibration: () => calibrationFile.read(),
    updateCalibration: (fn) => calibrationFile.update(fn),
    calibrationQuota: () => quotaFile.read(),
    updateCalibrationQuota: (fn) => quotaFile.update(fn),
    samples: () => samplesFile.read(),
    updateSamples: (fn) => samplesFile.update(fn),

    /* ---------- kept texts (server/writing.mjs) ----------
     * What a pupil WROTE, kept only for a group whose teacher switched
     * keeping on: the pupil's id, the group, the week, the topic and the
     * text. Pruned by age and count on every read and write; a group's
     * texts are deleted when keeping is switched off; a pupil's go with
     * the account (`eraseUser`) and are in their export. */
    writing: () => writingFile.read(),
    updateWriting: (fn) => writingFile.update(fn),

    /* ---------- the monthly rarity snapshot ---------- */
    rarityHistory: () => readJSON(file.rarity, []),
    appendRarity(entry, keep = 24) {
      return serial(file.rarity, async () => {
        const list = await readJSON(file.rarity, []);
        const rest = list.filter((x) => x.month !== entry.month);
        const next = [...rest, entry].sort((a, b) => (a.month < b.month ? -1 : 1))
          .slice(-keep);
        await writeJSON(file.rarity, next);
        return next;
      });
    },

    /* ---------- erasure ----------
     * Everything that names one person, in every file. What is left afterwards
     * is the anonymous monthly rarity count, the audit line saying an erasure
     * happened, the anonymous calibration counts and answer sample, and
     * whatever backups have not yet expired (docs/PRIVACY.md). */
    async eraseUser(id) {
      const uid = String(id);
      let existed = false;
      await this.updateUsers((users) => {
        existed = users.some((u) => u.id === uid);
        return existed ? users.filter((u) => u.id !== uid) : null;
      });
      await this.deleteState(uid);
      await this.updatePolicies((p) => { if (!(uid in p)) return null; delete p[uid]; return p; });
      await this.updateSessions((s) => {
        let hit = false;
        for (const [k, v] of Object.entries(s)) if (v.userId === uid) { delete s[k]; hit = true; }
        return hit ? s : null;
      });
      await this.updateDuels((list) => {
        const rest = list.filter((d) => d.a !== uid && d.b !== uid);
        return rest.length !== list.length ? rest : null;
      });
      await this.updateReports((list) => {
        const rest = list.filter((r) => r.by !== uid);
        return rest.length !== list.length ? rest : null;
      });
      /* Their results go; an assignment they set stays with the group (the
         class is still doing it), without the name of who set it. */
      await this.updateAssignments((list) => {
        let hit = false;
        for (const a of list) {
          if (a.res && uid in a.res) { delete a.res[uid]; hit = true; }
          if (a.by === uid) { a.by = null; hit = true; }
        }
        return hit ? list : null;
      });
      /* Team duels: off their team, with their key and result. A team that
         is left empty simply has nobody who played. */
      await this.updateTeamDuels((list) => {
        let hit = false;
        for (const d of list) {
          for (const s of ["a", "b"]) {
            if (d.teams && d.teams[s].includes(uid)) { d.teams[s] = d.teams[s].filter((x) => x !== uid); hit = true; }
          }
          for (const k of ["keys", "res", "started"]) if (d[k] && uid in d[k]) { delete d[k][uid]; hit = true; }
          if (d.by === uid) { d.by = null; hit = true; }
        }
        return hit ? list : null;
      });
      /* Today's contribution count (calibration). The counts themselves and
         the answer sample carry no id and cannot be traced back: they stay. */
      await this.updateCalibrationQuota((q) => {
        if (!q.by || !(uid in q.by)) return null;
        delete q.by[uid]; return q;
      });
      /* Kept texts: everything they wrote goes. */
      await this.updateWriting((list) => {
        const rest = (list || []).filter((x) => x.user !== uid);
        return rest.length !== (list || []).length ? rest : null;
      });
      const hidden = await this.hidden();
      if (hidden.includes(uid)) await this.setHidden(hidden.filter((x) => x !== uid));
      await this.updateInvites((list) => {
        let hit = false;
        for (const inv of list) {
          if ((inv.usedBy || []).includes(uid)) {
            inv.usedBy = inv.usedBy.filter((x) => x !== uid); hit = true;
          }
        }
        return hit ? list : null;
      });
      return existed;
    },

    /* ---------- backup: everything, as one object ---------- */
    async exportAll() {
      const st = {};
      await loadAll();
      for (const id of [...damaged]) await readable(id).catch(() => {});
      /* Without them the backup would lose them at a restore. */
      if (damaged.size) throw new Error(`framvinduskrár sem eru ólæsilegar: ${damaged.size}`);
      for (const [id, rec] of await loadStates()) st[id] = rec;
      return {
        v: 1, at: new Date().toISOString(),
        users: await this.users(), policies: await this.policies(),
        hidden: await this.hidden(), invites: await this.invites(),
        groups: await this.groups(), audit: await this.audit(),
        rarity: await this.rarityHistory(), duels: await this.duels(),
        reports: await this.reports(), assignments: await this.assignments(),
        teamDuels: await this.teamDuels(),
        calibration: await this.calibration(), samples: await this.samples(),
        writing: await this.writing(),
        states: st,
      };
    },
    /** Replace the data folder's contents with a backup. Sessions are dropped:
        everybody logs in again, which is the right outcome of a restore. An
        older backup may also hold uploaded definitions (`dataset`), which
        the program no longer has (#348): left out. */
    async importAll(all) {
      if (!all || all.v !== 1 || !Array.isArray(all.users)) throw new Error("ógilt afrit");
      await alone(async () => {
        await this.init();
        await usersFile.write(all.users);
        await sessionsFile.write({});
        await writeJSON(file.policies, all.policies || {});
        await writeJSON(file.hidden, all.hidden || []);
        await writeJSON(file.invites, all.invites || []);
        await writeJSON(file.groups, all.groups || {});
        await writeJSON(file.audit, all.audit || []);
        await writeJSON(file.rarity, all.rarity || []);
        await writeJSON(file.duels, all.duels || []);
        await writeJSON(file.reports, all.reports || []);
        await writeJSON(file.assignments, all.assignments || []);
        await writeJSON(file.teamDuels, all.teamDuels || []);
        await writeJSON(file.calibration, all.calibration || {});
        await writeJSON(file.samples, all.samples || { list: [], seen: 0 });
        await writeJSON(file.writing, all.writing || []);
        await fs.rm(file.calibrationQuota, { force: true });
        for (const n of await fs.readdir(dir.states).catch(() => []))
          await fs.rm(path.join(dir.states, n), { force: true });
        for (const [id, rec] of Object.entries(all.states || {}))
          if (safeId(id)) await writeJSON(statePath(id), rec);
        /* Before a save that waited for this one looks at what is stored. */
        this.forget();
      });
      return { users: all.users.length, states: Object.keys(all.states || {}).length };
    },
  };
  return store;
}
