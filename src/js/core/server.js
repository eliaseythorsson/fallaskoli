/* The server, as the program sees it.
 *
 * One module knows the server exists. Everything else asks this module or
 * knows nothing at all.
 *
 * Whether a server exists is not configured, it is discovered: opened from a
 * file (`file:`) there is none; served over http(s) the program asks the
 * origin that sent it. A Fallaskóli server answers `/auth/me` with JSON (200
 * when logged in, 401 when not). A plain web host — a hosted page, a static
 * site — answers with a 404 page or nothing, and the program then runs as it
 * does from a file: one child, this browser, local storage.
 */

import { mergeStates } from "./merge.js";
import { STATE_VERSION } from "./slices.js";
import { migrate as migrateState } from "./state.js";

export const serverMode = () =>
  typeof location !== "undefined" && /^https?:$/.test(location.protocol);

/* A state write small enough for `keepalive` can finish after the tab is
   closed. The browser's limit is 64 KB in BYTES for everything a page has in
   flight with keepalive — and an Icelandic letter is two bytes — so the body
   is measured in bytes and kept well under it. Larger writes rely on the
   unsaved copy (storage/unsaved.js). */
export const KEEPALIVE_MAX = 48 * 1024;
const byteLength = (t) => (typeof TextEncoder !== "undefined" ? new TextEncoder().encode(t).length : t.length * 3);

/** `X-Writes: 5=<id>,6=-` → `[{ rev, id }]`: which write became each revision
    the page asked about ("-": a write that came without an id). A revision the
    server no longer remembers is not in the list. */
export function parseWrites(h) {
  if (!h) return [];
  return String(h).split(",").map((x) => /^(\d+)=([A-Za-z0-9_-]+)$/.exec(x.trim()))
    .filter(Boolean).map((m) => ({ rev: Number(m[1]), id: m[2] }));
}

/** A fresh name for one write: random, about nobody. */
export function newWriteId() {
  const c = globalThis.crypto;
  if (c && c.getRandomValues) {
    const b = c.getRandomValues(new Uint8Array(9));
    return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  return (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 18);
}

/**
 * `onBuild(build)` is told the build the server says it runs (`X-Build`, the
 * served program's hash) on every answer that carries one: a deploy is seen
 * at the next save, not an hour later (ui/pwa.js `createUpdater`).
 */
export function createServer(base = "", { fetchImpl = globalThis.fetch, onBuild = null } = {}) {
  const url = (p) => `${String(base).replace(/\/$/, "")}${p}`;

  /** One request. Returns `{ data, rev }`; `rev` is the state's revision when
      the server sent one (`X-State-Rev`), otherwise null. */
  async function send(method, p, body, headers = null) {
    const h = { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(headers || {}) };
    const text = body === undefined ? undefined : JSON.stringify(body);
    const opts = {
      method,
      /* The access token lives in an HttpOnly cookie that javascript cannot
         reach. `credentials: "include"` is all that is needed — and all that is
         allowed. */
      credentials: "include",
      headers: Object.keys(h).length ? h : undefined,
      body: text,
    };
    const ka = method === "PUT" && !!text && byteLength(text) < KEEPALIVE_MAX;
    let r;
    try { r = await fetchImpl(url(p), ka ? { ...opts, keepalive: true } : opts); }
    catch (e) {
      /* A browser may refuse a keepalive request outright (its own budget
         is shared with whatever else is in flight): the same write, once
         more, without it. Its id (X-Write-Id) is the same, so the server's
         list tells whether either landed. */
      if (!ka) throw e;
      r = await fetchImpl(url(p), opts);
    }
    const head = (n) => (r.headers && r.headers.get ? r.headers.get(n) : null);
    const build = head("x-build");
    if (build && onBuild) onBuild(build);
    if (r.status === 204) return { data: null, rev: null, format: null };
    const data = await r.json().catch(() => null);
    const num = (x) => (x == null || x === "" ? null : Number(x));
    const rev = num(head("x-state-rev"));
    /* The state format the server holds (#157); null from a server before it. */
    const format = num(head("x-state-version"));
    const writes = parseWrites(head("x-writes"));
    const reset = num(head("x-state-reset"));
    if (!r.ok) {
      throw Object.assign(new Error((data && data.error) || "Villa " + r.status),
        { status: r.status, data, rev, format, writes, reset });
    }
    return { data, rev, format, writes, reset };
  }
  const call = async (method, p, body) => (await send(method, p, body)).data;
  const enc = encodeURIComponent;

  return {
    name: "server",

    /* --- authentication --- */
    me: () => call("GET", "/auth/me").catch(() => null),

    /** Is there a Fallaskóli server at this origin, and who am I to it?
        `{ server: false }` means "run without one"; `offline: true` with it
        means nobody answered at all (no network), which is not the same as
        a host that answered without being a server (ui/pwa.js). */
    async probe() {
      let r;
      try {
        r = await fetchImpl(url("/auth/me"), { credentials: "include" });
      } catch { return { server: false, offline: true }; }
      /* A 5xx is a server that is there but away: restarting for a deploy
         (Fly's proxy answers 502/503 with a page of its own), or waking.
         Taking it for a plain web host would start a separate progress in
         this browser (#157). A plain host answers 404. */
      if (r.status >= 500) return { server: false, offline: true };
      const type = r.headers && r.headers.get ? (r.headers.get("content-type") || "") : "";
      if (!type.includes("application/json")) return { server: false };
      const data = await r.json().catch(() => null);
      if (r.ok && data && data.profile) return { server: true, me: data };
      if (r.status === 401) return { server: true, me: null };
      return { server: false };
    },
    login: (username, password) => call("POST", "/auth/login", { username, password }),
    /** `form`: { username, password, name, invite, over16, guardian, consent }. */
    register: (form) => call("POST", "/auth/register", form),
    logout: () => call("POST", "/auth/logout", {}),
    googleUrl: () => url("/auth/google"),
    /** What the login card needs before anybody is logged in. */
    config: () => call("GET", "/auth/config").catch(() => null),
    privacyUrl: () => url("/personuvernd"),

    /* --- state ---
       A state travels with its REVISION (v6.3). Writing sends the revision the
       device last saw; if the server has moved on it answers 409 with what it
       holds, and `serverDriver` below merges and tries again. */
    /** `ask`: revisions whose writes the page wants named (#157, `ownWrite`). */
    async getStateRec(id, ask = []) {
      try {
        const { data, rev, format, writes, reset } = await send("GET", `/state/${enc(id)}`, undefined,
          ask.length ? { "X-Ask-Writes": ask.slice(0, 16).join(",") } : null);
        return { state: data, rev: rev ?? 0, format: format ?? (data && data.v) ?? null, writes, reset };
      } catch (e) { if (e.status === 404) return null; throw e; }
    },
    async getState(id) { const rec = await this.getStateRec(id); return rec ? rec.state : null; },
    /** `writeId`: this write's own name (#157), so that a write whose answer
        never came back can be recognised later (`serverDriver`). */
    async putState(id, state, rev = null, writeId = null) {
      const { data, rev: now } = await send("PUT", `/state/${enc(id)}`, state, {
        ...(rev == null ? {} : { "If-Match": `"${rev}"` }),
        ...(writeId ? { "X-Write-Id": writeId } : {}),
      });
      return { ok: true, rev: now ?? (data && data.rev) ?? null };
    },

    /* --- my own account (v6.3) --- */
    account: () => call("GET", "/account"),
    setName: (name) => call("POST", "/account/name", { name }),
    setPassword: (current, password) => call("POST", "/account/password", { current, password }),
    setShare: (share) => call("POST", "/account/share", share),
    deleteAccount: (proof) => call("POST", "/account/delete", proof),
    exportUrl: () => url("/account/export"),

    /* --- what only a server can answer --- */
    leaderboard: (metric = "framfarir") => call("GET", `/leaderboard?metric=${encodeURIComponent(metric)}`),
    badgeStats: () => call("GET", "/badges/stats"),
    roster: () => call("GET", "/roster"),
    social: () => call("GET", "/social"),
    /* --- duels (v6.7) --- */
    duels: () => call("GET", "/duels"),
    challenge: (opponent, topic, n) => call("POST", "/duels", { opponent, topic, n }),
    /* v6.13: the seeds come when the pupil presses play, and what goes back
       is the answers — the server grades them (core/duel.js). */
    duelStart: (id) => call("POST", `/duels/${enc(id)}/start`),
    duelResult: (id, answers, sig) => call("POST", `/duels/${enc(id)}/result`, { answers, sig }),
    /* --- assignments and the class's patterns (v6.13, items 37 and 65) ---
       The pupil's side first; the rest is the teacher's (guardian or
       administrator), and the server holds it to their own group. */
    assignments: () => call("GET", "/assignments"),
    assignmentResult: (id, r) => call("POST", `/assignments/${enc(id)}/result`, r),
    teacherGroups: () => call("GET", "/teacher/groups"),
    classPatterns: (group) => call("GET", `/teacher/patterns?group=${enc(group)}`),
    /* Item 83: the skill map of one pupil of the group (core/skillmap.js teacherMap). */
    pupilSkillMap: (group, pupil) => call("GET", `/teacher/skillmap?group=${enc(group)}&pupil=${enc(pupil)}`),
    classPatternsCsvUrl: (group) => url(`/teacher/patterns.csv?group=${enc(group)}`),
    teacherAssignments: (group) => call("GET", `/teacher/assignments?group=${enc(group)}`),
    setAssignment: (form) => call("POST", "/teacher/assignments", form),
    removeAssignment: (id) => call("DELETE", `/teacher/assignments/${enc(id)}`),
    /* --- a live class round (v6.13, item 64; server/live.mjs) ---
       The teacher's routes, then the pupil's. The two `…Url` are event
       streams, opened with `new EventSource(url)`. */
    teacherLive: (group) => call("GET", `/teacher/live?group=${enc(group)}`),
    startLive: (form) => call("POST", "/teacher/live", form),
    liveNext: (id) => call("POST", `/teacher/live/${enc(id)}/next`),
    liveClose: (id) => call("POST", `/teacher/live/${enc(id)}/close`),
    liveEnd: (id) => call("POST", `/teacher/live/${enc(id)}/end`),
    liveBoardUrl: (id) => url(`/teacher/live/${enc(id)}/events`),
    live: () => call("GET", "/live"),
    joinLive: (id) => call("POST", `/live/${enc(id)}/join`),
    liveAnswer: (id, q, response) => call("POST", `/live/${enc(id)}/answer`, { q, response }),
    liveEventsUrl: (id) => url(`/live/${enc(id)}/events`),
    /* --- team duels (v6.13, item 67; server/teamduel.mjs) --- */
    teacherTeamDuels: (group) => call("GET", `/teacher/teamduels?group=${enc(group)}`),
    setTeamDuel: (form) => call("POST", "/teacher/teamduels", form),
    acceptTeamDuel: (id) => call("POST", `/teacher/teamduels/${enc(id)}/accept`),
    removeTeamDuel: (id) => call("DELETE", `/teacher/teamduels/${enc(id)}`),
    teamDuels: () => call("GET", "/teamduels"),
    teamDuelStart: (id) => call("POST", `/teamduels/${enc(id)}/start`),
    teamDuelResult: (id, answers, sig) => call("POST", `/teamduels/${enc(id)}/result`, { answers, sig }),
    /* --- calibration and the answer sample (v6.13, items 17 and 38) ---
       `calibration()` is asked once per load: the table to apply, and
       whether this account's answers are counted at all. */
    calibration: () => call("GET", "/calibration"),
    sendAnswers: (batch) => call("POST", "/calibration/answers", batch),
    setStats: (on) => call("POST", "/account/stats", { on }),
    teacherSamples: (group) => call("GET", `/teacher/samples?group=${enc(group)}`),
    setTeacherSamples: (group, on) => call("POST", "/teacher/samples", { group, on }),
    calibrationReport: () => call("GET", "/admin/calibration"),
    samplesUrl: () => url("/admin/classifier/samples.json"),
    clearSamples: () => call("DELETE", "/admin/classifier/samples"),
    /* --- the class goal (v6.13, item 59): totals only, core/classgoal.js --- */
    classGoal: () => call("GET", "/classgoal"),
    teacherClassGoal: (group) => call("GET", `/teacher/classgoal?group=${enc(group)}`),
    /* Item 45: the second-language mode of each pupil, set by the teacher. */
    teacherSecondLanguage: (group) => call("GET", `/teacher/secondlanguage?group=${enc(group)}`),
    setSecondLanguage: (group, user, on) => call("POST", "/teacher/secondlanguage", { group, user, on }),
    /* Item 46: the week's three sentences, read over by GreynirCorrect. */
    writingStatus: () => call("GET", "/writing"),
    checkWriting: (text) => call("POST", "/writing/check", { text }),
    teacherWriting: (group) => call("GET", `/teacher/writing?group=${enc(group)}`),
    setWriting: (group, check, keep) => call("POST", "/teacher/writing", { group, check, keep }),
    setClassGoal: (group, kind, n) => call("POST", "/teacher/classgoal", { group, kind, n }),
    removeClassGoal: (group) => call("DELETE", `/teacher/classgoal?group=${enc(group)}`),
    /* error reports (v6.8) */
    sendReport: (report) => call("POST", "/reports", report),
    reports: () => call("GET", "/admin/reports"),
    setReport: (id, patch) => call("POST", `/admin/reports/${enc(id)}`, patch),
    removeReport: (id) => call("DELETE", `/admin/reports/${enc(id)}`),

    /* --- administration --- */
    users: () => call("GET", "/admin/users"),
    setUser: (id, patch) => call("POST", `/admin/users/${enc(id)}`, patch),
    removeUser: (id) => call("DELETE", `/admin/users/${enc(id)}`),
    createUser: (form) => call("POST", "/admin/users", form),
    resetPassword: (id) => call("POST", `/admin/users/${enc(id)}/password`, {}),
    userExportUrl: (id) => url(`/admin/users/${enc(id)}/export`),
    invites: () => call("GET", "/admin/invites"),
    createInvite: (form) => call("POST", "/admin/invites", form),
    removeInvite: (id) => call("DELETE", `/admin/invites/${enc(id)}`),
    groups: () => call("GET", "/admin/groups"),
    createGroup: (name) => call("POST", "/admin/groups", { name }),
    renameGroup: (id, name) => call("POST", `/admin/groups/${enc(id)}`, { name }),
    removeGroup: (id) => call("DELETE", `/admin/groups/${enc(id)}`),
    audit: () => call("GET", "/admin/audit"),
    backup: (passphrase) => call("POST", "/admin/backup", { passphrase }),
    datasetStatus: () => call("GET", "/admin/dataset"),
    putDataset: (payload) => call("PUT", "/admin/dataset", payload),
    hiddenBoard: () => call("GET", "/admin/leaderboard"),
    setHiddenBoard: (hidden) => call("POST", "/admin/leaderboard", { hidden }),

    /* --- the curriculum ceiling (core/policy.js) ---
       `policy(null)` on a user removes their own ceiling and hands them back to
       the default; that is why the value is sent rather than the route
       changing. */
    defaultPolicy: () => call("GET", "/admin/policy"),
    setDefaultPolicy: (policy) => call("PUT", "/admin/policy", { policy }),
    userPolicy: (id) => call("GET", `/admin/users/${encodeURIComponent(id)}/policy`),
    setUserPolicy: (id, policy) =>
      call("PUT", `/admin/users/${encodeURIComponent(id)}/policy`, { policy }),

    /** The ceiling that applies to ME. Every logged-in user may ask. */
    myPolicy: () => call("GET", "/policy"),
    /** Is the server's grader up for me (#48), and which readers has it (#130)? `{ up, kinds }`. */
    grader: () => call("GET", "/grader"),
    /** Have my answer read by the server's grader: `{ findings }`, or an
        Error whose `data.fault` says why not (control/serverask.js). */
    graderRead: (kind, text, context) => call("POST", "/grader/read", { kind, text, context }),
  };
}

/**
 * A storage back end that writes to the server.
 *
 * It lives here rather than in the storage layer because it needs the key from
 * `/auth/me`: the user's id, not a name the program picks for itself.
 *
 * v6.3 — it no longer overwrites. It remembers the revision and the content
 * the server last agreed to (`base`). When a write is refused because another
 * device got there first, it merges three ways (core/merge.js), writes the
 * result, and tells the program through `onMerged(merged, sent)` so the
 * screen can catch up with what the other device did.
 *
 * #157 — the version rule. Every slice is rebuilt field by field when it is
 * loaded or merged (core/slices.js), so a page that is older than the stored
 * state would drop what it does not know if it wrote. It does not write: once
 * the stored state is seen to be newer than `version` (this page's
 * STATE_VERSION) — when it is fetched, in a 409, or from the server's own
 * refusal (426) — `set` answers "newer" without a request, and the program
 * fetches the new version (ui/pwa.js). Its answers meanwhile are kept on the
 * device (`keep`, storage/unsaved.js) for the new page to merge in.
 *
 * `set` answers true (the server has it), false (not now: try again) or
 * "newer" (never from this page).
 */
export function serverDriver(server, { merge = mergeStates, onMerged = null, version = STATE_VERSION,
  unsaved = null, normalize = (x) => x } = {}) {
  let rev = null, base = null;
  const snap = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
  const newerThanMe = (s) => !!s && typeof s.v === "number" && s.v > version;
  /* A copy kept by a newer page (the server went back a version) is left
     alone for a page that can read it (`recoverUnsaved`). */
  const newerCopy = (key) => { const k = unsaved && unsaved.load(key); return !!k && newerThanMe(k.state); };
  /* #157: writes sent since `base` whose answer never came back — they may
     have landed — each with its own id (`X-Write-Id`), newest last; and the
     ids given to states kept on the device, so the write that later sends
     one goes out under the same id. */
  let sent = [];                   // [{ wid, text, state }]
  let named = [];                  // [{ wid, text }]
  const idFor = (text) => {
    const hit = sent.find((x) => x.text === text) || named.find((x) => x.text === text);
    if (hit) return hit.wid;
    const wid = newWriteId();
    named = [...named, { wid, text }].slice(-2);
    return wid;
  };
  const driver = {
    name: "server",
    /** Is the stored state newer than this page? Then it never writes. */
    newer: false,
    /** Tell the driver what the server holds, when it was fetched elsewhere. */
    prime(state, r) { base = snap(state); rev = r ?? null; if (newerThanMe(state)) driver.newer = true; },
    async get(key) {
      const rec = await server.getStateRec(key);
      if (!rec) { base = null; rev = null; return null; }
      base = snap(rec.state); rev = rec.rev;
      if (newerThanMe(rec.state) || (typeof rec.format === "number" && rec.format > version)) driver.newer = true;
      return rec.state;
    },
    async set(key, value) {
      if (driver.newer) return "newer";
      const first = snap(value);
      let next = first, merged = false;
      /* A handful of tries: each one loses only to a write that landed in the
         same moment, and two devices do not keep that up. */
      for (let i = 0; i < 4; i++) {
        const text = JSON.stringify(next);
        const wid = idFor(text);
        const mine = { wid, text, state: next };
        sent = [...sent.filter((x) => x.wid !== wid), mine].slice(-3);
        try {
          const r = await server.putState(key, next, rev, wid);
          rev = r.rev; base = next; sent = []; named = [];
          if (merged && onMerged) onMerged(next, first);
          return true;
        } catch (e) {
          const st = e && e.status;
          /* The server's version rule: this page is older than what it holds. */
          if (st === 426) { driver.newer = true; return "newer"; }
          /* Not a moment's absence, so not tried again (storage/index.js):
             logged out, the account gone, or a state it will never take. */
          if (st === 401) return "login";
          if (st === 403 || st === 404) return "gone";
          if (st === 400 || st === 413) return "refused";
          /* Reset by an administrator: nothing of this page's goes back. */
          if (st === 409 && e.data && typeof e.data.reset === "number") return "reset";
          const theirs = e && e.status === 409 && e.data ? e.data.state : null;
          /* No answer at all: it may still have landed; `sent` remembers it. */
          if (!theirs) return false;
          sent = sent.filter((x) => x !== mine);
          /* (`mine` was answered with a 409: it did not land.) */
          /* Written meanwhile by a newer page: merging it here would drop what
             this page does not know. `base` stays what this page's answers
             are counted from, so the new page can merge them. */
          if (newerThanMe(theirs)) { driver.newer = true; return "newer"; }
          /* One of this page's own writes landed although its answer was lost:
             that, not `base`, is what this page and the server have in common,
             or its answers would be added a second time. */
          const own = ownWrite(sent, e.writes, rev, e.data.rev);
          sent = [];
          /* Not known (no longer remembered): never dropped — each number the
             larger of the two, which neither doubles nor loses this page's. */
          if (own === "unknown") next = largest(merge(theirs, next, theirs), theirs);
          else next = merge(own ? own.state : base, next, theirs);
          base = snap(theirs); rev = e.data.rev;
          merged = true;
        }
      }
      return false;
    },
    /** Keep `value` on the device until the server confirms it: with the base
        it is counted from, in this page's format (`normalize`, the program's
        migrate), so that base and progress are always alike — and with the
        ids of the writes that may already have carried it or an earlier
        state there (`recoverUnsaved`). */
    keep(key, value) {
      if (!unsaved || newerCopy(key)) return;
      const state = snap(value), text = JSON.stringify(state);
      const wid = idFor(text);
      const also = sent.filter((x) => x.text !== text).slice(-1).map((x) => ({ wid: x.wid, state: x.state }));
      unsaved.keep(key, { state, base: base == null ? null : normalize(snap(base)), rev, wid,
        ...(also.length ? { sent: also } : {}) });
    },
    /** The server has it all: the copy on the device goes. */
    forget(key) { if (unsaved && !newerCopy(key)) unsaved.clear(key); },
    async remove() { /* progress is never deleted from the server by the app */ },
  };
  return driver;
}

/* ---------- writes whose answer never came back (#157) ---------- */

const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
/** Something that can be a saved state: an object with a numeric version and
    XP (every state the program saves has both). Anything else is damage. */
const isState = (x) => isObj(x) && typeof x.v === "number" && Number.isFinite(x.v)
  && typeof x.xp === "number" && Number.isFinite(x.xp);

/**
 * Did one of this page's own writes land, although its answer never came
 * back? `mine` are the writes sent since the page last agreed with the server
 * (`[{ wid, state }]`); every one of them was sent with `If-Match: since`, so
 * it can only have become revision `since + 1`. `writes` is the server's list
 * (`X-Writes`, asked for revision `since + 1`), `now` its revision.
 *
 * @returns {{state: object}|null|"unknown"} the write that landed, none, or
 *   "unknown" when the server no longer remembers revision `since + 1`
 */
export function ownWrite(mine, writes, since, now) {
  const list = (Array.isArray(mine) ? mine : []).filter((c) => c && typeof c.wid === "string" && isState(c.state));
  if (!list.length) return null;
  const known = Array.isArray(writes) ? writes : [];
  if (since == null) {
    /* Sent with no If-Match (the very first upload): it may be anywhere. */
    let best = null;
    for (const c of list) {
      const w = known.find((x) => x.id === c.wid);
      if (w && (!best || w.rev > best.rev)) best = { rev: w.rev, state: c.state };
    }
    return best && { state: best.state };
  }
  if (now != null && now <= since) return null;
  const at = known.find((x) => x.rev === since + 1);
  if (!at) return "unknown";
  const hit = list.find((c) => c.wid === at.id);
  return hit ? { state: hit.state } : null;
}

/** Every number the larger of the two, object by object; anything else
    `a`'s. The merge when there is no base to count from. */
function largest(a, b) {
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (isObj(a) && isObj(b)) {
    const out = { ...b, ...a };
    for (const k of Object.keys(a)) if (k in b) out[k] = largest(a[k], b[k]);
    return out;
  }
  return a === undefined ? b : a;
}

/**
 * The unsaved copy of an earlier visit (storage/unsaved.js), put together with
 * what the server holds now (#157) — through the ordinary three-way merge,
 * never by overwriting either:
 *
 *   - no copy, or a damaged one    → the server's state
 *   - a copy newer than this page  → the server's state; the copy is left for
 *                                     a page that can read it
 *   - nothing on the server        → the copy
 *   - otherwise                    → merge(base, copy, server): this device's
 *                                     answers since base, added to what the
 *                                     server holds now — also when the server
 *                                     has not moved, since the copy may be
 *                                     from an older page that lacked a slice
 *
 * If one of the copy's own writes landed (`ownWrite`), what it carried is the
 * base instead, or its answers would count twice. Without a usable base (a
 * full device, a damaged copy, or no way left to know whether its write
 * landed) every number is the larger of the copy's and the server's:
 * neither device's work is dropped, nothing is doubled.
 *
 * A copy counted from a revision (`rev`) is dropped when the server has no
 * state, or when the progress was reset after that revision (`reset`, from
 * `X-State-Reset`): an administrator's reset is not undone by a device.
 *
 * `migrate` brings base and copy into this page's format first; they were
 * made by one page, so they are alike.
 *
 * @returns {{ state: object|null, from: "none"|"newer"|"reset"|"same"|"merged" }}
 */
export function recoverUnsaved(kept, remote, remoteRev, { writes = [], reset = null, merge = mergeStates,
  migrate = migrateState, version = STATE_VERSION } = {}) {
  if (!kept || !isState(kept.state)) return { state: remote, from: "none" };
  if (kept.state.v > version) return { state: remote, from: "newer" };
  const since = typeof kept.rev === "number" ? kept.rev : null;
  if (since != null && (!remote || (typeof reset === "number" && since < reset)))
    return { state: remote, from: "reset" };
  if (!remote) return { state: migrate(kept.state), from: "same" };
  const mine = [{ wid: kept.wid, state: kept.state }, ...(Array.isArray(kept.sent) ? kept.sent : [])];
  const own = ownWrite(mine, writes, since, remoteRev);
  const local = migrate(kept.state);
  const base = own === "unknown" ? null : own ? own.state
    : isState(kept.base) && kept.base.v === kept.state.v ? kept.base : null;
  if (base) return { state: merge(migrate(base), local, remote), from: "merged" };
  return { state: largest(merge(remote, local, remote), remote), from: "merged" };
}

/**
 * Every copy on the device (storage/unsaved.js `copies`), oldest first, each
 * merged into the result of the one before — each counts only its own
 * answers since its own base, so the order does not double anything.
 * `used` are the keys of the copies that were taken in.
 */
export function recoverAll(copies, remote, remoteRev, opts = {}) {
  let state = remote;
  const used = [];
  const list = [...(copies || [])].sort((a, b) => (a.at || 0) - (b.at || 0));
  for (const c of list) {
    let r;
    try { r = recoverUnsaved(c, state, remoteRev, opts); } catch { r = { state, from: "none" }; }
    state = r.state;
    if (r.from !== "newer") used.push(c.key);
  }
  return { state, used };
}

/**
 * Lifting local progress onto the server, the first time the child logs in.
 *
 *   - No state on the server and something stored locally -> it goes up.
 *   - Something on the server -> that wins, and the local copy is NOT deleted.
 *     It stays in the browser as a backup.
 *
 * The two are not merged: progress made in a file before there was an account
 * has no common past with the account, and adding two unrelated histories
 * together would double-count. (Two devices on the SAME account do have a
 * common past, and those are merged — `serverDriver` above.)
 */
export async function liftLocalState(server, profileId, localState, { ask = [] } = {}) {
  const remote = await server.getStateRec(profileId, ask);
  if (remote) return { state: remote.state, rev: remote.rev, writes: remote.writes || [], reset: remote.reset ?? null, lifted: false };
  if (!localState || !(localState.xp > 0 || Object.keys(localState.badges || {}).length))
    return { state: null, rev: null, lifted: false };
  const r = await server.putState(profileId, localState);
  return { state: localState, rev: r.rev, lifted: true };
}
