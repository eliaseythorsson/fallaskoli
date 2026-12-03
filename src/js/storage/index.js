/* Storage.

   The program never touches localStorage directly. It talks to this interface,
   which has two back ends here — browser storage, and memory for the tests —
   and a third, the server, plugged in by core/server.js. */

const KEY_PREFIX = "fallaskoli.v5";
export const keyFor = (profile = "local") => `${KEY_PREFIX}.${profile}`;

const memoryDriver = () => {
  const m = new Map();
  return {
    name: "memory",
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async set(k, v) { m.set(k, v); },
    async remove(k) { m.delete(k); },
  };
};

const localDriver = () => ({
  name: "local",
  async get(k) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; }
    catch { return null; }
  },
  async set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch { return false; }
  },
  async remove(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
});

export function pickDriver() {
  if (typeof localStorage !== "undefined") return localDriver();
  return memoryDriver();
}

/** How long the store waits before trying a failed write again: quickly at
    first (a deploy is over in 10–30 s), then every 30 s. */
export const RETRY_DELAYS = [1000, 2000, 4000, 8000, 15000, 30000];
/** How often an unconfirmed copy is rewritten (storage/unsaved.js STALE_MS). */
export const HEARTBEAT_MS = 60000;

const realTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  now: () => Date.now(),
};

/**
 * Debounced writer so a fast run of answers does not hammer storage.
 * `flush()` forces a write; call it before the page can go away.
 *
 * Writes go one at a time, in order. With `retry` (the server driver, #157) a
 * write that fails is not dropped:
 *
 *   - the latest progress stays pending and is tried again by itself, with
 *     the backoff of RETRY_DELAYS — a deploy restarts the server for 10–30 s;
 *   - while it is unconfirmed it is also kept on the device (`driver.keep`,
 *     storage/unsaved.js), so closing the tab loses nothing; `stash()` does
 *     the same at once, for `pagehide`;
 *   - `onStatus({ unsaved, since })` says when saving started failing and
 *     when it works again (ui/saving.js decides what, if anything, to show);
 *   - a driver that answers "newer" (core/server.js: this page is older than
 *     the stored state) freezes the store: nothing more is sent, everything
 *     is kept on the device, and `onNewer()` is called once;
 *   - answers that are no moment's absence are not tried again: "login" (the
 *     session ended: kept on the device, `onLogin()` once — the page goes to
 *     the login and merges the copy after it), "gone" (the account no longer
 *     exists: the copy goes too), "reset" (an administrator reset the
 *     progress: the copy goes, `onReset()` once, the page reloads), "refused"
 *     (a state the server will never take, 413/400: kept on the device, and
 *     `onStatus` says `problem: "refused"` so the pupil is told at once);
 *   - while anything is unconfirmed the copy is rewritten every HEARTBEAT_MS,
 *     so that where Web Locks are missing an open tab's copy never looks like
 *     a closed tab's (storage/unsaved.js STALE_MS).
 */
export function createStore(driver = pickDriver(), { key = keyFor, retry = false, onStatus = null,
  onNewer = null, onLogin = null, onReset = null, timers = realTimers } = {}) {
  /* The key is not always the same. In browser storage it needs a prefix so
     that two programs on one domain do not tread on each other; on a server the
     key IS the user's id and a prefix would only break the path. That is why it
     is a setting rather than a constant. */
  let timer = null, pending = null, pendingKey = null;
  let inflight = null;                  // { k, v } being written now
  let chain = Promise.resolve();
  let since = null, tries = 0, frozen = false, problem = null;

  const status = () => {
    if (onStatus) onStatus({ unsaved: problem !== "gone" && problem !== "reset" && (since != null || frozen), since, problem });
  };
  let beat = null;
  const stash = () => {
    const u = pending != null ? { k: pendingKey, v: pending } : inflight;
    if (u && driver.keep) {
      driver.keep(u.k, u.v);
      if (retry && !beat) beat = timers.setTimeout(() => {
        beat = null;
        if ((since != null || frozen) && problem !== "gone" && problem !== "reset") stash();
      }, HEARTBEAT_MS);
    }
  };
  const schedule = (ms) => {
    if (timer) timers.clearTimeout(timer);
    timer = timers.setTimeout(flush, ms);
  };

  async function write() {
    if (pending == null || frozen) return;
    const [k, v] = [pendingKey, pending];
    pending = null; pendingKey = null;
    inflight = { k, v };
    let r;
    try { r = await driver.set(k, v); } catch { r = false; }
    inflight = null;
    const requeue = () => { if (pending == null) { pending = v; pendingKey = k; } };
    if (r === "newer" || r === "login" || r === "refused") {
      frozen = true;
      if (r === "refused") {
        problem = "refused";
        if (typeof console !== "undefined") console.warn("Fallaskóli: the server refused to store the progress");
      }
      requeue(); stash(); status();
      if (r === "newer" && onNewer) onNewer();
      if (r === "login" && onLogin) onLogin();
      return;
    }
    if (r === "gone" || r === "reset") {
      /* The account is gone, or its progress was reset: nothing to save it
         to, nothing to keep. */
      frozen = true; problem = r; pending = null; pendingKey = null; since = null;
      if (driver.forget) driver.forget(k);
      status();
      if (r === "reset" && onReset) onReset();
      return;
    }
    if (r === false && retry) {
      requeue();
      if (since == null) since = timers.now();
      stash(); status();
      schedule(RETRY_DELAYS[Math.min(tries++, RETRY_DELAYS.length - 1)]);
      return;
    }
    /* Confirmed. The copy on the device goes, unless a newer answer is
       already waiting — then it is the one kept. */
    if (r !== false && retry) {
      if (pending != null) stash(); else if (driver.forget) driver.forget(k);
      if (since != null) { since = null; tries = 0; status(); }
    }
  }

  /* One write at a time. With none under way the write starts at once, in
     this very call: browser storage is then written before `flush()`
     returns, which `beforeunload` and the browser checks rely on. */
  let running = 0;
  const go = () => write().finally(() => { running--; });
  function flush() {
    if (timer) { timers.clearTimeout(timer); timer = null; }
    running++;
    chain = running === 1 ? go() : chain.then(go, go);
    return chain;
  }

  return {
    driver: driver.name,
    async load(profile) { return driver.get(key(profile)); },
    save(profile, state, { immediate = false } = {}) {
      pendingKey = key(profile);
      pending = state;
      /* Not confirmed for a while, or never from this page: every answer is
         kept on the device as it comes. */
      if (frozen || since != null) stash();
      if (frozen) return Promise.resolve();
      if (immediate) return flush();
      /* Failing: the backoff's timer stands; an answer does not hurry it. */
      if (!timer) timer = timers.setTimeout(flush, 600);
      return Promise.resolve();
    },
    flush,
    /** Keep whatever is unconfirmed on the device now (`pagehide`). */
    stash,
    /** Has the server got everything? (false while failing or frozen) */
    get saved() { return pending == null && inflight == null && since == null && !frozen; },
    async clear(profile) { await driver.remove(key(profile)); },
    /** Whole-state export for moving between devices before there is a server. */
    exportJSON: (state) => JSON.stringify(state, null, 2),
    importJSON(text) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") throw new Error("Ógild skrá");
      return parsed;
    },
  };
}
