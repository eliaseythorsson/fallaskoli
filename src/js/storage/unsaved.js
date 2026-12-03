/* The unsaved copy (#157): answers the server has not confirmed yet.
 *
 * On a server the progress lives on the server. While a write is not
 * confirmed — the server is restarting for a deploy, the network is gone, or
 * the page is older than the stored state and may not write — the latest
 * progress is kept here, in this browser, per account and per tab:
 *
 *   fallaskoli.unsaved.<user id>.<tab>  →  { state, base, rev, wid, sent?, at }
 *
 *   state  the progress as this tab had it
 *   base   what this tab and the server last agreed on, in the SAME format
 *          as `state` (the page's own migrate of it, core/server.js): the
 *          next page merges `state − base` into whatever the server holds by
 *          then, through the ordinary three-way merge (core/merge.js)
 *   rev    the server's revision `base` came with
 *   wid    the id a write of `state` goes out under (with If-Match `rev`);
 *          `sent` writes since that may have landed, each `{ wid, state,
 *          since }`: the state whose answers it carried and its If-Match —
 *          so a write that landed although its answer never came back is
 *          not merged in a second time
 *
 * State, base and rev only ever change together (core/server.js).
 * A copy found in this tab's place that a newer page kept is moved aside
 * under a fresh key when this page keeps its own, for a page that can read it.
 *   at     when it was kept: a copy older than EXPIRE_MS is dropped
 *
 * Each tab has its own key, so two tabs of one account never overwrite each
 * other's copy. A tab holds a Web Lock named after it for as long as it is
 * open (`claimTab`; a duplicated tab, which inherits the sessionStorage id,
 * finds that lock taken and picks a new id). A page that opens takes in a
 * closed tab's copy only after it has CLAIMED that tab's lock (`take`): two
 * pages cannot both claim it, and the tab cannot be open. It reads the copy
 * after the claim, merges it, and moves it into its own copy at once
 * (core/server.js `recoverAll`, then `keep`, which removes the copies it took
 * in) — so by the time the lock is free again the copy is gone. The lock is
 * held until the page closes.
 *
 * Without Web Locks (older browsers) a copy counts as a closed tab's once it
 * has not been written for STALE_MS; a tab with an unconfirmed copy rewrites
 * it every minute (storage/index.js), but a tab the browser has suspended
 * cannot, and two pages opened in the same moment could both take a copy.
 * That is the limit of the fallback; every current browser has Web Locks.
 *
 * Removed when the server confirms a write, when the pupil logs out and when
 * the server says the account is gone. It holds nothing the browser did not
 * already hold in memory (docs/PRIVACY.md).
 */

const PREFIX = "fallaskoli.unsaved.";
export const unsavedKey = (id, tab) => PREFIX + id + "." + tab;
export const EXPIRE_MS = 30 * 86400000;
/* Without Web Locks, a copy is taken to belong to a closed tab once it has
   not been written for this long. */
export const STALE_MS = 10 * 60000;
const LOCK = "fallaskoli.tab.";
const TAB = "fallaskoli.tab";

const browserStorage = () => {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
};
const newTab = () => Math.random().toString(36).slice(2, 10);

const navLocks = () => {
  try { return typeof navigator !== "undefined" && navigator.locks ? navigator.locks : null; } catch { return null; }
};

/** Take lock `name` now if nobody holds it, and keep it until the page
    closes. Resolves true if this page has it, false if somebody else does. */
export function claim(locks, name) {
  return new Promise((resolve) => {
    try {
      locks.request(name, { ifAvailable: true }, (lock) => {
        if (!lock) { resolve(false); return undefined; }
        resolve(true);
        return new Promise(() => {});        // held for the life of the page
      }).catch(() => resolve(false));
    } catch { resolve(false); }
  });
}

/**
 * This tab's id, with its lock held. The id lives in sessionStorage, so a
 * reload is the same tab — but a duplicated tab inherits it too, and finds its
 * lock held by the original: it then takes a new id. Without Web Locks, the
 * sessionStorage id as it is.
 */
export async function claimTab({ locks = navLocks(), session = sessionStore() } = {}) {
  let t = null;
  try { t = session && session.getItem(TAB); } catch { t = null; }
  for (let i = 0; i < 4; i++) {
    if (!t) t = newTab();
    if (!locks || await claim(locks, LOCK + t)) break;
    t = null;
  }
  if (!t) t = newTab();
  try { session && session.setItem(TAB, t); } catch { /* ignore */ }
  return t;
}
const sessionStore = () => { try { return typeof sessionStorage !== "undefined" ? sessionStorage : null; } catch { return null; } };

export function createUnsaved(storage = browserStorage(), { tab = null, now = () => Date.now(),
  locks = navLocks() } = {}) {
  const me = tab || newTab();
  let adopted = [];
  const keys = () => {
    if (!storage) return [];
    if (typeof storage.length === "number" && typeof storage.key === "function") {
      const out = [];
      for (let i = 0; i < storage.length; i++) out.push(storage.key(i));
      return out;
    }
    return typeof storage.keys === "function" ? storage.keys() : [];
  };
  const read = (k) => {
    try {
      const rec = JSON.parse(storage.getItem(k) || "null");
      return rec && typeof rec === "object" && rec.state && typeof rec.state === "object" ? rec : null;
    } catch { return null; }
  };
  const drop = (k) => { try { storage && storage.removeItem(k); } catch { /* ignore */ } };
  const u = {
    tab: me,
    /** This tab's own copy, or null. */
    load(id) {
      if (!storage) return null;
      const rec = read(unsavedKey(id, me));
      return rec ? { base: null, rev: null, ...rec } : null;
    },
    /**
     * The copies this page may take in: its own (a reload of this tab), and
     * every closed tab's whose lock it has claimed — read after the claim.
     * Without Web Locks, the copies not written for STALE_MS. Expired and
     * damaged copies are removed on the way.
     * @returns {Promise<Array<{key:string, own:boolean, state:object, base:object|null, rev:number|null, at:number}>>}
     */
    async take(id) {
      if (!storage) return [];
      const mine = PREFIX + id + ".";
      const out = [];
      for (const k of keys()) {
        if (!k || !(k.startsWith(mine) || k === PREFIX + id)) continue;
        const t = k.startsWith(mine) ? k.slice(mine.length) : "";
        const own = t === me;
        if (!own) {
          if (locks) { if (!t || !(await claim(locks, LOCK + t))) continue; }
          else {
            const peek = read(k);
            if (peek && now() - (Number(peek.at) || 0) < STALE_MS) continue;
          }
        }
        const rec = read(k);
        if (!rec) { drop(k); continue; }
        if (now() - (Number(rec.at) || 0) > EXPIRE_MS) { drop(k); continue; }
        out.push({ base: null, rev: null, ...rec, key: k, own });
      }
      return out;
    },
    /** Copies of closed tabs that this tab took in: removed when this tab's
        own copy (or the server) has their answers. */
    adopt(list) { adopted = [...new Set([...adopted, ...(list || [])])]; },
    /** Keep `rec` for the account. A device that is full keeps the progress
        without its base rather than nothing (core/server.js `recoverUnsaved`
        then takes the larger of each number). Never throws. */
    keep(id, rec) {
      if (!storage) return false;
      const k = unsavedKey(id, me), at = now();
      /* This tab's copy was kept by a newer page (the server went back a
         version): it is moved aside, under a key no open tab holds, for a
         page that can read it — and this page's copy takes its place. */
      const own = read(k);
      if (own && rec && rec.state && typeof own.state.v === "number" && typeof rec.state.v === "number"
        && own.state.v > rec.state.v) {
        try { storage.setItem(unsavedKey(id, newTab()), JSON.stringify(own)); } catch { return false; }
      }
      let ok = false;
      for (const r of [{ ...rec, at }, { ...rec, sent: undefined, at }, { ...rec, sent: undefined, base: null, at }]) {
        try { storage.setItem(k, JSON.stringify(r)); ok = true; break; } catch { /* full: smaller */ }
      }
      if (ok) { for (const a of adopted) if (a !== k) drop(a); adopted = []; }
      return ok;
    },
    /** Every expired copy on this device, of any account, goes — also those
        of an account deleted on another device, which nobody will log in to
        again. Called when the program opens. */
    sweep() {
      for (const k of keys()) {
        if (!k || !k.startsWith(PREFIX)) continue;
        const rec = read(k);
        if (!rec || now() - (Number(rec.at) || 0) > EXPIRE_MS) drop(k);
      }
    },
    /** The account is gone: every copy of it on this device goes. */
    clearAll(id) {
      for (const k of keys()) if (k && (k.startsWith(PREFIX + id + ".") || k === PREFIX + id)) drop(k);
      adopted = [];
    },
    /** The server has it all (or the pupil logs out): this tab's copy goes,
        and the copies it took in — always those, even when this tab's own
        copy stays (`keepOwn`: a newer page's, core/server.js `forget`). */
    clear(id, { keepOwn = false } = {}) {
      if (!keepOwn) drop(unsavedKey(id, me));
      for (const a of adopted) drop(a);
      adopted = [];
    },
  };
  return u;
}
