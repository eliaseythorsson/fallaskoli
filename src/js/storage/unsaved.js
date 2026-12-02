/* The unsaved copy (#157): answers the server has not confirmed yet.
 *
 * On a server the progress lives on the server. While a write is not
 * confirmed — the server is restarting for a deploy, the network is gone, or
 * the page is older than the stored state and may not write — the latest
 * progress is kept here, in this browser, under the account's id:
 *
 *   fallaskoli.unsaved.<user id>  →  { state, base, rev, at }
 *
 *   state  the progress as this page had it
 *   base   what this page and the server last agreed on, in the SAME format
 *          as `state` (the page's own migrate of it, core/server.js): the
 *          next page merges `state − base` into whatever the server holds by
 *          then, through the ordinary three-way merge (core/merge.js)
 *   rev    the server's revision `base` came with
 *
 * Written when a write fails, while the page cannot write, and when the page
 * goes away with something unconfirmed (`pagehide`); removed when the server
 * confirms a write and when the pupil logs out. It holds nothing the browser
 * did not already hold in memory (docs/PRIVACY.md).
 */

const PREFIX = "fallaskoli.unsaved.";
export const unsavedKey = (id) => PREFIX + id;

const browserStorage = () => {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
};

export function createUnsaved(storage = browserStorage()) {
  return {
    /** @returns {{state: object, base: object|null, rev: number|null, at: number}|null} */
    load(id) {
      if (!storage) return null;
      try {
        const rec = JSON.parse(storage.getItem(unsavedKey(id)) || "null");
        return rec && rec.state && typeof rec.state === "object" ? { base: null, rev: null, ...rec } : null;
      } catch { return null; }
    },
    /** Keep `rec` for the account. A device that is full keeps the progress
        without its base rather than nothing (core/server.js `recoverUnsaved`
        then lets this device's answers win). Never throws. */
    keep(id, rec) {
      if (!storage) return false;
      const at = Date.now();
      try { storage.setItem(unsavedKey(id), JSON.stringify({ ...rec, at })); return true; }
      catch { /* full: try the smaller copy */ }
      try { storage.setItem(unsavedKey(id), JSON.stringify({ ...rec, base: null, at })); return true; }
      catch { return false; }
    },
    clear(id) { try { storage && storage.removeItem(unsavedKey(id)); } catch { /* ignore */ } },
  };
}
