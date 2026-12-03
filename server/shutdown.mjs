// @ts-check
/* Stopping when asked to (#220): a deploy, or Fly putting the machine to sleep.
 *
 * Fly sends the process a signal and, after `kill_timeout` (fly.toml), kills
 * it. Between the two, a pupil's save may be half-way through the server —
 * often the keepalive save a closing page sends (#197). So, on the first
 * SIGINT or SIGTERM:
 *
 *   1. no new connections (`server.close`), and the idle keep-alive ones are
 *      closed at once (`closeIdleConnections`);
 *   2. the requests still in hand, and the writes queued at the store, are
 *      given up to `settleMs` to finish (`app.settle`, #215);
 *   3. the GreynirCorrect worker is stopped (its own `stop`: it is killed),
 *      after the requests, so a check in hand is not cut off;
 *   4. one `stop` line in the log — counts only, never a route or a user —
 *      and the process exits.
 *
 * Whatever happens in 2, the process is gone `hardMs` after the signal: a
 * handler that never ends cannot keep it alive. A second signal exits at once
 * (someone pressing Ctrl-C twice means it).
 *
 * Exit codes: 0 when everything finished, 1 when something was cut off (the
 * hard limit, a second signal, or settle itself failing). Every write is
 * atomic (server/store.mjs), so a cut-off save is a save not made, never a
 * damaged file; the page's journal sends it again (#197). */

/** @typedef {{ server: import("node:http").Server,
 *    settle: (o?: { within?: number }) => Promise<string[]>,
 *    writing?: { checker?: { stop?: () => void } } }} Stoppable */

/**
 * Listens for SIGINT and SIGTERM on `proc` and stops `app` as above.
 * @param {{ app: Stoppable, log: (evt: string, fields?: object) => void,
 *   proc?: NodeJS.EventEmitter, exit?: (code: number) => void,
 *   settleMs?: number, hardMs?: number, now?: () => number }} o
 * @returns {(signal: string) => Promise<void>} the stop itself (for tests)
 */
export function stopOnSignal({ app, log, proc = process, exit = (code) => process.exit(code),
  settleMs = 4000, hardMs = 8000, now = Date.now }) {
  /** @type {number|null} */
  let since = null;
  let gone = false;
  /** @param {number} code @param {object} fields */
  const leave = (code, fields) => {
    if (gone) return;
    gone = true;
    try { app.writing?.checker?.stop?.(); } catch { /* the worker is already gone */ }
    try { log("stop", { ...fields, ms: since === null ? 0 : now() - since }); } finally { exit(code); }
  };

  /** @param {string} signal */
  const stop = async (signal) => {
    if (since !== null) return leave(1, { signal, forced: "second signal" });
    since = now();
    /* Not unref'd: this timer is the promise that the process ends. */
    setTimeout(() => leave(1, { signal, forced: "hard limit" }), hardMs);
    app.server.close();
    app.server.closeIdleConnections?.();
    /** @type {string[]} */
    let left;
    try { left = await app.settle({ within: settleMs }); } catch { return leave(1, { signal, forced: "settle failed" }); }
    const storeQueue = left.includes("store queue");
    const inHand = left.length - (storeQueue ? 1 : 0);
    leave(inHand || storeQueue ? 1 : 0, { signal, inHand, storeQueue });
  };
  proc.on("SIGINT", () => { stop("SIGINT"); });
  proc.on("SIGTERM", () => { stop("SIGTERM"); });
  return stop;
}
