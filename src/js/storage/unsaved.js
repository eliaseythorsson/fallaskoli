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
 *   wid    the id a write of `state` goes out under; `sent` an earlier write
 *          that may have landed — so a write that landed although its
 *          answer never came back is not merged in a second time
 *   at     when it was kept: a copy older than EXPIRE_MS is dropped
 *
 * Each tab has its own key (its id lives in sessionStorage, so a reload is
 * the same tab), so two tabs of one account never overwrite each other's
 * copy. A page that opens takes in the copies of tabs that are closed — a
 * tab holds a Web Lock named after it for as long as it is open (`holdTab`)
 * — and leaves an open tab's copy to that tab. The copies it took in are
 * removed once its own copy holds their answers (`keep`) or the server has
 * confirmed them (`clear`).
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

/** This tab's id: kept in sessionStorage, so a reload is the same tab. */
export function tabId() {
  try {
    let t = sessionStorage.getItem(TAB);
    if (!t) { t = newTab(); sessionStorage.setItem(TAB, t); }
    return t;
  } catch { return newTab(); }
}

/** Hold this tab's lock while the page is open, so other tabs can tell it
    is alive. Does nothing where Web Locks are missing. */
export function holdTab(tab = tabId()) {
  try {
    const locks = typeof navigator !== "undefined" && navigator.locks;
    if (locks) locks.request(LOCK + tab, () => new Promise(() => {})).catch(() => {});
  } catch { /* no locks: STALE_MS decides */ }
}

/** The tabs open now, by their locks; null where Web Locks are missing. */
export async function liveTabs() {
  try {
    const locks = typeof navigator !== "undefined" && navigator.locks;
    if (!locks) return null;
    const q = await locks.query();
    return new Set((q.held || []).map((l) => String(l.name)).filter((n) => n.startsWith(LOCK))
      .map((n) => n.slice(LOCK.length)));
  } catch { return null; }
}

export function createUnsaved(storage = browserStorage(), { tab = null, now = () => Date.now() } = {}) {
  const me = tab || (storage ? tabId() : newTab());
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
     * Every copy of the account on this device — this tab's and those of
     * tabs that are closed (`alive`: the open tabs, from `liveTabs`; null
     * where that cannot be known, and then a copy not written for STALE_MS
     * counts as closed). Expired copies are removed on the way.
     * @returns {Array<{key:string, own:boolean, state:object, base:object|null, rev:number|null, at:number}>}
     */
    copies(id, { alive = null } = {}) {
      if (!storage) return [];
      const mine = PREFIX + id + ".";
      const out = [];
      for (const k of keys()) {
        if (!k || !(k.startsWith(mine) || k === PREFIX + id)) continue;
        const rec = read(k);
        if (!rec) { drop(k); continue; }
        const at = Number(rec.at) || 0;
        if (now() - at > EXPIRE_MS) { drop(k); continue; }
        const t = k.startsWith(mine) ? k.slice(mine.length) : "";
        const own = t === me;
        if (!own && t && (alive ? alive.has(t) : now() - at < STALE_MS)) continue;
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
      let ok = false;
      for (const r of [{ ...rec, at }, { ...rec, sent: undefined, at }, { ...rec, sent: undefined, base: null, at }]) {
        try { storage.setItem(k, JSON.stringify(r)); ok = true; break; } catch { /* full: smaller */ }
      }
      if (ok) { for (const a of adopted) if (a !== k) drop(a); adopted = []; }
      return ok;
    },
    /** The account is gone: every copy of it on this device goes. */
    clearAll(id) {
      for (const k of keys()) if (k && (k.startsWith(PREFIX + id + ".") || k === PREFIX + id)) drop(k);
      adopted = [];
    },
    /** The server has it all (or the pupil logs out): this tab's copy goes,
        and the copies it took in. */
    clear(id) {
      drop(unsavedKey(id, me));
      for (const a of adopted) drop(a);
      adopted = [];
    },
  };
  return u;
}
