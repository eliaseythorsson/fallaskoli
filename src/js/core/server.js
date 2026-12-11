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
 *
 * Saving progress rests on one rule (#157, docs/ARCHITECTURE.md "Deploys and
 * the version rule"): A STORED COPY'S STATE, BASE AND REV ONLY EVER CHANGE
 * TOGETHER. `serverDriver` moves its base and revision only when the server
 * has confirmed a write of a value the program holds; a copy kept on the
 * device is always written from that one pair, and rewritten before each
 * write is sent while one exists.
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
       A state travels with its REVISION. Writing sends the revision the
       device last saw; if the server has moved on it answers 409 with what it
       holds, and `serverDriver` below merges and tries again. */
    /** `ask`: revisions whose writes the page wants named (#157, `ownWrite`). */
    async getStateRec(id, ask = []) {
      try {
        const { data, rev, format, writes, reset } = await send("GET", `/state/${enc(id)}`, undefined,
          ask.length ? { "X-Ask-Writes": ask.slice(0, 16).join(",") } : null);
        return { state: data, rev: rev ?? 0, format: format ?? (data && data.v) ?? null, writes, reset };
      } catch (e) {
        /* Nothing stored. After an administrator's reset the answer says
           so (X-State-Reset): no state, but not a new account either. */
        if (e.status === 404) return typeof e.reset === "number"
          ? { state: null, rev: null, format: null, writes: e.writes || [], reset: e.reset } : null;
        throw e;
      }
    },
    async getState(id) { const rec = await this.getStateRec(id); return rec ? rec.state : null; },
    /** `writeId`: this write's own name (#157), so that a write whose answer
        never came back can be recognised later (`serverDriver`). */
    async putState(id, state, rev = null, writeId = null) {
      /* `rev` "*": the first write, only if nothing is stored (If-None-Match). */
      const { data, rev: now } = await send("PUT", `/state/${enc(id)}`, state, {
        ...(rev == null ? {} : rev === "*" ? { "If-None-Match": "*" } : { "If-Match": `"${rev}"` }),
        ...(writeId ? { "X-Write-Id": writeId } : {}),
      });
      return { ok: true, rev: now ?? (data && data.rev) ?? null };
    },

    /* --- my own account --- */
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
    /* --- duels --- */
    duels: () => call("GET", "/duels"),
    challenge: (opponent, topic, n) => call("POST", "/duels", { opponent, topic, n }),
    /* The seeds come when the pupil presses play, and what goes back
       is the answers — the server grades them (core/duel.js). */
    duelStart: (id) => call("POST", `/duels/${enc(id)}/start`),
    duelResult: (id, answers, sig) => call("POST", `/duels/${enc(id)}/result`, { answers, sig }),
    /* --- assignments and the class's patterns ---
       The pupil's side first; the rest is the teacher's (guardian or
       administrator), and the server holds it to their own group. */
    assignments: () => call("GET", "/assignments"),
    assignmentResult: (id, r) => call("POST", `/assignments/${enc(id)}/result`, r),
    teacherGroups: () => call("GET", "/teacher/groups"),
    classPatterns: (group) => call("GET", `/teacher/patterns?group=${enc(group)}`),
    /* The skill map of one pupil of the group (core/skillmap.js teacherMap). */
    pupilSkillMap: (group, pupil) => call("GET", `/teacher/skillmap?group=${enc(group)}&pupil=${enc(pupil)}`),
    classPatternsCsvUrl: (group) => url(`/teacher/patterns.csv?group=${enc(group)}`),
    teacherAssignments: (group) => call("GET", `/teacher/assignments?group=${enc(group)}`),
    setAssignment: (form) => call("POST", "/teacher/assignments", form),
    removeAssignment: (id) => call("DELETE", `/teacher/assignments/${enc(id)}`),
    /* Námsleiðin (#285, server/guidecontrol.mjs): where each pupil of the
       group stands, and a teacher's or guardian's decision —
       { group, pupil | all: true, action: "back"|"front"|"open"|"free", skill? }.
       `lands`: a pupil id or "all" — also where each flokkur would come if
       moved to the front, for them (asked when the picker opens, D14). */
    teacherGuide: (group, lands = null) => call("GET", `/teacher/guide?group=${enc(group)}${lands ? `&lands=${enc(lands)}` : ""}`),
    setTeacherGuide: (form) => call("POST", "/teacher/guide", form),
    /* --- a live class round (server/live.mjs) ---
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
    /* --- team duels (server/teamduel.mjs) --- */
    teacherTeamDuels: (group) => call("GET", `/teacher/teamduels?group=${enc(group)}`),
    setTeamDuel: (form) => call("POST", "/teacher/teamduels", form),
    acceptTeamDuel: (id) => call("POST", `/teacher/teamduels/${enc(id)}/accept`),
    removeTeamDuel: (id) => call("DELETE", `/teacher/teamduels/${enc(id)}`),
    teamDuels: () => call("GET", "/teamduels"),
    teamDuelStart: (id) => call("POST", `/teamduels/${enc(id)}/start`),
    teamDuelResult: (id, answers, sig) => call("POST", `/teamduels/${enc(id)}/result`, { answers, sig }),
    /* --- calibration and the answer sample ---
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
    /* --- the class goal: totals only, core/classgoal.js --- */
    classGoal: () => call("GET", "/classgoal"),
    teacherClassGoal: (group) => call("GET", `/teacher/classgoal?group=${enc(group)}`),
    /* The second-language mode of each pupil, set by the teacher. */
    teacherSecondLanguage: (group) => call("GET", `/teacher/secondlanguage?group=${enc(group)}`),
    setSecondLanguage: (group, user, on) => call("POST", "/teacher/secondlanguage", { group, user, on }),
    /* The week's three sentences, read over by GreynirCorrect. */
    writingStatus: () => call("GET", "/writing"),
    checkWriting: (text) => call("POST", "/writing/check", { text }),
    teacherWriting: (group) => call("GET", `/teacher/writing?group=${enc(group)}`),
    setWriting: (group, check, keep) => call("POST", "/teacher/writing", { group, check, keep }),
    setClassGoal: (group, kind, n) => call("POST", "/teacher/classgoal", { group, kind, n }),
    removeClassGoal: (group) => call("DELETE", `/teacher/classgoal?group=${enc(group)}`),
    /* error reports */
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
 * It no longer overwrites. It remembers the revision and the content
 * the server last agreed to (`base`). When a write is refused because another
 * device got there first, it merges three ways (core/merge.js), writes the
 * result, and tells the program through `onMerged(merged, sent)` so the
 * screen can catch up with what the other device did.
 *
 * #157 — THE RULE this driver is built on: `base` and `rev` are one pair —
 * what the server held at revision `rev` — and every value the program hands
 * the driver is counted from that pair. They move together, and only when
 * the server has confirmed a write of a value the program holds (or when it is
 * fetched). A merge after a 409 is a value to SEND, not a new pair: if that
 * write fails, nothing has moved, and the program's own value is still
 * counted from `base`. A copy kept on the device (`keep`, storage/unsaved.js)
 * is always `{ state, base, rev }` of that one pair, plus the writes since
 * that may have landed with their answer lost (`sent`, each with the
 * If-Match it went out with and the program's value whose answers it
 * carried) — and when a copy exists it is rewritten BEFORE each such write
 * is sent, so a page closed mid-write leaves a copy that knows about it.
 * A write whose answer was lost is settled with the server (`ownWrite`)
 * before the next one is sent.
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
 * `set` answers true (the server has it), false (not now: try again),
 * "newer" (never from this page), or "login", "gone", "refused", "reset"
 * (storage/index.js).
 */
export function serverDriver(server, { merge = mergeStates, onMerged = null, version = STATE_VERSION,
  unsaved = null, normalize = (x) => x } = {}) {
  let rev = null, base = null;
  /* With nothing stored: the revision the stored state would count from —
     0, or the revision of the reset that left nothing (`X-State-Reset`). A
     first write (If-None-Match) can only become revision `zero + 1`. */
  let zero = 0;
  const snap = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
  const newerThanMe = (s) => !!s && typeof s.v === "number" && s.v > version;
  /* A copy kept by a newer page (the server went back a version) is left
     alone for a page that can read it (`recoverUnsaved`). */
  const newerCopy = (key) => { const k = unsaved && unsaved.load(key); return !!k && newerThanMe(k.state); };
  /* Writes sent since the pair was last confirmed that may have landed, or
     may still land (the server has not moved past their revision):
     `{ wid, text, state, since }`, `state` the program's value whose answers
     the write carried, `since` the revision it was sent against (its
     If-Match, or `zero` for a first write) — it can only become `since + 1`.
     And the ids given to states kept on the device, so the write that later
     sends one against the same revision goes out under the same id: two
     requests with one id and one revision can never both land. */
  let sent = [];
  let named = [];
  const idFor = (text, since) => {
    const hit = sent.find((x) => x.text === text && x.since === since)
      || named.find((x) => x.text === text && x.since === since);
    if (hit) return hit.wid;
    const wid = newWriteId();
    named = [...named, { wid, text, since }].slice(-2);
    return wid;
  };
  const others = (wid) => {
    const l = sent.filter((x) => x.wid !== wid).slice(-2).map((x) => ({ wid: x.wid, state: x.state, since: x.since }));
    return l.length ? { sent: l } : {};
  };
  /* A write is about to go out: the copy on the device, if there is one, is
     rewritten first — with the value the write carries (the program's
     newest) and the write itself — so a page that dies mid-write leaves a
     copy that knows the write may have landed. */
  const record = (key, entry) => {
    sent = [...sent.filter((x) => x.wid !== entry.wid), entry].slice(-3);
    if (unsaved && unsaved.load(key) && !newerCopy(key)) driver.keep(key, entry.state);
  };
  /* What the server's answer means when it is not a state to merge. */
  const refusal = (e) => {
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
    return null;
  };
  /* `from` UNKNOWN: whether a lost write landed cannot be known. */
  const combine = (from, local, theirs) => (from === UNKNOWN ? counted(merge(theirs, local, theirs), theirs)
    : merge(from, local, theirs));
  const driver = {
    name: "server",
    /** Is the stored state newer than this page? Then it never writes. */
    newer: false,
    /** Tell the driver what the server holds, when it was fetched elsewhere
        (`reset`: the server's X-State-Reset, when nothing is stored). */
    prime(state, r, reset = null) {
      base = snap(state); rev = state == null ? null : r ?? null; sent = []; named = [];
      zero = state == null && typeof reset === "number" ? reset : 0;
      if (newerThanMe(state)) driver.newer = true;
    },
    /** Writes of the copies this page took in that the server has not yet
        moved past (`recoverAll` → `open`): they may still land, and if one
        does, what it carried is what this page's answers count from. */
    carry(list) {
      for (const x of Array.isArray(list) ? list : [])
        if (x && typeof x.wid === "string" && typeof x.since === "number" && isState(x.state)
          && !sent.some((y) => y.wid === x.wid))
          sent = [...sent, { wid: x.wid, text: null, state: snap(x.state), since: x.since }].slice(-3);
    },
    async get(key) {
      const rec = await server.getStateRec(key);
      sent = []; named = [];
      if (!rec || rec.state == null) {
        base = null; rev = null; zero = rec && typeof rec.reset === "number" ? rec.reset : 0;
        return null;
      }
      base = snap(rec.state); rev = rec.rev;
      if (newerThanMe(rec.state) || (typeof rec.format === "number" && rec.format > version)) driver.newer = true;
      return rec.state;
    },
    async set(key, value) {
      if (driver.newer) return "newer";
      const first = snap(value);
      /* What `first`'s answers are counted from on the server: `base` — or,
         if one of this page's writes landed although its answer was lost,
         what that write carried; or UNKNOWN when that cannot be told. */
      let from = base, at = rev, next = first;
      if (sent.length) {
        let rec;
        try { rec = await server.getStateRec(key, sent.map((x) => x.since + 1)); }
        catch (e) { return refusal(e) || false; }
        const resetSince = rec && typeof rec.reset === "number" && rec.reset > (rev ?? zero);
        if (!rec || rec.state == null) {
          /* Nothing stored: deleted or reset since this page's revision. */
          if (rev != null || resetSince) return "reset";
          /* Nothing landed yet; what was sent may still. */
          sent = sent.filter((x) => x.since >= zero);
        } else {
          if (newerThanMe(rec.state) || (typeof rec.format === "number" && rec.format > version)) {
            driver.newer = true; return "newer";
          }
          if (resetSince) return "reset";
          const own = ownWrite(sent, rec.writes, rev ?? zero, rec.rev);
          if (own === "unknown") from = UNKNOWN;
          else if (own) { from = own.state; sent = sent.filter((x) => x.wid === own.wid || x.since >= rec.rev); }
          /* None landed: those the server has not moved past may still. */
          else sent = sent.filter((x) => x.since >= rec.rev);
          if (own || rec.rev !== rev) { next = combine(from, first, rec.state); at = rec.rev; }
        }
      }
      /* A handful of tries: each one loses only to a write that landed in the
         same moment, and two devices do not keep that up. */
      for (let i = 0; i < 4; i++) {
        const text = JSON.stringify(next);
        const since = at ?? zero;
        const mine = { wid: idFor(text, since), text, state: first, since };
        record(key, mine);
        try {
          const r = await server.putState(key, next, at == null ? "*" : at, mine.wid);
          /* Confirmed: the pair moves, to a value the program will hold. */
          rev = r.rev; base = next; sent = []; named = [];
          if (next !== first && onMerged) onMerged(next, first);
          return true;
        } catch (e) {
          const no = refusal(e);
          if (no) return no;
          const theirs = e && e.status === 409 && e.data ? e.data.state : null;
          /* No answer at all: it may still have landed; `sent` remembers it. */
          if (!theirs) return false;
          /* Written meanwhile by a newer page: merging it here would drop what
             this page does not know. */
          if (newerThanMe(theirs)) { driver.newer = true; return "newer"; }
          /* The write that took revision `since + 1` (X-Writes): if it is one
             of this page's — sent earlier, its answer lost or still on the
             way — what it carried is what `first` now counts from. */
          const took = (Array.isArray(e.writes) ? e.writes : []).find((w) => w.rev === since + 1);
          const hit = took && sent.find((x) => x.wid === took.id && x.since === since);
          if (hit) { from = hit.state; sent = [hit]; }
          else if (took) sent = sent.filter((x) => x.since !== since);
          else {
            sent = sent.filter((x) => x !== mine);
            if (sent.some((x) => x.since === since)) from = UNKNOWN;
          }
          next = combine(from, first, theirs);
          at = typeof e.data.rev === "number" ? e.data.rev : at;
        }
      }
      return false;
    },
    /** Keep `value` on the device until the server confirms it: with the pair
        it is counted from, the base in this page's format (`normalize`, the
        program's migrate), so that base and progress are always alike — and
        with the writes that may already have carried it or an earlier state
        there (`recoverUnsaved`). With nothing stored, `fresh` is the
        revision a first write counts from (after a reset, the reset's). */
    keep(key, value) {
      if (!unsaved) return;
      const state = snap(value);
      const wid = idFor(JSON.stringify(state), rev ?? zero);
      unsaved.keep(key, { state, base: base == null ? null : normalize(snap(base)), rev, wid,
        ...(rev == null ? { fresh: zero } : {}), ...others(wid) });
    },
    /** The server has it all: the copy on the device goes, and the copies it
        took in — but a newer page's copy stays for a page that can read it. */
    forget(key) { if (unsaved) unsaved.clear(key, { keepOwn: newerCopy(key) }); },
    async remove() { /* progress is never deleted from the server by the app */ },
  };
  return driver;
}

/* ---------- writes whose answer never came back (#157) ---------- */

const UNKNOWN = Symbol("unknown");
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
/** Something that can be a saved state: an object with a numeric version and
    XP (every state the program saves has both). Anything else is damage. */
const isState = (x) => isObj(x) && typeof x.v === "number" && Number.isFinite(x.v)
  && typeof x.xp === "number" && Number.isFinite(x.xp);

/**
 * Did one of this page's own writes land, although its answer never came
 * back? `mine` are the writes sent since the page last agreed with the server
 * (`[{ wid, state, since? }]`, `state` the page's value whose answers the
 * write carried). Each was sent with `If-Match: since` (its own, else the
 * argument), so it can only have become revision `since + 1`; one sent with
 * `since` null (If-None-Match, a first write) may be anywhere. `writes` is
 * the server's list (`X-Writes`, asked for those revisions), `now` its
 * revision. The latest write is looked at first: a later one carried
 * everything an earlier one did.
 *
 * @returns {{state: object, wid: string, since: number|null}|null|"unknown"}
 *   the write that landed, none, or "unknown" when the server no longer
 *   remembers a revision that could have been one of them
 */
export function ownWrite(mine, writes, since, now) {
  const list = (Array.isArray(mine) ? mine : [])
    .filter((c) => c && typeof c.wid === "string" && isState(c.state))
    .map((c) => ({ wid: c.wid, state: c.state,
      since: "since" in c && (c.since === null || typeof c.since === "number") ? c.since : since }))
    .sort((a, b) => (b.since ?? -1) - (a.since ?? -1));
  const known = Array.isArray(writes) ? writes : [];
  for (const c of list) {
    let landed;
    if (c.since == null) landed = known.some((x) => x.id === c.wid) ? true : now == null ? false : "unknown";
    else if (now != null && now <= c.since) landed = false;
    else {
      const at = known.find((x) => x.rev === c.since + 1);
      landed = !at ? "unknown" : at.id === c.wid;
    }
    if (landed === true) return { state: c.state, wid: c.wid, since: c.since };
    if (landed === "unknown") return "unknown";
  }
  return null;
}

/** The revisions to ask the server about for these copies (`X-Ask-Writes`):
    the one each of their writes could have become. */
export function asksFor(copies) {
  const out = new Set();
  for (const c of copies || []) {
    if (typeof c.rev === "number") out.add(c.rev + 1);
    else if (typeof c.fresh === "number") out.add(c.fresh + 1);
    for (const x of Array.isArray(c.sent) ? c.sent : [])
      if (x && typeof x.since === "number") out.add(x.since + 1);
  }
  return [...out];
}

/* What each slice of the state (core/slices.js) does when a copy has no base
   to count from. Every slice is in exactly one list (tests/server/deploy.test.js
   fails on one that is in neither):
   COUNTED — counters, pots, tallies and records of what was done, which only
     grow by answering: each number the larger of the two, so that neither
     side's is doubled and the larger side's is kept;
   FOLLOWS — settings, levels that can go down, streaks, dates, lists the
     merge already unions: the merge, the device's change over the server's. */
export const COUNTED = ["xp", "bestLevel", "days", "cells", "skills", "badges", "bestRun", "totalAnswers",
  "totalCorrect", "counters", "drills", "drillDays", "diag", "review", "frames", "byType", "byNode", "mend",
  "wordKnowledge", "learning", "wordCards"];
export const FOLLOWS = ["v", "profile", "goal", "run", "weekGoal", "multiSessionRun", "lastSessionSkills",
  "enabled", "policy", "allowed", "settings", "lastActive", "periods", "settled", "showcase", "title", "social",
  "read", "duels", "runs", "difficulty", "seenTypes", "mapBand", "guide"];

/* A list of records named by `k` (the review queue): one per name. */
const keyed = (x) => Array.isArray(x) && x.length > 0 && x.every((e) => isObj(e) && typeof e.k === "string");

/** Every number the larger of the two, object by object (and record by
    record in a list of named records); anything else `a`'s. */
function largest(a, b) {
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (keyed(a) && keyed(b)) {
    const theirs = new Map(b.map((e) => [e.k, e]));
    const out = a.map((e) => (theirs.has(e.k) ? largest(e, theirs.get(e.k)) : e));
    const mine = new Set(a.map((e) => e.k));
    return [...out, ...b.filter((e) => !mine.has(e.k))];
  }
  if (isObj(a) && isObj(b)) {
    const out = { ...b, ...a };
    for (const k of Object.keys(a)) if (k in b) out[k] = largest(a[k], b[k]);
    return out;
  }
  return a === undefined ? b : a;
}

/** The merge when there is no base to count from: `merged` (the device's
    changes over the server's), with each COUNTED slice the larger of the two
    per number — neither side's answers doubled, and the larger side's kept
    (when both added, the smaller side's are lost: without a base that cannot
    be told apart from a doubling). */
function counted(merged, remote) {
  const out = { ...merged };
  for (const k of COUNTED) if (k in out || k in remote) out[k] = largest(out[k], remote[k]);
  return out;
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
 * landed) the COUNTED slices take the larger of the copy's and the server's
 * numbers, and everything else follows the merge: nothing is doubled.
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
  const fresh = typeof kept.fresh === "number" ? kept.fresh : null;
  if (since != null && (!remote || (typeof reset === "number" && since < reset)))
    return { state: remote, from: "reset" };
  /* Kept while nothing was stored: dropped if a reset came after it. */
  if (since == null && typeof reset === "number" && (fresh == null || fresh < reset))
    return { state: remote, from: "reset" };
  if (!remote) return { state: migrate(kept.state), from: "same" };
  const mine = [{ wid: kept.wid, state: kept.state, since: since ?? fresh }, ...(Array.isArray(kept.sent) ? kept.sent : [])];
  const own = ownWrite(mine, writes, since ?? fresh, remoteRev);
  const local = migrate(kept.state);
  const base = own === "unknown" ? null : own ? own.state
    : isState(kept.base) && kept.base.v === kept.state.v ? kept.base : null;
  if (base) return { state: merge(migrate(base), local, remote), from: "merged" };
  return { state: counted(merge(remote, local, remote), remote), from: "merged" };
}

/**
 * Every copy on the device (storage/unsaved.js `copies`), oldest first, each
 * merged into the result of the one before — each counts only its own
 * answers since its own base, so the order does not double anything.
 * `used` are the keys of the copies that were taken in.
 */
export function recoverAll(copies, remote, remoteRev, opts = {}) {
  let state = remote;
  const used = [], open = [];
  /* The revision the server is at: a write against it has not landed yet,
     but still may (a keepalive write of the page just closed). */
  const now = typeof remoteRev === "number" && remote ? remoteRev
    : typeof opts.reset === "number" ? opts.reset : 0;
  const list = [...(copies || [])].sort((a, b) => (a.at || 0) - (b.at || 0));
  for (const c of list) {
    let r;
    try { r = recoverUnsaved(c, state, remoteRev, opts); } catch { r = { state, from: "none" }; }
    state = r.state;
    if (r.from !== "newer") used.push(c.key);
    if (r.from === "merged" || r.from === "same") {
      const since = typeof c.rev === "number" ? c.rev : typeof c.fresh === "number" ? c.fresh : null;
      for (const x of [{ wid: c.wid, state: c.state, since }, ...(Array.isArray(c.sent) ? c.sent : [])])
        if (x && typeof x.wid === "string" && typeof x.since === "number" && x.since >= now && isState(x.state))
          open.push({ wid: x.wid, state: x.state, since: x.since });
    }
  }
  return { state, used, open };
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
  /* Reset by an administrator: nothing is lifted — the progress in this
     browser is from before the reset (and from before the account). */
  if (remote && remote.state == null)
    return { state: null, rev: null, writes: remote.writes || [], reset: remote.reset ?? null, lifted: false };
  if (remote) return { state: remote.state, rev: remote.rev, writes: remote.writes || [], reset: remote.reset ?? null, lifted: false };
  if (!localState || !(localState.xp > 0 || Object.keys(localState.badges || {}).length))
    return { state: null, rev: null, lifted: false };
  /* Only if nothing is stored (If-None-Match): another tab may have begun. */
  try {
    const r = await server.putState(profileId, localState, "*");
    return { state: localState, rev: r.rev, lifted: true };
  } catch (e) {
    if (e && e.status === 409 && e.data && e.data.state)
      return { state: e.data.state, rev: e.data.rev ?? null, writes: [], reset: null, lifted: false };
    throw e;
  }
}
